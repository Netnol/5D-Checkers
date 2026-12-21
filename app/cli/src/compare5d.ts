import { mkdirSync, writeFileSync } from 'node:fs';
import { startMatch, createMatch, applySubMove, playableSubMoves, present,
         popcount, DEFAULT_CONFIG, mulberry32,
         bellman5dPolicy, random5dPolicy, 
         expectimax5dPolicy} from '@checkers5d/core';
import type { Config5D, Policy5D, MatchSetup } from '@checkers5d/core';

const args = Object.fromEntries(process.argv.slice(2).map(a => {
  const [k, v] = a.replace(/^--/, '').split('=');
  return [k, v ?? 'true'];
}));
const num = (k: string, d: number) => (args[k] !== undefined ? Number(args[k]) : d);

const seed = num('seed', 42);
const matches = num('matches', 6);
const maxTurns = num('maxturns', 400);
const depths = (args.depths ?? '1,2,3').split(',').map(Number);
const oppDepth = num('oppdepth', 2);

const config: Config5D = {
  ...DEFAULT_CONFIG,
  branching: {
    mode: (args.branching as 'charges' | 'imbalance') ?? DEFAULT_CONFIG.branching.mode,
    limit: num('limit', DEFAULT_CONFIG.branching.limit),
  },
  timeCapture: (args.timecapture as 'A' | 'B') ?? DEFAULT_CONFIG.timeCapture,
  maxTimelines: num('maxtimelines', DEFAULT_CONFIG.maxTimelines),
};

// Сценарий с дамками: дамка была на a1 в прошлом, сейчас на e5.
// Клетка e5 в прошлом пуста -> прыжок назад доступен, обязательного боя нет.
const kingsScenario: MatchSetup = {
  history: [
    [{ x: 0, y: 0, color: 'w', king: true },
     { x: 2, y: 2, color: 'w', king: false },
     { x: 4, y: 2, color: 'w', king: false },
     { x: 1, y: 5, color: 'b', king: false },
     { x: 7, y: 5, color: 'b', king: false },
     { x: 3, y: 7, color: 'b', king: true }],
    [{ x: 4, y: 4, color: 'w', king: true },
     { x: 2, y: 2, color: 'w', king: false },
     { x: 4, y: 2, color: 'w', king: false },
     { x: 1, y: 5, color: 'b', king: false },
     { x: 7, y: 5, color: 'b', king: false },
     { x: 3, y: 7, color: 'b', king: true }],
  ],
  turn: 'w',
};

// В прошлом на клетке дамки стоит чёрная шашка. Прыжок в режиме A снимает её —
// постоянный выигрыш материала, а не транзитный бонус.
const captureScenario: MatchSetup = {
  history: [
    [{ x: 0, y: 0, color: 'w', king: true },
     { x: 2, y: 2, color: 'w', king: false },
     { x: 4, y: 2, color: 'w', king: false },
     { x: 4, y: 4, color: 'b', king: false },
     { x: 1, y: 5, color: 'b', king: false }],
    [{ x: 4, y: 4, color: 'w', king: true },
     { x: 2, y: 2, color: 'w', king: false },
     { x: 4, y: 2, color: 'w', king: false },
     { x: 1, y: 5, color: 'b', king: false }],
  ],
  turn: 'w',
};
const scenario = args.scenario === 'kings' ? kingsScenario
               : args.scenario === 'capture' ? captureScenario
               : undefined;

const seeds = Array.from({ length: matches }, (_, i) => seed * 1000 + i);

// Диагностический прогон: считаем возможности прыжка и фактические прыжки.
// Дублирует цикл playMatch5d намеренно — нужен доступ к каждому подходу.
function cell(mine: Policy5D, opp: Policy5D) {
  let score = 0, n = 0, unfinished = 0, boards = 0, front = 0, maxKings = 0;
  let jumpChances = 0, jumpsTaken = 0, plies = 0, win = 0, draw = 0, loss = 0;

  for (const sd of seeds) {
    for (const asWhite of [true, false]) {
      const W = asWhite ? mine : opp, B = asWhite ? opp : mine;
      const side = asWhite ? 'w' : 'b';
      const rng = mulberry32(sd);
      let s = scenario ? createMatch(scenario, config) : startMatch(config);
      let turns = 0, mk = 0;

      while (s.result === 'ongoing' && turns < maxTurns) {
        const me = s.turn;
        const pol = me === 'w' ? W : B;
        let guard = 0;
        while (s.result === 'ongoing' && s.turn === me && guard++ < 200) {
          if (playableSubMoves(s).some(m => m.kind === 'timeJump')) jumpChances++;
          const mv = pol(s, rng);
          if (!mv) break;
          if (mv.kind === 'timeJump') jumpsTaken++;
          s = applySubMove(s, mv);
          plies++;
          let k = 0;
          for (const h of s.heads.values()) k += popcount(h.board.k);
          if (k > mk) mk = k;
        }
        turns++;
      }

      if (s.result === 'ongoing') { unfinished++; score += 0.5; }
      else {
        score += s.result === side ? 1 : s.result === 'draw' ? 0.5 : 0;
        if (s.result === side) win++; else if (s.result === 'draw') draw++; else loss++;
      }
      boards += s.heads.size; front += present(s); maxKings += mk; n++;
    }
  }
  return {
    score: score / n, unfinished: unfinished / n,
    avgBoards: boards / n, avgPresent: front / n, avgMaxKings: maxKings / n,
    jumpChances, jumpsTaken, plies, win, draw, loss, games: n,
  };
}

const emDepths = (args.emdepths ?? '').split(',').filter(Boolean).map(Number);
const tau = num('tau', 1);

const engines: [string, Policy5D][] = [
  ...depths.map(d => [`minimax5d-${d}`, bellman5dPolicy(d)] as [string, Policy5D]),
  ...emDepths.flatMap(d => ([
    [`em-u${d}`, expectimax5dPolicy(d, undefined, 'uniform')] as [string, Policy5D],
    [`em-s${d}-t${tau}`, expectimax5dPolicy(d, undefined, 'softmax', tau)] as [string, Policy5D],
  ])),
  ['random5d', random5dPolicy],
];
const opponents: [string, Policy5D][] = [
  ['random5d', random5dPolicy],
  [`minimax5d-${oppDepth}`, bellman5dPolicy(oppDepth)],
];

console.log(`seed=${seed} matches=${matches} maxturns=${maxTurns} scenario=${args.scenario ?? 'start'} ` +
            `branching=${config.branching.mode}${config.branching.limit} capture=${config.timeCapture}`);

const rows = engines.map(([name, pol]) => {
  const cells = opponents.map(([oname, op]) => [oname, cell(pol, op)] as const);
  console.log(`${name}:`);
  for (const [oname, c] of cells) {
    console.log(`  vs ${oname}: score=${c.score.toFixed(3)} unfin=${c.unfinished.toFixed(2)} ` +
      `boards=${c.avgBoards.toFixed(2)} maxKings=${c.avgMaxKings.toFixed(1)} front=${c.avgPresent.toFixed(1)} ` +
      `jumps=${c.jumpsTaken}/${c.jumpChances} [${c.win}/${c.draw}/${c.loss}]`);
  }
  return { engine: name, cells: Object.fromEntries(cells) };
});

mkdirSync('data', { recursive: true });
const tag = `${config.branching.mode}${config.branching.limit}-${config.timeCapture}-${args.scenario ?? 'start'}`;
const emTag = emDepths.length ? `-em${emDepths.join('_')}-t${tau}` : '';
const file = `data/compare5d-s${seed}-m${matches}-${tag}${emTag}.json`;
writeFileSync(file, JSON.stringify({ seed, matches, maxTurns, depths, emDepths, tau, oppDepth, config,
                                     scenario: args.scenario ?? null, rows }, null, 2));
console.log('журнал:', file);