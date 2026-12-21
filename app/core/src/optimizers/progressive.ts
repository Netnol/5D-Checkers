import type { Optimizer } from '../types';
import type { RNG } from '../rng';
import type { AnytimeSession } from './anytime';

export interface ProgressiveOptions<R> {
  maxDepth: number;
  nodesPerStep?: number;                 // бюджет узлов на один проход
  onStep: (result: R, depth: number) => void;
  isCancelled?: () => boolean;
  yieldToLoop?: () => Promise<void>;     // по умолчанию setTimeout(0)
}

const defaultYield = () => new Promise<void>(r => setTimeout(r, 0));

// Прогрессивный поиск: один проход углубления за шаг, между шагами уступаем
// событийному циклу — поэтому отмена и интерфейс отзывчивы.
// Возвращает последний завершённый результат либо null, если отменили до первого шага.
export async function runProgressive<P, R>(
  optimizer: Optimizer<P, R>,
  problem: P,
  baseParams: Record<string, unknown>,
  rng: RNG,
  depthOf: (r: R) => number,
  o: ProgressiveOptions<R>,
): Promise<R | null> {
  const yieldFn = o.yieldToLoop ?? defaultYield;
  let last: R | null = null;
  for (let d = 1; d <= o.maxDepth; d++) {
    if (o.isCancelled?.()) return last;
    await yieldFn();
    if (o.isCancelled?.()) return last;
    const r = optimizer.solve(problem, {
      ...baseParams, maxDepth: d, maxNodes: o.nodesPerStep, timeMs: undefined,
    }, rng);
    if (depthOf(r) < d) break;           // бюджет не пустил глубже — дальше не идём
    last = r;
    o.onStep(r, d);
  }
  return last;
}

export interface SessionOptions<R> {
  onStep?: (result: R, depth: number) => void;
  isCancelled?: () => boolean;
  sliceMs?: number;              // длина одного среза, по умолчанию 50 мс
  maxSlices?: number;            // предохранитель для тестов, не для интерфейса
  yieldToLoop?: () => Promise<void>;
}

// Драйвер сессии: срез работы -> уступка цикла -> проверка отмены.
// Отмена срабатывает внутри прохода глубины; прогресс не теряется.
// Возвращает последний завершённый результат либо null, если отменили до первого.
export async function runSession<R>(
  session: AnytimeSession<R>, o: SessionOptions<R> = {},
): Promise<R | null> {
  const yieldFn = o.yieldToLoop ?? defaultYield;
  let last: R | null = null;
  let slices = 0;
  while (!session.done) {
    if (o.isCancelled?.()) return last;
    const st = session.step(o.sliceMs ?? 50);
    if (st.result) last = st.result;
    if (st.completed && st.result) o.onStep?.(st.result, st.depth);
    if (session.done) break;
    if (o.maxSlices !== undefined && ++slices >= o.maxSlices) break;
    await yieldFn();
  }
  return last;
}