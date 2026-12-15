import { sqX, sqY } from './board';
import type { BoardMove } from './moves';
import { start, play, status } from './game';
import type { Position, Status } from './game';
import { createPosition } from './setup';
import type { SetupRequest } from './setup';

export interface PlayerInfo { kind: 'human' | 'random' | 'bellman'; depth?: number; seed?: number }
export interface GameMeta { white: PlayerInfo; black: PlayerInfo; createdAt?: string; note?: string }
export interface MoveInfo { value?: number; depth?: number; nodes?: number; timeMs?: number } // журнал расчёта
export interface Ply { move: BoardMove; info?: MoveInfo }
export interface GameRecord {
  version: 1;
  setup: SetupRequest | null; // null = стандартная расстановка
  meta: GameMeta;
  plies: Ply[];
}

export const RECORD_VERSION = 1;

export const defaultMeta = (): GameMeta => ({
  white: { kind: 'human' }, black: { kind: 'human' }, createdAt: new Date().toISOString(),
});

export const newRecord = (setup: SetupRequest | null = null, meta: GameMeta = defaultMeta()): GameRecord =>
  ({ version: RECORD_VERSION, setup, meta, plies: [] });

export function startPosition(record: GameRecord): Position {
  if (!record.setup) return start();
  const r = createPosition(record.setup);
  if (!r.ok) throw new Error(`Некорректная начальная позиция: ${r.errors.join('; ')}`);
  return r.position;
}

export const appendPly = (record: GameRecord, move: BoardMove, info?: MoveInfo): GameRecord =>
  ({ ...record, plies: [...record.plies, info ? { move, info } : { move }] });

export const truncate = (record: GameRecord, ply: number): GameRecord =>
  ({ ...record, plies: record.plies.slice(0, Math.max(0, Math.min(ply, record.plies.length))) });

export function positionAt(record: GameRecord, ply: number): Position {
  let p = startPosition(record);
  const n = Math.max(0, Math.min(ply, record.plies.length));
  for (let i = 0; i < n; i++) {
    try { p = play(p, record.plies[i].move); }
    catch (e) { throw new Error(`Полуход ${i + 1}: ${(e as Error).message}`); }
  }
  return p;
}

export function positions(record: GameRecord): Position[] {
  const out: Position[] = [startPosition(record)];
  for (let i = 0; i < record.plies.length; i++) {
    try { out.push(play(out[i], record.plies[i].move)); }
    catch (e) { throw new Error(`Полуход ${i + 1}: ${(e as Error).message}`); }
  }
  return out;
}

export function validateRecord(record: GameRecord): string[] {
  const errors: string[] = [];
  if (record.version !== RECORD_VERSION) errors.push(`Версия записи ${record.version} не поддерживается`);
  if (!Array.isArray(record.plies)) { errors.push('Поле plies должно быть массивом'); return errors; }
  try { positions(record); } catch (e) { errors.push((e as Error).message); }
  return errors;
}

export const toJSON = (record: GameRecord): string => JSON.stringify(record);

export function fromJSON(text: string): { ok: true; record: GameRecord } | { ok: false; errors: string[] } {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return { ok: false, errors: ['Некорректный JSON'] }; }
  const r = raw as GameRecord;
  if (!r || typeof r !== 'object') return { ok: false, errors: ['Запись должна быть объектом'] };
  if (r.version !== RECORD_VERSION)
    return { ok: false, errors: [`Версия записи ${r.version} не поддерживается (ожидается ${RECORD_VERSION})`] };
  if (!Array.isArray(r.plies)) return { ok: false, errors: ['Поле plies должно быть массивом'] };
  for (const p of r.plies) {
    if (!p?.move || !Array.isArray(p.move.path) || !Array.isArray(p.move.captured))
      return { ok: false, errors: ['Каждый полуход должен содержать move.path и move.captured'] };
  }
  const errors = validateRecord(r);
  return errors.length ? { ok: false, errors } : { ok: true, record: r };
}

const sqName = (i: number): string => `${'abcdefgh'[sqX(i)]}${sqY(i) + 1}`;

export const moveToString = (mv: BoardMove): string =>
  mv.path.map(sqName).join(mv.captured.length > 0 ? ':' : '-');

export function recordToString(record: GameRecord): string {
  const parts: string[] = [];
  let i = 0, num = 1;
  if (record.setup?.turn === 'b' && record.plies.length > 0) {
    parts.push(`1... ${moveToString(record.plies[0].move)}`);
    i = 1; num = 2;
  }
  for (; i < record.plies.length; i += 2, num++) {
    const w = moveToString(record.plies[i].move);
    const b = record.plies[i + 1] ? ' ' + moveToString(record.plies[i + 1].move) : '';
    parts.push(`${num}. ${w}${b}`);
  }
  return (record.setup ? '[Setup "custom"] ' : '') + parts.join(' ');
}

export const result = (record: GameRecord): Status => status(positionAt(record, record.plies.length));