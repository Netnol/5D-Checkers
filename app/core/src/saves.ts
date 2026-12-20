import type { GameRecord } from './notation';
import { fromJSON, positionAt } from './notation';
import type { Match5DRecord } from './notation5d';
import { matchFromJSON, stateAt } from './notation5d';
import type { Position, Status } from './game';
import type { MatchState, MatchStatus } from './state';

// Подмножество Web Storage API: localStorage подходит структурно.
export interface KVStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  key(index: number): string | null;
  readonly length: number;
}

export type SaveKind = 'classic' | '5d';
export type SaveResult = 'ongoing' | 'w' | 'b' | 'draw';

export interface SaveSummary {
  id: string; kind: SaveKind; createdAt: string;
  moves: number; result: SaveResult; finished: boolean; label: string;
}

interface Envelope {
  kind: SaveKind; id: string; createdAt: string;
  moves: number; result: SaveResult; label: string; record: unknown;
}

const PREFIX = 'checkers5d:save:';
const keyOf = (kind: SaveKind, id: string) => `${PREFIX}${kind}:${id}`;
const norm = (s: Status): SaveResult => s === 'white' ? 'w' : s === 'black' ? 'b' : s === 'draw' ? 'draw' : 'ongoing';

export const newSaveId = (): string =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

function put(storage: KVStorage, env: Envelope): string {
  storage.setItem(keyOf(env.kind, env.id), JSON.stringify(env));
  return env.id;
}

export function saveClassic(storage: KVStorage, rec: GameRecord, status: Status, id = newSaveId()): string {
  const result = norm(status);
  return put(storage, {
    kind: 'classic', id, createdAt: new Date().toISOString(),
    moves: rec.plies.length, result,
    label: `Классика · ${rec.plies.length} полуходов · ${result}`, record: rec,
  });
}

export function saveMatch(storage: KVStorage, rec: Match5DRecord, result: MatchStatus, id = newSaveId()): string {
  return put(storage, {
    kind: '5d', id, createdAt: new Date().toISOString(),
    moves: rec.moves.length, result,
    label: `5D · ${rec.moves.length} подходов · ${result}`, record: rec,
  });
}

// Для меню: читает только конверты, партии не реплеит.
export function listSaves(storage: KVStorage): SaveSummary[] {
  const out: SaveSummary[] = [];
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (!k || !k.startsWith(PREFIX)) continue;
    try {
      const e = JSON.parse(storage.getItem(k)!) as Envelope;
      out.push({ id: e.id, kind: e.kind, createdAt: e.createdAt, moves: e.moves,
                 result: e.result, finished: e.result !== 'ongoing', label: e.label });
    } catch { /* битая запись пропускается */ }
  }
  return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export type LoadedSave =
  | { kind: 'classic'; summary: SaveSummary; record: GameRecord; position: Position }
  | { kind: '5d'; summary: SaveSummary; record: Match5DRecord; state: MatchState };

// Один вызов: сразу отдаёт готовое к игре состояние нужного типа.
export function loadSave(storage: KVStorage, id: string): LoadedSave | null {
  for (const kind of ['classic', '5d'] as SaveKind[]) {
    const raw = storage.getItem(keyOf(kind, id));
    if (!raw) continue;
    let env: Envelope;
    try { env = JSON.parse(raw) as Envelope; } catch { return null; }
    const summary: SaveSummary = {
      id: env.id, kind: env.kind, createdAt: env.createdAt, moves: env.moves,
      result: env.result, finished: env.result !== 'ongoing', label: env.label,
    };
    const text = JSON.stringify(env.record);
    if (kind === 'classic') {
      const r = fromJSON(text);
      if (!r.ok) return null;
      return { kind, summary, record: r.record, position: positionAt(r.record, r.record.plies.length) };
    }
    const r = matchFromJSON(text);
    if (!r.ok) return null;
    return { kind, summary, record: r.record, state: stateAt(r.record, r.record.moves.length) };
  }
  return null;
}

export function deleteSave(storage: KVStorage, id: string): void {
  for (const kind of ['classic', '5d'] as SaveKind[]) storage.removeItem(keyOf(kind, id));
}