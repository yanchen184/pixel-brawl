import { NO_INPUT, type InputKey, type InputState } from '../logic';

/** Stick travel, as a fraction of its radius, needed before a direction counts as pressed. */
const DIR_THRESHOLD = 0.4;

/**
 * Virtual joystick plus 攻 / 跳 / 防 buttons for touch screens.
 * The DOM is in index.html; this class only reads pointer events.
 */
export class TouchControls {
  private stick = { x: 0, y: 0 };
  private stickPointer: number | null = null;
  private readonly buttons = new Map<InputKey, Set<number>>();

  constructor(
    private readonly base: HTMLElement,
    private readonly knob: HTMLElement,
    buttonEls: readonly HTMLElement[],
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

  private bindButton(el: HTMLElement): void {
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
    return out;
  }
}
