import { bellmanSession, runSession, start, barPercent, mulberry32 } from '@checkers5d/core';

async function main() {
  const ses = bellmanSession(start(), {}, mulberry32(42));   // потолка глубины нет
  let stop = false;
  const timer = setTimeout(() => { stop = true; }, 300);      // отмена извне

  const r = await runSession(ses, {
    sliceMs: 20,
    isCancelled: () => stop,
    onStep: (res, depth) => console.log(
      `глубина ${depth}: V=${res.value.toFixed(3)} шкала=${barPercent(res.value)} ` +
      `узлов=${res.nodes} ${Math.round(res.timeMs)}мс`),
  });
  clearTimeout(timer);

  console.log(r
    ? `итог: глубина ${r.completedDepth}, причина возврата — ${stop ? 'отмена' : r.stoppedBy}`
    : 'отменено до первой завершённой глубины');
}
void main();