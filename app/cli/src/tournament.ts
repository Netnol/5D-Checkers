import { mkdirSync, writeFileSync } from 'node:fs';
import { bellmanPolicy, randomPolicy, playMatch,
         bellman5dPolicy, random5dPolicy,
         startMatch, applySubMove, playableSubMoves, present, popcount,
         DEFAULT_CONFIG, mulberry32 } from '@checkers5d/core';
import type { Config5D, Policy, Policy5D } from '@checkers5d/core';

const args = Object.fromEntries(process.argv.slice(2).map(a => {
  const [k, v] = a.replace(/^--/, '').split('=');
  return [k, v ?? 'true'];
}));
const num = (k: string, d: number) => (args[k] !== undefined ? Number(args[k]) : d);

const mode = args.mode ?? 'classic';
const depths = (args.depths ?? '1,2,3').split(',').map(Number);
const matches = num('matches', 4);
const seed = num('seed', 42);
const maxPlies = num('maxplies', 120);
const maxTurns = num('maxturns', 200);
const seeds = Array.from({ length: matches }, (_, i) => seed * 1000 + i);

const PRESETS: Record<string, Partial<Config5D>> = {
  'base': {},
  'capture-past': { timeCapture: 'A' },
  'capture-hop': { hopCapture: true },
  'capture-both': { timeCapture: 'A', hopCapture: true },
  'no-hop': { lHop: false },
  'no-rescue': { rescue: false },
  'no-window': { rescueWindow: false },
  'imbalance': { branching: { mode: 'imbalance', limit: 1 } },
};
const configNames = mode === '5d'
  ? (args.configs ?? 'base,capture-past,capture-hop,capture-both').split(',')
  : ['classic'];

interface Stats {
  score: number; games: number; win: number; draw: number; loss: number;
  unfinished: number; plies: number; boards: number; kings: number;
  jumpsTaken: number; jumpChances: number; front: number; ms: number;
}
const empty = (): Stats => ({ score: 0, games: 0, win: 0, draw: 0, loss: 0, unfinished: 0,
  plies: 0, boards: 0, kings: 0, jumpsTaken: 0, jumpChances: 0, front: 0, ms: 0 });

function duel5d(a: Policy5D, b: Policy5D, cfg: Config5D): Stats {
  const st = empty(); const t0 = performance.now();
  for (const sd of seeds) for (const asWhite of [true, false]) {
    const W = asWhite ? a : b, B = asWhite ? b : a, side = asWhite ? 'w' : 'b';
    const rng = mulberry32(sd);
    let s = startMatch(cfg), turns = 0, mk = 0;
    while (s.result === 'ongoing' && turns < maxTurns) {
      const me = s.turn, pol = me === 'w' ? W : B;
      let guard = 0;
      while (s.result === 'ongoing' && s.turn === me && guard++ < 200) {
        if (playableSubMoves(s).some(m => m.kind === 'timeJump')) st.jumpChances++;
        const mv = pol(s, rng); if (!mv) break;
        if (mv.kind === 'timeJump') st.jumpsTaken++;
        s = applySubMove(s, mv); st.plies++;
        let k = 0; for (const h of s.heads.values()) k += popcount(h.board.k);
        if (k > mk) mk = k;
      }
      turns++;
    }
    if (s.result === 'ongoing') { st.unfinished++; st.score += 0.5; }
    else {
      st.score += s.result === side ? 1 : s.result === 'draw' ? 0.5 : 0;
      if (s.result === side) st.win++; else if (s.result === 'draw') st.draw++; else st.loss++;
    }
    st.boards += s.heads.size; st.kings += mk; st.front += present(s); st.games++;
  }
  st.ms = Math.round(performance.now() - t0);
  return st;
}

function duelClassic(a: Policy, b: Policy): Stats {
  const st = empty(); const t0 = performance.now();
  for (const sd of seeds) for (const asWhite of [true, false]) {
    const W = asWhite ? a : b, B = asWhite ? b : a, side = asWhite ? 'w' : 'b';
    const m = playMatch(W, B, mulberry32(sd), maxPlies);
    st.score += m.result === side ? 1 : m.result === 'draw' ? 0.5 : 0;
    if (m.result === side) st.win++; else if (m.result === 'draw') st.draw++; else st.loss++;
    st.plies += m.plies; st.games++;
  }
  st.ms = Math.round(performance.now() - t0);
  return st;
}

const engines = [
  { name: 'random', c: randomPolicy, f: random5dPolicy },
  ...depths.map(d => ({ name: `d${d}`, c: bellmanPolicy(d), f: bellman5dPolicy(d) })),
];

const perConfig: Record<string, Record<string, Record<string, Stats>>> = {};
const agg: Record<string, Record<string, number[]>> = {};
for (const e of engines) agg[e.name] = {};

for (const cname of configNames) {
  const cfg: Config5D = { ...DEFAULT_CONFIG, ...(PRESETS[cname] ?? {}) };
  console.log(`\n=== ${mode} / ${cname} ===`);
  if (mode === '5d') console.log(`  branching=${cfg.branching.mode}${cfg.branching.limit} capturePast=${cfg.timeCapture} captureHop=${cfg.hopCapture} hop=${cfg.lHop} rescue=${cfg.rescue} window=${cfg.rescueWindow}`);
  perConfig[cname] = {};
  for (const e of engines) perConfig[cname][e.name] = {};

  for (let i = 0; i < engines.length; i++) for (let j = i + 1; j < engines.length; j++) {
    const a = engines[i], b = engines[j];
    const s = mode === '5d' ? duel5d(a.f, b.f, cfg) : duelClassic(a.c, b.c);
    perConfig[cname][a.name][b.name] = s;
    (agg[a.name][b.name] ??= []).push(s.score / s.games);
    (agg[b.name][a.name] ??= []).push(1 - s.score / s.games);
    const extra = mode === '5d'
      ? ` boards=${(s.boards / s.games).toFixed(2)} kings=${(s.kings / s.games).toFixed(1)} jumps=${s.jumpsTaken}/${s.jumpChances} unfin=${(s.unfinished / s.games).toFixed(2)}`
      : '';
    console.log(`  ${a.name} vs ${b.name}: ${(s.score / s.games).toFixed(3)} [${s.win}/${s.draw}/${s.loss}] plies=${s.plies}${extra} ${s.ms}ms`);
  }
}

console.log('\n=== Сводка по всем конфигурациям (среднее) ===');
const overall = engines.map(e => {
  const vals = Object.values(agg[e.name]).flat();
  const avg = vals.reduce((x, y) => x + y, 0) / vals.length;
  console.log(`  ${e.name}: ${avg.toFixed(3)}`);
  return { engine: e.name, avg };
});

console.log('\nОбозначения: score — доля очков (победа 1, ничья 0.5); [W/D/L] — победы/ничьи/поражения;');
console.log('plies — всего полуходов; boards — среднее число таймлайнов; kings — среднее максимума дамок;');
console.log('jumps — сделано прыжков / позиций, где прыжок был легален; unfin — доля незавершённых партий.');

mkdirSync('data', { recursive: true });
const file = `data/tournament-${mode}-s${seed}-m${matches}-${depths.join('_')}-${configNames.join('_')}.json`;
writeFileSync(file, JSON.stringify({ mode, seed, matches, depths, maxPlies, maxTurns,
  configs: Object.fromEntries(configNames.map(n => [n, { ...DEFAULT_CONFIG, ...(PRESETS[n] ?? {}) }])),
  perConfig, overall }, null, 2));
console.log('журнал:', file);