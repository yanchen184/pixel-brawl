// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { myFighter, onlineResultText, seatLabels } from '../src/online/onlineController';
import { parseRoomInput } from '../src/online/roomPanel';
import type { RoomView, SeatView } from '../src/net/protocol';
import type { Team } from '../src/logic';

const seat = (playerId: string | null, team: Team, ai = playerId === null): SeatView => ({
  playerId,
  name: playerId ?? 'CPU',
  charId: 'bram',
  team,
  ai,
});

const view = (over: Partial<RoomView>): RoomView => ({
  code: 'ABCD123456',
  phase: 'playing',
  mode: '2v2',
  stage: 'pier',
  friendlyFire: false,
  hostId: 'a',
  players: [
    { id: 'a', name: 'Ann', charId: 'bram', team: 0, connected: true },
    { id: 'b', name: 'Bo', charId: 'suzu', team: 1, connected: true },
  ],
  seats: [seat('a', 0), seat(null, 0), seat('b', 1), seat(null, 1)],
  winner: null,
  speed: 1,
  ...over,
});

describe('online client helpers', () => {
  it('labels humans P1–P4 in seat order and the rest CPU', () => {
    expect(seatLabels(view({}).seats)).toEqual(['P1', 'CPU', 'P2', 'CPU']);
  });

  it('finds the fighter of this player, or none once the AI took it over', () => {
    expect(myFighter(view({}), 'b')).toBe(2);
    expect(myFighter(view({ seats: [seat('a', 0), seat(null, 0), seat('b', 1, true), seat(null, 1)] }), 'b')).toBeNull();
    expect(myFighter(view({}), 'zzz')).toBeNull();
  });

  it('speaks from the viewer team', () => {
    expect(onlineResultText(view({ winner: 0 }), 'a').title).toBe('勝利！');
    expect(onlineResultText(view({ winner: 0 }), 'b').title).toBe('落敗');
    expect(onlineResultText(view({ winner: -1 }), 'a').title).toBe('平手');
  });

  it('names the last fighter standing in survival', () => {
    const seats: SeatView[] = [seat('a', 0), seat('b', 1), { ...seat(null, 2), name: 'CPU 艾可' }, { ...seat(null, 3) }];
    const v = view({ mode: 'survival', seats, winner: 2 });
    expect(onlineResultText(v, 'a')).toEqual({ title: '落敗', sub: 'CPU 艾可獲勝，再來一局吧' });
  });
});

describe('room code input', () => {
  it('accepts a code with spaces or dashes and lower case', () => {
    expect(parseRoomInput(' abcd-12345 6 ')).toBe('ABCD123456');
  });

  it('accepts a pasted room link', () => {
    expect(parseRoomInput('https://brawl.yanchen.app/?room=ABCD123456')).toBe('ABCD123456');
  });

  it('rejects ambiguous letters and wrong lengths', () => {
    expect(parseRoomInput('ABCDI23456')).toBeNull();
    expect(parseRoomInput('ABCD12345')).toBeNull();
    expect(parseRoomInput('https://evil.example/')).toBeNull();
  });
});
