/** Simulation runs at a fixed 60 ticks per second. Distances are stage pixels, speeds are pixels per tick. */
export const TICK_RATE = 60;

export const STAGE_WIDTH = 960;
/** Fighters stay this far inside both stage edges, so the camera can always show them whole. */
export const STAGE_MARGIN = 22;
/** Depth band: z = 0 is the back of the floor, z = DEPTH is the front edge. */
export const DEPTH = 70;

export const GRAVITY = 0.25;
export const JUMP_VELOCITY = 4.4;
export const RUN_TAP_WINDOW = 14;

export const MAX_MP = 100;
export const MP_REGEN = 0.1;

/** A key sequence (defend → direction → attack) must fit inside this many ticks. */
export const SEQUENCE_WINDOW = 26;
export const PRESS_HISTORY = 8;

export const HIT_DEPTH = 11;
export const BODY_HEIGHT = 36;

export const GUARD_DAMAGE_RATIO = 0.15;
export const GUARD_STUN = 10;

export const FALL_VY = 2.8;
export const FALL_VX = 2.4;
export const DOWN_TICKS = 44;
export const GETUP_TICKS = 18;
export const GETUP_INVULN = 30;

export const PICKUP_RANGE_X = 18;
export const PICKUP_RANGE_Z = 10;
export const PICKUP_TICKS = 8;
export const THROW_TICKS = 14;
export const THROW_SPEED = 6;
export const ITEM_GRAVITY = 0.16;
export const MAX_ITEMS = 3;
export const ITEM_SPAWN_MIN = 300;
export const ITEM_SPAWN_MAX = 540;

/** Ticks the simulation keeps running after a team is wiped out, so the last fall plays out. */
export const OVER_LINGER = 50;

/** Ground friction applied each tick to sliding fighters. */
export const FRICTION = 0.8;
/** Tick of the throw animation on which the item leaves the hand. */
export const THROW_RELEASE = 4;

/** Hit-stop: ticks attacker and target both hold still when a hit connects. */
export const HITSTOP_GUARD = 3;
export const HITSTOP_LIGHT = 4;
export const HITSTOP_ITEM = 6;
export const HITSTOP_STRONG = 7;
export const HITSTOP_SPECIAL = 8;

/** Launch strength multipliers applied to FALL_VX / FALL_VY when a hit knocks a fighter down. */
export const LAUNCH_JUGGLE = 0.75;
export const LAUNCH_STRONG = 1;
export const LAUNCH_SPECIAL = 1.25;
export const LAUNCH_KO = 1.4;
