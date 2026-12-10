import type { HudEntry } from '../app/hud';
import { TEAM_NAMES } from '../app/result';
import { CHARACTERS, type GameEvent, type GameState, type InputState, type Team } from '../logic';
import type { FighterTag } from '../render/renderer';
import { variantCount } from '../render/sprites';
import type { RoomView, SeatView, ServerMessage } from '../net/protocol';
import { Lobby, type LobbyUser } from './lobby';
import { NetClient, type NetStatus } from './net';
import { OnlineMatch } from './onlineMatch';
import { RoomPanel } from './roomPanel';

export type OnlineScreen = 'room' | 'play' | 'result';

/** What the controller needs from the app shell. */
export interface OnlineHost {
  /** Shows an online screen (or returns to the main menu with `null`). */
  readonly show: (screen: OnlineScreen | null) => void;
  /** Starts drawing a new match with these fighter tags and HUD cards. */
  readonly startMatch: (tags: Map<number, FighterTag>, hud: readonly HudEntry[]) => void;
  readonly events: (events: readonly GameEvent[], s: GameState) => void;
}

export interface OnlineTestInfo {
  readonly code: string | null;
  readonly you: string | null;
  readonly phase: RoomView['phase'] | null;
  readonly status: NetStatus | null;
  readonly fighterId: number | null;
  readonly players: number;
  readonly mode: RoomView['mode'] | null;
  /** Stage of the match being played (resolved when the room chose random). */
  readonly stage: GameState['stage'] | null;
  readonly friendlyFire: boolean | null;
}

const $ = <T extends HTMLElement>(sel: string): T => {
  const el = document.querySelector<T>(sel);
  if (!el) throw new Error(`Missing element: ${sel}`);
  return el;
};

const errorText = (e: unknown, fallback: string): string => (e instanceof Error && e.message ? e.message : fallback);

/** Fighter labels: humans are P1–P4 in seat order, the rest CPU. */
export function seatLabels(seats: readonly SeatView[]): string[] {
  let n = 0;
  return seats.map((s) => (s.ai ? 'CPU' : `P${++n}`));
}

export function myFighter(view: RoomView, you: string | null): number | null {
  const id = view.seats.findIndex((s) => s.playerId === you && !s.ai);
  return id < 0 ? null : id;
}

/** Result wording for one player: their team's win or loss, or neutral when they had no fighter. */
export function onlineResultText(view: RoomView, you: string | null): { title: string; sub: string } {
  const w = view.winner;
  if (w === null || w === -1) return { title: '平手', sub: '雙方同時倒下' };
  const champ = view.seats.find((s) => s.team === w);
  const name = view.mode === 'survival' && champ ? champ.name : TEAM_NAMES[w];
  const me = view.players.find((p) => p.id === you);
  if (!me) return { title: `${name}獲勝`, sub: '對戰結束' };
  return me.team === w ? { title: '勝利！', sub: `${name}撐到最後` } : { title: '落敗', sub: `${name}獲勝，再來一局吧` };
}

/** Login, room lobby, online match and result. One instance for the page. */
export class OnlineController {
  private lobby: Lobby | null = null;
  private user: LobbyUser | null = null;
  private net: NetClient | null = null;
  private you: string | null = null;
  private room: RoomView | null = null;
  private match: OnlineMatch | null = null;
  private status: NetStatus | null = null;
  private readonly panel: RoomPanel;
  active = false;

  constructor(private readonly host: OnlineHost) {
    this.panel = new RoomPanel($('#online'), {
      create: () => void this.create(),
      join: (code) => void this.join(code),
      mode: (mode) => this.net?.send({ t: 'mode', mode }),
      rules: (rules) => this.net?.send({ t: 'rules', ...rules }),
      pick: (choice) => this.net?.send({ t: 'pick', ...choice }),
      start: () => this.net?.send({ t: 'start' }),
      back: () => this.leave(),
      logout: () => void this.logout(),
    });
    $('#btn-online-rematch').addEventListener('click', () => this.net?.send({ t: 'rematch' }));
    $('#btn-online-leave').addEventListener('click', () => this.leave());
    $('#btn-online-quit').addEventListener('click', () => this.leave());
  }

  /** Opens the online screens; joins `code` directly when given (from a room link). */
  async open(code: string | null): Promise<void> {
    this.active = true;
    this.host.show('room');
    this.panel.show('loading');
    this.panel.message('連線到大廳…');
    try {
      this.lobby ??= await Lobby.connect();
      this.user = await this.lobby.user();
    } catch (e) {
      this.panel.show('entry');
      this.panel.message(errorText(e, '連不上大廳，請稍後再試'), true);
      return;
    }
    const back = code ? roomUrl(code) : roomUrl(null, true);
    this.panel.setUser(this.user?.name ?? null, this.lobby.loginUrl(back));
    if (!this.user) {
      this.panel.show('login');
      this.panel.message('線上對戰要先登入遊戲大廳');
      return;
    }
    this.panel.message('');
    if (code) this.join(code);
    else this.panel.show('entry');
  }

  private async create(): Promise<void> {
    if (!this.lobby) return;
    this.panel.setBusy(true);
    this.panel.message('建立房間中…');
    try {
      this.join(await this.lobby.createRoom());
    } catch (e) {
      this.panel.message(errorText(e, '建立房間失敗'), true);
    } finally {
      this.panel.setBusy(false);
    }
  }

  private join(code: string): void {
    const lobby = this.lobby;
    if (!lobby) return;
    this.net?.close();
    this.panel.message('連線到房間…');
    history.replaceState(null, '', roomUrl(code));
    this.net = new NetClient(code, () => lobby.ticket(), {
      onMessage: (msg) => this.onMessage(msg),
      onStatus: (status, reason) => this.onStatus(status, reason),
    });
    this.net.connect();
  }

  private onStatus(status: NetStatus, reason?: string): void {
    this.status = status;
    const chip = $('#net-status');
    chip.hidden = status === 'open';
    chip.textContent = status === 'reconnecting' ? '連線中斷，重新連線中…' : status === 'connecting' ? '連線中…' : '已離線';
    if (status === 'reconnecting') this.match = null;
    if (status !== 'closed') return;
    this.net = null;
    this.match = null;
    this.room = null;
    history.replaceState(null, '', roomUrl(null, true));
    this.host.show('room');
    this.panel.show(this.user ? 'entry' : 'login');
    this.panel.message(reason ?? '連線已關閉', true);
    chip.hidden = true;
  }

  private onMessage(msg: ServerMessage): void {
    switch (msg.t) {
      case 'welcome':
        this.you = msg.you;
        this.match = null;
        this.panel.message('');
        this.setRoom(msg.room, true);
        return;
      case 'room':
        this.setRoom(msg.room, false);
        return;
      case 'snap':
      case 'delta':
        this.match?.receive(msg, (events, s) => this.host.events(events, s));
        return;
      case 'error':
        this.panel.message(msg.message, true);
        return;
      case 'pong':
        return;
    }
  }

  private setRoom(view: RoomView, fresh: boolean): void {
    const prev = this.room;
    this.room = view;
    if (view.phase === 'lobby') {
      this.match = null;
      this.panel.render(view, this.you ?? '');
      this.panel.show('room');
      this.host.show('room');
      return;
    }
    const newMatch = fresh || !this.match || prev?.phase === 'lobby';
    if (newMatch) this.beginMatch(view);
    if (view.phase === 'result') this.showResult(view);
    else this.host.show('play');
  }

  private beginMatch(view: RoomView): void {
    const labels = seatLabels(view.seats);
    const variants = new Map<string, number>();
    const tags = new Map<number, FighterTag>(
      view.seats.map((s, id) => {
        const n = variants.get(s.charId) ?? 0;
        variants.set(s.charId, n + 1);
        return [id, { label: labels[id] ?? 'CPU', sheetKey: `${s.charId}-${n % variantCount(s.charId)}` }];
      }),
    );
    const hud = view.seats.map((s, id): HudEntry => ({ seat: labels[id] ?? 'CPU', name: s.playerId === null ? CHARACTERS[s.charId].name : s.name, team: s.team as Team }));
    this.host.startMatch(tags, hud);
    const send = (m: Parameters<NetClient['send']>[0]): void => this.net?.send(m);
    this.match = new OnlineMatch(myFighter(view, this.you), view.speed, send);
  }

  private showResult(view: RoomView): void {
    const r = onlineResultText(view, this.you);
    $('#online-result-title').textContent = r.title;
    $('#online-result-sub').textContent = r.sub;
    $('#online-result').dataset.winner = String(view.winner);
    const isHost = view.hostId === this.you;
    $('#btn-online-rematch').hidden = !isHost;
    $('#online-result-wait').hidden = isHost;
    this.host.show('result');
  }

  /** Called every animation frame while active. Returns the state to draw, if any. */
  frame(dt: number, input: InputState): GameState | null {
    const m = this.match;
    if (!m) return null;
    m.advance(dt, input);
    return m.current;
  }

  private leave(): void {
    this.net?.close();
    this.net = null;
    this.match = null;
    this.room = null;
    this.active = false;
    $('#net-status').hidden = true;
    history.replaceState(null, '', roomUrl(null, false));
    this.host.show(null);
  }

  private async logout(): Promise<void> {
    try {
      await this.lobby?.logout();
    } catch {
      // the session may already be gone; the panel is refreshed below either way
    }
    this.user = null;
    this.panel.setUser(null, this.lobby?.loginUrl(roomUrl(null, true)) ?? null);
    this.panel.show('login');
  }

  testInfo(): OnlineTestInfo {
    return {
      code: this.room?.code ?? null,
      you: this.you,
      phase: this.room?.phase ?? null,
      status: this.status,
      fighterId: this.match?.fighterId ?? null,
      players: this.room?.players.length ?? 0,
      mode: this.room?.mode ?? null,
      stage: this.match?.current?.stage ?? null,
      friendlyFire: this.match?.current?.friendlyFire ?? null,
    };
  }

  dropForTest(): void {
    this.net?.dropForTest();
  }
}

/** The page URL with the online entry encoded: `?room=CODE`, `?online=1`, or neither. Test params are kept. */
function roomUrl(code: string | null, online = false): string {
  const url = new URL(location.href);
  url.searchParams.delete('room');
  url.searchParams.delete('online');
  if (code) url.searchParams.set('room', code);
  else if (online) url.searchParams.set('online', '1');
  url.hash = '';
  return url.toString();
}
