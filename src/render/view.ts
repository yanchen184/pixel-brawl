import { STAGE_WIDTH } from '../logic';

/** Logical view size in world pixels. */
export const VIEW_W = 480;
export const VIEW_H = 270;
/** Canvas pixels per logical pixel; fighter sprites carry detail at this resolution. */
export const RES = 2;
/** Screen y of the back edge of the floor (z = 0). A point is drawn at FLOOR_TOP + z − y. */
export const FLOOR_TOP = 168;

export const screenY = (z: number, y: number): number => FLOOR_TOP + z - y;

export const MAX_CAM_X = STAGE_WIDTH - VIEW_W;
