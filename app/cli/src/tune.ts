import { mkdirSync, writeFileSync } from 'node:fs';
import { sa, winRate, bellmanPolicy, randomPolicy, mulberry32, DEFAULT_WEIGHTS } from '@checkers5d/core';
import type { TuningProblem } from '@checkers5d/core';

const args = Object.fromEntries(process.argv.slice(2).map(a => {
  const [k, v] = a.replace(/^--/, '').split('=');
  return [k, v ?? 'true'];
}));
const num = (k: string, d: number) => (args[k] !== undefined ? Number(args[k]) : d);

const seed = num('seed', 42), steps = num('steps', 60), matches = num('matches', 8);
const depth = num('depth', 1), maxPlies = num('maxplies', 120);

const problem: TuningProblem = {
  seeds: Array.from({ length: matches }, (_, i) => seed * 1000 + i),
  opponents: [randomPolicy, bellmanPolicy(1)],
  depth, maxPlies,
};

const baseline = winRate(DEFAULT_WEIGHTS, problem);
for (const [name, opp] of [['random', randomPolicy], ['bellman-1', bellmanPolicy(1)]] as const) {
  const wr = winRate(DEFAULT_WEIGHTS, { ...problem, opponents: [opp] });
  console.log(`  vs ${name}: ${wr.toFixed(3)}`);
}
const res = sa.solve(problem, { steps }, mulberry32(seed));

mkdirSync('data', { recursive: true });
const file = `data/tune-${seed}.json`;
writeFileSync(file, JSON.stringify({
  seed, params: { steps, matches, depth, maxPlies },
  opponents: ['random', 'bellman-1'],
  baselineFitness: baseline, baselineWeights: DEFAULT_WEIGHTS,
  ...res,
}, null, 2));

console.log(`seed=${seed} steps=${steps} matches=${matches} depth=${depth}`);
console.log(`baseline winRate = ${baseline.toFixed(3)}`);
console.log(`best     winRate = ${res.bestFitness.toFixed(3)}  (${res.iterations} итераций, ${Math.round(res.timeMs)} мс)`);
console.log('best weights:', res.bestWeights);
console.log('журнал:', file);