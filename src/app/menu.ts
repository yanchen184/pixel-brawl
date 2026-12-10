import { CHARACTERS, CHAR_IDS, SPECIAL_IDS, type AiLevel, type CharId, type SpecialId } from '../logic';

const SPECIAL_KEY_LABEL: Readonly<Record<SpecialId, string>> = { forward: '前', up: '上', down: '下' };
import type { Mode, P2Slot } from './roster';
import { isShakeReduced, setShakeReduced } from './settings';

export interface MenuChoice {
  readonly mode: Mode;
  readonly p1Char: CharId;
  readonly p2Char: CharId;
  readonly p2: P2Slot;
  readonly level: AiLevel;
}

const $ = <T extends HTMLElement>(root: ParentNode, sel: string): T => {
  const el = root.querySelector<T>(sel);
  if (!el) throw new Error(`Missing element: ${sel}`);
  return el;
};

/** Marks one radio button in a segmented control as checked. */
function check(group: HTMLElement, btn: HTMLElement): void {
  for (const b of group.querySelectorAll('[role="radio"]')) b.setAttribute('aria-checked', String(b === btn));
}

function fillCharPicker(group: HTMLElement, who: string): void {
  group.replaceChildren(
    ...CHAR_IDS.map((id, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.dataset.char = id;
      b.dataset.testid = `${who}-char-${id}`;
      b.setAttribute('aria-checked', String(i === (who === 'p1' ? 0 : 1)));
      b.textContent = CHARACTERS[id].name;
      return b;
    }),
  );
}

/** Reads and updates the main menu's segmented controls. */
export class Menu {
  private choice: MenuChoice = { mode: '1v1', p1Char: 'bram', p2Char: 'suzu', p2: 'off', level: 'normal' };

  constructor(private readonly root: HTMLElement) {
    fillCharPicker($(root, '[data-pick="p1"]'), 'p1');
    fillCharPicker($(root, '[data-pick="p2"]'), 'p2');
    check($(root, '[data-testid="shake"]'), $(root, `[data-shake="${isShakeReduced() ? 'reduced' : 'full'}"]`));
    root.addEventListener('click', (e) => this.onClick(e));
  }

  private onClick(e: Event): void {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('[role="radio"]');
    const group = btn?.parentElement;
    if (!btn || !group) return;
    check(group, btn);
    const d = btn.dataset;
    if (d.mode) this.choice = { ...this.choice, mode: d.mode as Mode };
    if (d.p2) this.choice = { ...this.choice, p2: d.p2 as P2Slot };
    if (d.shake) setShakeReduced(d.shake === 'reduced');
    if (d.level) this.choice = { ...this.choice, level: d.level as AiLevel };
    if (d.char && group.dataset.pick === 'p1') this.choice = { ...this.choice, p1Char: d.char as CharId };
    if (d.char && group.dataset.pick === 'p2') this.choice = { ...this.choice, p2Char: d.char as CharId };
    this.syncVisibility();
  }

  private syncVisibility(): void {
    const mateBtn = $(this.root, '[data-p2="teammate"]');
    mateBtn.toggleAttribute('disabled', this.choice.mode === '1v1');
    if (this.choice.mode === '1v1' && this.choice.p2 === 'teammate') {
      this.choice = { ...this.choice, p2: 'off' };
      check($(this.root, '[data-testid="p2-slot"]'), $(this.root, '[data-p2="off"]'));
    }
    $(this.root, '#p2-char-field').hidden = this.choice.p2 === 'off';
    renderSpecialHint($(this.root, '#special-hint'), this.choice.p1Char);
  }

  /** Selects a mode programmatically (used by URL parameters). */
  setMode(mode: Mode): void {
    $<HTMLElement>(this.root, `[data-mode="${mode}"]`).click();
  }

  get value(): MenuChoice {
    return this.choice;
  }

  refresh(): void {
    this.syncVisibility();
  }
}

/** Input text for a character's two specials, shared by the menu hint and the move list. */
export function specialInputs(id: CharId): readonly (readonly [string, string])[] {
  const c = CHARACTERS[id];
  return SPECIAL_IDS.map((sid) => [c.specials[sid].label, `防 → ${SPECIAL_KEY_LABEL[sid]} → 攻（MP ${c.specials[sid].cost}）`] as const);
}

/** Shows the picked character's specials under the character picker. */
function renderSpecialHint(el: HTMLElement, id: CharId): void {
  el.replaceChildren(
    ...specialInputs(id).map(([name, how]) => {
      const span = document.createElement('span');
      const b = document.createElement('b');
      b.textContent = name;
      span.append(b, ` ${how}`);
      return span;
    }),
  );
}

/** Fills the move list from the character data. */
export function renderMoveList(list: HTMLElement): void {
  const common = [
    ['跑步', '左或右連按兩下'],
    ['三連擊', '連按攻擊'],
    ['衝撞', '跑步中按攻擊'],
    ['撿起／丟出', '站在道具旁按攻擊撿起，再按攻擊丟出'],
  ];
  const specials = CHAR_IDS.flatMap((id) => specialInputs(id).map(([name, how]) => [`${CHARACTERS[id].name}・${name}`, how]));
  list.replaceChildren(
    ...[...common, ...specials].map(([name, how]) => {
      const li = document.createElement('li');
      li.innerHTML = `<b>${name}</b><span>${how}</span>`;
      return li;
    }),
  );
}
