import { mkdirSync, writeFileSync } from 'node:fs';
import { bellmanPolicy, randomPolicy, playMatch,
         bellman5dPolicy, random5dPolicy, playMatch5d,
         mulberry32, DEFAULT_CONFIG } from '@checkers5d/core';
import type { Policy, Policy5D } from '@checkers5d/core';

const args = Object.fromEntries(process.argv.slice(2).map(a => {
  const [k, v] = a.replace(/^--/, '').split('=');
  return [k, v ?? 'true'];
}));
const num = (k: string, d: number) => (args[k] !== undefined ? Number(args[k]) : d);

const mode = args.mode ?? 'classic';
const depths = (args.depths ?? '1,2,3').split(',').map(Number);
const matches = num('matches', 6);
const seed = num('seed', 42);
const maxPlies = num('maxplies', 120);
const maxTurns = num('maxturns', 200);
const seeds = Array.from({ length: matches }, (_, i) => seed * 1000 + i);

if (mode === '5d' && depths.some(d => d > 3))
  console.log('ВНИМАНИЕ: 5D на глубине 4-5 может быть крайне медленная, начните с 1,2,3');

interface Engine { name: string; c: Policy; f: Policy5D }
const engines: Engine[] = [
  { name: 'random', c: randomPolicy, f: random5dPolicy },
  ...depths.map(d => ({ name: `d${d}`, c: bellmanPolicy(d), f: bellman5dPolicy(d) })),
];

// парный дизайн: на каждый seed обе партии разными цветами
function duel(a: Engine, b: Engine) {
  let score = 0, n = 0;
  const t0 = performance.now();
  for (const sd of seeds) {
    for (const asWhite of [true, false]) {
      const rng = mulberry32(sd);
      const side = asWhite ? 'w' : 'b';
      if (mode === '5d') {
        const W = asWhite ? a.f : b.f, B = asWhite ? b.f : a.f;
        const s = playMatch5d(W, B, rng, DEFAULT_CONFIG, maxTurns);
        score += s.result === side ? 1 : (s.result === 'draw' || s.result === 'ongoing') ? 0.5 : 0;
      } else {
        const W = asWhite ? a.c : b.c, B = asWhite ? b.c : a.c;
        const m = playMatch(W, B, rng, maxPlies);
        score += m.result === side ? 1 : m.result === 'draw' ? 0.5 : 0;
      }
      n++;
    }
  }
  return { score: score / n, games: n, ms: Math.round(performance.now() - t0) };
}

const table: Record<string, Record<string, number>> = {};
const times: Record<string, number> = {};
for (const e of engines) table[e.name] = {};

for (let i = 0; i < engines.length; i++) {
  for (let j = i + 1; j < engines.length; j++) {
    const a = engines[i], b = engines[j];
    const r = duel(a, b);
    table[a.name][b.name] = r.score;
    table[b.name][a.name] = 1 - r.score;
    times[`${a.name}-${b.name}`] = r.ms;
    console.log(`${a.name} vs ${b.name}: ${r.score.toFixed(3)} / ${(1 - r.score).toFixed(3)}  (${r.games} партий, ${r.ms} мс)`);
  }
}

console.log('\nИтог (среднее по соперникам):');
const overall = engines.map(e => {
  const vals = Object.values(table[e.name]);
  const avg = vals.reduce((x, y) => x + y, 0) / vals.length;
  console.log(`  ${e.name}: ${avg.toFixed(3)}`);
  return { engine: e.name, avg };
});

mkdirSync('data', { recursive: true });
const file = `data/tournament-${mode}-s${seed}-m${matches}-${depths.join('_')}.json`;
writeFileSync(file, JSON.stringify({ mode, seed, matches, depths, maxPlies, maxTurns,
                                     table, times, overall }, null, 2));
console.log('журнал:', file);