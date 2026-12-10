const SHAKE_KEY = 'pixel-brawl.reduceShake';

let reduceShake = read();

function read(): boolean {
  try {
    return localStorage.getItem(SHAKE_KEY) === '1';
  } catch {
    return false;
  }
}

/** Player setting: weaker screen shake and lighter effects, same as prefers-reduced-motion. */
export function isShakeReduced(): boolean {
  return reduceShake;
}

export function setShakeReduced(on: boolean): void {
  reduceShake = on;
  try {
    localStorage.setItem(SHAKE_KEY, on ? '1' : '0');
  } catch {
    // Storage can be blocked (private mode); the setting then lasts for this page only.
  }
}
