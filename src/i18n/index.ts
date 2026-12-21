import { CHARACTERS, STAGES, type CharId, type SpecialId, type StageId } from '../logic';
import { EN_CHARACTERS, EN_STAGES } from './en';

export type Lang = 'zh' | 'en';

let current: Lang = 'zh';

export function setLang(lang: Lang): void {
  current = lang;
}

export function lang(): Lang {
  return current;
}

/** Picks the string for the current language. */
export function L(zh: string, en: string): string {
  return current === 'en' ? en : zh;
}

/** Full display name, e.g. `岩拳 布拉姆` / `Rockfist Bram`. */
export function charName(id: CharId): string {
  return current === 'en' ? EN_CHARACTERS[id].name : CHARACTERS[id].name;
}

export function charStyle(id: CharId): string {
  return current === 'en' ? EN_CHARACTERS[id].style : CHARACTERS[id].style;
}

export function charTitle(id: CharId): string {
  return current === 'en' ? EN_CHARACTERS[id].title : CHARACTERS[id].title;
}

export function specialLabel(id: CharId, sid: SpecialId): string {
  return current === 'en' ? EN_CHARACTERS[id].specials[sid][0] : CHARACTERS[id].specials[sid].label;
}

export function specialDesc(id: CharId, sid: SpecialId): string {
  return current === 'en' ? EN_CHARACTERS[id].specials[sid][1] : CHARACTERS[id].specials[sid].desc;
}

export function stageName(id: StageId): string {
  return current === 'en' ? EN_STAGES[id][0] : STAGES[id].name;
}

export function stageDesc(id: StageId): string {
  return current === 'en' ? EN_STAGES[id][1] : STAGES[id].desc;
}

/** Swaps every `[data-en]` element's text (and `[data-en-alt]` alt, `[data-en-label]` aria-label) to English. */
export function applyStaticText(root: ParentNode): void {
  if (current !== 'en') return;
  root.querySelectorAll<HTMLElement>('[data-en]').forEach((el) => {
    el.textContent = el.dataset.en ?? '';
  });
  root.querySelectorAll<HTMLElement>('[data-en-html]').forEach((el) => {
    el.innerHTML = el.dataset.enHtml ?? '';
  });
  root.querySelectorAll<HTMLElement>('[data-en-alt]').forEach((el) => {
    el.setAttribute('alt', el.dataset.enAlt ?? '');
  });
  root.querySelectorAll<HTMLElement>('[data-en-label]').forEach((el) => {
    el.setAttribute('aria-label', el.dataset.enLabel ?? '');
  });
}
