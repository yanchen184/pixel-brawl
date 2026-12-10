declare module 'pixelfx' {
  export interface FxFrame {
    w: number;
    h: number;
    ox: number;
    oy: number;
    color: Uint32Array;
    light: Uint32Array;
  }
  export interface FxModule {
    meta: { name: string; size: [number, number]; origin: [number, number]; duration: number; loop: boolean };
  }
  export interface FxOptions {
    x?: number;
    y?: number;
    flip?: boolean;
    angle?: number;
    seed?: number;
    palette?: readonly string[];
    light?: number;
    [key: string]: unknown;
  }
  export interface FxInstance {
    readonly t: number;
    readonly options: FxOptions;
    update(dt: number): void;
    draw(frame: FxFrame, layer?: 'back' | 'front'): void;
    stop(): void;
    done(): boolean;
  }
  export function createFrame(w: number, h: number, ox?: number, oy?: number): FxFrame;
  export function clearFrame(frame: FxFrame): FxFrame;
  export function createFx(mod: FxModule, options?: FxOptions): FxInstance;
  export function composite(frame: FxFrame, out: Uint8ClampedArray, bg?: number | Uint32Array | null, lightK?: number): Uint8ClampedArray;
}

declare module 'pixelfx/fx/*' {
  import type { FxModule } from 'pixelfx';
  export const meta: FxModule['meta'];
  export function create(options: unknown): unknown;
}
