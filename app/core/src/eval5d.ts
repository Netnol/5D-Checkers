import { popcount } from './board';
import { scores, timelineIds } from './state';
import type { MatchState } from './state';

export interface Eval5DWeights {
  score: number; threshold: number; men: number; kings: number; charges: number;
}
export const DEFAULT_5D_WEIGHTS: Eval5DWeights = {
  score: 4, threshold: 12, men: 1, kings: 3, charges: 0.5,
};
export const WIN_5D = 10000;
const TAU = 2;

export interface Features5D {
  score: number; threshold: number; men: number; kings: number; charges: number;
}

// Оценка относительно БЕЛЫХ. Все признаки антисимметричны по цветам.
export function features5d(s: MatchState): Features5D {
  const sc = scores(s);
  const half = sc.possible / 2;
  let men = 0, kings = 0;
  for (const l of timelineIds(s)) {
    const b = s.heads.get(l)!.board;
    men += popcount(b.w & ~b.k) - popcount(b.b & ~b.k);
    kings += popcount(b.w & b.k) - popcount(b.b & b.k);
  }
  // в режиме imbalance заряды = Infinity → разность была бы NaN
  const charges = Number.isFinite(s.charges.w) && Number.isFinite(s.charges.b)
    ? s.charges.w - s.charges.b : 0;
  return {
    score: sc.w - sc.b,
    threshold: Math.tanh((sc.w - half) / TAU) - Math.tanh((sc.b - half) / TAU),
    men, kings, charges,
  };
}

export function evaluate5d(s: MatchState, w: Eval5DWeights = DEFAULT_5D_WEIGHTS): number {
  const f = features5d(s);
  return w.score * f.score + w.threshold * f.threshold
       + w.men * f.men + w.kings * f.kings + w.charges * f.charges;
}

export const bar5dPercent = (v: number): number => Math.round(50 + 50 * Math.tanh(v / 8));