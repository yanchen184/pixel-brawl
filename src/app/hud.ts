import { CHARACTERS, MAX_MP, type GameState } from '../logic';
import type { Team } from '../logic';
import type { RosterEntry } from './roster';
import { charName } from '../i18n';

export interface HudEntry {
  readonly seat: string;
  readonly name: string;
  readonly team: Team;
}

/** Left to right; team 1 stays at the right edge. */
const HUD_TEAM_ORDER: readonly Team[] = [0, 2, 3, 1];

const SEAT_LABEL = { p1: 'P1', p2: 'P2', cpu: 'CPU' } as const;

interface Card {
  readonly root: HTMLElement;
  readonly hp: HTMLElement;
  readonly mp: HTMLElement;
  lastHp: number;
  lastMp: number;
}

/** Health and mana bars for every fighter, grouped by team. */
export class Hud {
  private cards: Card[] = [];

  constructor(private readonly root: HTMLElement) {}

  build(roster: readonly RosterEntry[]): void {
    this.buildEntries(roster.map((r) => ({ seat: SEAT_LABEL[r.seat], name: charName(r.setup.charId), team: r.setup.team })));
  }

  /** Builds one card per fighter (index = fighter id). Names are set as text, never as markup. */
  buildEntries(entries: readonly HudEntry[]): void {
    this.root.replaceChildren();
    const teams = new Map<Team, HTMLElement>();
    for (const t of HUD_TEAM_ORDER) {
      if (t > 1 && !entries.some((e) => e.team === t)) continue;
      const el = document.createElement('div');
      el.className = `hud-team team-${t}`;
      this.root.append(el);
      teams.set(t, el);
    }
    this.cards = entries.map((e, id) => {
      const root = document.createElement('div');
      root.className = 'hud-card';
      root.dataset.testid = `hud-${id}`;
      const name = document.createElement('div');
      name.className = 'hud-name';
      const seat = document.createElement('span');
      seat.className = 'hud-seat';
      seat.textContent = e.seat;
      name.append(seat, e.name);
      const bar = (kind: string): [HTMLElement, HTMLElement] => {
        const b = document.createElement('div');
        b.className = `bar ${kind}`;
        const fill = document.createElement('i');
        b.append(fill);
        return [b, fill];
      };
      const [hpBar, hp] = bar('hp');
      const [mpBar, mp] = bar('mp');
      root.append(name, hpBar, mpBar);
      teams.get(e.team)?.append(root);
      return { root, hp, mp, lastHp: -1, lastMp: -1 };
    });
  }

  update(s: GameState): void {
    s.fighters.forEach((f, i) => {
      const card = this.cards[i];
      if (!card) return;
      const hp = Math.max(0, Math.round((f.hp / CHARACTERS[f.charId].maxHp) * 1000) / 10);
      const mp = Math.round((f.mp / MAX_MP) * 1000) / 10;
      if (hp !== card.lastHp) {
        card.hp.style.width = `${hp}%`;
        card.lastHp = hp;
        card.root.classList.toggle('is-out', f.hp <= 0);
      }
      if (mp !== card.lastMp) {
        card.mp.style.width = `${mp}%`;
        card.lastMp = mp;
      }
    });
  }
}
