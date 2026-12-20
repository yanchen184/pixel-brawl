import { randomRoomCode, ROOM_CODE_PATTERN } from '../src/net/protocol';
import { RELAY_GAME_ID } from '../src/net/relay';
import { redeemTicket } from './auth';
import { speedOf, type Env } from './env';
import type { RelayDO } from './relay-do';
import type { RoomDO } from './room-do';
import { GAME_ID, TicketError } from './ticket';

export { RelayDO } from './relay-do';
export { RoomDO } from './room-do';
export { TicketLedger } from './ledger';

const MAX_BODY_BYTES = 8192;

const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

async function readTicket(request: Request): Promise<unknown> {
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) throw new TicketError('請求太大');
  try {
    return (JSON.parse(text) as { ticket?: unknown }).ticket;
  } catch {
    throw new TicketError('請求格式錯誤');
  }
}

async function createRoom(request: Request, env: Env): Promise<Response> {
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return json(415, { error: '請用 JSON' });
  try {
    const account = await redeemTicket(env, await readTicket(request));
    const code = randomRoomCode();
    await env.ROOMS.get(env.ROOMS.idFromName(code)).init(code, account.id);
    return json(201, { code });
  } catch (error) {
    if (error instanceof TicketError) return json(401, { error: error.message });
    throw error;
  }
}

async function createRelayRoom(request: Request, env: Env): Promise<Response> {
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return json(415, { error: '請用 JSON' });
  try {
    await redeemTicket(env, await readTicket(request), RELAY_GAME_ID);
    const code = randomRoomCode();
    await env.RELAYS.get(env.RELAYS.idFromName(code)).init(code);
    return json(201, { code });
  } catch (error) {
    if (error instanceof TicketError) return json(401, { error: error.message });
    throw error;
  }
}

function socketRoute(request: Request, code: string, ns: DurableObjectNamespace<RoomDO> | DurableObjectNamespace<RelayDO>): Promise<Response> | Response {
  if (!ROOM_CODE_PATTERN.test(code)) return json(404, { error: '找不到這個房間' });
  if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket') return json(426, { error: '需要 WebSocket' });
  return ns.get(ns.idFromName(code)).fetch(request);
}

async function handleApi(request: Request, env: Env, url: URL): Promise<Response> {
  if (url.pathname === '/api/config' && request.method === 'GET') {
    return json(200, { lobbyOrigin: env.LOBBY_ORIGIN, gameId: GAME_ID, speed: speedOf(env) });
  }
  if (url.pathname === '/api/relay/config' && request.method === 'GET') {
    return json(200, { lobbyOrigin: env.LOBBY_ORIGIN, gameId: RELAY_GAME_ID });
  }
  if (url.pathname === '/api/rooms' && request.method === 'POST') return createRoom(request, env);
  if (url.pathname === '/api/relay/rooms' && request.method === 'POST') return createRelayRoom(request, env);
  const ws = /^\/api\/rooms\/([^/]+)\/ws$/.exec(url.pathname);
  if (ws && request.method === 'GET') return socketRoute(request, ws[1] ?? '', env.ROOMS);
  const relayWs = /^\/api\/relay\/rooms\/([^/]+)\/ws$/.exec(url.pathname);
  if (relayWs && request.method === 'GET') return socketRoute(request, relayWs[1] ?? '', env.RELAYS);
  return json(404, { error: '找不到這個 API' });
}

export default {
  async fetch(request, env, _ctx): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) return handleApi(request, env, url);
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
