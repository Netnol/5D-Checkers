export type u32 = number;
export type Color = 'w' | 'b';
export interface Board { w: u32; b: u32; k: u32 } // k — дамки обоих цветов

export const bit = (i: number): u32 => 1 << i;
export const idx = (x: number, y: number): number => y * 4 + (x >> 1); // только (x+y)%2===0
export const sqX = (i: number): number => ((i >> 2) % 2 === 0 ? (i & 3) * 2 : (i & 3) * 2 + 1);
export const sqY = (i: number): number => i >> 2;
export const onBoard = (x: number, y: number): boolean => x >= 0 && x < 8 && y >= 0 && y < 8;

export const initial = (): Board => ({ w: 0xfff, b: 0xfff << 20, k: 0 });
export const empty = (): Board => ({ w: 0, b: 0, k: 0 });
export const occ = (bd: Board): u32 => bd.w | bd.b;
export const colorAt = (bd: Board, i: number): Color | null =>
  bd.w & bit(i) ? 'w' : bd.b & bit(i) ? 'b' : null;
export const isKing = (bd: Board, i: number): boolean => (bd.k & bit(i)) !== 0;
export const removePiece = (bd: Board, i: number): Board =>
  ({ w: bd.w & ~bit(i), b: bd.b & ~bit(i), k: bd.k & ~bit(i) });
export const put = (bd: Board, i: number, c: Color, king = false): Board => {
  const b2 = removePiece(bd, i);
  return {
    w: c === 'w' ? b2.w | bit(i) : b2.w,
    b: c === 'b' ? b2.b | bit(i) : b2.b,
    k: king ? b2.k | bit(i) : b2.k,
  };
};

export function popcount(x: u32): number {
  x = x - ((x >>> 1) & 0x55555555);
  x = (x & 0x33333333) + ((x >>> 2) & 0x33333333);
  x = (x + (x >>> 4)) & 0x0f0f0f0f;
  return Math.imul(x, 0x01010101) >>> 24;
}
export function* bits(mask: u32): Generator<number> {
  let m = mask;
  while (m !== 0) { const lsb = m & -m; yield 31 - Math.clz32(lsb); m ^= lsb; }
}