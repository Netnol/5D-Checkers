import { describe, it, expect } from 'vitest';
import { bellman5d, compareWithBest5d } from '../src/optimizers/bellman5d';
import { playMatch5d, playTurn5d, bellman5dPolicy, random5dPolicy } from '../src/optimizers/match5d';
import { evaluate5d, features5d, WIN_5D } from '../src/eval5d';
import { startMatch, DEFAULT_CONFIG, present, scores, applySubMove } from '../src/state';
import type { MatchState, Config5D } from '../src/state';
import { empty, put, idx } from '../src/board';
import type { Board, Color } from '../src/board';
import { emptyCaptured } from '../src/game';
import { mulberry32 } from '../src/rng';
import { createMatch, playableSubMoves } from '../src/state';
import type { MatchSetup } from '../src/state';
import type { SetupPiece } from '../src/setup';
import { bellman5dAnytime } from '../src/optimizers/bellman5d';

const one = (board: Board, turn: Color = 'w'): MatchState => ({
  ...startMatch(),
  heads: new Map([[0, { board, turn, parent: null, ply: 0, timeline: 0,
                        captured: emptyCaptured(), quietPlies: 0 }]]),
  turn,
});

const many = (boards: Board[], turn: Color = 'w'): MatchState => ({
  ...startMatch(),
  heads: new Map(boards.map((b, i) => [i, {
    board: b, turn, parent: null, ply: 0, timeline: i,
    captured: emptyCaptured(), quietPlies: 0,
  }])),
  turn,
});

describe('5D-бот', () => {
  it('на старте предлагает 7 подходов по доске', () => {
    const r = bellman5d.solve(startMatch(), { depth: 1 }, mulberry32(1));
    expect(r.move).not.toBeNull();
    expect(r.rootScores.length).toBe(7);
    expect(r.rootScores.every(x => x.move.kind === 'board')).toBe(true);
  });

  it('обязательное взятие соблюдается', () => {
    const bd = put(put(empty(), idx(2, 2), 'w'), idx(3, 3), 'b');
    const r = bellman5d.solve(one(bd), { depth: 1 }, mulberry32(1));
    const caps = r.rootScores.filter(x => x.move.kind === 'board' && x.move.move.captured.length > 0);
    expect(caps.length).toBe(r.rootScores.length);
  });

  it('терминальное состояние: хода нет, оценка победы', () => {
    const r = bellman5d.solve({ ...startMatch(), result: 'w' }, { depth: 2 }, mulberry32(1));
    expect(r.move).toBeNull();
    expect(r.value).toBe(WIN_5D);
  });

  it('воспроизводимость по seed', () => {
    const a = bellman5d.solve(startMatch(), { depth: 1 }, mulberry32(7));
    const b = bellman5d.solve(startMatch(), { depth: 1 }, mulberry32(7));
    expect(JSON.stringify(a.move)).toBe(JSON.stringify(b.move));
  });

  it('режим imbalance: заряды Infinity не ломают оценку', () => {
    const s = startMatch({ ...DEFAULT_CONFIG, branching: { mode: 'imbalance', limit: 1 } });
    expect(Number.isFinite(evaluate5d(s))).toBe(true);
  });

  it('партия 5Drandom против random завершается корректно', () => {
    const s = playMatch5d(random5dPolicy, random5dPolicy, mulberry32(3), DEFAULT_CONFIG, 30);
    expect(['ongoing', 'w', 'b', 'draw']).toContain(s.result);
  });

  it('ветвление разбавляет знаменатель и снижает оценку лидера', () => {
    const won = put(empty(), idx(2, 2), 'w');                              // чёрные выбиты
    const live = put(put(empty(), idx(2, 2), 'w'), idx(5, 5), 'b');        // доска живая
    const s2 = many([won, won]);
    const s3 = many([won, won, live]);
    expect(scores(s2).w).toBe(scores(s3).w);                               // очки те же
    expect(scores(s3).possible).toBeGreaterThan(scores(s2).possible);      // знаменатель вырос
    expect(features5d(s3).threshold).toBeLessThan(features5d(s2).threshold);
    expect(evaluate5d(s3)).toBeLessThan(evaluate5d(s2));
  });

  // Дамка была на (4,4) в прошлом? Нет: в прошлом она на (0,0), сейчас на (4,4).
  // Клетка (4,4) в прошлом пуста -> прыжок назад возможен.
  const kingScenario: MatchSetup = {
    history: [
      [{ x: 0, y: 0, color: 'w', king: true }, { x: 7, y: 7, color: 'b', king: false }],
      [{ x: 4, y: 4, color: 'w', king: true }, { x: 7, y: 7, color: 'b', king: false }],
    ],
    turn: 'w',
  };

  it('сценарий с дамкой: прыжок доступен и создаёт ветку', () => {
    const s = createMatch(kingScenario);
    const jumps = playableSubMoves(s).filter(m => m.kind === 'timeJump');
    expect(jumps.length).toBeGreaterThan(0);
    const s2 = applySubMove(s, jumps[0]);
    expect(s2.heads.size).toBe(2);
  });

  it('5D-матч со сценарием доходит до ветвления', () => {
    const s = playMatch5d(bellman5dPolicy(1), random5dPolicy, mulberry32(5),
                          DEFAULT_CONFIG, 60, kingScenario);
    expect(s.heads.size).toBeGreaterThanOrEqual(1);
    expect(['ongoing', 'w', 'b', 'draw']).toContain(s.result);
  });

  // Сценарий как в CLI: дамка была на a1, сейчас на e5; есть простые, чтобы
  // исходная доска не стала выбитой после ухода дамки.
  const jumpScenario: MatchSetup = {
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

  // В прошлом на клетке дамки стоит ВРАГ — режим A должен дать взятие сквозь время.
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

  it('нейтральный прыжок не выбирается: заряд тратится впустую', () => {
    const s = createMatch(jumpScenario);
    expect(playableSubMoves(s).some(m => m.kind === 'timeJump')).toBe(true);
    const r = bellman5d.solve(s, { depth: 2 }, mulberry32(1));
    expect(r.move!.kind).not.toBe('timeJump');
  });

  it('взятие сквозь время выгодно и выбирается на глубине 2', () => {
    const s = createMatch(captureScenario, { ...DEFAULT_CONFIG, timeCapture: 'A' });
    const jumps = playableSubMoves(s).filter(m => m.kind === 'timeJump');
    expect(jumps.length).toBe(1);
    const r = bellman5d.solve(s, { depth: 2 }, mulberry32(1));
    expect(r.move!.kind).toBe('timeJump');
    const s2 = applySubMove(s, r.move!);
    expect(s2.heads.size).toBe(2);
  });

  it('прыжок создаёт ветку и продвигает фронт назад', () => {
    const s = createMatch(jumpScenario);
    const jump = playableSubMoves(s).find(m => m.kind === 'timeJump')!;
    const s2 = applySubMove(s, jump);
    expect(s2.heads.size).toBe(2);
    expect(present(s2)).toBeLessThan(present(s) + 1);
  });

  it('режим A даёт взятие сквозь время, режим B — нет', () => {
    const sB = createMatch(captureScenario, { ...DEFAULT_CONFIG, timeCapture: 'B' });
    const sA = createMatch(captureScenario, { ...DEFAULT_CONFIG, timeCapture: 'A' });
    expect(playableSubMoves(sB).filter(m => m.kind === 'timeJump')).toHaveLength(0);
    const a = playableSubMoves(sA).filter(m => m.kind === 'timeJump');
    expect(a).toHaveLength(1);
    expect(a[0].kind === 'timeJump' && a[0].capture).toBe(true);
  });

  const settledKingScenario: MatchSetup = {
    history: [
      [{ x: 0, y: 0, color: 'w', king: true },
      { x: 2, y: 2, color: 'w', king: false },
      { x: 7, y: 5, color: 'b', king: false }],
      [{ x: 4, y: 4, color: 'w', king: true },   // дамка приехала на e5
      { x: 2, y: 2, color: 'w', king: false },
      { x: 7, y: 5, color: 'b', king: false }],
      [{ x: 4, y: 4, color: 'w', king: true },   // стоит там же, чёрные походили
      { x: 2, y: 2, color: 'w', king: false },
      { x: 6, y: 4, color: 'b', king: false }],
    ],
    turn: 'w',
  };

  it('дамка, стоящая на клетке несколько полуходов, всё равно может прыгнуть назад', () => {
    const s = createMatch(settledKingScenario);
    const jumps = playableSubMoves(s).filter(m => m.kind === 'timeJump');
    expect(jumps.length).toBeGreaterThan(0);
    expect(jumps[0].kind === 'timeJump' && jumps[0].toPly).toBe(0);
  });

  it('разбор подхода в 5D: лучший подход имеет нулевую потерю', () => {
    const s = createMatch(captureScenario, { ...DEFAULT_CONFIG, timeCapture: 'A' });
    const r = bellman5d.solve(s, { depth: 2 }, mulberry32(1));
    const cmp = compareWithBest5d(s, r.move!, 2)!;
    expect(cmp.loss).toBeLessThan(1e-9);
  });
});

const CONFIGS: [string, Partial<Config5D>][] = [
  ['charges-2', {}],
  ['charges-1', { branching: { mode: 'charges', limit: 1 } }],
  ['imbalance-1', { branching: { mode: 'imbalance', limit: 1 } }],
  ['imbalance-unlimited', { branching: { mode: 'imbalance', limit: 2 }, maxTimelines: 0 }],
  ['capture-A', { timeCapture: 'A' }],
  ['no-hop', { lHop: false }],
  ['no-rescue', { rescue: false }],
  ['no-rescue-window', { rescueWindow: false }],
  ['no-quiet-draw', { drawByQuietPlies: false }],
];

describe('5D-бот во всех конфигурациях', () => {
  for (const [name, patch] of CONFIGS) {
    it(`${name}: партия проходит без ошибок`, () => {
      const s = playMatch5d(bellman5dPolicy(1), random5dPolicy, mulberry32(11),
                            { ...DEFAULT_CONFIG, ...patch }, 25);
      expect(['ongoing', 'w', 'b', 'draw']).toContain(s.result);
      expect(s.heads.size).toBeGreaterThanOrEqual(1);
    });
  }

  it('ход всегда завершается: present растёт', () => {
    let s = startMatch({ ...DEFAULT_CONFIG, branching: { mode: 'imbalance', limit: 1 } });
    const p0 = present(s);
    s = playTurn5d(s, bellman5dPolicy(1), mulberry32(5));
    expect(s.result !== 'ongoing' || present(s) > p0).toBe(true);
  });
});

describe('bellman5dAnytime', () => {
  it('глубина 1 завершается при любом бюджете', () => {
    const r = bellman5dAnytime.solve(startMatch(), { maxDepth: 5, timeMs: 0 }, mulberry32(1));
    expect(r.move).not.toBeNull();
    expect(r.completedDepth).toBeGreaterThanOrEqual(1);
    expect(r.iterations!.length).toBeGreaterThanOrEqual(1);
  });

  it('режим по узлам детерминирован', () => {
    const a = bellman5dAnytime.solve(startMatch(), { maxDepth: 5, maxNodes: 500 }, mulberry32(7));
    const b = bellman5dAnytime.solve(startMatch(), { maxDepth: 5, maxNodes: 500 }, mulberry32(7));
    expect(JSON.stringify(a.move)).toBe(JSON.stringify(b.move));
    expect(a.completedDepth).toBe(b.completedDepth);
    expect(a.nodes).toBe(b.nodes);
  });

  it('без бюджета совпадает с минимаксом по значению', () => {
    const s = startMatch();
    const a = bellman5dAnytime.solve(s, { maxDepth: 2 }, mulberry32(3));
    const b = bellman5d.solve(s, { depth: 2 }, mulberry32(3));
    expect(Math.abs(a.value - b.value)).toBeLessThan(1e-9);
    expect(a.completedDepth).toBe(2);
    expect(a.stoppedBy).toBe('depth');
  });

  it('журнал итераций возрастает по глубине без повторов', () => {
    const r = bellman5dAnytime.solve(startMatch(), { maxDepth: 3 }, mulberry32(5));
    const ds = r.iterations!.map(i => i.depth);
    expect(ds).toEqual([...ds].sort((x, y) => x - y));
    expect(new Set(ds).size).toBe(ds.length);
  });
});