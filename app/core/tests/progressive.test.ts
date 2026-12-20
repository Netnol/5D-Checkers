import { describe, it, expect } from 'vitest';
import { runProgressive } from '../src/optimizers/progressive';
import { bellmanAnytime } from '../src/optimizers/bellman';
import { start } from '../src/game';
import { mulberry32 } from '../src/rng';

const depthOf = (r: { completedDepth?: number; depth: number }) => r.completedDepth ?? r.depth;
const opts = (over: Partial<Parameters<typeof runProgressive>[5]> = {}) => ({
  maxDepth: 3, nodesPerStep: 100000, onStep: () => {}, ...over,
});

describe('прогрессивный поиск', () => {
  it('даёт хотя бы одну завершённую глубину', async () => {
    const steps: number[] = [];
    const r = await runProgressive(bellmanAnytime, start(), {}, mulberry32(1), depthOf,
      opts({ onStep: (_r, d) => steps.push(d) }));
    expect(r).not.toBeNull();
    expect(depthOf(r!)).toBeGreaterThanOrEqual(1);
    expect(steps.length).toBeGreaterThanOrEqual(1);
  });

  it('отмена до первого шага возвращает null', async () => {
    let called = 0;
    const r = await runProgressive(bellmanAnytime, start(), {}, mulberry32(1), depthOf,
      opts({ isCancelled: () => true, onStep: () => { called++; } }));
    expect(r).toBeNull();
    expect(called).toBe(0);
  });

  it('отмена после первого шага сохраняет результат глубины 1', async () => {
    let cancelled = false, called = 0;
    const r = await runProgressive(bellmanAnytime, start(), {}, mulberry32(1), depthOf,
      opts({ isCancelled: () => cancelled, onStep: () => { called++; cancelled = true; } }));
    expect(called).toBe(1);
    expect(depthOf(r!)).toBe(1);
  });

  it('малый бюджет узлов ограничивает глубину', async () => {
    const r = await runProgressive(bellmanAnytime, start(), {}, mulberry32(1), depthOf,
      opts({ maxDepth: 6, nodesPerStep: 50 }));
    expect(depthOf(r!)).toBeGreaterThanOrEqual(1);
    expect(depthOf(r!)).toBeLessThan(6);
  });

  it('без отмены детерминирован по seed', async () => {
    const a = await runProgressive(bellmanAnytime, start(), {}, mulberry32(7), depthOf, opts());
    const b = await runProgressive(bellmanAnytime, start(), {}, mulberry32(7), depthOf, opts());
    expect(a!.value).toBe(b!.value);
    expect(depthOf(a!)).toBe(depthOf(b!));
  });
});