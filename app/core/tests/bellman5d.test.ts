import { describe, it, expect } from 'vitest';
import { bellman5d } from '../src/optimizers/bellman5d';
import { playMatch5d, playTurn5d, bellman5dPolicy, random5dPolicy } from '../src/optimizers/match5d';
import { evaluate5d, features5d, WIN_5D } from '../src/eval5d';
import { startMatch, DEFAULT_CONFIG, present, scores } from '../src/state';
import type { MatchState, Config5D } from '../src/state';
import { empty, put, idx } from '../src/board';
import type { Board, Color } from '../src/board';
import { emptyCaptured } from '../src/game';
import { mulberry32 } from '../src/rng';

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