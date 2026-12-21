export interface InputState {
  readonly up: boolean;
  readonly down: boolean;
  readonly left: boolean;
  readonly right: boolean;
  readonly attack: boolean;
  readonly jump: boolean;
  readonly defend: boolean;
}

export type InputKey = keyof InputState;

export const NO_INPUT: InputState = Object.freeze({
  up: false,
  down: false,
  left: false,
  right: false,
  attack: false,
  jump: false,
  defend: false,
});

export type CharId = 'bram' | 'suzu' | 'eko' | 'gunda' | 'tink' | 'pell';
/** Survival gives every fighter its own team, so up to four teams. */
export type Team = 0 | 1 | 2 | 3;
export type StageId = 'pier' | 'cliff' | 'foundry';
export type Control = 'human' | 'ai';
export type AiLevel = 'easy' | 'normal' | 'hard';
export type Facing = 1 | -1;

export type Action =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'airAttack'
  | 'attack'
  | 'dash'
  | 'guard'
  | 'guardStun'
  | 'hurt'
  | 'fall'
  | 'down'
  | 'getup'
  | 'cast'
  | 'rise'
  | 'pickup'
  | 'throw'
  | 'swing'
  | 'ko';

/** Specials are keyed by the direction pressed between defend and attack. */
export type SpecialId = 'forward' | 'up' | 'down';

export interface KeyPress {
  readonly key: InputKey;
  readonly tick: number;
}

export interface AiMemory {
  /** Queued inputs, one per tick. */
  plan: InputState[];
}

export interface Fighter {
  id: number;
  /** Present only when the setup locks some specials. */
  lockedSpecials?: readonly SpecialId[];
  name: string;
  charId: CharId;
  team: Team;
  control: Control;
  x: number;
  z: number;
  y: number;
  vx: number;
  vz: number;
  vy: number;
  facing: Facing;
  hp: number;
  mp: number;
  action: Action;
  actionTick: number;
  comboStep: number;
  comboQueued: boolean;
  stun: number;
  invuln: number;
  /** Hit-stop ticks left: the fighter holds still (inputs are still recorded). */
  freeze: number;
  running: boolean;
  lastTap: { dir: Facing; tick: number } | null;
  prev: InputState;
  presses: KeyPress[];
  holding: number | null;
  /** Special in progress while the action is `cast` or `rise`. */
  special: SpecialId | null;
  hitIds: number[];
  aiLevel: AiLevel;
  ai: AiMemory;
}

export type ItemKind = 'rock' | 'crate' | 'stick' | 'knife' | 'bun';

export interface Item {
  id: number;
  kind: ItemKind;
  x: number;
  z: number;
  y: number;
  vx: number;
  vy: number;
  state: 'ground' | 'held' | 'flying';
  owner: number | null;
  team: Team | null;
  /** Swings left on a weapon; 0 for other items. */
  uses: number;
}

export type ProjectileKind = 'shock' | 'disc' | 'arrow' | 'orb' | 'mouse' | 'mine' | 'petal';

export interface Projectile {
  id: number;
  kind: ProjectileKind;
  owner: number;
  team: Team;
  x: number;
  z: number;
  y: number;
  vx: number;
  ttl: number;
  damage: number;
  /** Ticks before the projectile can hit (traps arm after a delay). */
  arm: number;
}

export type GameEvent =
  | {
      type: 'hit';
      x: number;
      z: number;
      y: number;
      strong: boolean;
      special: boolean;
      damage: number;
      /** Ticks of hit-stop this hit caused. */
      stop: number;
      facing: Facing;
      target: number;
    }
  | { type: 'guard'; x: number; z: number; y: number; facing: Facing; target: number }
  | { type: 'itemHit'; x: number; z: number; y: number; target: number }
  | { type: 'land'; x: number; z: number; target: number }
  | { type: 'ko'; x: number; z: number; target: number }
  | { type: 'pickup'; x: number; z: number; y: number; target: number }
  | { type: 'cast'; x: number; z: number; y: number; special: SpecialId; fighter: number }
  | { type: 'projectile'; id: number; kind: ProjectileKind }
  | { type: 'projectileEnd'; id: number; x: number; z: number; y: number }
  | { type: 'itemSpawn'; id: number }
  | { type: 'heal'; x: number; z: number; y: number; amount: number; target: number }
  | { type: 'swing'; x: number; z: number; y: number; fighter: number }
  | { type: 'hazard'; x: number; z: number; y: number; target: number }
  | { type: 'ringout'; x: number; z: number; target: number }
  | { type: 'weaponBreak'; x: number; z: number; y: number; target: number }
  | { type: 'over'; winner: Team | -1 };

export interface FighterSetup {
  readonly charId: CharId;
  readonly team: Team;
  readonly control: Control;
  readonly name?: string;
  /** AI difficulty, `normal` when omitted. */
  readonly level?: AiLevel;
  /** Specials this fighter cannot cast yet (arcade unlocks). All usable when omitted. */
  readonly lockedSpecials?: readonly SpecialId[];
}

/**
 * Optional match rule (daily challenge):
 * `heavy` gives every hit 1.5x damage, `fullMeter` starts everyone at full MP,
 * `lastStand` starts fighter 0 at half HP.
 */
export type MatchRule = 'heavy' | 'fullMeter' | 'lastStand';

export interface GameSetup {
  readonly seed: number;
  readonly fighters: readonly FighterSetup[];
  /** `pier` when omitted. */
  readonly stage?: StageId;
  /** Teammates can hit each other. Off when omitted. */
  readonly friendlyFire?: boolean;
  readonly rule?: MatchRule;
}

export interface GameState {
  tick: number;
  stage: StageId;
  friendlyFire: boolean;
  /** Multiplies every hit's damage. 1 when omitted. */
  damageScale?: number;
  rng: number;
  phase: 'fight' | 'over';
  winner: Team | -1 | null;
  overAt: number | null;
  fighters: Fighter[];
  items: Item[];
  projectiles: Projectile[];
  nextId: number;
  itemTimer: number;
  events: GameEvent[];
}

/** Inputs for one tick, keyed by fighter id. AI fighters ignore this map. */
export type TickInputs = Readonly<Record<number, InputState>>;
