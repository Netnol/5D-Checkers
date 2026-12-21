/// <reference lib="webworker" />
import {
  runSession,
  bellmanSession, bellman5dSession,
  positionAt, stateAt,
  barPercent, bar5dPercent,
  TUNED_WEIGHTS, TUNED_5D_WEIGHTS,
  mulberry32,
} from '@checkers5d/core';
import type {
  GameRecord, Match5DRecord, Position, MatchState,
  EvalWeights, Eval5DWeights,
  SearchResult, Search5DResult, AnytimeSession,
} from '@checkers5d/core';

const ctx = self as unknown as DedicatedWorkerGlobalScope;

type AnyRecord = GameRecord | Match5DRecord;
type AnyResult = SearchResult | Search5DResult;
type Weights = EvalWeights | Eval5DWeights;

interface AnalyzeMsg {
  id: number; type: 'analyze';
  record: AnyRecord; ply: number;
  sliceMs?: number; weights?: Weights;
}
interface BotMoveMsg {
  id: number; type: 'botMove';
  record: AnyRecord; ply: number;
  sliceMs?: number; weights?: Weights;
  maxDepth?: number;              // сложность бота, не отзывчивость
}
interface CancelMsg { id: number; type: 'cancel' }
type InMsg = AnalyzeMsg | BotMoveMsg | CancelMsg;

const SLICE_MS = 50;              // один срез работы, мс
const BOT_DEPTH = 3;              // сложность бота по умолчанию

const cancelled = new Set<number>();
const is5d = (r: AnyRecord): r is Match5DRecord => 'config' in r;

ctx.onmessage = async (e: MessageEvent<InMsg>) => {
  const m = e.data;
  if (m.type === 'cancel') {
    cancelled.add(m.id);
    ctx.postMessage({ id: m.id, type: 'cancelled', completedDepth: 0, move: null });
    return;
  }

  const five = is5d(m.record);
  const post = (p: Record<string, unknown>) => ctx.postMessage({ id: m.id, ...p });

  try {
    const problem = five
      ? stateAt(m.record as Match5DRecord, m.ply)
      : positionAt(m.record as GameRecord, m.ply);
    const weights = m.weights ?? (five ? TUNED_5D_WEIGHTS : TUNED_WEIGHTS);
    const percent = five ? bar5dPercent : barPercent;

    // Анализ — без потолка глубины. Ход бота — потолок = сложность.
    const params: Record<string, unknown> = { weights };
    if (m.type === 'botMove') params.maxDepth = m.maxDepth ?? BOT_DEPTH;

    const session: AnytimeSession<AnyResult> = five
      ? bellman5dSession(problem as MatchState, params, mulberry32(1000 + m.ply))
      : bellmanSession(problem as Position, params, mulberry32(1000 + m.ply));

    const r = await runSession(session, {
      sliceMs: m.sliceMs ?? SLICE_MS,
      isCancelled: () => cancelled.has(m.id),
      onStep: (res, depth) => {
        if (m.type === 'analyze') {
          post({ type: 'step', depth, value: res.value, percent: percent(res.value),
                 nodes: res.nodes, timeMs: res.timeMs, move: res.move });
        }
      },
    });

    if (!r) { post({ type: 'cancelled', completedDepth: 0, move: null }); return; }

    const wasCancelled = cancelled.has(m.id);
    const depth = r.completedDepth ?? r.depth;
    if (m.type === 'botMove') {
      post({ type: wasCancelled ? 'cancelled' : 'botMove',
             move: r.move, value: r.value, completedDepth: depth, stoppedBy: r.stoppedBy });
    } else {
      post({ type: wasCancelled ? 'cancelled' : 'done',
             completedDepth: depth, stoppedBy: r.stoppedBy,
             value: r.value, percent: percent(r.value) });
    }
  } catch (err) {
    post({ type: 'error', message: (err as Error).message });
  } finally {
    cancelled.delete(m.id);
  }
};