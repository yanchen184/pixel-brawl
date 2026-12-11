export interface FramingSample {
  readonly tick: number;
  readonly phase: string;
  readonly zoom: number;
  readonly spread: number;
  readonly outside: readonly number[];
  readonly fighters: readonly {
    readonly id: number;
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly inside: boolean;
    readonly edges: readonly string[];
  }[];
}

export function checkFraming(margin: number): FramingSample | null;
