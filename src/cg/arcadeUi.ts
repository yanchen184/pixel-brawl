import { CHAR_IDS, type CharId, type MatchRule, type Team } from '../logic';
import type { MatchConfig } from '../app/roster';
import { L, charName, specialLabel, stageName } from '../i18n';
import { ARCADE_LENGTH, arcadeLadder, fightConfig, rivalsOf, type ArcadeFight } from './arcade';
import { cg } from './bridge';
import {
  CHAR_UNLOCK_LEVEL,
  challengeFor,
  dayKey,
  isCharUnlocked,
  levelBar,
  lockedSpecials,
  nextUnlock,
  parseProgress,
  recordChallenge,
  recordFight,
  visit,
  type DailyChallenge,
  type Gains,
  type Progress,
} from './progress';

const SAVE_KEY = 'pixel-brawl-cg-v1';
/** CrazyGames allows at most one midgame ad every three minutes. */
const MIDGAME_GAP_MS = 3 * 60 * 1000;

interface Run {
  readonly char: CharId;
  readonly seed: number;
  readonly ladder: readonly ArcadeFight[];
  readonly index: number;
  readonly continued: boolean;
}

export interface ArcadeDeps {
  /** Starts a match and switches to the play screen. */
  readonly start: (config: MatchConfig) => void;
  readonly showTitle: () => void;
  readonly showFreeBattle: () => void;
  readonly showResult: () => void;
  /** Freezes or resumes the game loop while an ad plays. */
  readonly setAdPause: (paused: boolean) => void;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function button(label: string, testId: string, primary: boolean, onClick: () => void): HTMLButtonElement {
  const b = el('button', primary ? 'btn primary' : 'btn', label);
  b.type = 'button';
  b.dataset.testid = testId;
  b.addEventListener('click', onClick);
  return b;
}

const portraitUrl = (id: CharId): string => `${import.meta.env.BASE_URL}art/portraits/${id}.png`;

function dailyText(p: Progress): string {
  const d = p.daily;
  const goal = {
    wins: L(`今日目標：街機贏 ${d.target} 場`, `Daily: win ${d.target} arcade fights`),
    specials: L(`今日目標：放出 ${d.target} 次必殺`, `Daily: land ${d.target} specials`),
    reach: L(`今日目標：打到第 ${d.target} 戰`, `Daily: reach fight ${d.target}`),
  }[d.kind];
  return d.done ? `${goal} ✓` : `${goal} ${d.count}/${d.target}`;
}

function ruleText(rule: MatchRule): string {
  return {
    heavy: L('重擊：所有攻擊傷害 1.5 倍', 'Heavy hits: every hit deals 1.5x damage'),
    fullMeter: L('滿氣：開場 MP 全滿', 'Full meter: everyone starts with full MP'),
    lastStand: L('背水：你只剩一半 HP', 'Last stand: you start at half HP'),
  }[rule];
}

/** The next unlock goal for the result screen, or '' when everything is open. */
function nextUnlockText(p: Progress, char: CharId): string {
  const next = nextUnlock(p, char);
  if (!next) return '';
  if (next.kind === 'char') {
    return L(`下一個解鎖：${charName(next.id)}（Lv ${next.level}，還差 ${next.xpLeft} XP）`, `Next unlock: ${charName(next.id)} at Lv ${next.level} (${next.xpLeft} XP to go)`);
  }
  const wins = next.winsLeft;
  return L(`下一個解鎖：${specialLabel(char, next.id)}（再贏 ${wins} 場）`, `Next unlock: ${specialLabel(char, next.id)} (${wins} more ${wins === 1 ? 'win' : 'wins'})`);
}

function tutorialText(): string {
  return cg().deviceType === 'desktop'
    ? L('WASD 或方向鍵移動・J 攻・K 跳・L 防・按住防再按方向＋攻出必殺', 'Move: WASD or arrows · J attack · K jump · L guard · Special: hold guard, tap a direction, then attack')
    : L('左下搖桿移動・攻／跳／防在右下・按住防再推方向＋攻出必殺', 'Stick to move · Atk / Jmp / Grd on the right · Special: hold Grd, push a direction, then Atk');
}

/** CrazyGames arcade mode: title panel, six-fight ladder, continues and saved progress. */
export class CgArcade {
  private progress: Progress;
  private run: Run | null = null;
  /** Set while today's challenge fight is running. */
  private challenge: DailyChallenge | null = null;
  private picked: CharId;
  private lastMidgame = 0;
  private specials = 0;
  private readonly panel: HTMLElement;
  private readonly resultEl: HTMLElement;
  private readonly tutorialEl: HTMLElement;

  constructor(private readonly deps: ArcadeDeps) {
    this.progress = parseProgress(cg().storage.getItem(SAVE_KEY), dayKey(new Date()));
    this.picked = isCharUnlocked(this.progress, this.progress.lastChar) ? this.progress.lastChar : 'bram';
    this.panel = el('div', 'cg-title');
    this.panel.dataset.testid = 'cg-title';
    this.resultEl = el('section', 'overlay cg-result');
    this.resultEl.hidden = true;
    this.resultEl.dataset.testid = 'cg-result';
    this.tutorialEl = el('div', 'cg-tutorial');
    this.tutorialEl.hidden = true;
    this.tutorialEl.dataset.testid = 'cg-tutorial';
  }

  /** Puts the arcade panel on the title screen and adds the result and tutorial layers. */
  mount(titleBody: HTMLElement, overlayHost: HTMLElement, stageWrap: HTMLElement): void {
    titleBody.querySelector('.title-actions')?.replaceWith(this.panel);
    titleBody.querySelector('.title-meta')?.remove();
    overlayHost.append(this.resultEl);
    stageWrap.append(this.tutorialEl);
    this.save();
    this.renderTitle();
  }

  get active(): boolean {
    return this.run !== null || this.challenge !== null;
  }

  /** Shows or hides the arcade result layer. */
  setResultVisible(on: boolean): void {
    this.resultEl.hidden = !on;
  }

  /** Counts player 1 specials for the daily goal. */
  noteCast(): void {
    if (this.run) this.specials += 1;
  }

  leave(): void {
    this.run = null;
    this.challenge = null;
    this.tutorialEl.hidden = true;
  }

  renderTitle(): void {
    const p = this.progress;
    const bar = levelBar(p.xp);
    const fill = bar.size === 0 ? 100 : Math.round((bar.into / bar.size) * 100);
    const best = p.best[this.picked];
    const play = button(
      best > 0 ? L(`街機模式・${charName(this.picked)}`, `Arcade · ${charName(this.picked)}`) : L('開始街機', 'Play Arcade'),
      'cg-arcade',
      true,
      () => this.startRun(this.picked),
    );
    const free = button(L('自由對戰', 'Free Battle'), 'cg-free', false, () => this.deps.showFreeBattle());
    const roster = el('div', 'cg-roster');
    for (const id of CHAR_IDS) roster.append(this.rosterButton(id));
    const level = el('div', 'cg-level');
    const meter = el('div', 'cg-meter');
    const meterFill = el('span');
    meterFill.style.width = `${fill}%`;
    meter.append(meterFill);
    level.append(el('span', 'cg-lv', `Lv ${bar.level}`), meter, el('span', 'cg-streak', L(`連續 ${p.streak.days} 天`, `${p.streak.days}-day streak`)));
    const info = el('p', 'cg-daily', dailyText(p));
    const record = el('p', 'cg-best', best > 0 ? L(`最佳：第 ${best} 戰・破關 ${p.clears[this.picked]} 次`, `Best: fight ${best} · clears ${p.clears[this.picked]}`) : '');
    this.panel.replaceChildren(play, roster, level, info, this.challengeButton(), record, free);
  }

  private challengeButton(): HTMLButtonElement {
    const today = challengeFor(dayKey(new Date()), this.picked);
    const done = this.progress.challenge.day === today.day && this.progress.challenge.won;
    const b = button('', 'cg-challenge', false, () => this.startChallenge());
    b.classList.add('cg-challenge');
    b.append(
      el('strong', '', `${L('每日挑戰', 'Daily challenge')}${done ? ' ✓' : ''}`),
      el('span', '', L(`對手 ${charName(today.rival)}・${stageName(today.stage)}`, `vs ${charName(today.rival)} · ${stageName(today.stage)}`)),
      el('span', '', ruleText(today.rule)),
    );
    return b;
  }

  /** Starts today's challenge with the picked fighter. */
  startChallenge(): void {
    this.progress = visit(this.progress, dayKey(new Date()));
    const c = challengeFor(this.progress.challenge.day, this.picked);
    this.run = null;
    this.challenge = c;
    this.specials = 0;
    this.tutorialEl.hidden = true;
    this.deps.start({
      mode: '1v1',
      p1Char: this.picked,
      p2Char: this.picked,
      p2: 'off',
      seed: Math.floor(Math.random() * 2 ** 31),
      autoP1: false,
      level: c.level,
      stage: c.stage,
      friendlyFire: false,
      cpuChars: [c.rival],
      p1Locked: lockedSpecials(this.progress, this.picked),
      rule: c.rule,
    });
  }

  private finishChallenge(c: DailyChallenge, won: boolean): void {
    const first = won && !this.progress.challenge.won;
    const { progress, gains } = recordChallenge(this.progress, won);
    this.progress = progress;
    this.save();
    const level = levelBar(this.progress.xp).level;
    const panel = el('div', 'panel');
    const head = el('h2', '', won ? L('挑戰成功！', 'Challenge won!') : L('挑戰失敗', 'Challenge lost'));
    head.dataset.testid = 'cg-result-title';
    const list = el('ul', 'cg-gains');
    const lines = [
      L(`對手：${charName(c.rival)}・${ruleText(c.rule)}`, `Rival: ${charName(c.rival)} · ${ruleText(c.rule)}`),
      `+${gains.xp} XP${first ? L('（今日挑戰獎勵）', ' (daily challenge bonus)') : ''}${gains.levelUp ? L(`・升到 Lv ${level}`, ` · Level up! Lv ${level}`) : ''}`,
      ...gains.newChars.map((ch) => L(`新角色解鎖：${charName(ch)}`, `New fighter unlocked: ${charName(ch)}`)),
      nextUnlockText(this.progress, this.picked),
    ].filter(Boolean);
    for (const line of lines) list.append(el('li', '', line));
    const actions = el('div', 'actions');
    actions.append(
      button(won ? L('再打一次', 'Play again') : L('再一局', 'Try again'), 'cg-again', true, () => this.startChallenge()),
      button(L('回標題', 'Title'), 'cg-title-btn', false, () => this.toTitle()),
    );
    panel.append(head, list, actions);
    this.resultEl.replaceChildren(panel);
    this.deps.showResult();
  }

  private rosterButton(id: CharId): HTMLButtonElement {
    const open = isCharUnlocked(this.progress, id);
    const b = el('button', `cg-face${id === this.picked ? ' picked' : ''}${open ? '' : ' locked'}`);
    b.type = 'button';
    b.dataset.testid = `cg-face-${id}`;
    b.setAttribute('aria-label', open ? charName(id) : L(`${charName(id)}（Lv ${CHAR_UNLOCK_LEVEL[id]} 解鎖）`, `${charName(id)} (unlocks at Lv ${CHAR_UNLOCK_LEVEL[id]})`));
    b.setAttribute('aria-pressed', String(id === this.picked));
    const img = el('img');
    img.src = portraitUrl(id);
    img.alt = '';
    b.append(img);
    if (!open) b.append(el('span', 'cg-lock', `Lv ${CHAR_UNLOCK_LEVEL[id]}`));
    b.disabled = !open;
    b.addEventListener('click', () => {
      this.picked = id;
      this.progress = { ...this.progress, lastChar: id };
      this.save();
      this.renderTitle();
    });
    return b;
  }

  startRun(char: CharId): void {
    const seed = Math.floor(Math.random() * 2 ** 31);
    this.run = { char, seed, ladder: arcadeLadder(char, seed), index: 0, continued: false };
    this.playCurrent();
  }

  private playCurrent(): void {
    const run = this.run;
    if (!run) return;
    this.specials = 0;
    const fight = run.ladder[run.index];
    this.deps.start(fightConfig(fight, run.char, run.seed + run.index, lockedSpecials(this.progress, run.char)));
    const teach = run.index === 0 && !this.progress.tutorialDone;
    this.tutorialEl.hidden = !teach;
    if (teach) this.renderTutorial();
  }

  private renderTutorial(): void {
    const skip = button(L('略過', 'Skip'), 'cg-tutorial-skip', false, () => this.endTutorial());
    skip.classList.add('small');
    this.tutorialEl.replaceChildren(el('span', '', tutorialText()), skip);
  }

  private endTutorial(): void {
    this.tutorialEl.hidden = true;
    if (this.progress.tutorialDone) return;
    this.progress = { ...this.progress, tutorialDone: true };
    this.save();
  }

  /** Called when an arcade fight ends. Shows the arcade result screen. */
  finish(winner: Team | -1 | null): void {
    if (this.challenge) {
      this.finishChallenge(this.challenge, winner === 0);
      return;
    }
    const run = this.run;
    if (!run) return;
    if (run.index === 0) this.endTutorial();
    const won = winner === 0;
    const cleared = won && run.index === ARCADE_LENGTH - 1;
    const { progress, gains } = recordFight(this.progress, { char: run.char, fightIndex: run.index, won, specials: this.specials, cleared });
    this.progress = { ...progress, lastChar: run.char };
    this.save();
    if (cleared) cg().happytime();
    this.renderResult(run, won, cleared, gains);
    this.deps.showResult();
  }

  private renderResult(run: Run, won: boolean, cleared: boolean, gains: Gains): void {
    const fight = run.ladder[run.index];
    const title = cleared ? L('街機破關！', 'Arcade cleared!') : won ? L(`第 ${run.index + 1} 戰勝利`, `Fight ${run.index + 1} won`) : L('落敗', 'Defeated');
    const rivals = rivalsOf(fight).map(charName).join(L('、', ', '));
    const lines = [
      L(`對手：${rivals}`, `Rivals: ${rivals}`),
      `+${gains.xp} XP${gains.levelUp ? L(`・升到 Lv ${levelBar(this.progress.xp).level}`, ` · Level up! Lv ${levelBar(this.progress.xp).level}`) : ''}`,
      ...gains.newChars.map((c) => L(`新角色解鎖：${charName(c)}`, `New fighter unlocked: ${charName(c)}`)),
      ...gains.newSpecials.map((s) => L(`新必殺解鎖：${specialLabel(run.char, s)}`, `New special unlocked: ${specialLabel(run.char, s)}`)),
      ...(gains.dailyDone ? [L('今日目標達成！', 'Daily goal complete!')] : []),
      nextUnlockText(this.progress, run.char),
    ].filter(Boolean);
    const panel = el('div', 'panel');
    const head = el('h2', '', title);
    head.dataset.testid = 'cg-result-title';
    const steps = el('p', 'cg-steps', `${'●'.repeat(run.index + (won ? 1 : 0))}${'○'.repeat(ARCADE_LENGTH - run.index - (won ? 1 : 0))}`);
    const list = el('ul', 'cg-gains');
    for (const line of lines) list.append(el('li', '', line));
    const actions = el('div', 'actions');
    if (cleared) {
      actions.append(
        button(L('再挑戰一次', 'Play again'), 'cg-again', true, () => this.startRun(run.char)),
        button(L('回標題', 'Title'), 'cg-title-btn', false, () => this.toTitle()),
      );
    } else if (won) {
      actions.append(
        button(L(`下一戰（${run.index + 2}/${ARCADE_LENGTH}）`, `Next fight (${run.index + 2}/${ARCADE_LENGTH})`), 'cg-next', true, () => void this.next()),
        button(L('回標題', 'Title'), 'cg-title-btn', false, () => this.toTitle()),
      );
    } else if (!run.continued) {
      actions.append(
        button(L('看廣告接關', 'Continue (watch ad)'), 'cg-continue', true, () => void this.continueRun(actions)),
        button(L('再一局', 'Play again'), 'cg-retry', false, () => this.startRun(run.char)),
        button(L('放棄', 'Give up'), 'cg-giveup', false, () => this.toTitle()),
      );
    } else {
      actions.append(
        button(L('重新開始街機', 'Retry arcade'), 'cg-retry', true, () => this.startRun(run.char)),
        button(L('回標題', 'Title'), 'cg-title-btn', false, () => this.toTitle()),
      );
    }
    panel.append(head, steps, list, actions);
    this.resultEl.replaceChildren(panel);
  }

  private async next(): Promise<void> {
    const run = this.run;
    if (!run) return;
    const now = performance.now();
    if (this.lastMidgame === 0 || now - this.lastMidgame >= MIDGAME_GAP_MS) {
      await cg().midgame({ onPause: () => this.deps.setAdPause(true), onResume: () => this.deps.setAdPause(false) });
      this.lastMidgame = performance.now();
    }
    this.run = { ...run, index: run.index + 1 };
    this.playCurrent();
  }

  private async continueRun(actions: HTMLElement): Promise<void> {
    const run = this.run;
    if (!run) return;
    for (const b of actions.querySelectorAll('button')) b.disabled = true;
    const shown = await cg().rewarded({ onPause: () => this.deps.setAdPause(true), onResume: () => this.deps.setAdPause(false) });
    if (!shown) {
      this.run = { ...run, continued: true };
      actions.replaceChildren(
        el('p', 'sub', L('目前沒有廣告，無法接關。', 'No ad is available right now.')),
        button(L('重新開始街機', 'Retry arcade'), 'cg-retry', true, () => this.startRun(run.char)),
        button(L('回標題', 'Title'), 'cg-title-btn', false, () => this.toTitle()),
      );
      return;
    }
    this.run = { ...run, continued: true };
    this.playCurrent();
  }

  private toTitle(): void {
    this.leave();
    this.renderTitle();
    this.deps.showTitle();
  }

  private save(): void {
    cg().storage.setItem(SAVE_KEY, JSON.stringify(this.progress));
  }
}
