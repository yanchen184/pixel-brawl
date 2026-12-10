/**
 * Joint positions for the procedural fighter, in sprite-frame pixels (32×40, feet at y = 38, facing right).
 * "F" limbs are on the near side (drawn over the torso), "B" limbs on the far side.
 */
export interface Pose {
  readonly head: readonly [number, number];
  readonly neck: readonly [number, number];
  readonly hip: readonly [number, number];
  readonly elbowF: readonly [number, number];
  readonly handF: readonly [number, number];
  readonly elbowB: readonly [number, number];
  readonly handB: readonly [number, number];
  readonly kneeF: readonly [number, number];
  readonly footF: readonly [number, number];
  readonly kneeB: readonly [number, number];
  readonly footB: readonly [number, number];
}

type Pt = readonly [number, number];

const STAND: Pose = {
  head: [16, 9],
  neck: [16, 15],
  hip: [16, 26],
  elbowF: [19, 21],
  handF: [22, 23],
  elbowB: [13, 21],
  handB: [15, 23],
  kneeF: [18, 32],
  footF: [19, 38],
  kneeB: [14, 32],
  footB: [13, 38],
};

const shift = (p: Pt, dx: number, dy: number): Pt => [p[0] + dx, p[1] + dy];

/** A pose built from the standing pose with some joints replaced. */
const pose = (o: Partial<Pose>): Pose => ({ ...STAND, ...o });

/** Moves the upper body (head, neck, arms) by (dx, dy). */
function upper(p: Pose, dx: number, dy: number): Pose {
  return {
    ...p,
    head: shift(p.head, dx, dy),
    neck: shift(p.neck, dx, dy),
    elbowF: shift(p.elbowF, dx, dy),
    handF: shift(p.handF, dx, dy),
    elbowB: shift(p.elbowB, dx, dy),
    handB: shift(p.handB, dx, dy),
  };
}

const IDLE = [STAND, upper(pose({ hip: [16, 27] }), 0, 1)];

const WALK = [
  pose({ kneeF: [20, 32], footF: [22, 38], kneeB: [13, 32], footB: [10, 38], elbowF: [18, 21], handF: [20, 25] }),
  pose({ kneeF: [17, 31], footF: [17, 38], kneeB: [15, 31], footB: [15, 37] }),
  pose({ kneeF: [14, 32], footF: [11, 38], kneeB: [19, 32], footB: [21, 38], elbowB: [15, 21], handB: [18, 24] }),
  pose({ kneeF: [16, 31], footF: [15, 37], kneeB: [16, 31], footB: [17, 38] }),
];

const RUN = WALK.map((p, i) =>
  upper(
    {
      ...p,
      kneeF: shift(p.kneeF, i % 2 === 0 ? 2 : 0, -1),
      kneeB: shift(p.kneeB, i % 2 === 0 ? -1 : 0, -1),
      elbowF: [20, 19],
      handF: [23, 22],
      elbowB: [12, 20],
      handB: [10, 23],
    },
    2,
    1,
  ),
);

const PUNCH_A = [
  upper(pose({ elbowF: [18, 20], handF: [17, 22] }), -1, 0),
  upper(pose({ elbowF: [22, 18], handF: [28, 18], kneeF: [20, 32], footF: [22, 38] }), 2, 0),
  pose({ elbowF: [20, 20], handF: [23, 21] }),
];

const PUNCH_B = [
  upper(pose({ elbowB: [12, 20], handB: [12, 22] }), -1, 0),
  upper(pose({ elbowB: [21, 17], handB: [28, 17], elbowF: [17, 21], handF: [16, 24], kneeF: [20, 32], footF: [22, 38] }), 3, 0),
  pose({ elbowB: [18, 20], handB: [21, 21] }),
];

const KICK = [
  upper(pose({ kneeF: [19, 29], footF: [19, 34] }), -1, 0),
  upper(pose({ kneeF: [23, 26], footF: [30, 25], kneeB: [14, 32], footB: [12, 38] }), -3, 0),
  pose({ kneeF: [20, 30], footF: [22, 36] }),
];

const JUMP = [pose({ kneeF: [20, 29], footF: [18, 34], kneeB: [13, 30], footB: [11, 35], elbowF: [20, 18], handF: [22, 14], elbowB: [12, 18], handB: [10, 15] })];

const AIR_KICK = [pose({ kneeF: [22, 28], footF: [29, 31], kneeB: [14, 30], footB: [12, 34], elbowF: [19, 19], handF: [21, 17], elbowB: [12, 19], handB: [10, 17] })];

const DASH = [upper(pose({ elbowF: [23, 19], handF: [26, 22], elbowB: [20, 19], handB: [23, 21], kneeF: [21, 32], footF: [24, 38], kneeB: [12, 33], footB: [8, 38] }), 4, 2)];

const GUARD = [pose({ elbowF: [20, 19], handF: [19, 13], elbowB: [18, 20], handB: [18, 14], kneeF: [19, 32], footF: [20, 38] })];

const HURT = [
  upper(pose({ elbowF: [15, 19], handF: [12, 17], elbowB: [11, 20], handB: [8, 18] }), -3, 1),
  upper(pose({ elbowF: [16, 20], handF: [14, 19], elbowB: [12, 21], handB: [10, 20] }), -2, 1),
];

const FALL = [
  pose({
    head: [6, 22],
    neck: [10, 24],
    hip: [19, 28],
    elbowF: [9, 18],
    handF: [6, 14],
    elbowB: [12, 19],
    handB: [10, 15],
    kneeF: [24, 24],
    footF: [28, 20],
    kneeB: [23, 28],
    footB: [28, 27],
  }),
];

const DOWN = [
  pose({
    head: [5, 34],
    neck: [9, 35],
    hip: [19, 36],
    elbowF: [12, 32],
    handF: [14, 34],
    elbowB: [8, 37],
    handB: [12, 38],
    kneeF: [24, 33],
    footF: [29, 37],
    kneeB: [24, 36],
    footB: [30, 38],
  }),
];

const GETUP = [
  pose({ head: [16, 20], neck: [16, 25], hip: [15, 33], elbowF: [19, 29], handF: [21, 35], elbowB: [13, 29], handB: [12, 35], kneeF: [20, 33], footF: [20, 38], kneeB: [12, 36], footB: [10, 38] }),
];

const CAST = [
  upper(pose({ elbowF: [14, 20], handF: [12, 24], elbowB: [12, 20], handB: [10, 24] }), -2, 1),
  upper(pose({ elbowF: [22, 18], handF: [28, 19], elbowB: [21, 19], handB: [27, 21], kneeF: [21, 32], footF: [23, 38] }), 2, 0),
];

const RISE = [pose({ elbowF: [21, 12], handF: [22, 4], elbowB: [12, 19], handB: [11, 22], kneeF: [20, 29], footF: [19, 35], kneeB: [14, 33], footB: [13, 38] })];

const PICKUP = [pose({ head: [19, 17], neck: [18, 22], hip: [15, 30], elbowF: [22, 28], handF: [24, 35], elbowB: [19, 28], handB: [21, 35], kneeF: [20, 33], kneeB: [12, 34] })];

const THROW = [
  upper(pose({ elbowF: [14, 12], handF: [11, 8], elbowB: [12, 14], handB: [10, 10] }), -2, 0),
  upper(pose({ elbowF: [22, 16], handF: [28, 15], elbowB: [21, 18], handB: [26, 18], kneeF: [21, 32], footF: [23, 38] }), 3, 0),
];

const HOLD = [pose({ elbowF: [19, 12], handF: [18, 6], elbowB: [13, 12], handB: [14, 6] })];

export interface AnimDef {
  readonly frames: readonly Pose[];
  readonly fps: number;
}

/** Every animation row in the sprite sheet, in row order. */
export const ANIMS = {
  idle: { frames: IDLE, fps: 2 },
  walk: { frames: WALK, fps: 8 },
  run: { frames: RUN, fps: 12 },
  punchA: { frames: PUNCH_A, fps: 0 },
  punchB: { frames: PUNCH_B, fps: 0 },
  kick: { frames: KICK, fps: 0 },
  jump: { frames: JUMP, fps: 0 },
  airKick: { frames: AIR_KICK, fps: 0 },
  dash: { frames: DASH, fps: 0 },
  guard: { frames: GUARD, fps: 0 },
  hurt: { frames: HURT, fps: 10 },
  fall: { frames: FALL, fps: 0 },
  down: { frames: DOWN, fps: 0 },
  getup: { frames: GETUP, fps: 0 },
  cast: { frames: CAST, fps: 0 },
  rise: { frames: RISE, fps: 0 },
  pickup: { frames: PICKUP, fps: 0 },
  throw: { frames: THROW, fps: 0 },
  hold: { frames: HOLD, fps: 0 },
} as const satisfies Record<string, AnimDef>;

export type AnimName = keyof typeof ANIMS;
