import { it } from 'vitest';
import { CHAR_IDS, STAGE_IDS, type AiLevel, type CharId, type StageId } from '../src/logic';
import { runMatch } from './balance-sim';

const SEEDS = Number(process.env.SEEDS ?? 4);
const LEVEL = (process.env.LEVEL ?? 'normal') as AiLevel;
const STAGES = (process.env.STAGES?.split(',') ?? STAGE_IDS) as StageId[];

it.runIf(process.env.BALANCE_REPORT)('prints the balance matrix', () => {
  const t0 = Date.now();
  const pair = new Map<string, number>();
  const wins = new Map<CharId, number>(CHAR_IDS.map((c) => [c, 0]));
  const games = new Map<CharId, number>(CHAR_IDS.map((c) => [c, 0]));
  let ticks = 0;
  let n = 0;
  let draws = 0;
  for (const stage of STAGES) for (const a of CHAR_IDS) for (const b of CHAR_IDS) {
    if (a === b) continue;
    for (let i = 0; i < SEEDS; i += 1) {
      const r = runMatch(a, b, stage, 5000 + i * 7919 + CHAR_IDS.indexOf(a) * 31 + CHAR_IDS.indexOf(b), LEVEL);
      ticks += r.ticks; n += 1;
      const wa = r.winner === 0 ? 1 : r.winner === -1 ? 0.5 : 0;
      if (r.winner === -1) draws += 1;
      wins.set(a, wins.get(a)! + wa); wins.set(b, wins.get(b)! + 1 - wa);
      games.set(a, games.get(a)! + 1); games.set(b, games.get(b)! + 1);
      pair.set(`${a}>${b}`, (pair.get(`${a}>${b}`) ?? 0) + wa);
      pair.set(`${b}>${a}`, (pair.get(`${b}>${a}`) ?? 0) + 1 - wa);
    }
  }
  const lines = [`level=${LEVEL} stages=${STAGES.join(',')} seeds=${SEEDS} matches=${n} draws=${draws} avgSec=${(ticks / n / 60).toFixed(1)} ms=${Date.now() - t0}`];
  for (const a of CHAR_IDS) {
    const row = CHAR_IDS.map((b) => (a === b ? '  -  ' : ((pair.get(`${a}>${b}`)! / (SEEDS * STAGES.length * 2)) * 100).toFixed(0).padStart(5)));
    lines.push(`${a.padEnd(6)} ${((wins.get(a)! / games.get(a)!) * 100).toFixed(1).padStart(5)}% | ${row.join(' ')}`);
  }
  console.log(lines.join('\n'));
}, 3_600_000);
