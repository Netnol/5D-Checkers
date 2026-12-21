import type { GameRecord, Match5DRecord, EvalWeights, Eval5DWeights,
              BoardMove, SubMove } from '@checkers5d/core';

type AnyRecord = GameRecord | Match5DRecord;
type Weights = EvalWeights | Eval5DWeights;

export interface StepInfo {
  depth: number; value: number; percent: number;
  nodes: number; timeMs: number; move: BoardMove | SubMove | null;
}
export interface DoneInfo {
  completedDepth: number; stoppedBy?: string; value: number; percent: number;
}
export interface BotMoveInfo {
  move: BoardMove | SubMove | null; value: number;
  completedDepth: number; stoppedBy?: string;
}
export interface AnalyzeOpts { sliceMs?: number; weights?: Weights }
export interface BotMoveOpts extends AnalyzeOpts { maxDepth?: number }

export function createAnalysisClient() {
  const worker = new Worker(new URL('./analysis.worker.ts', import.meta.url), { type: 'module' });
  let nextId = 1;
  const handlers = new Map<number, (m: Record<string, unknown>) => void>();

  worker.onmessage = (e: MessageEvent<Record<string, unknown>>) => {
    const h = handlers.get(e.data.id as number);
    if (h) h(e.data);
  };

  function send(payload: Record<string, unknown>, onMsg: (m: Record<string, unknown>) => void) {
    const id = nextId++;
    handlers.set(id, onMsg);
    worker.postMessage({ id, ...payload });
    return id;
  }

  return {
    // Анализ: без потолка глубины, останавливается отменой или найденной победой
    analyze(record: AnyRecord, ply: number,
            onStep: (s: StepInfo) => void,
            onDone: (d: DoneInfo | null) => void,
            opts: AnalyzeOpts = {}) {
      return send({ type: 'analyze', record, ply, ...opts }, (m) => {
        const id = m.id as number;
        if (m.type === 'step') onStep(m as unknown as StepInfo);
        else if (m.type === 'done') { onDone(m as unknown as DoneInfo); handlers.delete(id); }
        else if (m.type === 'cancelled') { onDone(null); handlers.delete(id); }
        else if (m.type === 'error') { console.error(m.message); onDone(null); handlers.delete(id); }
      });
    },

    // Ход бота: maxDepth — сложность, по умолчанию 3
    botMove(record: AnyRecord, ply: number, opts: BotMoveOpts = {}): Promise<BotMoveInfo | null> {
      return new Promise((resolve) => {
        const id = send({ type: 'botMove', record, ply, ...opts }, (m) => {
          if (m.type === 'botMove') { resolve(m as unknown as BotMoveInfo); handlers.delete(id); }
          else if (m.type === 'cancelled' || m.type === 'error') { resolve(null); handlers.delete(id); }
        });
      });
    },

    cancel(id: number) { worker.postMessage({ id, type: 'cancel' }); handlers.delete(id); },
    dispose() { worker.terminate(); handlers.clear(); },
  };
}