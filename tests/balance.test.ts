import { describe, expect, it } from 'vitest';
import { STAGE_IDS } from '../src/logic';
import { balanceTable } from './balance-sim';

const MIN_RATE = 0.35;
const MAX_RATE = 0.65;

describe('balance', () => {
  it('every character wins 35–65% of AI-vs-AI matches across all stages', () => {
    const rows = balanceTable(STAGE_IDS, 3);
    for (const r of rows) {
      expect.soft(r.rate, `${r.id} ${(r.rate * 100).toFixed(1)}%`).toBeGreaterThanOrEqual(MIN_RATE);
      expect.soft(r.rate, `${r.id} ${(r.rate * 100).toFixed(1)}%`).toBeLessThanOrEqual(MAX_RATE);
    }
  }, 300_000);
});
