import { mkdirSync, writeFileSync } from 'node:fs';
import { bellmanPolicy, expectimaxPolicy, randomPolicy, playMatch, mulberry32 } from '@checkers5d/core';
import type { Policy } from '@checkers5d/core';

const args = Object.fromEntries(process.argv.slice(2).map(a => {
  const [k, v] = a.replace(/^--/, '').split('=');
  return [k, v ?? 'true'];
}));
const num = (k: string, d: number) => (args[k] !== undefined ? Number(args[k]) : d);

const seed = num('seed', 42), matches = num('matches', 16);
const depth = num('depth', 2), tau = num('tau', 1), maxPlies = num('maxplies', 120);
const seeds = Array.from({ length: matches }, (_, i) => seed * 1000 + i);

// парный дизайн: на каждый seed обе партии разными цветами
function score(mine: Policy, opp: Policy): number {
  let s = 0, n = 0;
  for (const sd of seeds) {
    for (const asWhite of [true, false]) {
      const m = asWhite
        ? playMatch(mine, opp, mulberry32(sd), maxPlies)
        : playMatch(opp, mine, mulberry32(sd), maxPlies);
      const side = asWhite ? 'w' : 'b';
      s += m.result === side ? 1 : m.result === 'draw' ? 0.5 : 0;
      n++;
    }
  }
  return s / n;
}

const engines: [string, Policy][] = [
  ['minimax', bellmanPolicy(depth)],
  ['expectimax-uniform', expectimaxPolicy(depth, undefined, 'uniform')],
  [`expectimax-softmax-tau${tau}`, expectimaxPolicy(depth, undefined, 'softmax', tau)],
];
const opponents: [string, Policy][] = [
  ['random', randomPolicy],
  [`minimax-${depth}`, bellmanPolicy(depth)],
];

const rows = engines.map(([name, pol]) => {
  const cells = opponents.map(([oname, op]) => [oname, score(pol, op)] as const);
  console.log(`${name}: ` + cells.map(([o, v]) => `vs ${o} = ${v.toFixed(3)}`).join(', '));
  return { engine: name, scores: Object.fromEntries(cells) };
});

mkdirSync('data', { recursive: true });
const file = `data/compare-s${seed}-d${depth}-m${matches}.json`;
writeFileSync(file, JSON.stringify({ seed, depth, tau, matches, maxPlies, rows }, null, 2));
console.log('журнал:', file);