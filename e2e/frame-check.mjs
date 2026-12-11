// Shared by e2e/camera.spec.ts and e2e/prod-camera.mjs: checks that every fighter in play is on screen.

/**
 * Runs in the page. For each living fighter that is not falling off the stage, the box from its feet shadow up to
 * the top of its name label must sit inside the canvas with `margin` CSS pixels to spare, and below the HUD cards.
 * Returns null when no match is running.
 */
export function checkFraming(margin) {
  const VIEW_W = 480;
  const FLOOR_TOP = 168;
  const HALF_W = 16;
  const LABEL_TOP = 46;
  const SHADOW = 3;
  const hook = window.__brawl;
  const s = hook?.state();
  const cam = hook?.camera();
  if (!s || !cam) return null;
  const rect = document.querySelector('#screen').getBoundingClientRect();
  const k = (rect.width / VIEW_W) * cam.zoom;
  const hudBottom = Math.max(rect.top, ...[...document.querySelectorAll('.hud-card')].map((el) => el.getBoundingClientRect().bottom));
  const fighters = s.fighters
    .filter((f) => f.hp > 0 && f.y >= 0)
    .map((f) => {
      const box = {
        left: rect.left + (f.x - HALF_W - cam.x) * k,
        right: rect.left + (f.x + HALF_W - cam.x) * k,
        top: rect.top + (FLOOR_TOP + f.z - f.y - LABEL_TOP - cam.y) * k,
        bottom: rect.top + (FLOOR_TOP + f.z + SHADOW - cam.y) * k,
      };
      const edges = [
        box.left < rect.left + margin && 'left',
        box.right > rect.right - margin && 'right',
        box.top < hudBottom && 'top',
        box.bottom > rect.bottom - margin && 'bottom',
      ].filter(Boolean);
      return { id: f.id, x: Math.round(f.x), y: Math.round(f.y), z: Math.round(f.z), inside: edges.length === 0, edges };
    });
  const xs = fighters.map((f) => f.x);
  return {
    tick: s.tick,
    phase: s.phase,
    zoom: Math.round(cam.zoom * 1000) / 1000,
    spread: xs.length ? Math.max(...xs) - Math.min(...xs) : 0,
    outside: fighters.filter((f) => !f.inside).map((f) => f.id),
    fighters,
  };
}
