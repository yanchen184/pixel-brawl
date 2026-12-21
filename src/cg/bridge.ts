/** Typed access to window.CGBridge (crazygames/shared/cg-bridge.js). Calls are no-ops when the bridge is absent. */

export interface AdHooks {
  readonly onPause?: () => void;
  readonly onResume?: (shown: boolean) => void;
}

export interface CGBridgeApi {
  init(): Promise<void>;
  readonly available: boolean;
  readonly lang: 'en' | 'zh';
  readonly adActive: boolean;
  readonly deviceType: 'desktop' | 'mobile' | 'tablet';
  onMuteChange(fn: (muted: boolean) => void): () => void;
  loadingStart(): void;
  loadingStop(): void;
  gameplayStart(): void;
  gameplayStop(): void;
  happytime(): void;
  midgame(hooks?: AdHooks): Promise<boolean>;
  rewarded(hooks?: AdHooks): Promise<boolean>;
  readonly storage: {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
  };
}

declare global {
  interface Window {
    CGBridge?: CGBridgeApi;
  }
}

const memory = new Map<string, string>();

const fallback: CGBridgeApi = {
  init: async () => undefined,
  available: false,
  lang: 'en',
  adActive: false,
  deviceType: 'desktop',
  onMuteChange: () => () => undefined,
  loadingStart: () => undefined,
  loadingStop: () => undefined,
  gameplayStart: () => undefined,
  gameplayStop: () => undefined,
  happytime: () => undefined,
  midgame: async () => false,
  rewarded: async () => false,
  storage: { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => void memory.set(k, v) },
};

export function cg(): CGBridgeApi {
  return window.CGBridge ?? fallback;
}
