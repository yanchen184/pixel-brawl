import { NO_INPUT, type InputKey, type InputState } from '../logic';

/** Stick travel, as a fraction of its radius, needed before a direction counts as pressed. */
const DIR_THRESHOLD = 0.4;
/** 必 button: milliseconds with the special keys released, then held, so each one registers as a fresh press. */
const SPECIAL_RELEASE_MS = 50;
const SPECIAL_HOLD_MS = 120;
const SPECIAL_KEYS: readonly InputKey[] = ['defend', 'up', 'down', 'left', 'right', 'attack'];

type SpecialDir = 'left' | 'right' | 'up' | 'down';

/** Direction the 必 button plays: a sideways stick wins, then a downward stick, otherwise up. */
export function specialDir(stick: { readonly x: number; readonly y: number }): SpecialDir {
  if (stick.x < -DIR_THRESHOLD) return 'left';
  if (stick.x > DIR_THRESHOLD) return 'right';
  return stick.y > DIR_THRESHOLD ? 'down' : 'up';
}

interface SpecialMacro {
  readonly dir: SpecialDir;
  readonly start: number;
}

/**
 * Virtual joystick plus 攻 / 跳 / 防 buttons for touch screens.
 * The DOM is in index.html; this class only reads pointer events.
 */
export class TouchControls {
  private stick = { x: 0, y: 0 };
  private stickPointer: number | null = null;
  private readonly buttons = new Map<InputKey, Set<number>>();
  private macro: SpecialMacro | null = null;

  constructor(
    private readonly base: HTMLElement,
    private readonly knob: HTMLElement,
    buttonEls: readonly HTMLElement[],
    private readonly now: () => number,
  ) {
    base.addEventListener('pointerdown', (e) => this.onStickDown(e));
    base.addEventListener('pointermove', (e) => this.onStickMove(e));
    base.addEventListener('pointerup', (e) => this.onStickUp(e));
    base.addEventListener('pointercancel', (e) => this.onStickUp(e));
    for (const el of buttonEls) this.bindButton(el);
  }

  private onStickDown(e: PointerEvent): void {
    e.preventDefault();
    this.base.setPointerCapture(e.pointerId);
    this.stickPointer = e.pointerId;
    this.onStickMove(e);
  }

  private onStickMove(e: PointerEvent): void {
    if (e.pointerId !== this.stickPointer) return;
    const r = this.base.getBoundingClientRect();
    const radius = r.width / 2;
    let dx = (e.clientX - (r.left + radius)) / radius;
    let dy = (e.clientY - (r.top + radius)) / radius;
    const len = Math.hypot(dx, dy);
    if (len > 1) {
      dx /= len;
      dy /= len;
    }
    this.stick = { x: dx, y: dy };
    this.knob.style.transform = `translate(${dx * radius * 0.55}px, ${dy * radius * 0.55}px)`;
  }

  private onStickUp(e: PointerEvent): void {
    if (e.pointerId !== this.stickPointer) return;
    this.stickPointer = null;
    this.stick = { x: 0, y: 0 };
    this.knob.style.transform = '';
  }

  /**
   * 必 plays defend → direction → attack for the player: stick left/right gives the forward special
   * toward that side, down gives the down special, neutral or up gives the up special.
   */
  private bindSpecial(el: HTMLElement): void {
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.macro = { dir: specialDir(this.stick), start: this.now() };
      el.classList.add('is-down');
    });
    const up = (): void => el.classList.remove('is-down');
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }

  private bindButton(el: HTMLElement): void {
    if (el.dataset.special) {
      this.bindSpecial(el);
      return;
    }
    const key = el.dataset.key as InputKey | undefined;
    if (!key) return;
    const pointers = new Set<number>();
    this.buttons.set(key, pointers);
    const release = (e: PointerEvent): void => {
      pointers.delete(e.pointerId);
      if (pointers.size === 0) el.classList.remove('is-down');
    };
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      pointers.add(e.pointerId);
      el.classList.add('is-down');
    });
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
  }

  read(): InputState {
    const out: Record<InputKey, boolean> = { ...NO_INPUT };
    out.left = this.stick.x < -DIR_THRESHOLD;
    out.right = this.stick.x > DIR_THRESHOLD;
    out.up = this.stick.y < -DIR_THRESHOLD;
    out.down = this.stick.y > DIR_THRESHOLD;
    for (const [key, pointers] of this.buttons) if (pointers.size > 0) out[key] = true;
    return this.applyMacro(out);
  }

  private applyMacro(out: Record<InputKey, boolean>): InputState {
    if (!this.macro) return out;
    const elapsed = this.now() - this.macro.start;
    if (elapsed >= SPECIAL_RELEASE_MS + SPECIAL_HOLD_MS) {
      this.macro = null;
      return out;
    }
    const held = elapsed >= SPECIAL_RELEASE_MS;
    for (const k of SPECIAL_KEYS) out[k] = false;
    if (held) {
      out.defend = true;
      out[this.macro.dir] = true;
      out.attack = true;
    }
    return out;
  }
}
