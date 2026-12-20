import { mkdirSync, writeFileSync } from 'node:fs';
import { bellmanPolicy, randomPolicy, expectimaxPolicy, playMatch,
         bellman5dPolicy, random5dPolicy, expectimax5dPolicy,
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
const emDepths = (args.emdepths ?? (mode === '5d' ? '1' : '2')).split(',').map(Number);

const CAPS = mode === '5d' ? { mm: 5, em: 3 } : { mm: 6, em: 4 };

if ([...depths, ...emDepths].some(d => !Number.isInteger(d) || d < 1)) {
  console.error('Глубины должны быть целыми числами >= 1');
  process.exit(1);
}
for (const d of depths) if (d > CAPS.mm)
  console.log(`ВНИМАНИЕ: минимакс глубины ${d} обрезан потолком движка ${CAPS.mm}`);
for (const d of emDepths) if (d > CAPS.em)
  console.log(`ВНИМАНИЕ: expectimax глубины ${d} обрезан потолком движка ${CAPS.em}`);

const tau = num('tau', 1);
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
  ? (args.configs ?? 'base').split(',')
  : ['classic'];

interface Side { win: number; draw: number; loss: number }
interface Stats {
  score: number; games: number; unfinished: number;
  asWhite: Side; asBlack: Side;
  plies: number; boards: number; kings: number;
  jumpsTaken: number; jumpChances: number; front: number; ms: number;
}
const side = (): Side => ({ win: 0, draw: 0, loss: 0 });
const empty = (): Stats => ({ score: 0, games: 0, unfinished: 0,
  asWhite: side(), asBlack: side(), plies: 0, boards: 0, kings: 0,
  jumpsTaken: 0, jumpChances: 0, front: 0, ms: 0 });

function tally(st: Stats, asWhite: boolean, result: string) {
  const mine = asWhite ? 'w' : 'b';
  const bucket = asWhite ? st.asWhite : st.asBlack;
  if (result === 'ongoing') { st.unfinished++; st.score += 0.5; return; }
  if (result === mine) { bucket.win++; st.score += 1; }
  else if (result === 'draw') { bucket.draw++; st.score += 0.5; }
  else bucket.loss++;
}

function duel5d(a: Policy5D, b: Policy5D, cfg: Config5D): Stats {
  const st = empty(); const t0 = performance.now();
  for (const sd of seeds) for (const asWhite of [true, false]) {
    const W = asWhite ? a : b, B = asWhite ? b : a;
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
    tally(st, asWhite, s.result);
    st.boards += s.heads.size; st.kings += mk; st.front += present(s); st.games++;
  }
  st.ms = Math.round(performance.now() - t0);
  return st;
}

function duelClassic(a: Policy, b: Policy): Stats {
  const st = empty(); const t0 = performance.now();
  for (const sd of seeds) for (const asWhite of [true, false]) {
    const W = asWhite ? a : b, B = asWhite ? b : a;
    const m = playMatch(W, B, mulberry32(sd), maxPlies);
    tally(st, asWhite, m.result);
    st.plies += m.plies; st.games++;
  }
  st.ms = Math.round(performance.now() - t0);
  return st;
}

interface Engine { name: string; c: Policy; f: Policy5D }
const engines: Engine[] = [
  { name: 'random', c: randomPolicy, f: random5dPolicy },
  ...depths.map(d => ({ name: `mm${d}`, c: bellmanPolicy(d), f: bellman5dPolicy(d) })),
  ...emDepths.flatMap(d => ([
    { name: `em-u${d}`, c: expectimaxPolicy(d, undefined, 'uniform'),
                        f: expectimax5dPolicy(d, undefined, 'uniform') },
    { name: `em-s${d}-t${tau}`, c: expectimaxPolicy(d, undefined, 'softmax', tau),
                                f: expectimax5dPolicy(d, undefined, 'softmax', tau) },
  ])),
];

const duel = (a: Engine, b: Engine, cfg: Config5D) =>
  mode === '5d' ? duel5d(a.f, b.f, cfg) : duelClassic(a.c, b.c);

const fmt = (st: Stats) =>
  `score=${(st.score / st.games).toFixed(3)} ` +
  `белыми ${st.asWhite.win}/${st.asWhite.draw}/${st.asWhite.loss} ` +
  `чёрными ${st.asBlack.win}/${st.asBlack.draw}/${st.asBlack.loss}` +
  (mode === '5d'
    ? ` boards=${(st.boards / st.games).toFixed(2)} kings=${(st.kings / st.games).toFixed(1)}` +
      ` jumps=${st.jumpsTaken}/${st.jumpChances} unfin=${(st.unfinished / st.games).toFixed(2)}`
    : '') +
  ` plies=${st.plies} ${st.ms}ms`;

console.log(`mode=${mode} seed=${seed} matches=${matches} depths=${depths} emdepths=${emDepths} tau=${tau}`);
if (mode === '5d' && emDepths.some(d => d > 2))
  console.log('ВНИМАНИЕ: expectimax в 5D без отсечений, глубина 3+ очень дорогая');

const perConfig: Record<string, Record<string, Record<string, Stats>>> = {};
const agg: Record<string, number[]> = {};
for (const e of engines) agg[e.name] = [];

for (const cname of configNames) {
  const cfg: Config5D = { ...DEFAULT_CONFIG, ...(PRESETS[cname] ?? {}) };
  console.log(`\n=== ${mode} / ${cname} ===`);
  perConfig[cname] = {};
  for (const e of engines) perConfig[cname][e.name] = {};

  for (let i = 0; i < engines.length; i++) for (let j = i + 1; j < engines.length; j++) {
    const a = engines[i], b = engines[j];
    const st = duel(a, b, cfg);
    perConfig[cname][a.name][b.name] = st;
    agg[a.name].push(st.score / st.games);
    agg[b.name].push(1 - st.score / st.games);
    console.log(`  ${a.name} vs ${b.name}: ${fmt(st)}`);
  }
}

console.log('\n=== Сводка по конфигурациям (среднее, без самоигры) ===');
const overall = engines.map(e => {
  const v = agg[e.name];
  const avg = v.reduce((x, y) => x + y, 0) / v.length;
  console.log(`  ${e.name}: ${avg.toFixed(3)}`);
  return { engine: e.name, avg };
});

// --- Общая статистика по всем партиям турнира (без самоигры) ---
const totals = { games: 0, whiteWins: 0, blackWins: 0, draws: 0, unfinished: 0,
                 plies: 0, jumpsTaken: 0, jumpChances: 0, ms: 0 };
const perEngine = engines.map(e => ({
  engine: e.name, games: 0, winWhite: 0, winBlack: 0, draw: 0,
  lossWhite: 0, lossBlack: 0, unfinished: 0,
}));
const byName = new Map(perEngine.map(t => [t.engine, t]));

for (const cname of configNames) {
  for (let i = 0; i < engines.length; i++) for (let j = i + 1; j < engines.length; j++) {
    const A = engines[i].name, B = engines[j].name;
    const st = perConfig[cname][A]?.[B];
    if (!st) continue;
    totals.games += st.games;
    totals.whiteWins += st.asWhite.win + st.asBlack.loss;
    totals.blackWins += st.asBlack.win + st.asWhite.loss;
    totals.draws += st.asWhite.draw + st.asBlack.draw;
    totals.unfinished += st.unfinished;
    totals.plies += st.plies;
    totals.jumpsTaken += st.jumpsTaken;
    totals.jumpChances += st.jumpChances;
    totals.ms += st.ms;

    const a = byName.get(A)!, b = byName.get(B)!;
    a.games += st.games; b.games += st.games;
    a.winWhite += st.asWhite.win;  a.winBlack += st.asBlack.win;
    a.lossWhite += st.asWhite.loss; a.lossBlack += st.asBlack.loss;
    a.draw += st.asWhite.draw + st.asBlack.draw; a.unfinished += st.unfinished;
    // B выигрывает белыми, когда A проиграл чёрными, и наоборот
    b.winWhite += st.asBlack.loss;  b.winBlack += st.asWhite.loss;
    b.lossWhite += st.asBlack.win;  b.lossBlack += st.asWhite.win;
    b.draw += st.asWhite.draw + st.asBlack.draw; b.unfinished += st.unfinished;
  }
}

console.log('\n=== Общая статистика турнира (без самоигры) ===');
console.log(`  партий: ${totals.games}, побед белыми: ${totals.whiteWins}, побед чёрными: ${totals.blackWins},` +
            ` ничьих: ${totals.draws}, недоигранных: ${totals.unfinished}`);
console.log(`  полуходов: ${totals.plies}, прыжков: ${totals.jumpsTaken}/${totals.jumpChances}, время: ${totals.ms} мс`);
const share = (x: number) => totals.games ? (100 * x / totals.games).toFixed(1) + '%' : '—';
console.log(`  доли: белые ${share(totals.whiteWins)}, чёрные ${share(totals.blackWins)},` +
            ` ничьи ${share(totals.draws)}, недоигранные ${share(totals.unfinished)}`);

console.log('\n=== По движкам (все конфигурации и соперники) ===');
for (const t of perEngine) {
  console.log(`  ${t.engine}: партий ${t.games}, побед белыми ${t.winWhite}, чёрными ${t.winBlack},` +
              ` ничьих ${t.draw}, поражений белыми ${t.lossWhite}, чёрными ${t.lossBlack}, недоигранных ${t.unfinished}`);
}

// Самоигра: проверка корректности, в сводку НЕ входит.
console.log('\n=== Самоигра (контроль, не входит в сводку) ===');
const selfConfig: Config5D = { ...DEFAULT_CONFIG, ...(PRESETS[configNames[0]] ?? {}) };
const selfPlay = engines.map(e => {
  const st = duel(e, e, selfConfig);
  console.log(`  ${e.name} vs себя: ${fmt(st)}`);
  return { engine: e.name, stats: st };
});

console.log('\nОбозначения: score — доля очков (победа 1, ничья 0.5);');
console.log('белыми/чёрными W/D/L — победы/ничьи/поражения при игре этим цветом;');
console.log('plies — всего полуходов; boards — среднее число таймлайнов;');
console.log('kings — среднее максимума дамок; jumps — сделано/возможностей;');
console.log('unfin — доля незавершённых (в W/D/L не входят, counted как 0.5).');
console.log('Самоигра при парном дизайне должна давать ровно 0.500 — это контроль runner.');

mkdirSync('data', { recursive: true });
const file = `data/tournament-${mode}-s${seed}-m${matches}-${depths.join('_')}-em${emDepths.join('_')}-${configNames.join('_')}.json`;
writeFileSync(file, JSON.stringify({
  mode, seed, matches, depths, emDepths, tau, maxPlies, maxTurns,
  configs: Object.fromEntries(configNames.map(n => [n, { ...DEFAULT_CONFIG, ...(PRESETS[n] ?? {}) }])),
  perConfig, overall, selfPlay, totals, perEngine,
}, null, 2));
console.log('журнал:', file);