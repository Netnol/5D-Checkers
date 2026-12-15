import { describe, it, expect } from 'vitest';
import { initial, empty, idx, put, popcount, bit } from '../src/board';
import { generateMoves, applyMove } from '../src/moves';

describe('board', () => {
  it('начальная расстановка: 12 на 12, дамок нет', () => {
    const bd = initial();
    expect(popcount(bd.w)).toBe(12);
    expect(popcount(bd.b)).toBe(12);
    expect(bd.k).toBe(0);
  });
});

describe('ходы по русским правилам', () => {
  it('дебют: у белых ровно 7 тихих ходов', () => {
    const ms = generateMoves(initial(), 'w');
    expect(ms.length).toBe(7);
    expect(ms.every(m => m.captured.length === 0)).toBe(true);
  });

  it('взятие обязательно; бой назад разрешён', () => {
    let bd = put(put(empty(), idx(2, 2), 'w'), idx(0, 0), 'w'); // у (0,0) есть тихий ход — он должен исчезнуть
    bd = put(bd, idx(3, 3), 'b');
    const ms = generateMoves(bd, 'w');
    expect(ms.length).toBe(1);
    expect(ms[0].captured).toEqual([idx(3, 3)]);
    expect(ms[0].path).toEqual([idx(2, 2), idx(4, 4)]);

    const bd2 = put(put(empty(), idx(4, 4), 'w'), idx(3, 3), 'b');
    const ms2 = generateMoves(bd2, 'w');
    expect(ms2.length).toBe(1);
    expect(ms2[0].path).toEqual([idx(4, 4), idx(2, 2)]);
  });

  it('летающая дамка: 4 поля приземления за битой шашкой', () => {
    const bd = put(put(empty(), idx(0, 0), 'w', true), idx(3, 3), 'b');
    const ms = generateMoves(bd, 'w');
    expect(ms.length).toBe(4);
    expect(ms.map(m => m.path[1]).sort((a, b) => a - b))
      .toEqual([idx(4, 4), idx(5, 5), idx(6, 6), idx(7, 7)]);
    expect(ms.every(m => m.captured.length === 1 && m.captured[0] === idx(3, 3))).toBe(true);
  });

  it('превращение на последнем ряду', () => {
    const bd = put(empty(), idx(2, 6), 'w');
    const to = idx(3, 7);
    const mv = generateMoves(bd, 'w').find(m => m.path[1] === to)!;
    expect((applyMove(bd, mv, 'w').k & bit(to)) !== 0).toBe(true);
  });

  it('шашка остаётся дамкой после продолжения боя с последнего ряда', () => {
    let bd = put(empty(), idx(1, 5), 'w');
    bd = put(bd, idx(2, 6), 'b');
    bd = put(bd, idx(5, 5), 'b');

    const to = idx(6, 4);
    const move = generateMoves(bd, 'w').find(m => m.path.at(-1) === to)!;
    expect(move.path).toEqual([idx(1, 5), idx(3, 7), to]);
    expect(applyMove(bd, move, 'w').k & bit(to)).toBe(bit(to));
  });

  it('турецкий удар: две шашки по разные стороны дамки — за ход берётся только одна', () => {
    const bd = put(put(put(empty(), idx(4, 4), 'w', true), idx(2, 2), 'b'), idx(5, 5), 'b');
    const ms = generateMoves(bd, 'w');
    expect(ms.length).toBeGreaterThan(0);
    expect(ms.every(m => m.captured.length === 1)).toBe(true); // никогда не две
    const taken = new Set(ms.map(m => m.captured[0]));
    expect(taken.has(idx(2, 2)) && taken.has(idx(5, 5))).toBe(true); // обе достижимы, но по отдельности
  });
});
