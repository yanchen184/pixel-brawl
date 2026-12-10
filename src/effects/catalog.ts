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
export type EffectName = 'hit' | 'hitStrong' | 'guard' | 'itemHit' | 'knockdown' | 'pickup' | 'spawn' | 'waveShock' | 'waveDisc' | 'waveEnd';

export interface EffectDef {
  readonly mod: FxModule;
  readonly options?: Readonly<Record<string, unknown>>;
  /** Skipped entirely under prefers-reduced-motion. */
  readonly heavy?: boolean;
}

const EARTH = ['#1d120a', '#4a2c14', '#80501f', '#b8792e', '#e8a94a', '#ffd88a', '#fff4d6'];
const WIND = ['#05201c', '#0d4a42', '#1b8070', '#36b8a0', '#7ae6c8', '#c8fff0', '#ffffff'];

export const EFFECTS: Readonly<Record<EffectName, EffectDef>> = {
  hit: { mod: hitSpark as unknown as FxModule, options: { height: 0 } },
  hitStrong: { mod: critHit as unknown as FxModule, options: { height: 0 }, heavy: true },
  guard: { mod: parry as unknown as FxModule, options: { height: 0 } },
  itemHit: { mod: bluntHit as unknown as FxModule, options: { height: 0 } },
  knockdown: { mod: heavyLanding as unknown as FxModule, heavy: true },
  pickup: { mod: collectBurst as unknown as FxModule },
  spawn: { mod: poof as unknown as FxModule },
  waveShock: { mod: plasmaShot as unknown as FxModule, options: { palette: EARTH } },
  waveDisc: { mod: energyDisc as unknown as FxModule, options: { palette: WIND } },
  waveEnd: { mod: hitSpark as unknown as FxModule, options: { height: 0, palette: WIND } },
};
