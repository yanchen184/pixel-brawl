import type { StageId } from '../types';

/** Stage data: floor layout, moving platform and timed hazards. */

/** Floor-level platform that shuttles across a gap: its left edge moves between `x0` and `x1 - width`. */
export interface FerryDef {
  readonly x0: number;
  readonly x1: number;
  readonly width: number;
  /** Ticks for one round trip, split into dwell left, move right, dwell right, move left. */
  readonly period: number;
}

/** A floor zone that warns for `warn` ticks, then burns for `active` ticks, once every `period` ticks. */
export interface HazardDef {
  readonly x0: number;
  readonly x1: number;
  readonly period: number;
  readonly offset: number;
  readonly warn: number;
  readonly active: number;
  readonly damage: number;
  /** Fighters higher than this above the floor are not touched. */
  readonly height: number;
}

export interface StageDef {
  readonly id: StageId;
  readonly name: string;
  readonly desc: string;
  /** Solid floor spans [x0, x1]. Outside them fighters fall. */
  readonly floor: readonly (readonly [number, number])[];
  /** Items bounce off the stage edges. Without walls they fly off. Fighters always stay inside STAGE_MARGIN. */
  readonly walls: boolean;
  readonly ferry: FerryDef | null;
  readonly hazards: readonly HazardDef[];
}

const vent = (x0: number, offset: number): HazardDef => ({ x0, x1: x0 + 60, period: 360, offset, warn: 70, active: 36, damage: 40, height: 24 });

export const STAGES: Readonly<Record<StageId, StageDef>> = {
  pier: {
    id: 'pier',
    name: '夕陽碼頭',
    desc: '平坦的木棧道，兩側有圍欄，純粹拚拳腳',
    floor: [[0, 960]],
    walls: true,
    ferry: null,
    hazards: [],
  },
  cliff: {
    id: 'cliff',
    name: '斷崖吊台',
    desc: '兩端是懸崖、中間斷開，只有來回擺渡的吊台能過；掉下去扣血再重來',
    floor: [
      [40, 400],
      [560, 920],
    ],
    walls: false,
    ferry: { x0: 400, x1: 560, width: 80, period: 400 },
    hazards: [],
  },
  foundry: {
    id: 'foundry',
    name: '鑄鐵工廠',
    desc: '地上三個蒸氣孔輪流噴發，亮紅燈時快閃開',
    floor: [[0, 960]],
    walls: true,
    ferry: null,
    hazards: [vent(170, 0), vent(450, 120), vent(730, 240)],
  },
};

export const STAGE_IDS: readonly StageId[] = ['pier', 'cliff', 'foundry'];

/** Ring-out: a fighter below this height has fallen off the stage. */
export const RINGOUT_Y = -90;
export const RINGOUT_DAMAGE = 60;
export const RESPAWN_HEIGHT = 110;
export const RESPAWN_INVULN = 90;
