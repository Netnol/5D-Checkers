import type { EvalWeights } from './eval';
import type { Eval5DWeights } from './eval5d';

// Классика: финальный парный прогон, seed 42, 64 партии, глубина 1.
// baseline 0.422 -> 0.641; holdout 0.391 -> 0.656 (прирост воспроизводится).
export const TUNED_WEIGHTS: EvalWeights = {
  men: 1, kings: 4.0595, advance: 0.006394, mobility: 0, backRank: 0.143737,
};

// 5D: четыре прогона настройки не дали воспроизводимого прироста
// (см. docs/05_example.md), поэтому остаются ручные веса.
export const TUNED_5D_WEIGHTS: Eval5DWeights = {
  score: 4, threshold: 12, men: 1, kings: 3, charges: 0.5,
};