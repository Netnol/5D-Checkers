import { describe, it, expect } from 'vitest';
import { bellman5d } from '../src/optimizers/bellman5d';
import { playMatch5d, random5dPolicy } from '../src/optimizers/match5d';
import { evaluate5d, WIN_5D } from '../src/eval5d';
import { startMatch, DEFAULT_CONFIG } from '../src/state';
import type { MatchState } from '../src/state';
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
});