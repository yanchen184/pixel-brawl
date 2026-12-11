import { describe, expect, it } from 'vitest';
import { STAGE_MARGIN, STAGE_WIDTH, createGame, step, type FighterSetup, type GameState } from '../src/logic';
import {
  HUD_CLEAR,
  ZOOM_MAX,
  easeCamera,
  frameFighters,
  inPlay,
  safeBox,
  type CameraView,
} from '../src/render/camera';
import { VIEW_H, VIEW_W } from '../src/render/view';
import { duel, place } from './helpers';

const EPS = 1e-6;

/** Fails with the offending numbers when the camera does not show every fighter in play. */
function expectFramed(s: GameState, cam: CameraView): void {
  const box = safeBox(inPlay(s));
  if (!box) return;
  const w = VIEW_W / cam.zoom;
  const h = VIEW_H / cam.zoom;
  const view = { left: cam.x, right: cam.x + w, top: cam.y + h * HUD_CLEAR, bottom: cam.y + h };
  const ok =
    box.left >= view.left - EPS &&
    box.right <= view.right + EPS &&
    box.top >= view.top - EPS &&
    box.bottom <= view.bottom + EPS;
  expect(ok, `tick ${s.tick}: box ${JSON.stringify(box)} view ${JSON.stringify(view)}`).toBe(true);
}

function match(fighters: readonly FighterSetup[]): GameState {
  return createGame({ seed: 3, stage: 'pier', fighters });
}

const twoVsTwo = (control: FighterSetup['control']): GameState =>
  match([
    { charId: 'bram', team: 0, control },
    { charId: 'suzu', team: 0, control },
    { charId: 'bram', team: 1, control },
    { charId: 'suzu', team: 1, control },
  ]);

const survival = (control: FighterSetup['control']): GameState =>
  match([0, 1, 2, 3].map((team) => ({ charId: team % 2 ? 'suzu' : 'bram', team, control }) as FighterSetup));

/** Moves fighters to the given (x, z) spots; positions past the playfield edge are the worst case. */
function spread(s: GameState, spots: readonly (readonly [number, number])[]): GameState {
  return spots.reduce((acc, [x, z], id) => place(acc, id, x, z), s);
}

const LEFT = STAGE_MARGIN;
const RIGHT = STAGE_WIDTH - STAGE_MARGIN;

describe('camera framing', () => {
  it('2v2: four fighters split to both stage ends are all on screen', () => {
    const s = spread(twoVsTwo('human'), [
      [LEFT, 0],
      [LEFT, 70],
      [RIGHT, 0],
      [RIGHT, 70],
    ]);
    expectFramed(s, frameFighters(s).view);
  });

  it('survival: enemies on both ends, front and back, are all on screen', () => {
    const s = spread(survival('human'), [
      [LEFT, 70],
      [STAGE_WIDTH / 2, 0],
      [RIGHT, 35],
      [RIGHT - 40, 0],
    ]);
    expectFramed(s, frameFighters(s).view);
  });

  it('a camera eased from a 1v1 close-up still shows fighters that suddenly spread out', () => {
    const close = place(place(twoVsTwo('human'), 0, 300, 30), 1, 330, 30);
    const together = spread(close, [
      [300, 30],
      [330, 30],
      [360, 30],
      [390, 30],
    ]);
    const closeUp = frameFighters(together).view;
    const apart = spread(together, [
      [LEFT, 0],
      [LEFT + 10, 70],
      [RIGHT, 0],
      [RIGHT - 10, 70],
    ]);
    let cam = closeUp;
    for (let i = 0; i < 120; i += 1) {
      cam = easeCamera(cam, frameFighters(apart));
      expectFramed(apart, cam);
    }
  });

  it('every frame of simulated 2v2 and survival matches keeps all fighters on screen', () => {
    for (const start of [twoVsTwo('ai'), survival('ai')]) {
      let s = start;
      let cam: CameraView | null = null;
      for (let i = 0; i < 3600 && s.phase === 'fight'; i += 1) {
        s = step(s, {});
        cam = easeCamera(cam, frameFighters(s));
        expectFramed(s, cam);
      }
    }
  });

  it('1v1 close-up keeps the maximum zoom', () => {
    const s = place(place(duel(), 0, 450, 30), 1, 490, 30);
    expect(frameFighters(s).view.zoom).toBe(ZOOM_MAX);
  });
});
