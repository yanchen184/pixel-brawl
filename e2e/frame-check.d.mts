export interface FramingSample {
  readonly tick: number;
  readonly phase: string;
  readonly zoom: number;
  readonly spread: number;
  readonly outside: readonly number[];
  readonly fighters: readonly { readonly id: number; readonly x: number; readonly inside: boolean }[];
}

export function checkFraming(margin: number): FramingSample | null;
