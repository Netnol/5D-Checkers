import { describe, it, expect } from 'vitest';
import { newRecord, appendPly, positionAt, positions, toJSON, fromJSON, truncate, moveToString } from '../src/notation';
import { start, legalMoves, play } from '../src/game';
import { empty, put, idx } from '../src/board';
import type { SetupRequest } from '../src/setup';

function playSome(n: number) {
  let p = start();
  let rec = newRecord();
  for (let i = 0; i < n; i++) {
    const ms = legalMoves(p);
    if (!ms.length) break;
    rec = appendPly(rec, ms[0], { depth: 2, nodes: 10 * i, value: 0.1 * i, timeMs: i });
    p = play(p, ms[0]);
  }
  return { rec, p };
}

describe('нотация и реплей', () => {
  it('сериализация → разбор → та же позиция', () => {
    const { rec, p } = playSome(4);
    const parsed = fromJSON(toJSON(rec));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      const back = positionAt(parsed.record, 4);
      expect(back.board).toEqual(p.board);
      expect(back.turn).toBe(p.turn);
      expect(back.captured).toEqual(p.captured);
    }
  });

  it('отмотка: нулевой полуход = старт, список позиций на 1 длиннее', () => {
    const { rec } = playSome(4);
    expect(positionAt(rec, 0).board).toEqual(start().board);
    expect(positions(rec).length).toBe(5);
  });

  it('журнал расчёта сохраняется', () => {
    const { rec } = playSome(3);
    const parsed = fromJSON(toJSON(rec));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.record.plies[2].info?.depth).toBe(2);
  });

  it('нелегальный ход в записи отклоняется с номером полухода', () => {
    const bad = appendPly(newRecord(), { path: [0, 31], captured: [] });
    const parsed = fromJSON(toJSON(bad));
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.errors.join(' ')).toContain('Полуход 1');
  });

  it('произвольная позиция переживает сериализацию', () => {
    const setup: SetupRequest = { pieces: [
      { x: 2, y: 2, color: 'w', king: false },
      { x: 5, y: 5, color: 'b', king: false },
    ], turn: 'w' };
    let rec = newRecord(setup);
    const p0 = positionAt(rec, 0);
    const mv = legalMoves(p0)[0];
    rec = appendPly(rec, mv);
    const parsed = fromJSON(toJSON(rec));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(positionAt(parsed.record, 1).board).toEqual(play(p0, mv).board);
  });

  it('обрезка записи даёт ветку для анализа', () => {
    const { rec } = playSome(4);
    const cut = truncate(rec, 2);
    expect(cut.plies.length).toBe(2);
    expect(positionAt(cut, 2).board).toEqual(positions(rec)[2].board);
  });

  it('строковая нотация: бой через :, тихий ход через -', () => {
    const bd = put(put(empty(), idx(2, 2), 'w'), idx(3, 3), 'b');
    const cap = legalMoves({ board: bd, turn: 'w', ply: 0, quietPlies: 0, history: [],
      captured: { w: { men: 0, kings: 0 }, b: { men: 0, kings: 0 } } })[0];
    expect(moveToString(cap)).toBe('c3:e5');

    const bd2 = put(put(empty(), idx(2, 2), 'w'), idx(7, 7), 'b');
    const quiet = legalMoves({ board: bd2, turn: 'w', ply: 0, quietPlies: 0, history: [],
      captured: { w: { men: 0, kings: 0 }, b: { men: 0, kings: 0 } } })
      .find(m => m.path[1] === idx(3, 3))!;
    expect(moveToString(quiet)).toBe('c3-d4');
  });
});