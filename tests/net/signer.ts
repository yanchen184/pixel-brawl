import { randomUUID } from 'node:crypto';
import type { PublicJwk } from '../../worker/ticket';

const b64url = (bytes: Uint8Array): string => Buffer.from(bytes).toString('base64url');
const enc = (o: unknown): string => b64url(new TextEncoder().encode(JSON.stringify(o)));

export interface TestSigner {
  readonly jwk: PublicJwk;
  sign(claims: Record<string, unknown>, header?: Record<string, unknown>): Promise<string>;
}

/** ES256 key pair that signs tickets shaped like the lobby's. */
export async function createSigner(kid = 'test-key'): Promise<TestSigner> {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const jwk = { ...(await crypto.subtle.exportKey('jwk', pair.publicKey)), kid } as PublicJwk;
  return {
    jwk,
    async sign(claims, header = {}) {
      const signed = `${enc({ alg: 'ES256', typ: 'JWT', kid, ...header })}.${enc(claims)}`;
      const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, pair.privateKey, new TextEncoder().encode(signed));
      return `${signed}.${b64url(new Uint8Array(sig))}`;
    },
  };
}

export const lobbyClaims = (now: number, overrides: Record<string, unknown> = {}): Record<string, unknown> => ({
  iss: 'https://lobby.test',
  sub: randomUUID(),
  aud: 'pixel-brawl',
  jti: randomUUID(),
  name: '測試玩家',
  email: 'player@example.test',
  iat: now,
  exp: now + 300,
  ...overrides,
});
