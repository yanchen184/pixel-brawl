import { STAGE_WIDTH } from '../logic';

/** Internal canvas resolution; the canvas element is scaled up with nearest-neighbour filtering. */
export const VIEW_W = 480;
export const VIEW_H = 270;
/** Screen y of the back edge of the floor (z = 0). A point is drawn at FLOOR_TOP + z − y. */
export const FLOOR_TOP = 168;

export const screenY = (z: number, y: number): number => FLOOR_TOP + z - y;

export const MAX_CAM_X = STAGE_WIDTH - VIEW_W;
