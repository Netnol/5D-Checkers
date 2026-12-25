import { initial, bit, occ, bits } from './board';
import type { Board, Color } from './board';
import { generateMoves, applyMove } from './moves';
import type { BoardMove } from './moves';
import { emptyCaptured, sameMove, DRAW_QUIET_PLIES } from './game';
import type { Captured } from './game';
import { empty, put, idx, onBoard } from './board';
import type { SetupPiece } from './setup';

export type BranchingMode = 'charges' | 'imbalance';
export interface Config5D {
  branching: { mode: BranchingMode; limit: number };  // limit > 0 в обоих режимах
  timeCapture: 'A' | 'B'; // A: приземление на ближайшего врага в прошлом; B: только пустые
  lHop: boolean; // перескок между таймлайнами
  rescue: boolean; // разрешать спасение доски, где у тебя нет фигур
  drawByAgreement: boolean; // ничья по соглашению
  drawByQuietPlies: boolean; // застой на всех досках → ничья
  maxTimelines: number;                                // технический предохранитель
  rescueWindow: boolean;   // давать ли сопернику ход на спасение перед фиксацией победы
  hopCapture: boolean;   // взятие при l-перескоке между ветками
}
export const DEFAULT_CONFIG: Config5D = {
  branching: { mode: 'charges', limit: 2 },
  timeCapture: 'B', lHop: true, rescue: true,
  drawByAgreement: true, drawByQuietPlies: true, maxTimelines: 12,
  rescueWindow: true,
  hopCapture: false,
};

export interface MatchSetup {
  history: SetupPiece[][];   // history[0] — корень, последний — голова
  turn: Color;               // чья очередь на голове
  charges?: { w: number; b: number };
}

export function validateConfig(c: Config5D): string[] {
  const e: string[] = [];
  if (c.branching.mode !== 'charges' && c.branching.mode !== 'imbalance')
    e.push('branching.mode должен быть "charges" или "imbalance"');
  if (!Number.isInteger(c.branching.limit) || c.branching.limit <= 0)
    e.push('branching.limit должен быть целым числом больше 0');
  if (!Number.isInteger(c.maxTimelines) || c.maxTimelines < 0 || c.maxTimelines === 1)
    e.push('maxTimelines должен быть 0 (без ограничения) или целым ≥ 2');
  return e;
}

export interface BoardNode {
  readonly board: Board; readonly turn: Color; readonly parent: BoardNode | null;
  readonly ply: number; readonly timeline: number; readonly captured: Captured;
  readonly quietPlies: number;   // тихие ходы дамкой подряд на этой доске
}
export type MatchStatus = 'ongoing' | 'w' | 'b' | 'draw';
export interface MatchState {
  heads: Map<number, BoardNode>;
  charges: { w: number; b: number };
  turn: Color;
  config: Config5D;
  history: string[];
  pendingWin: Color | null;   // кому дано окно спасения
  drawOffer: Color | null;
  result: MatchStatus;
  created: { w: number; b: number };   // сколько веток создал каждый
  owners: Map<number, Color>;          // l → создатель (корня тут нет)
  order: number[];                     // порядок создания веток
}
export type SubMove =
  | { kind: 'board'; timeline: number; move: BoardMove }
  | { kind: 'pass'; timeline: number }
  | { kind: 'timeJump'; timeline: number; square: number; toPly: number; capture: boolean }
  | { kind: 'hop'; timeline: number; square: number; toTimeline: number; capture: boolean };

const other = (c: Color): Color => (c === 'w' ? 'b' : 'w');
const removeAt = (b: Board, sq: number): Board =>
  ({ w: b.w & ~bit(sq), b: b.b & ~bit(sq), k: b.k & ~bit(sq) });
const addKing = (b: Board, c: Color, sq: number): Board =>
  c === 'w' ? { ...b, w: b.w | bit(sq), k: b.k | bit(sq) } : { ...b, b: b.b | bit(sq), k: b.k | bit(sq) };

export const timelineIds = (s: MatchState): number[] => [...s.heads.keys()].sort((a, b) => a - b);
export const present = (s: MatchState): number =>
  Math.min(...activeTimelines(s).map(l => s.heads.get(l)!.ply));

export function inactiveTimelines(s: MatchState): number[] {
  if (s.config.branching.mode !== 'imbalance') return [];
  const limit = s.config.branching.limit;
  const exW = Math.max(0, s.created.w - s.created.b - limit);
  const exB = Math.max(0, s.created.b - s.created.w - limit);
  const wOwn = s.order.filter(l => s.owners.get(l) === 'w');
  const bOwn = s.order.filter(l => s.owners.get(l) === 'b');
  const out: number[] = [];
  if (exW > 0) out.push(...wOwn.slice(wOwn.length - exW));   // последние созданные
  if (exB > 0) out.push(...bOwn.slice(bOwn.length - exB));
  return out;
}
export const activeTimelines = (s: MatchState): number[] => {
  const off = new Set(inactiveTimelines(s));
  return timelineIds(s).filter(l => !off.has(l));
};

export const isActive = (s: MatchState, l: number): boolean =>
  !inactiveTimelines(s).includes(l);

// Ключ повторения: БЕЗ ply (иначе состояние никогда не повторится)
export function stateKey(s: MatchState): string {
  const parts = timelineIds(s).map(l => {
    const h = s.heads.get(l)!;
    return `${l}|${h.board.w >>> 0},${h.board.b >>> 0},${h.board.k >>> 0}|${h.turn}`;
  });
  return `${parts.join(';')}#${s.turn}#${s.charges.w},${s.charges.b}#${s.created.w},${s.created.b}`;
}

export function startMatch(config: Config5D = DEFAULT_CONFIG): MatchState {
  const errs = validateConfig(config);
  if (errs.length) throw new Error(`Некорректная конфигурация: ${errs.join('; ')}`);
  const root: BoardNode = { board: initial(), turn: 'w', parent: null, ply: 0, timeline: 0,
                            captured: emptyCaptured(), quietPlies: 0 };
  const free = config.branching.mode === 'imbalance';
  const s: MatchState = {
    heads: new Map([[0, root]]),
    charges: free ? { w: Infinity, b: Infinity }
                  : { w: config.branching.limit, b: config.branching.limit },
    turn: 'w', config, history: [], pendingWin: null, drawOffer: null, result: 'ongoing',
    created: { w: 0, b: 0 }, owners: new Map(), order: [],
  };
  s.history = [stateKey(s)];
  return s;
}

export function nodeAtPly(head: BoardNode, ply: number): BoardNode | null {
  let n: BoardNode | null = head;
  while (n && n.ply > ply) n = n.parent;
  return n && n.ply === ply ? n : null;
}

export function boardMoves(s: MatchState, l: number): BoardMove[] {
  const h = s.heads.get(l);
  return h && h.turn === s.turn && s.result === 'ongoing' ? generateMoves(h.board, s.turn) : [];
}

// путешествия (общие помощники работают для любого цвета — нужно для оценки выбитости)
function timeTargetsFor(s: MatchState, l: number, sq: number, color: Color) {
  const h = s.heads.get(l);
  const cap = s.config.maxTimelines;
  if (!h || s.charges[color] <= 0 || (cap > 0 && s.heads.size >= cap)) return [];
  if (!isActive(s, l)) return [];
  const mine = color === 'w' ? h.board.w : h.board.b;
  if (!(mine & h.board.k & bit(sq))) return [];
  if (generateMoves(h.board, color).some(m => m.captured.length > 0)) return [];

  // Наша же дамка на этой клетке — это та же самая фигура, а не препятствие.
  // Проматываем её собственные снимки, иначе прыжок невозможен всегда.
  const selfAt = (b: Board) => ((color === 'w' ? b.w : b.b) & b.k & bit(sq)) !== 0;
  let n = h.parent;
  while (n && selfAt(n.board)) n = n.parent;

  const out: { ply: number; capture: boolean }[] = [];
  while (n) {
    if (occ(n.board) & bit(sq)) {
      const enemy = color === 'w' ? n.board.b : n.board.w;
      if (s.config.timeCapture === 'A' && (enemy & bit(sq))) out.push({ ply: n.ply, capture: true });
      break;                       // чужая или своя другая фигура — стена
    }
    out.push({ ply: n.ply, capture: false });
    n = n.parent;
  }
  return out;
}
export function timeTargets(s: MatchState, l: number, sq: number) {
  const h = s.heads.get(l);
  return h && h.turn === s.turn ? timeTargetsFor(s, l, sq, s.turn) : [];
}

function hopTargetsFor(s: MatchState, l: number, sq: number, color: Color): 
{ timeline: number; capture: boolean }[] 
{
  if (!s.config.lHop) return [];
  const h = s.heads.get(l);
  const P = present(s);
  if (!h || h.ply !== P) return [];
  if (!isActive(s, l)) return [];
  const mine = color === 'w' ? h.board.w : h.board.b;
  if (!(mine & h.board.k & bit(sq))) return [];
  if (generateMoves(h.board, color).some(m => m.captured.length > 0)) return [];

  const ids = timelineIds(s);
  const i = ids.indexOf(l);
  const out: { timeline: number; capture: boolean }[] = [];
  
  for (const dir of [-1, 1]) {
    for (let j = i + dir; j >= 0 && j < ids.length; j += dir) {
      const t = ids[j];
      if (!isActive(s, t)) break;
      const th = s.heads.get(t)!;
      const at = nodeAtPly(th, P);
      const occupied = at ? (occ(at.board) & bit(sq)) !== 0 : false;
      const enemyAt = at ? ((color === 'w' ? at.board.b : at.board.w) & bit(sq)) !== 0 : false;
      const targetMine = color === 'w' ? th.board.w : th.board.b;

      if (occupied) {
        if (s.config.hopCapture && enemyAt && th.ply === P && (s.config.rescue || targetMine !== 0))
          out.push({ timeline: t, capture: true });
        break;                       // пройти сквозь занятую клетку нельзя
      }
      if (th.ply !== P) continue;    // не на фронте — не цель, но проходимо
      if (!s.config.rescue && targetMine === 0) continue;
      out.push({ timeline: t, capture: false });
    }
  }
  return out;
}
export function hopTargets(s: MatchState, l: number, sq: number): 
{ timeline: number; capture: boolean }[] 
{
  const h = s.heads.get(l);
  return h && h.turn === s.turn ? hopTargetsFor(s, l, sq, s.turn) : [];
}

export function canPass(s: MatchState, l: number): boolean {
  const h = s.heads.get(l);
  if (!h || h.turn !== s.turn) return false;
  if (generateMoves(h.board, s.turn).length > 0) return false;
  const mine = s.turn === 'w' ? h.board.w : h.board.b;
  for (const sq of bits(mine & h.board.k))
    if (timeTargets(s, l, sq).length > 0 || hopTargets(s, l, sq).length > 0) return false;
  return true;
}

export function isEliminated(s: MatchState, l: number, color: Color): boolean {
  const h = s.heads.get(l)!;
  if (generateMoves(h.board, color).length > 0) return false;
  const mine = color === 'w' ? h.board.w : h.board.b;
  for (const sq of bits(mine & h.board.k))
    if (timeTargetsFor(s, l, sq, color).length > 0 || hopTargetsFor(s, l, sq, color).length > 0) return false;
  return true;
}

// Счёт и знаменатель — только по АКТИВным веткам. Неактивные вне настоящего:
// очков не дают и порог не разбавляют. При реактивации входят в оба.
export const scores = (s: MatchState) => {
  const active = activeTimelines(s);
  let w = 0, b = 0;
  for (const l of active) {
    if (isEliminated(s, l, 'b')) w += 2;
    if (isEliminated(s, l, 'w')) b += 2;
  }
  return { w, b, possible: 2 * active.length };
};

export const canEndTurn = (s: MatchState): boolean => {
  const P = present(s);
  for (const l of activeTimelines(s)) {
    const h = s.heads.get(l)!;
    if (h.ply === P && h.turn === s.turn) return false;
  }
  return true;
};

function successor(h: BoardNode, board: Board, captured: Captured, quietPlies: number): BoardNode {
  return { board, turn: other(h.turn), parent: h, ply: h.ply + 1, timeline: h.timeline, captured, quietPlies };
}
function addCaptured(c: Captured, victim: Color, board: Board, squares: number[]): Captured {
  const out: Captured = { w: { ...c.w }, b: { ...c.b } };
  for (const sq of squares) out[victim][(board.k & bit(sq)) ? 'kings' : 'men']++;
  return out;
}

function endTurn(s: MatchState): MatchState {
  const next: MatchState = { ...s, turn: other(s.turn), drawOffer: null };
  const k = stateKey(next);
  next.history = [...s.history, k];
  if (next.history.filter(x => x === k).length >= 3) { next.result = 'draw'; return next; }
  if (s.config.drawByQuietPlies &&
      activeTimelines(next).every(l => next.heads.get(l)!.quietPlies >= DRAW_QUIET_PLIES)) {
    next.result = 'draw'; return next;
  }
  const sc = scores(next), half = sc.possible / 2;
  const leader: Color | null = sc.w > half ? 'w' : sc.b > half ? 'b' : null;
  if (!s.config.rescueWindow) {                 // мгновенная фиксация победы
    if (leader) next.result = leader;
    next.pendingWin = null;
    return next;
  }
  if (next.pendingWin && sc[next.pendingWin] > half) { next.result = next.pendingWin; return next; }
  next.pendingWin = leader;                     // окно спасения — один ход
  return next;
}

export function legalSubMoves(s: MatchState, l: number): SubMove[] {
  if (s.result !== 'ongoing') return [];
  const out: SubMove[] = boardMoves(s, l).map(move => ({ kind: 'board', timeline: l, move }));
  const h = s.heads.get(l);
  if (h && h.turn === s.turn) {
    const mine = s.turn === 'w' ? h.board.w : h.board.b;
    for (const sq of bits(mine & h.board.k)) {
      for (const t of timeTargets(s, l, sq))
        out.push({ kind: 'timeJump', timeline: l, square: sq, toPly: t.ply, capture: t.capture });
      for (const to of hopTargets(s, l, sq))
        out.push({ kind: 'hop', timeline: l, square: sq, toTimeline: to.timeline, capture: to.capture });
    }
    if (canPass(s, l)) out.push({ kind: 'pass', timeline: l });
  }
  return out;
}

export function applySubMove(s: MatchState, mv: SubMove): MatchState {
  if (s.result !== 'ongoing') throw new Error('Матч завершён');
  const h = s.heads.get(mv.timeline);
  if (!h || h.turn !== s.turn) throw new Error(`На таймлайне ${mv.timeline} не очередь ${s.turn}`);
  const heads = new Map(s.heads), charges = { ...s.charges };
  const created = { ...s.created }, owners = new Map(s.owners), order = [...s.order];

  if (mv.kind === 'board') {
    const legal = generateMoves(h.board, s.turn).find(m => sameMove(m, mv.move));
    if (!legal) throw new Error('Недопустимый ход по доске');
    const wasKing = (h.board.k & bit(legal.path[0])) !== 0;
    const q = legal.captured.length > 0 || !wasKing ? 0 : h.quietPlies + 1;
    const cap = addCaptured(h.captured, other(s.turn), h.board, legal.captured);
    heads.set(mv.timeline, successor(h, applyMove(h.board, legal, s.turn), cap, q));
  } else if (mv.kind === 'pass') {
    if (!canPass(s, mv.timeline)) throw new Error('Пас разрешён только при отсутствии ходов');
    heads.set(mv.timeline, successor(h, h.board, h.captured, h.quietPlies + 1)); // пас = тихий полуход
  } else if (mv.kind === 'timeJump') {
    const t = timeTargets(s, mv.timeline, mv.square).find(x => x.ply === mv.toPly && x.capture === mv.capture);
    if (!t) throw new Error('Недопустимый прыжок во времени');
    const target = nodeAtPly(h, mv.toPly)!;
    const ids = timelineIds(s);
    const newL = s.turn === 'w' ? Math.max(...ids) + 1 : Math.min(...ids) - 1;
    let bb = target.board, cap = target.captured;
    if (t.capture) { cap = addCaptured(cap, other(s.turn), bb, [mv.square]); bb = removeAt(bb, mv.square); }
    heads.set(newL, { board: addKing(bb, s.turn, mv.square), turn: other(s.turn), parent: target,
                      ply: target.ply + 1, timeline: newL, captured: cap,
                      quietPlies: t.capture ? 0 : target.quietPlies + 1 });
    heads.set(mv.timeline, successor(h, removeAt(h.board, mv.square), h.captured, h.quietPlies + 1));
    created[s.turn]++; owners.set(newL, s.turn); order.push(newL);
    charges[s.turn]--;
    } else {
      const t = hopTargets(s, mv.timeline, mv.square)
        .find(x => x.timeline === mv.toTimeline && x.capture === mv.capture);
      if (!t) throw new Error('Недопустимый перескок между таймлайнами');
      const th = heads.get(mv.toTimeline)!;
      let dst = th.board, cap = th.captured;
      if (t.capture) {
        cap = addCaptured(cap, other(s.turn), dst, [mv.square]);
        dst = removeAt(dst, mv.square);
      }
      heads.set(mv.timeline, successor(h, removeAt(h.board, mv.square), h.captured, h.quietPlies + 1));
      heads.set(mv.toTimeline, successor(th, addKing(dst, s.turn, mv.square), cap,
                                        t.capture ? 0 : th.quietPlies + 1));
    }

  const next: MatchState = { ...s, heads, charges, created, owners, order };
  return canEndTurn(next) ? endTurn(next) : next;
}

function placePieces(pieces: SetupPiece[]): { ok: true; board: Board } | { ok: false; errors: string[] } {
  const errors: string[] = [];
  const seen = new Set<number>();
  const count = { w: 0, b: 0 };
  let bd = empty();
  for (const p of pieces) {
    if (!Number.isInteger(p.x) || !Number.isInteger(p.y) || !onBoard(p.x, p.y)) {
      errors.push(`Координаты (${p.x}, ${p.y}) вне доски 8x8`); continue;
    }
    const at = `${p.x},${p.y}`;
    if ((p.x + p.y) % 2 !== 0) { errors.push(`${at}: светлая клетка`); continue; }
    const i = idx(p.x, p.y);
    if (seen.has(i)) { errors.push(`${at}: две фигуры на одной клетке`); continue; }
    seen.add(i);
    if (p.color !== 'w' && p.color !== 'b') { errors.push(`${at}: неизвестный цвет`); continue; }
    count[p.color]++;
    if (!p.king && p.y === (p.color === 'w' ? 7 : 0))
      errors.push(`${at}: простая на последнем ряду обязана быть дамкой`);
    bd = put(bd, i, p.color, p.king);
  }
  if (count.w > 12 || count.b > 12) errors.push('Не более 12 фигур каждого цвета');
  return errors.length ? { ok: false, errors } : { ok: true, board: bd };
}

// Сценарий: цепочка досок одного таймлайна. Очередь чередуется назад от головы.
export function createMatch(setup: MatchSetup, config: Config5D = DEFAULT_CONFIG): MatchState {
  const errs = validateConfig(config);
  if (errs.length) throw new Error(`Некорректная конфигурация: ${errs.join('; ')}`);
  if (!setup.history.length) throw new Error('Сценарий должен содержать хотя бы одну доску');

  const boards: Board[] = [];
  for (let i = 0; i < setup.history.length; i++) {
    const r = placePieces(setup.history[i]);
    if (!r.ok) throw new Error(`Доска ${i}: ${r.errors.join('; ')}`);
    boards.push(r.board);
  }

  const n = boards.length;
  let node: BoardNode | null = null;
  for (let i = 0; i < n; i++) {
    const flips = n - 1 - i;
    const turn: Color = flips % 2 === 0 ? setup.turn : other(setup.turn);
    node = { board: boards[i], turn, parent: node, ply: i, timeline: 0,
             captured: emptyCaptured(), quietPlies: 0 };
  }
  const head = node!;
  const free = config.branching.mode === 'imbalance';
  const ch = setup.charges ?? (free ? { w: Infinity, b: Infinity }
                                  : { w: config.branching.limit, b: config.branching.limit });
  const s: MatchState = {
    heads: new Map([[0, head]]), charges: { ...ch }, turn: setup.turn, config,
    history: [], pendingWin: null, drawOffer: null, result: 'ongoing',
    created: { w: 0, b: 0 }, owners: new Map(), order: [],
  };
  if (legalSubMoves(s, 0).length === 0)
    throw new Error('У стороны, которой предоставлен ход, нет легальных подходов');
  s.history = [stateKey(s)];
  return s;
}

export function offerDraw(s: MatchState): MatchState {
  if (!s.config.drawByAgreement) throw new Error('Ничья по соглашению отключена');
  if (s.result !== 'ongoing') throw new Error('Матч завершён');
  return { ...s, drawOffer: s.turn };
}
export function acceptDraw(s: MatchState): MatchState {
  if (!s.drawOffer || s.drawOffer === s.turn) throw new Error('Нет предложения ничьей от соперника');
  return { ...s, result: 'draw', drawOffer: null };
}
export const declineDraw = (s: MatchState): MatchState => ({ ...s, drawOffer: null });

export const quietPliesMin = (s: MatchState): number =>
  Math.min(...[...s.heads.values()].map(h => h.quietPlies));

// Лента досок таймлайна от корня к голове — для отрисовки истории
export function timelineHistory(head: BoardNode): BoardNode[] {
  const out: BoardNode[] = [];
  let n: BoardNode | null = head;
  while (n) { out.push(n); n = n.parent; }
  return out.reverse();
}

// Доски, на которых игрок ОБЯЗАН ещё походить, прежде чем ход передастся
export const pendingBoards = (s: MatchState): number[] => {
  const P = present(s);
  return activeTimelines(s).filter(l => {
    const h = s.heads.get(l)!; return h.ply === P && h.turn === s.turn;
  });
};

export const allSubMoves = (s: MatchState): SubMove[] =>
  s.result === 'ongoing' ? timelineIds(s).flatMap(l => legalSubMoves(s, l)) : [];

// Подходы, продвигающие ход: только доски на фронте с нашей очередью.
// Гарантия прогресса: каждый такой подход увеличивает present → ход завершается.
export const playableSubMoves = (s: MatchState): SubMove[] =>
  s.result === 'ongoing' ? pendingBoards(s).flatMap(l => legalSubMoves(s, l)) : [];

export function sameSubMove(a: SubMove, b: SubMove): boolean {
  if (a.kind !== b.kind || a.timeline !== b.timeline) return false;
  switch (a.kind) {
    case 'board': return b.kind === 'board' && sameMove(a.move, b.move);
    case 'pass': return true;
    case 'timeJump': return b.kind === 'timeJump' && a.square === b.square
                            && a.toPly === b.toPly && a.capture === b.capture;
    case 'hop': return b.kind === 'hop' && a.square === b.square
                       && a.toTimeline === b.toTimeline && a.capture === b.capture;
  }
}