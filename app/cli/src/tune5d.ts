import { mkdirSync, writeFileSync } from 'node:fs';
import { sa5d, winRate5d, bellman5dPolicy, random5dPolicy, mulberry32,
         DEFAULT_CONFIG, DEFAULT_5D_WEIGHTS } from '@checkers5d/core';
import type { Tuning5DProblem, Config5D, Policy5D } from '@checkers5d/core';

const args = Object.fromEntries(process.argv.slice(2).map(a => {
  const [k, v] = a.replace(/^--/, '').split('=');
  return [k, v ?? 'true'];
}));
const num = (k: string, d: number) => (args[k] !== undefined ? Number(args[k]) : d);

const seed = num('seed', 42), steps = num('steps', 40), matches = num('matches', 4);
const depth = num('depth', 2), maxTurns = num('maxturns', 200);
const oppMode = args.opponent ?? 'mirror';

const config: Config5D = {
  ...DEFAULT_CONFIG,
  branching: { mode: (args.branching as 'charges' | 'imbalance') ?? DEFAULT_CONFIG.branching.mode,
               limit: num('limit', DEFAULT_CONFIG.branching.limit) },
  timeCapture: (args.timecapture as 'A' | 'B') ?? DEFAULT_CONFIG.timeCapture,
  hopCapture: args.hopcapture === 'true',
};

const opponents: [string, Policy5D][] =
  oppMode === 'random' ? [['random5d', random5dPolicy]]
  : oppMode === 'both' ? [['random5d', random5dPolicy], [`bellman5d-${depth}`, bellman5dPolicy(depth)]]
  : [[`bellman5d-${depth}`, bellman5dPolicy(depth)]];

const seeds = Array.from({ length: matches }, (_, i) => seed * 1000 + i);
const problem: Tuning5DProblem = {
  seeds, opponents: opponents.map(o => o[1]), depth, maxTurns, config,
};

console.log(`seed=${seed} steps=${steps} matches=${matches} depth=${depth} opp=${oppMode} maxturns=${maxTurns}`);
for (const [name, pol] of opponents) {
  const r = winRate5d(DEFAULT_5D_WEIGHTS, { ...problem, opponents: [pol] });
  console.log(`  vs ${name}: ${r.score.toFixed(3)} (незавершённых ${r.unfinished.toFixed(2)})`);
}

const baseline = winRate5d(DEFAULT_5D_WEIGHTS, problem);
const res = sa5d.solve(problem, { steps }, mulberry32(seed));

const holdout: Tuning5DProblem = { ...problem, seeds: seeds.map(s => s + 999983) };
const hb = winRate5d(DEFAULT_5D_WEIGHTS, holdout);
const hbest = winRate5d(res.bestWeights, holdout);

mkdirSync('data', { recursive: true });
const file = `data/tune5d-s${seed}-d${depth}-m${matches}-${oppMode}.json`;
writeFileSync(file, JSON.stringify({
  seed, params: { steps, matches, depth, maxTurns, oppMode }, config,
  opponents: opponents.map(o => o[0]),
  baselineFitness: baseline.score, baselineUnfinished: baseline.unfinished,
  baselineWeights: DEFAULT_5D_WEIGHTS,
  holdout: { baseline: hb.score, best: hbest.score },
  ...res,
}, null, 2));

console.log(`baseline = ${baseline.score.toFixed(3)}  (незавершённых ${baseline.unfinished.toFixed(2)})`);
console.log(`best     = ${res.bestFitness.toFixed(3)}  (${res.iterations} итераций, ${Math.round(res.timeMs)} мс)`);
console.log(`holdout: ${hb.score.toFixed(3)} -> ${hbest.score.toFixed(3)}`);
console.log('best weights:', res.bestWeights);
console.log('журнал:', file);