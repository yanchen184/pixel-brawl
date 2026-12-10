import { CHARACTERS, MAX_MP, type GameState } from '../logic';
import type { RosterEntry } from './roster';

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
    this.root.replaceChildren();
    const teams = [0, 1].map((t) => {
      const el = document.createElement('div');
      el.className = `hud-team team-${t}`;
      this.root.append(el);
      return el;
    });
    this.cards = roster.map((r, id) => {
      const c = CHARACTERS[r.setup.charId];
      const root = document.createElement('div');
      root.className = 'hud-card';
      root.dataset.testid = `hud-${id}`;
      root.innerHTML = `
        <div class="hud-name"><span class="hud-seat">${SEAT_LABEL[r.seat]}</span>${c.name}</div>
        <div class="bar hp"><i></i></div>
        <div class="bar mp"><i></i></div>`;
      teams[r.setup.team]?.append(root);
      const [hp, mp] = root.querySelectorAll<HTMLElement>('.bar i');
      if (!hp || !mp) throw new Error('HUD bar markup is missing');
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
