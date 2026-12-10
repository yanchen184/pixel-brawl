import { NO_INPUT, type InputKey, type InputState } from '../logic';

type KeyMap = Readonly<Record<string, InputKey>>;

/** Player 1: WASD to move, J attack, K jump, L defend. */
export const P1_KEYS: KeyMap = {
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right',
  KeyJ: 'attack',
  KeyK: 'jump',
  KeyL: 'defend',
};

/** Player 2: arrow keys to move, 1 / Numpad1 attack, 2 / Numpad2 jump, 3 / Numpad3 defend. */
export const P2_KEYS: KeyMap = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  Digit1: 'attack',
  Numpad1: 'attack',
  Digit2: 'jump',
  Numpad2: 'jump',
  Digit3: 'defend',
  Numpad3: 'defend',
};

/** Tracks held keys and turns them into per-player input states. */
export class Keyboard {
  private readonly held = new Set<string>();

  constructor(target: Window) {
    target.addEventListener('keydown', (e) => {
      if (!(e.code in P1_KEYS) && !(e.code in P2_KEYS)) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      e.preventDefault();
      this.held.add(e.code);
    });
    target.addEventListener('keyup', (e) => this.held.delete(e.code));
    target.addEventListener('blur', () => this.held.clear());
  }

  read(map: KeyMap): InputState {
    const out: Record<InputKey, boolean> = { ...NO_INPUT };
    for (const code of this.held) {
      const key = map[code];
      if (key) out[key] = true;
    }
    return out;
  }
}
