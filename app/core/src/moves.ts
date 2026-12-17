import { bit, idx, sqX, sqY, onBoard, occ, bits, removePiece } from './board';
import type { Board, Color, u32 } from './board';

export interface BoardMove { path: number[]; captured: number[] } // path[0] — откуда, путь приземлений
const DIRS: ReadonlyArray<readonly [number, number]> = [[1, 1], [1, -1], [-1, 1], [-1, -1]];

export function generateMoves(bd: Board, color: Color): BoardMove[] {
  const mine = color === 'w' ? bd.w : bd.b;
  const captures: BoardMove[] = [];
  for (const from of bits(mine)) {
    const king = (bd.k & bit(from)) !== 0;
    dfs(removePiece(bd, from), color, from, king, 0, [from], captures);
  }
  if (captures.length > 0) return captures; // взятие обязательно

  const quiet: BoardMove[] = [];
  for (const from of bits(mine)) {
    const x = sqX(from), y = sqY(from);
    const king = (bd.k & bit(from)) !== 0;
    const dirs = king ? DIRS : (color === 'w' ? [[1, 1], [-1, 1]] : [[1, -1], [-1, -1]]);
    for (const [dx, dy] of dirs) {
      let cx = x + dx, cy = y + dy;
      while (onBoard(cx, cy) && !(occ(bd) & bit(idx(cx, cy)))) {
        quiet.push({ path: [from, idx(cx, cy)], captured: [] });
        if (!king) break;
        cx += dx; cy += dy;
      }
    }
  }
  return quiet;
}

function dfs(bd: Board, color: Color, pos: number, king: boolean,
             capMask: u32, path: number[], out: BoardMove[]): void {
  const x = sqX(pos), y = sqY(pos);
  const enemy = color === 'w' ? bd.b : bd.w;
  let extended = false;
  for (const [dx, dy] of DIRS) {
    if (!king) {
      const mx = x + dx, my = y + dy, lx = x + 2 * dx, ly = y + 2 * dy;
      if (!onBoard(mx, my) || !onBoard(lx, ly)) continue;
      const mi = idx(mx, my), li = idx(lx, ly);
      if ((enemy & bit(mi)) !== 0 && (capMask & bit(mi)) === 0 && (occ(bd) & bit(li)) === 0) {
        extended = true;
        const promotes = color === 'w' ? ly === 7 : ly === 0; // превращение в бою — продолжаем как дамка
        dfs(bd, color, li, king || promotes, capMask | bit(mi), [...path, li], out);
      }
    } else {
      let cx = x + dx, cy = y + dy;
      while (onBoard(cx, cy) && (occ(bd) & bit(idx(cx, cy))) === 0) { cx += dx; cy += dy; }
      if (!onBoard(cx, cy)) continue;
      const mi = idx(cx, cy);
      if ((enemy & bit(mi)) === 0 || (capMask & bit(mi)) !== 0) continue; // своя или уже битая — стена
      let lx = cx + dx, ly = cy + dy;
      while (onBoard(lx, ly) && (occ(bd) & bit(idx(lx, ly))) === 0) {
        extended = true;
        dfs(bd, color, idx(lx, ly), true, capMask | bit(mi), [...path, idx(lx, ly)], out);
        lx += dx; ly += dy;
      }
    }
  }
  if (!extended && capMask !== 0) out.push({ path, captured: [...bits(capMask)] }); // серию нельзя прервать
}

export function applyMove(bd: Board, mv: BoardMove, color: Color): Board {
  const from = mv.path[0], to = mv.path[mv.path.length - 1];
  const wasKing = (bd.k & bit(from)) !== 0;
  let b2 = removePiece(bd, from);
  for (const c of mv.captured) b2 = removePiece(b2, c);
  const promotionRow = color === 'w' ? 7 : 0;
  const king = wasKing || mv.path.slice(1).some(i => sqY(i) === promotionRow);
  return {
    w: color === 'w' ? b2.w | bit(to) : b2.w,
    b: color === 'b' ? b2.b | bit(to) : b2.b,
    k: king ? b2.k | bit(to) : b2.k,
  };
}

export function quietMobility(bd: Board, color: Color): number {
  const mine = color === 'w' ? bd.w : bd.b;
  const occupied = occ(bd);
  let n = 0;
  for (const from of bits(mine)) {
    const x = sqX(from), y = sqY(from);
    const king = (bd.k & bit(from)) !== 0;
    const dirs = king ? DIRS : (color === 'w' ? [[1, 1], [-1, 1]] : [[1, -1], [-1, -1]]);
    for (const [dx, dy] of dirs) {
      let cx = x + dx, cy = y + dy;
      while (onBoard(cx, cy) && !(occupied & bit(idx(cx, cy)))) {
        n++;
        if (!king) break;
        cx += dx; cy += dy;
      }
    }
  }
  return n;
}
