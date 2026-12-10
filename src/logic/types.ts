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

export type CharId = 'bram' | 'suzu';
export type Team = 0 | 1;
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
  | 'ko';

export type SpecialId = 'wave' | 'rise';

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
  hitIds: number[];
  aiLevel: AiLevel;
  ai: AiMemory;
}

export type ItemKind = 'rock' | 'crate';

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
}

export type ProjectileKind = 'shock' | 'disc';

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
  | { type: 'over'; winner: Team | -1 };

export interface FighterSetup {
  readonly charId: CharId;
  readonly team: Team;
  readonly control: Control;
  readonly name?: string;
  /** AI difficulty, `normal` when omitted. */
  readonly level?: AiLevel;
}

export interface GameSetup {
  readonly seed: number;
  readonly fighters: readonly FighterSetup[];
}

export interface GameState {
  tick: number;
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
