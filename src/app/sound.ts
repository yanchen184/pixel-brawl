import type { GameEvent } from '../logic';

const MUTE_KEY = 'pixel-brawl.muted';
const MASTER_GAIN = 0.18;

interface Tone {
  readonly freq: number;
  /** Frequency at the end of the sound; a falling pitch reads as an impact. */
  readonly to: number;
  readonly dur: number;
  readonly wave: OscillatorType;
  readonly gain: number;
  /** Mix of white noise, 0..1, for crunchy hits. */
  readonly noise: number;
}

const TONES = {
  hit: { freq: 220, to: 90, dur: 0.08, wave: 'square', gain: 0.6, noise: 0.5 },
  strong: { freq: 160, to: 50, dur: 0.16, wave: 'square', gain: 0.9, noise: 0.8 },
  guard: { freq: 900, to: 700, dur: 0.06, wave: 'triangle', gain: 0.5, noise: 0.1 },
  cast: { freq: 300, to: 900, dur: 0.22, wave: 'sawtooth', gain: 0.5, noise: 0 },
  ko: { freq: 120, to: 30, dur: 0.5, wave: 'square', gain: 1, noise: 1 },
  pickup: { freq: 600, to: 1200, dur: 0.08, wave: 'triangle', gain: 0.4, noise: 0 },
} as const satisfies Record<string, Tone>;

function readMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

/** Short synthesized hit sounds (Web Audio, no files). Starts muted until a user gesture unlocks audio. */
export class Sound {
  private ctx: AudioContext | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private mutedFlag = readMuted();
  /** Mute requested by the host platform (ads, platform audio setting); never saved. */
  private externalMute = false;

  get muted(): boolean {
    return this.mutedFlag;
  }

  setExternalMute(on: boolean): void {
    this.externalMute = on;
    this.syncContext();
  }

  private get silenced(): boolean {
    return this.mutedFlag || this.externalMute;
  }

  /** A suspended context guarantees silence for sounds already scheduled. */
  private syncContext(): void {
    if (!this.ctx) return;
    if (this.silenced) void this.ctx.suspend();
    else void this.ctx.resume();
  }

  setMuted(on: boolean): void {
    this.mutedFlag = on;
    this.syncContext();
    try {
      localStorage.setItem(MUTE_KEY, on ? '1' : '0');
    } catch {
      // Storage can be blocked (private mode); the setting then lasts for this page only.
    }
  }

  /** Browsers only allow audio after a gesture; call from a pointer or key handler. */
  unlock(): void {
    if (this.ctx || typeof AudioContext === 'undefined') return;
    this.ctx = new AudioContext();
    const len = Math.floor(this.ctx.sampleRate * 0.5);
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuf.getChannelData(0);
    let seed = 1;
    for (let i = 0; i < len; i += 1) {
      seed = (seed * 16807) % 2147483647;
      data[i] = (seed / 2147483647) * 2 - 1;
    }
    this.syncContext();
  }

  play(events: readonly GameEvent[]): void {
    if (this.silenced || !this.ctx) return;
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    for (const e of events) {
      const tone = toneFor(e);
      if (tone) this.emit(tone);
    }
  }

  private emit(t: Tone): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.setValueAtTime(MASTER_GAIN * t.gain, now);
    out.gain.exponentialRampToValueAtTime(0.001, now + t.dur);
    out.connect(ctx.destination);
    const osc = ctx.createOscillator();
    osc.type = t.wave;
    osc.frequency.setValueAtTime(t.freq, now);
    osc.frequency.exponentialRampToValueAtTime(t.to, now + t.dur);
    osc.connect(out);
    osc.start(now);
    osc.stop(now + t.dur);
    if (t.noise > 0 && this.noiseBuf) {
      const src = ctx.createBufferSource();
      const g = ctx.createGain();
      g.gain.value = t.noise;
      src.buffer = this.noiseBuf;
      src.connect(g).connect(out);
      src.start(now);
      src.stop(now + t.dur);
    }
  }
}

function toneFor(e: GameEvent): Tone | null {
  switch (e.type) {
    case 'hit':
      return e.strong || e.special ? TONES.strong : TONES.hit;
    case 'itemHit':
      return TONES.strong;
    case 'guard':
      return TONES.guard;
    case 'cast':
      return TONES.cast;
    case 'ko':
      return TONES.ko;
    case 'pickup':
      return TONES.pickup;
    default:
      return null;
  }
}
