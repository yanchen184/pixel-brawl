import { CHARACTERS, CHAR_IDS, SPECIAL_IDS, STAGE_IDS, type AiLevel, type CharId, type SpecialId } from '../logic';
import type { Mode, P2Slot, StageChoice } from './roster';
import { isShakeReduced, setShakeReduced } from './settings';
import { L, charName, charStyle, charTitle, specialDesc, specialLabel, stageDesc, stageName } from '../i18n';

const specialKeyLabel = (sid: SpecialId): string =>
  ({ forward: L('前', 'Fwd'), up: L('上', 'Up'), down: L('下', 'Down') })[sid];

const modeNote = (mode: Mode): string =>
  ({
    '1v1': L('空位由電腦補上。', 'Empty seats are filled by the CPU.'),
    '2v2': L('空位由電腦補上，友軍傷害預設關閉。', 'Empty seats are filled by the CPU. Friendly fire is off by default.'),
    survival: L('四人各自一隊，打到只剩最後一人。', 'Four fighters, every one for themselves. Last one standing wins.'),
  })[mode];

export interface MenuChoice {
  readonly mode: Mode;
  readonly p1Char: CharId;
  readonly p2Char: CharId;
  readonly p2: P2Slot;
  readonly level: AiLevel;
  readonly stage: StageChoice;
  readonly friendlyFire: boolean;
}

const $ = <T extends HTMLElement>(root: ParentNode, sel: string): T => {
  const el = root.querySelector<T>(sel);
  if (!el) throw new Error(`Missing element: ${sel}`);
  return el;
};

/** The given name without the nickname ("岩拳 布拉姆" → "布拉姆"). */
export function shortName(id: CharId): string {
  const parts = charName(id).split(' ');
  return parts[parts.length - 1];
}

/** Marks one radio button in a segmented control as checked. */
function check(group: HTMLElement, btn: HTMLElement): void {
  for (const b of group.querySelectorAll('[role="radio"]')) b.setAttribute('aria-checked', String(b === btn));
}

function radio(label: string, checked: boolean, data: Record<string, string>): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.setAttribute('role', 'radio');
  b.setAttribute('aria-checked', String(checked));
  Object.assign(b.dataset, data);
  b.textContent = label;
  return b;
}

function charRadio(id: CharId, who: string, checked: boolean): HTMLButtonElement {
  const b = radio('', checked, { char: id, testid: `${who}-char-${id}` });
  b.classList.add('char-pick');
  const face = document.createElement('img');
  face.src = `${import.meta.env.BASE_URL}art/portraits/${id}.png`;
  face.alt = '';
  face.width = 32;
  face.height = 32;
  const name = document.createElement('span');
  name.textContent = shortName(id);
  b.append(face, name);
  return b;
}

function fillCharPicker(group: HTMLElement, who: string, initial: CharId): void {
  group.replaceChildren(...CHAR_IDS.map((id) => charRadio(id, who, id === initial)));
}

function fillStagePicker(group: HTMLElement): void {
  const options: { id: StageChoice; label: string }[] = [{ id: 'random', label: L('隨機', 'Random') }, ...STAGE_IDS.map((id) => ({ id, label: stageName(id) }))];
  group.replaceChildren(...options.map((o, i) => radio(o.label, i === 0, { stage: o.id, testid: `stage-${o.id}` })));
}

/** Reads and updates the main menu's segmented controls. */
export class Menu {
  private choice: MenuChoice = {
    mode: '1v1',
    p1Char: 'bram',
    p2Char: 'suzu',
    p2: 'off',
    level: 'normal',
    stage: 'random',
    friendlyFire: false,
  };

  constructor(private readonly root: HTMLElement) {
    fillCharPicker($(root, '[data-pick="p1"]'), 'p1', this.choice.p1Char);
    fillCharPicker($(root, '[data-pick="p2"]'), 'p2', this.choice.p2Char);
    fillStagePicker($(root, '#stage-pick'));
    check($(root, '[data-testid="shake"]'), $(root, `[data-shake="${isShakeReduced() ? 'reduced' : 'full'}"]`));
    root.addEventListener('click', (e) => this.onClick(e));
  }

  private onClick(e: Event): void {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('[role="radio"]');
    const group = btn?.parentElement;
    if (!btn || !group || btn.hasAttribute('disabled')) return;
    check(group, btn);
    const d = btn.dataset;
    if (d.mode) this.choice = { ...this.choice, mode: d.mode as Mode };
    if (d.p2) this.choice = { ...this.choice, p2: d.p2 as P2Slot };
    if (d.shake) setShakeReduced(d.shake === 'reduced');
    if (d.level) this.choice = { ...this.choice, level: d.level as AiLevel };
    if (d.stage) this.choice = { ...this.choice, stage: d.stage as StageChoice };
    if (d.ff) this.choice = { ...this.choice, friendlyFire: d.ff === 'on' };
    if (d.char && group.dataset.pick === 'p1') this.choice = { ...this.choice, p1Char: d.char as CharId };
    if (d.char && group.dataset.pick === 'p2') this.choice = { ...this.choice, p2Char: d.char as CharId };
    this.syncVisibility();
  }

  private syncVisibility(): void {
    const teams = this.choice.mode === '2v2';
    $(this.root, '[data-p2="teammate"]').toggleAttribute('disabled', !teams);
    if (!teams && this.choice.p2 === 'teammate') {
      this.choice = { ...this.choice, p2: 'off' };
      check($(this.root, '[data-testid="p2-slot"]'), $(this.root, '[data-p2="off"]'));
    }
    $(this.root, '#p2-char-field').hidden = this.choice.p2 === 'off';
    $(this.root, '#ff-field').hidden = !teams;
    $(this.root, '#mode-note').textContent = modeNote(this.choice.mode);
    const stage = this.choice.stage;
    $(this.root, '#stage-desc').textContent = stage === 'random' ? L('每局從三個場景隨機挑一個', 'A random stage each match.') : stageDesc(stage);
    renderCharCard($(this.root, '#char-card'), this.choice.p1Char);
  }

  /** Selects an option programmatically (used by URL parameters). */
  select(attr: 'mode' | 'stage' | 'char', value: string): void {
    const scope = attr === 'char' ? '[data-pick="p1"] ' : '';
    this.root.querySelector<HTMLElement>(`${scope}[data-${attr}="${value}"]`)?.click();
  }

  get value(): MenuChoice {
    return this.choice;
  }

  refresh(): void {
    this.syncVisibility();
  }
}

/** Input text for a character's specials, shared by the character card and the move list. */
export function specialInputs(id: CharId): readonly (readonly [string, string])[] {
  const c = CHARACTERS[id];
  return SPECIAL_IDS.map(
    (sid) =>
      [specialLabel(id, sid), L(`防 → ${specialKeyLabel(sid)} → 攻（MP ${c.specials[sid].cost}）`, `Guard → ${specialKeyLabel(sid)} → Attack (MP ${c.specials[sid].cost})`)] as const,
  );
}

type Stat = 'hp' | 'speed' | 'weight';

const STAT_VALUE: Readonly<Record<Stat, (id: CharId) => number>> = {
  hp: (id) => CHARACTERS[id].maxHp,
  speed: (id) => CHARACTERS[id].runX,
  weight: (id) => CHARACTERS[id].weight,
};

const statLabel = (stat: Stat): string => ({ hp: L('體力', 'HP'), speed: L('速度', 'Speed'), weight: L('重量', 'Weight') })[stat];

/** 1–5 rating of a stat relative to the lowest and highest in the roster. */
export function statRating(stat: Stat, id: CharId): number {
  const values = CHAR_IDS.map(STAT_VALUE[stat]);
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  return hi === lo ? 3 : 1 + Math.round(((STAT_VALUE[stat](id) - lo) / (hi - lo)) * 4);
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function statRow(stat: Stat, id: CharId): HTMLElement {
  const row = el('div', 'stat');
  const rating = statRating(stat, id);
  const pips = el('span', 'pips');
  pips.setAttribute('aria-label', `${statLabel(stat)} ${rating} / 5`);
  for (let i = 1; i <= 5; i++) pips.append(el('i', i <= rating ? 'on' : ''));
  row.append(el('span', 'stat-name', statLabel(stat)), pips);
  return row;
}

function moveRow(name: string, how: string, desc = ''): HTMLElement {
  const li = el('li', '');
  li.append(el('b', '', name), el('span', 'how', how));
  if (desc) li.append(el('span', 'desc', desc));
  return li;
}

/** Fills the character card: style, intro, stats and full move list. Text only, no markup from data. */
export function renderCharCard(card: HTMLElement, id: CharId): void {
  const head = el('header', 'char-head');
  const portrait = document.createElement('img');
  portrait.className = 'char-portrait';
  portrait.src = `${import.meta.env.BASE_URL}art/portraits/${id}.png`;
  portrait.alt = '';
  portrait.width = 128;
  portrait.height = 125;
  head.append(portrait, el('h2', '', charName(id)), el('span', 'char-style', charStyle(id)));
  const stats = el('div', 'stats');
  stats.append(statRow('hp', id), statRow('speed', id), statRow('weight', id));
  const basics = el('ul', 'moves');
  basics.append(moveRow(L('三連擊', 'Combo'), L('攻 → 攻 → 攻', 'Attack ×3')),
    moveRow(L('跑步攻擊', 'Dash attack'), L('跑步中按攻', 'Attack while running')),
    moveRow(L('跳躍攻擊', 'Jump attack'), L('跳起後按攻', 'Attack in the air')),);
  const specials = el('ul', 'moves specials');
  specials.dataset.testid = 'special-hint';
  specials.append(...SPECIAL_IDS.map((sid, i) => moveRow(specialLabel(id, sid), specialInputs(id)[i][1], specialDesc(id, sid))));
  card.dataset.char = id;
  card.replaceChildren(head, el('p', 'char-title', charTitle(id)), stats, basics, specials);
}

/** Fills the help screen's move list from the character data. */
export function renderMoveList(list: HTMLElement): void {
  const common = [
    [L('跑步', 'Run'), L('左或右連按兩下', 'Double-tap left or right')],
    [L('三連擊', 'Combo'), L('連按攻擊', 'Press Attack repeatedly')],
    [L('跑步攻擊', 'Dash attack'), L('跑步中按攻擊', 'Attack while running')],
    [L('跳躍攻擊', 'Jump attack'), L('跳起後按攻擊', 'Attack in the air')],
    [L('撿道具', 'Pick up'), L('站在道具旁按攻擊；包子撿到就回血', 'Press Attack next to an item. Buns heal you.')],
    [L('丟出', 'Throw'), L('拿著石頭或木箱按攻擊；拿著木棍或小刀按下＋攻擊', 'Attack with a rock or crate. Down + Attack with a stick or knife.')],
    [L('揮武器', 'Swing'), L('拿著木棍或小刀按攻擊，用到次數會壞掉', 'Attack with a stick or knife. Weapons break after some hits.')],
  ];
  const specials = CHAR_IDS.flatMap((id) => specialInputs(id).map(([name, how]) => [`${shortName(id)}・${name}`, how]));
  list.replaceChildren(
    ...[...common, ...specials].map(([name, how]) => {
      const li = document.createElement('li');
      const b = document.createElement('b');
      const span = document.createElement('span');
      b.textContent = name;
      span.textContent = how;
      li.append(b, span);
      return li;
    }),
  );
}
