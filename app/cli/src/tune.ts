import { mkdirSync, writeFileSync } from 'node:fs';
import { sa, winRate, bellmanPolicy, randomPolicy, mulberry32, DEFAULT_WEIGHTS } from '@checkers5d/core';
import type { TuningProblem, Policy } from '@checkers5d/core';

const args = Object.fromEntries(process.argv.slice(2).map(a => {
  const [k, v] = a.replace(/^--/, '').split('=');
  return [k, v ?? 'true'];
}));
const num = (k: string, d: number) => (args[k] !== undefined ? Number(args[k]) : d);

const seed = num('seed', 42);
const steps = num('steps', 60);
const matches = num('matches', 8);
const depth = num('depth', 1);
const maxPlies = num('maxplies', 120);
const oppDepth = num('oppdepth', 1);              // ← глубина эталона
const oppMode = args.opponent ?? 'both';          // ← random | bellman | both

const opponents: { name: string; policy: Policy }[] =
  oppMode === 'random'  ? [{ name: 'random', policy: randomPolicy }]
  : oppMode === 'bellman' ? [{ name: `bellman-${oppDepth}`, policy: bellmanPolicy(oppDepth) }]
  : [{ name: 'random', policy: randomPolicy },
     { name: `bellman-${oppDepth}`, policy: bellmanPolicy(oppDepth) }];

const seeds = Array.from({ length: matches }, (_, i) => seed * 1000 + i);
const problem: TuningProblem = { seeds, opponents: opponents.map(o => o.policy), depth, maxPlies };

console.log(`seed=${seed} steps=${steps} matches=${matches} depth=${depth} opp=${oppMode}`);
for (const o of opponents) {
  console.log(`  vs ${o.name}: ${winRate(DEFAULT_WEIGHTS, { ...problem, opponents: [o.policy] }).toFixed(3)}`);
}

const baseline = winRate(DEFAULT_WEIGHTS, problem);
const res = sa.solve(problem, { steps }, mulberry32(seed));

// Независимая выборка seed: не подогнались ли под обучающие партии?
const holdout: TuningProblem = { ...problem, seeds: seeds.map(s => s + 999983) };
const holdoutBaseline = winRate(DEFAULT_WEIGHTS, holdout);
const holdoutBest = winRate(res.bestWeights, holdout);

mkdirSync('data', { recursive: true });
const file = `data/tune-s${seed}-d${depth}-o${oppMode}${oppMode !== 'random' ? oppDepth : ''}-m${matches}.json`;
writeFileSync(file, JSON.stringify({
  seed,
  params: { steps, matches, depth, maxPlies, oppDepth, oppMode },
  opponents: opponents.map(o => o.name),
  baselineFitness: baseline, baselineWeights: DEFAULT_WEIGHTS,
  holdout: { baseline: holdoutBaseline, best: holdoutBest },
  ...res,
}, null, 2));

console.log(`baseline winRate = ${baseline.toFixed(3)}`);
console.log(`best     winRate = ${res.bestFitness.toFixed(3)}  (${res.iterations} итераций, ${Math.round(res.timeMs)} мс)`);
console.log(`holdout: ${holdoutBaseline.toFixed(3)} → ${holdoutBest.toFixed(3)}`);
console.log('best weights:', res.bestWeights);
console.log('журнал:', file);