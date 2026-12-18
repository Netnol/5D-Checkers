import { popcount, bits, sqY } from './board';
import { generateMoves, quietMobility } from './moves';
import type { Position } from './game';

export interface EvalWeights { men: number; kings: number; advance: number; mobility: number; backRank: number }
export const DEFAULT_WEIGHTS: EvalWeights = { men: 1, kings: 3, advance: 0.05, mobility: 0.1, backRank: 0.15 };
export const WIN_SCORE = 1000;

export interface Features { men: number; kings: number; advance: number; mobility: number; backRank: number }

const WHITE_HOME = 0xf;          // ряд y=0
const BLACK_HOME = 0xf << 28;    // ряд y=7

export function features(p: Position): Features {
  const bd = p.board;
  const wMen = bd.w & ~bd.k, bMen = bd.b & ~bd.k;
  let advW = 0, advB = 0;
  for (const i of bits(wMen)) advW += sqY(i);
  for (const i of bits(bMen)) advB += 7 - sqY(i);
  return {
    men: popcount(wMen) - popcount(bMen),
    kings: popcount(bd.w & bd.k) - popcount(bd.b & bd.k),
    advance: advW - advB,
    mobility: quietMobility(bd, 'w') - quietMobility(bd, 'b'),
    backRank: popcount(bd.w & WHITE_HOME) - popcount(bd.b & BLACK_HOME),
  };
}

// Статическая оценка V_w(s) = w·φ(s). Терминальные позиции обрабатывает поиск.
export function evaluate(p: Position, w: EvalWeights = DEFAULT_WEIGHTS): number {
  const f = features(p);
  return w.men * f.men + w.kings * f.kings + w.advance * f.advance
       + w.mobility * f.mobility + w.backRank * f.backRank;
}

// Для шкалы анализа: 0..100, 50 — равенство
export const barPercent = (v: number): number =>
  Math.round(50 + 50 * Math.tanh(v / 4));