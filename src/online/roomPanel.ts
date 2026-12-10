import { CHARACTERS, STAGES, type CharId, type Team } from '../logic';
import { TEAM_NAMES } from '../app/result';
import { CHAR_CHOICES, MODES, ROOM_CODE_LENGTH, STAGE_CHOICES, type Mode, type RoomView, type StageChoice } from '../net/protocol';
import { teamSize, teamsOf } from '../net/room';

const MODE_LABELS: Readonly<Record<Mode, string>> = { '1v1': '1 對 1', '2v2': '2 對 2', survival: '生存戰' };
const stageLabel = (c: StageChoice): string => (c === 'random' ? '隨機' : STAGES[c].name);

export type PanelView = 'loading' | 'login' | 'entry' | 'room';

export interface PanelActions {
  readonly create: () => void;
  readonly join: (code: string) => void;
  readonly mode: (mode: Mode) => void;
  readonly rules: (rules: { stage?: StageChoice; friendlyFire?: boolean }) => void;
  readonly pick: (choice: { charId?: CharId; team?: Team }) => void;
  readonly start: () => void;
  readonly back: () => void;
  readonly logout: () => void;
}

const $ = <T extends HTMLElement>(root: ParentNode, sel: string): T => {
  const el = root.querySelector<T>(sel);
  if (!el) throw new Error(`Missing element: ${sel}`);
  return el;
};

/** Accepts a pasted code or room link; returns the normalised code or null. */
export function parseRoomInput(raw: string): string | null {
  const text = raw.trim();
  let code = text;
  try {
    code = new URL(text).searchParams.get('room') ?? text;
  } catch {
    // not a URL: treat the input as the code itself
  }
  const upper = code.toUpperCase().replace(/[\s-]/g, '');
  return /^[0-9A-HJKMNP-TV-Z]+$/.test(upper) && upper.length === ROOM_CODE_LENGTH ? upper : null;
}

export function roomLink(code: string): string {
  const url = new URL(location.href);
  url.search = `?room=${code}`;
  url.hash = '';
  return url.toString();
}

function radio(label: string, checked: boolean, data: Record<string, string>, disabled = false): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.setAttribute('role', 'radio');
  b.setAttribute('aria-checked', String(checked));
  b.disabled = disabled;
  b.textContent = label;
  Object.assign(b.dataset, data);
  return b;
}

/** The online overlay: login prompt, create/join, and the room with its seats. */
export class RoomPanel {
  private you: string | null = null;

  constructor(
    private readonly root: HTMLElement,
    actions: PanelActions,
  ) {
    $(root, '#btn-create').addEventListener('click', () => actions.create());
    $(root, '#join-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const code = parseRoomInput($<HTMLInputElement>(root, '#join-code').value);
      if (code) actions.join(code);
      else this.message('房間代碼是 10 碼英數字，或直接貼上房間連結', true);
    });
    $(root, '#btn-online-back').addEventListener('click', () => actions.back());
    $(root, '#btn-logout').addEventListener('click', () => actions.logout());
    $(root, '#btn-room-start').addEventListener('click', () => actions.start());
    $(root, '#btn-copy').addEventListener('click', () => void this.copyLink());
    $(root, '#room-mode').addEventListener('click', (e) => {
      const m = (e.target as HTMLElement).closest<HTMLElement>('[data-room-mode]')?.dataset.roomMode;
      if ((MODES as readonly string[]).includes(m ?? '')) actions.mode(m as Mode);
    });
    $(root, '#room-stage').addEventListener('click', (e) => {
      const c = (e.target as HTMLElement).closest<HTMLElement>('[data-stage]')?.dataset.stage;
      if ((STAGE_CHOICES as readonly string[]).includes(c ?? '')) actions.rules({ stage: c as StageChoice });
    });
    $(root, '#room-ff').addEventListener('click', (e) => {
      const v = (e.target as HTMLElement).closest<HTMLElement>('[data-ff]')?.dataset.ff;
      if (v === 'on' || v === 'off') actions.rules({ friendlyFire: v === 'on' });
    });
    $(root, '#room-char').addEventListener('click', (e) => {
      const c = (e.target as HTMLElement).closest<HTMLElement>('[data-char]')?.dataset.char;
      if (c && (CHAR_CHOICES as readonly string[]).includes(c)) actions.pick({ charId: c as CharId });
    });
    $(root, '#room-team').addEventListener('click', (e) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>('[data-team]')?.dataset.team;
      if (t !== undefined && /^[0-3]$/.test(t)) actions.pick({ team: Number(t) as Team });
    });
  }

  show(view: PanelView): void {
    this.root.dataset.view = view;
    for (const v of ['login', 'entry', 'room'] as const) $(this.root, `#online-${v}`).hidden = v !== view;
  }

  setUser(name: string | null, loginHref: string | null): void {
    $(this.root, '#online-user').textContent = name ?? '';
    $(this.root, '#btn-logout').hidden = name === null;
    if (loginHref) $<HTMLAnchorElement>(this.root, '#btn-login').href = loginHref;
  }

  message(text: string, isError = false): void {
    const el = $(this.root, '#online-msg');
    el.textContent = text;
    el.classList.toggle('is-error', isError);
  }

  setBusy(busy: boolean): void {
    for (const id of ['#btn-create', '#join-submit']) $<HTMLButtonElement>(this.root, id).disabled = busy;
  }

  render(view: RoomView, you: string): void {
    this.you = you;
    const me = view.players.find((p) => p.id === you);
    const isHost = view.hostId === you;
    $(this.root, '#room-code').textContent = view.code;
    $(this.root, '#room-mode').replaceChildren(
      ...MODES.map((m) => radio(MODE_LABELS[m], view.mode === m, { roomMode: m, testid: `room-mode-${m}` }, !isHost)),
    );
    $(this.root, '#room-stage').replaceChildren(
      ...STAGE_CHOICES.map((c) => radio(stageLabel(c), view.stage === c, { stage: c, testid: `room-stage-${c}` }, !isHost)),
    );
    $(this.root, '#room-ff-field').hidden = view.mode !== '2v2';
    $(this.root, '#room-ff').replaceChildren(
      ...(['off', 'on'] as const).map((v) => radio(v === 'on' ? '開' : '關', view.friendlyFire === (v === 'on'), { ff: v, testid: `room-ff-${v}` }, !isHost)),
    );
    $(this.root, '#room-char').replaceChildren(
      ...CHAR_CHOICES.map((c) => radio(CHARACTERS[c].name, me?.charId === c, { char: c, testid: `room-char-${c}` })),
    );
    $(this.root, '#room-team').replaceChildren(
      ...teamsOf(view.mode).map((t) => radio(TEAM_NAMES[t], me?.team === t, { team: String(t), testid: `room-team-${t}` })),
    );
    const teams = $(this.root, '#room-teams');
    teams.classList.toggle('is-survival', view.mode === 'survival');
    teams.replaceChildren(...teamsOf(view.mode).map((t) => this.teamColumn(view, t)));
    const start = $<HTMLButtonElement>(this.root, '#btn-room-start');
    start.hidden = !isHost;
    $(this.root, '#room-wait').hidden = isHost;
  }

  private teamColumn(view: RoomView, team: Team): HTMLElement {
    const col = document.createElement('div');
    col.className = `room-team team-${team}`;
    const head = document.createElement('h3');
    head.textContent = TEAM_NAMES[team];
    col.append(head);
    const members = view.players.filter((p) => p.team === team);
    for (let slot = 0; slot < teamSize(view.mode); slot++) {
      const p = members[slot];
      const row = document.createElement('div');
      row.className = 'room-seat';
      const name = document.createElement('span');
      name.className = 'room-name';
      const meta = document.createElement('span');
      meta.className = 'room-meta';
      if (p) {
        row.dataset.testid = 'room-player';
        name.textContent = p.name;
        const tags = [CHARACTERS[p.charId].name, p.id === this.you ? '你' : '', p.id === view.hostId ? '房主' : '', p.connected ? '' : '斷線中'];
        meta.textContent = tags.filter(Boolean).join('・');
        row.classList.toggle('is-me', p.id === this.you);
        row.classList.toggle('is-gone', !p.connected);
      } else {
        row.classList.add('is-empty');
        name.textContent = '空位';
        meta.textContent = '開打時由電腦補上';
      }
      row.append(name, meta);
      col.append(row);
    }
    return col;
  }

  private async copyLink(): Promise<void> {
    const code = $(this.root, '#room-code').textContent ?? '';
    try {
      await navigator.clipboard.writeText(roomLink(code));
      this.message('已複製房間連結，傳給朋友就能加入');
    } catch {
      this.message(`複製失敗，請手動分享：${roomLink(code)}`, true);
    }
  }
}
