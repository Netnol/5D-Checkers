import { describe, it, expect } from 'vitest';
import { bellmanSession, bellman5dSession } from '../src/optimizers/anytime';
import { runSession } from '../src/optimizers/progressive';
import { bellman } from '../src/optimizers/bellman';
import { bellman5d } from '../src/optimizers/bellman5d';
import { start } from '../src/game';
import { startMatch } from '../src/state';
import { mulberry32 } from '../src/rng';

function drain<R>(ses: { done: boolean; step(ms?: number): { result: R | null } }, sliceMs = 1000) {
  let last: R | null = null;
  let guard = 0;
  while (!ses.done && guard++ < 200000) {
    const st = ses.step(sliceMs);
    if (st.result) last = st.result;
  }
  return last;
}

describe('anytime-сессии', () => {
  it('классика: значение совпадает с обычным минимаксом', () => {
    const s = start();
    const r = drain(bellmanSession(s, { maxDepth: 2 }, mulberry32(3)))!;
    const b = bellman.solve(s, { depth: 2 }, mulberry32(3));
    expect(Math.abs(r.value - b.value)).toBeLessThan(1e-9);
    expect(r.completedDepth).toBe(2);
  });

  it('5D: значение совпадает с обычным минимаксом', () => {
    const s = startMatch();
    const r = drain(bellman5dSession(s, { maxDepth: 2 }, mulberry32(3)))!;
    const b = bellman5d.solve(s, { depth: 2 }, mulberry32(3));
    expect(Math.abs(r.value - b.value)).toBeLessThan(1e-9);
  });

  it('микро-срезы не перезапускают поиск: число узлов то же', () => {
    const a = drain(bellmanSession(start(), { maxDepth: 3 }, mulberry32(1)), 1000)!;
    const b = drain(bellmanSession(start(), { maxDepth: 3 }, mulberry32(1)), 0)!;
    expect(b.nodes).toBe(a.nodes);
    expect(b.completedDepth).toBe(a.completedDepth);
  });

  it('отмена внутри прохода сохраняет завершённую глубину', async () => {
    let cancelled = false;
    const ses = bellmanSession(start(), {}, mulberry32(1));   // без лимита глубины
    const r = await runSession(ses, {
      sliceMs: 0,
      isCancelled: () => cancelled,
      onStep: (_res, depth) => { if (depth >= 2) cancelled = true; },
    });
    expect(r).not.toBeNull();
    expect(r!.completedDepth).toBe(2);
  });
  
  it('без maxDepth сессия готова углубляться дальше', () => {
    const ses = bellmanSession(start(), {}, mulberry32(1));
    let guard = 0;
    while (ses.depth < 3 && guard++ < 5000) ses.step(50);
    expect(ses.depth).toBeGreaterThanOrEqual(3);
    expect(ses.done).toBe(false);   // потолка нет, готова считать глубже
  });

  it('отмена до первого среза возвращает null', async () => {
    const ses = bellmanSession(start(), {}, mulberry32(1));
    expect(await runSession(ses, { isCancelled: () => true })).toBeNull();
  });
});