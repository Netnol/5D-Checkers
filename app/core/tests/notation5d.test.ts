import { describe, it, expect } from 'vitest';
import { newMatchRecord, appendSubMove, stateAt, statesOf, matchToJSON, matchFromJSON,
         truncateMatch, subMoveToString } from '../src/notation5d';
import { startMatch, applySubMove, playableSubMoves } from '../src/state';
import { idx } from '../src/board';

function playSome(n: number) {
  let s = startMatch();
  let r = newMatchRecord();
  for (let i = 0; i < n; i++) {
    const ms = playableSubMoves(s);
    if (!ms.length) break;
    r = appendSubMove(r, ms[0]);
    s = applySubMove(s, ms[0]);
  }
  return { r, s };
}

describe('нотация 5D', () => {
  it('сериализация → разбор → то же состояние', () => {
    const { r, s } = playSome(4);
    const parsed = matchFromJSON(matchToJSON(r));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      const back = stateAt(parsed.record, 4);
      expect(back.heads.get(0)!.board).toEqual(s.heads.get(0)!.board);
      expect(back.turn).toBe(s.turn);
      expect(back.charges).toEqual(s.charges);
    }
  });

  it('отмотка: нулевой подход = старт', () => {
    const { r } = playSome(4);
    expect(stateAt(r, 0).heads.get(0)!.board).toEqual(startMatch().heads.get(0)!.board);
    expect(statesOf(r).length).toBe(r.moves.length + 1);
  });

  it('нелегальный подход отклоняется с номером', () => {
    const bad = appendSubMove(newMatchRecord(),
      { kind: 'board', timeline: 0, move: { path: [0, 31], captured: [] } });
    const parsed = matchFromJSON(matchToJSON(bad));
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.errors.join(' ')).toContain('Подход 1');
  });

  it('обрезка даёт ветку для анализа', () => {
    const { r } = playSome(4);
    expect(truncateMatch(r, 2).moves.length).toBe(2);
  });

  it('строковая нотация', () => {
    expect(subMoveToString({ kind: 'pass', timeline: 0 })).toBe('P@0');
    expect(subMoveToString({ kind: 'board', timeline: 0,
      move: { path: [idx(2, 2), idx(3, 3)], captured: [] } })).toBe('M@0:c3-d4');
  });
});