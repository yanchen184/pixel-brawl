import type { FxModule } from 'pixelfx';
import * as bluntHit from 'pixelfx/fx/impacts/blunt-hit';
import * as critHit from 'pixelfx/fx/impacts/crit-hit';
import * as heavyLanding from 'pixelfx/fx/impacts/heavy-landing';
import * as hitSpark from 'pixelfx/fx/impacts/hit-spark';
import * as parry from 'pixelfx/fx/impacts/parry';
import * as collectBurst from 'pixelfx/fx/pickups/collect-burst';
import * as energyDisc from 'pixelfx/fx/projectiles/energy-disc';
import * as plasmaShot from 'pixelfx/fx/projectiles/plasma-shot';
import * as poof from 'pixelfx/fx/spawn/poof';

/** Effect names the game asks for. Each maps to one PixelFX module plus optional option overrides. */
export type EffectName = 'hit' | 'hitStrong' | 'hitSpecial' | 'guard' | 'itemHit' | 'knockdown' | 'pickup' | 'spawn' | 'waveShock' | 'waveDisc' | 'waveEnd';

export interface EffectDef {
  readonly mod: FxModule;
  readonly options?: Readonly<Record<string, unknown>>;
  /** Swapped for `fallback` (or skipped when it has none) under reduced motion. */
  readonly heavy?: boolean;
  readonly fallback?: EffectName;
}

/** Ramps (dark to light) taken from public/art/palette.json so effects match the Codex art. */
const SPARK = ['#130413', '#4d1d28', '#974c30', '#d05f43', '#df8643', '#f7ac5d', '#f7c389', '#f5dac5'];
const CRIT = ['#130413', '#4d1d28', '#7f3039', '#ac2d45', '#d05f43', '#f7ac5d', '#f7c389', '#f5dac5'];
const GUARD = ['#0c0316', '#362e5c', '#4d477d', '#5a79a6', '#2fafa3', '#a0cb91', '#f5dac5'];
const DUST = ['#1a1220', '#332633', '#4c3331', '#79657c', '#a08aa0', '#aea784', '#f5dac5'];
const EARTH = ['#322514', '#4c3331', '#764a3d', '#a4825f', '#df8643', '#f7c389', '#f5dac5'];
const ARCANE = ['#0c0316', '#311036', '#4c3869', '#6a516e', '#a08aa0', '#e28e7d', '#f6b790', '#f5dac5'];
const WIND = ['#1a3726', '#284d51', '#29645c', '#268999', '#2fafa3', '#2bddc6', '#a0cb91', '#f5dac5'];
const STARS = ['#f7ac5d', '#f7c389', '#f5dac5'];

/** Every colour any effect uses; tests check these all come from the art palette. */
export const EFFECT_COLORS: readonly string[] = [...new Set([...SPARK, ...CRIT, ...GUARD, ...DUST, ...EARTH, ...ARCANE, ...WIND, ...STARS])];

export const EFFECTS: Readonly<Record<EffectName, EffectDef>> = {
  hit: { mod: hitSpark as unknown as FxModule, options: { height: 0, palette: SPARK } },
  hitStrong: { mod: critHit as unknown as FxModule, options: { height: 0, palette: CRIT }, heavy: true, fallback: 'hit' },
  hitSpecial: { mod: critHit as unknown as FxModule, options: { height: 0, palette: ARCANE }, heavy: true, fallback: 'hit' },
  guard: { mod: parry as unknown as FxModule, options: { height: 0, palette: GUARD } },
  itemHit: { mod: bluntHit as unknown as FxModule, options: { height: 0, palette: DUST, warm: '#f7c389', dust: '#a08aa0', clod: '#764a3d' } },
  knockdown: { mod: heavyLanding as unknown as FxModule, options: { palette: DUST, stone: '#4c3869' }, heavy: true },
  pickup: { mod: collectBurst as unknown as FxModule, options: { palette: EARTH } },
  spawn: { mod: poof as unknown as FxModule, options: { palette: DUST, stars: STARS } },
  waveShock: { mod: plasmaShot as unknown as FxModule, options: { palette: EARTH } },
  waveDisc: { mod: energyDisc as unknown as FxModule, options: { palette: WIND } },
  waveEnd: { mod: hitSpark as unknown as FxModule, options: { height: 0, palette: WIND } },
};
