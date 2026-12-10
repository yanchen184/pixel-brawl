import { describe, expect, it } from 'vitest';
import { consumeTicketId, displayName, jwksSource, TicketError, verifyTicket, type KeySource } from '../../worker/ticket';
import { createSigner, lobbyClaims } from './signer';

const NOW = 1_800_000_000;
const issuer = 'https://lobby.test';

const setup = async () => {
  const signer = await createSigner();
  const keys: KeySource = async () => [signer.jwk];
  const verify = (t: unknown) => verifyTicket(t, { issuer, audience: 'pixel-brawl', keys, nowSeconds: () => NOW });
  return { signer, verify };
};

describe('verifyTicket', () => {
  it('accepts a lobby ticket and returns the account from the signed claims', async () => {
    const { signer, verify } = await setup();
    const claims = lobbyClaims(NOW);
    const account = await verify(await signer.sign(claims));
    expect(account).toEqual({ id: claims.sub, name: '測試玩家', jti: claims.jti, exp: NOW + 300 });
  });

  it.each([
    ['another issuer', { iss: 'https://evil.test' }],
    ['another game', { aud: 'cycling-tactics' }],
    ['an expired ticket', { exp: NOW - 31 }],
    ['a ticket from the future', { iat: NOW + 120 }],
    ['a malformed account id', { sub: '../admin' }],
    ['a missing ticket id', { jti: undefined }],
  ])('rejects %s', async (_name, overrides) => {
    const { signer, verify } = await setup();
    await expect(verify(await signer.sign(lobbyClaims(NOW, overrides)))).rejects.toBeInstanceOf(TicketError);
  });

  it('rejects a ticket signed by a different key with the same kid', async () => {
    const { verify } = await setup();
    const forger = await createSigner();
    await expect(verify(await forger.sign(lobbyClaims(NOW)))).rejects.toThrow('簽章');
  });

  it('rejects a tampered payload', async () => {
    const { signer, verify } = await setup();
    const [h, , s] = (await signer.sign(lobbyClaims(NOW))).split('.');
    const body = Buffer.from(JSON.stringify(lobbyClaims(NOW, { name: 'admin' }))).toString('base64url');
    await expect(verify(`${h}.${body}.${s}`)).rejects.toThrow('簽章');
  });

  it('rejects alg none and non-string tickets', async () => {
    const { signer, verify } = await setup();
    await expect(verify(await signer.sign(lobbyClaims(NOW), { alg: 'none' }))).rejects.toThrow('演算法');
    await expect(verify({ ticket: 'x' })).rejects.toThrow('格式');
  });
});

describe('jwksSource', () => {
  it('caches keys and limits forced refreshes', async () => {
    let calls = 0;
    let now = 0;
    const source = jwksSource(
      issuer,
      async () => {
        calls += 1;
        return new Response(JSON.stringify({ keys: [{ kid: 'k' }] }));
      },
      () => now,
    );
    await source();
    await source();
    await source(true);
    expect(calls).toBe(1);
    now = 61_000;
    await source(true);
    expect(calls).toBe(2);
  });

  it('reports a lobby outage as a ticket error', async () => {
    const source = jwksSource(issuer, async () => new Response('', { status: 503 }));
    await expect(source()).rejects.toBeInstanceOf(TicketError);
  });
});

describe('one-time ticket ids', () => {
  it('a ticket id works once, and expired ids are forgotten', () => {
    const first = consumeTicketId({}, 'a', NOW + 300, NOW);
    expect(first).toEqual({ a: NOW + 300 });
    expect(consumeTicketId(first!, 'a', NOW + 300, NOW)).toBeNull();
    const later = consumeTicketId(first!, 'b', NOW + 1000, NOW + 400);
    expect(later).toEqual({ b: NOW + 1000 });
  });
});

describe('displayName', () => {
  it('trims, limits length and falls back to a default', () => {
    expect(displayName('  阿明  ')).toBe('阿明');
    expect([...displayName('一'.repeat(40))]).toHaveLength(20);
    expect(displayName('')).toBe('大廳玩家');
    expect(displayName(42)).toBe('大廳玩家');
  });
});
