import { describe, it, expect } from 'vitest';
import { startMatch, present, boardMoves, timeTargets, hopTargets, canPass, applySubMove,
         legalSubMoves, scores, isEliminated, offerDraw, acceptDraw, stateKey, DEFAULT_CONFIG, 
         activeTimelines,
         canEndTurn,
         inactiveTimelines,
         pendingBoards} from '../src/state';
import type { BoardNode, MatchState, Config5D } from '../src/state';
import { empty, put, idx, bit, initial } from '../src/board';
import type { Board, Color } from '../src/board';
import { emptyCaptured } from '../src/game';

const node = (board: Board, turn: Color, ply: number, parent: BoardNode | null,
              timeline = 0, quietPlies = 0): BoardNode =>
  ({ board, turn, parent, ply, timeline, captured: emptyCaptured(), quietPlies });

const match = (heads: BoardNode | BoardNode[], turn: Color = 'w', cfg?: Partial<Config5D>): MatchState => {
  const arr = Array.isArray(heads) ? heads : [heads];
  const config = { ...DEFAULT_CONFIG, ...cfg };
  const free = config.branching.mode === 'imbalance';
  const s: MatchState = {
    heads: new Map(arr.map(h => [h.timeline, h])),
    charges: free ? { w: Infinity, b: Infinity }
                  : { w: config.branching.limit, b: config.branching.limit },
    turn, config, history: [], pendingWin: null, drawOffer: null, result: 'ongoing',
    created: { w: 0, b: 0 }, owners: new Map(), order: [],
  };
  s.history = [stateKey(s)];
  return s;
};

// история: на ply0 клетка a1 пуста, на ply1 (голова) там белая дамка
const history = (middle?: Board) => {
  const b0 = put(put(empty(), idx(4, 4), 'w', true), idx(2, 2), 'w');
  const n0 = node(b0, 'b', 0, null);
  const n1 = middle ? node(middle, 'w', 1, n0) : null;
  const bHead = put(put(empty(), idx(0, 0), 'w', true), idx(2, 2), 'w');
  return node(bHead, 'w', n1 ? 2 : 1, n1 ?? n0);
};

describe('5D: мультивселенная и прыжки во времени', () => {
  it('старт: один таймлайн, present 0, 7 ходов, заряды 2/2', () => {
    const s = startMatch();
    expect(s.heads.size).toBe(1);
    expect(present(s)).toBe(0);
    expect(boardMoves(s, 0).length).toBe(7);
    expect(s.charges).toEqual({ w: 2, b: 2 });
  });

  it('ход по доске продвигает голову и передаёт очередь', () => {
    const s = startMatch();
    const mv = legalSubMoves(s, 0)[0];
    const s2 = applySubMove(s, mv);
    expect(s2.heads.get(0)!.ply).toBe(1);
    expect(s2.turn).toBe('b');
  });

  it('прыгать может только дамка', () => {
    expect(timeTargets(startMatch(), 0, idx(2, 2))).toEqual([]);
  });

  it('t-прыжок создаёт ветку, тратит заряд, дамка исчезает с исходной доски', () => {
    const s = match(history());
    const targets = timeTargets(s, 0, idx(0, 0));
    expect(targets).toEqual([{ ply: 0, capture: false }]);
    const s2 = applySubMove(s, { kind: 'timeJump', timeline: 0, square: idx(0, 0), toPly: 0, capture: false });
    expect(s2.heads.size).toBe(2);
    expect(s2.heads.has(1)).toBe(true);                       // белые ветвят вверх
    expect(s2.charges.w).toBe(1);
    expect(s2.heads.get(1)!.board.w & bit(idx(0, 0))).not.toBe(0);
    expect(s2.heads.get(0)!.board.w & bit(idx(0, 0))).toBe(0);
    expect(present(s2)).toBe(1);
    expect(s2.turn).toBe('b');                                 // прыжок стоит темпа
  });

  it('занятая клетка в прошлом — стена (режим B) и мишень (режим A)', () => {
    const blocked = put(empty(), idx(0, 0), 'b');
    const head = history(blocked);
    expect(timeTargets(match(head), 0, idx(0, 0))).toEqual([]);
    expect(timeTargets(match(head, 'w', { timeCapture: 'A' }), 0, idx(0, 0)))
      .toEqual([{ ply: 1, capture: true }]);
  });

  it('есть обязательный бой на доске — прыгать нельзя', () => {
    const b = put(put(empty(), idx(0, 0), 'w', true), idx(3, 3), 'b');
    const head = node(b, 'w', 1, node(empty(), 'b', 0, null));
    expect(timeTargets(match(head), 0, idx(0, 0))).toEqual([]);
  });

  it('нет ходов — доступен пас, он продвигает доску', () => {
    let b = put(empty(), idx(0, 0), 'w');
    b = put(b, idx(1, 1), 'b'); b = put(b, idx(2, 2), 'b');
    const s = match(node(b, 'w', 5, null));
    expect(canPass(s, 0)).toBe(true);
    const s2 = applySubMove(s, { kind: 'pass', timeline: 0 });
    expect(s2.heads.get(0)!.ply).toBe(6);
    expect(s2.turn).toBe('b');
  });
});

const kingBoard = put(put(put(empty(), idx(0, 0), 'w', true), idx(2, 2), 'w'), idx(7, 7), 'b');
const plainBoard = put(put(empty(), idx(4, 4), 'w'), idx(7, 7), 'b');
const twoHeads = (b0: Board, b1: Board, ply = 5) =>
  [node(b0, 'w', ply, null, 0), node(b1, 'w', ply, null, 1)];

describe('5D: настройки', () => {
  it('исчерпанные заряды запрещают прыжки', () => {
    const s = match(history(), 'w', { branching: { mode: 'charges', limit: 1 } });
    const s2 = applySubMove(s, { kind: 'timeJump', timeline: 0, square: idx(0, 0), toPly: 0, capture: false });
    expect(s2.charges.w).toBe(0);
    expect(timeTargets({ ...s2, turn: 'w' }, 1, idx(0, 0))).toEqual([]);
  });
  it('режим A берёт только БЛИЖАЙШУЮ фигуру в прошлом', () => {
    const enemy = put(empty(), idx(0, 0), 'b');
    const n0 = node(enemy, 'b', 0, null);
    const n1 = node(enemy, 'w', 1, n0);
    const head = node(put(put(empty(), idx(0, 0), 'w', true), idx(2, 2), 'w'), 'w', 2, n1);
    expect(timeTargets(match(head, 'w', { timeCapture: 'A' }), 0, idx(0, 0)))
      .toEqual([{ ply: 1, capture: true }]);
  });
  it('lHop = false запрещает перескок', () => {
    const s = match(twoHeads(kingBoard, plainBoard), 'w', { lHop: false });
    expect(hopTargets(s, 0, idx(0, 0))).toEqual([]);
  });
  it('rescue = false запрещает прыжок на доску без своих фигур', () => {
    const boards = twoHeads(kingBoard, put(empty(), idx(7, 7), 'b'));
    expect(hopTargets(match(boards, 'w', { rescue: true }), 0, idx(0, 0)))
      .toEqual([{ timeline: 1, capture: false }]);
    expect(hopTargets(match(boards, 'w', { rescue: false }), 0, idx(0, 0))).toEqual([]);
  });
  it('drawByAgreement = false запрещает предложение ничьей', () => {
    expect(() => offerDraw(match(node(kingBoard, 'w', 5, null), 'w', { drawByAgreement: false }))).toThrow();
  });
});

describe('5D: перескок, очки, клинч, ничья', () => {
  it('l-перескок — ход на ОБЕИХ досках, без заряда и без ветки', () => {
    const s = match(twoHeads(kingBoard, plainBoard));
    const s2 = applySubMove(s, { kind: 'hop', timeline: 0, square: idx(0, 0), toTimeline: 1, capture: false });
    expect(s2.heads.size).toBe(2);
    expect(s2.heads.get(0)!.ply).toBe(6);
    expect(s2.heads.get(1)!.ply).toBe(6);
    expect(s2.heads.get(0)!.board.w & bit(idx(0, 0))).toBe(0);
    expect(s2.heads.get(1)!.board.w & bit(idx(0, 0))).not.toBe(0);
    expect(s2.charges.w).toBe(2);
  });
  it('перескок только между головами в present и на пустую клетку', () => {
    const far = [node(kingBoard, 'w', 5, null, 0), node(plainBoard, 'w', 6, null, 1)];
    expect(hopTargets(match(far), 0, idx(0, 0))).toEqual([]);
    const occupied = twoHeads(kingBoard, put(plainBoard, idx(0, 0), 'b'));
    expect(hopTargets(match(occupied), 0, idx(0, 0))).toEqual([]);
  });
  it('спасение отзывает очки', () => {
    const s = match(twoHeads(kingBoard, put(empty(), idx(7, 7), 'b')));
    expect(isEliminated(s, 1, 'w')).toBe(true);
    expect(scores(s).b).toBe(2);
    const s2 = applySubMove(s, { kind: 'hop', timeline: 0, square: idx(0, 0), toTimeline: 1, capture: false });
    expect(isEliminated(s2, 1, 'w')).toBe(false);
    expect(scores(s2).b).toBe(0);
  });
  it('клинч даёт окно спасения в один ход', () => {
    let s = match(twoHeads(put(empty(), idx(2, 2), 'w'), put(empty(), idx(4, 4), 'w')));

    s = applySubMove(s, legalSubMoves(s, 0)[0]);   // белые ходят на таймлайне 0
    s = applySubMove(s, legalSubMoves(s, 1)[0]);   // и на таймлайне 1 → ход передан чёрным

    expect(s.result).toBe('ongoing');              // порог пройден, но окно спасения открыто
    expect(s.pendingWin).toBe('w');

    s = applySubMove(s, { kind: 'pass', timeline: 0 });  // у чёрных нет фигур — пасуют
    s = applySubMove(s, { kind: 'pass', timeline: 1 });

    expect(s.result).toBe('w');                    // не спаслись — клинч зафиксирован
  });
  it('ничья по соглашению', () => {
    const offered = offerDraw(match(node(kingBoard, 'w', 5, null)));
    expect(acceptDraw({ ...offered, turn: 'b' }).result).toBe('draw');
  });

  it('l-перескок идёт через пустые таймлайны и упирается в занятый', () => {
    const three = [node(kingsBoard, 'w', 5, null, 0),
                  node(plainBoard, 'w', 5, null, 1),
                  node(plainBoard, 'w', 5, null, 2)];
    expect(hopTargets(match(three), 0, idx(0, 0)))
      .toEqual([{ timeline: 1, capture: false }, { timeline: 2, capture: false }]);

    const blocked = [node(kingsBoard, 'w', 5, null, 0),
                    node(put(plainBoard, idx(0, 0), 'b'), 'w', 5, null, 1),
                    node(plainBoard, 'w', 5, null, 2)];
    expect(hopTargets(match(blocked), 0, idx(0, 0))).toEqual([]);
  });

  it('неактивные ветки не дают очков и не разбавляют порог', () => {
    const won = put(empty(), idx(2, 2), 'w');
    const frozen = put(empty(), idx(5, 5), 'b', true);
    const heads = [
      node(won, 'w', 5, null, 0),
      node(won, 'w', 5, null, -1),
      node(won, 'w', 5, null, -2),
      node(frozen, 'b', 1, null, -3),
      node(frozen, 'b', 1, null, -4),
      node(frozen, 'b', 1, null, -5),
    ];
    const s = match(heads, 'w', { branching: { mode: 'imbalance', limit: 2 } });
    s.created = { w: 0, b: 5 };
    s.owners = new Map([[-1, 'b'], [-2, 'b'], [-3, 'b'], [-4, 'b'], [-5, 'b']]);
    s.order = [-1, -2, -3, -4, -5];

    expect(inactiveTimelines(s)).toEqual([-3, -4, -5]);
    const sc = scores(s);
    expect(sc.possible).toBe(6);
    expect(sc.w).toBe(6);
    expect(sc.b).toBe(0);
    expect(sc.w).toBeGreaterThan(sc.possible / 2);
  });

  it('реактивация возвращает ветки в знаменатель', () => {
    const won = put(empty(), idx(2, 2), 'w');
    const frozen = put(empty(), idx(5, 5), 'b', true);
    const heads = [
      node(won, 'w', 5, null, 0), node(won, 'w', 5, null, -1), node(won, 'w', 5, null, -2),
      node(frozen, 'b', 1, null, -3), node(frozen, 'b', 1, null, -4), node(frozen, 'b', 1, null, -5),
    ];
    const s = match(heads, 'w', { branching: { mode: 'imbalance', limit: 2 } });
    s.created = { w: 3, b: 5 };
    s.owners = new Map([[-1, 'b'], [-2, 'b'], [-3, 'b'], [-4, 'b'], [-5, 'b']]);
    s.order = [-1, -2, -3, -4, -5];

    expect(inactiveTimelines(s)).toEqual([]);
    expect(scores(s).possible).toBe(12);
  });
});

const kingsBoard = put(put(empty(), idx(0, 0), 'w', true), idx(7, 7), 'b', true);
const stale = (q0: number, q1: number) =>
  [node(kingsBoard, 'w', 5, null, 0, q0), node(kingsBoard, 'w', 5, null, 1, q1)];

describe('5D: правило застоя', () => {
  it('тихий ход дамкой увеличивает счётчик', () => {
    let s = match(stale(0, 0));
    s = applySubMove(s, legalSubMoves(s, 0)[0]);
    expect(s.heads.get(0)!.quietPlies).toBe(1);
  });

  it('взятие сбрасывает счётчик', () => {
    const b = put(put(empty(), idx(0, 0), 'w', true), idx(3, 3), 'b');
    let s = match(node(b, 'w', 5, null, 0, 10));
    s = applySubMove(s, legalSubMoves(s, 0)[0]);
    expect(s.heads.get(0)!.quietPlies).toBe(0);
  });

  it('ход простой сбрасывает счётчик', () => {
    const b = put(put(empty(), idx(2, 2), 'w'), idx(7, 7), 'b', true);
    let s = match(node(b, 'w', 5, null, 0, 10));
    s = applySubMove(s, legalSubMoves(s, 0)[0]);
    expect(s.heads.get(0)!.quietPlies).toBe(0);
  });

  it('пас считается тихим полуходом', () => {
    let s = match(node(put(empty(), idx(7, 7), 'b', true), 'w', 5, null, 0, 5));
    s = applySubMove(s, { kind: 'pass', timeline: 0 });
    expect(s.heads.get(0)!.quietPlies).toBe(6);
  });

  it('застой на ВСЕХ досках → ничья', () => {
    let s = match(stale(29, 29));
    s = applySubMove(s, legalSubMoves(s, 0)[0]);
    s = applySubMove(s, legalSubMoves(s, 1)[0]);
    expect(s.result).toBe('draw');
  });

  it('застой только на одной доске → игра продолжается', () => {
    let s = match(stale(29, 0));
    s = applySubMove(s, legalSubMoves(s, 0)[0]);
    s = applySubMove(s, legalSubMoves(s, 1)[0]);
    expect(s.result).toBe('ongoing');
  });

  it('drawByQuietPlies = false отключает правило', () => {
    let s = match(stale(29, 29), 'w', { drawByQuietPlies: false });
    s = applySubMove(s, legalSubMoves(s, 0)[0]);
    s = applySubMove(s, legalSubMoves(s, 1)[0]);
    expect(s.result).toBe('ongoing');
  });
});

const branches = (created: { w: number; b: number }, owners: [number, Color][],
                  order: number[], plies: number[] = [], cfg?: Partial<Config5D>) => {
  const heads = [node(kingsBoard, 'w', 5, null, 0),
    ...order.map((l, i) => node(kingsBoard, 'w', plies[i] ?? 5, null, l))];
  const s = match(heads, 'w', cfg);
  s.created = created; s.owners = new Map(owners); s.order = order;
  return s;
};
const IMB = { branching: { mode: 'imbalance' as const, limit: 1 } };

describe('5D: режимы ветвления', () => {
  it('limit должен быть > 0', () => {
    expect(() => startMatch({ ...DEFAULT_CONFIG, branching: { mode: 'charges', limit: 0 } })).toThrow();
    expect(() => startMatch({ ...DEFAULT_CONFIG, branching: { mode: 'imbalance', limit: 0 } })).toThrow();
  });

  it('charges: все таймлайны активны', () => {
    const s = branches({ w: 2, b: 0 }, [[1, 'w'], [2, 'w']], [1, 2]);
    expect(inactiveTimelines(s)).toEqual([]);
  });

  it('imbalance: излишек сверх limit становится неактивным', () => {
    const s = branches({ w: 2, b: 0 }, [[1, 'w'], [2, 'w']], [1, 2], [], IMB);
    expect(inactiveTimelines(s)).toEqual([2]);
    expect(activeTimelines(s)).toEqual([0, 1]);
  });

  it('imbalance: соперник создал ветку — неактивная оживает', () => {
    const s = branches({ w: 2, b: 1 }, [[1, 'w'], [2, 'w'], [-1, 'b']], [1, 2, -1], [], IMB);
    expect(inactiveTimelines(s)).toEqual([]);
  });

  it('неактивная ветка не двигает present и не блокирует передачу хода', () => {
    const s = branches({ w: 2, b: 0 }, [[1, 'w'], [2, 'w']], [1, 2], [5, 1], IMB);
    s.heads.get(0)!.turn; // доски 0 и 1 в ply 5
    const heads = new Map(s.heads);
    heads.set(0, { ...heads.get(0)!, turn: 'b' });
    heads.set(1, { ...heads.get(1)!, turn: 'b' });
    const s2: MatchState = { ...s, heads, turn: 'w' };
    expect(present(s2)).toBe(5);          // неактивная ply 1 игнорируется
    expect(canEndTurn(s2)).toBe(true);
    expect(pendingBoards(s2)).toEqual([]);
  });

  it('imbalance: прыжки не ограничены зарядами', () => {
    const s = match(history(), 'w', IMB);
    expect(s.charges.w).toBe(Infinity);
    expect(timeTargets(s, 0, idx(0, 0)).length).toBeGreaterThan(0);
  });

  it('застой считается только по АКТИВНЫМ доскам', () => {
    const s = branches({ w: 2, b: 0 }, [[1, 'w'], [2, 'w']], [1, 2], [5, 5], IMB);
    const heads = new Map(s.heads);
    heads.set(0, { ...heads.get(0)!, quietPlies: 29 });
    heads.set(1, { ...heads.get(1)!, quietPlies: 29 });   // доска 2 неактивна и «свежая» (0)
    let s2: MatchState = { ...s, heads };
    expect(inactiveTimelines(s2)).toEqual([2]);
    s2 = applySubMove(s2, legalSubMoves(s2, 0)[0]);
    s2 = applySubMove(s2, legalSubMoves(s2, 1)[0]);
    expect(s2.result).toBe('draw');                        // замороженная неактивная не блокирует ничью
  });

  it('maxTimelines запрещает создание новых веток', () => {
    const head = history();                                // есть валидная цель для прыжка
    const filler = Array.from({ length: 11 }, (_, i) => node(kingsBoard, 'b', 9, null, i + 1));
    const s = match([head, ...filler], 'w', { maxTimelines: 12 });
    expect(s.heads.size).toBe(12);
    expect(timeTargets(s, 0, idx(0, 0))).toEqual([]);
  });

  it('rescueWindow = false: победа фиксируется сразу, без окна спасения', () => {
    let s = match(twoHeads(put(empty(), idx(2, 2), 'w'), put(empty(), idx(4, 4), 'w')),
                  'w', { rescueWindow: false });
    s = applySubMove(s, legalSubMoves(s, 0)[0]);
    s = applySubMove(s, legalSubMoves(s, 1)[0]);
    expect(s.result).toBe('w');
  });
  it('maxTimelines = 0 означает без ограничения', () => {
    const head = history();
    const filler = Array.from({ length: 20 }, (_, i) => node(kingsBoard, 'b', 9, null, i + 1));
    const s = match([head, ...filler], 'w', { maxTimelines: 0 });
    expect(s.heads.size).toBe(21);
    expect(timeTargets(s, 0, idx(0, 0)).length).toBeGreaterThan(0);
  });

  it('maxTimelines = 1 и отрицательные отклоняются', () => {
    expect(() => startMatch({ ...DEFAULT_CONFIG, maxTimelines: 1 })).toThrow();
    expect(() => startMatch({ ...DEFAULT_CONFIG, maxTimelines: -3 })).toThrow();
  });

  it('hopCapture: взятие при перескоке между ветками', () => {
    const boards = [node(kingsBoard, 'w', 5, null, 0),
                    node(put(plainBoard, idx(0, 0), 'b'), 'w', 5, null, 1)];
    expect(hopTargets(match(boards, 'w', { hopCapture: false }), 0, idx(0, 0))).toEqual([]);
    const on = match(boards, 'w', { hopCapture: true });
    expect(hopTargets(on, 0, idx(0, 0))).toEqual([{ timeline: 1, capture: true }]);
    const s2 = applySubMove(on, { kind: 'hop', timeline: 0, square: idx(0, 0), toTimeline: 1, capture: true });
    expect(s2.heads.get(1)!.board.b & bit(idx(0, 0))).toBe(0);
    expect(s2.heads.get(1)!.board.w & bit(idx(0, 0))).not.toBe(0);
  });
});