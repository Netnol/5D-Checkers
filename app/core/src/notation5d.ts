import { sqX, sqY } from './board';
import type { MatchState, SubMove, Config5D } from './state';
import { startMatch, applySubMove, DEFAULT_CONFIG } from './state';

export const MATCH_RECORD_VERSION = 1;
export interface Match5DRecord {
  version: 1;
  config: Config5D;
  moves: SubMove[];
  meta?: { seed?: number; createdAt?: string; note?: string };
}

export const newMatchRecord = (config: Config5D = DEFAULT_CONFIG, meta?: Match5DRecord['meta']): Match5DRecord =>
  ({ version: MATCH_RECORD_VERSION, config, moves: [], meta });

export const appendSubMove = (r: Match5DRecord, mv: SubMove): Match5DRecord =>
  ({ ...r, moves: [...r.moves, mv] });

export const truncateMatch = (r: Match5DRecord, n: number): Match5DRecord =>
  ({ ...r, moves: r.moves.slice(0, Math.max(0, Math.min(n, r.moves.length))) });

export function stateAt(r: Match5DRecord, n: number): MatchState {
  let s = startMatch(r.config);
  const k = Math.max(0, Math.min(n, r.moves.length));
  for (let i = 0; i < k; i++) {
    try { s = applySubMove(s, r.moves[i]); }
    catch (e) { throw new Error(`Подход ${i + 1}: ${(e as Error).message}`); }
  }
  return s;
}

export function statesOf(r: Match5DRecord): MatchState[] {
  const out: MatchState[] = [startMatch(r.config)];
  for (let i = 0; i < r.moves.length; i++) {
    try { out.push(applySubMove(out[i], r.moves[i])); }
    catch (e) { throw new Error(`Подход ${i + 1}: ${(e as Error).message}`); }
  }
  return out;
}

export function validateMatchRecord(r: Match5DRecord): string[] {
  const e: string[] = [];
  if (r.version !== MATCH_RECORD_VERSION) e.push(`Версия записи ${r.version} не поддерживается`);
  if (!Array.isArray(r.moves)) { e.push('Поле moves должно быть массивом'); return e; }
  try { statesOf(r); } catch (err) { e.push((err as Error).message); }
  return e;
}

export const matchToJSON = (r: Match5DRecord): string => JSON.stringify(r);

export function matchFromJSON(text: string): { ok: true; record: Match5DRecord } | { ok: false; errors: string[] } {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return { ok: false, errors: ['Некорректный JSON'] }; }
  const r = raw as Match5DRecord;
  if (!r || typeof r !== 'object') return { ok: false, errors: ['Запись должна быть объектом'] };
  if (!r.config) return { ok: false, errors: ['Отсутствует config'] };
  const errors = validateMatchRecord(r);
  return errors.length ? { ok: false, errors } : { ok: true, record: r };
}

const sq = (i: number): string => `${'abcdefgh'[sqX(i)]}${sqY(i) + 1}`;

export function subMoveToString(m: SubMove): string {
  switch (m.kind) {
    case 'board': {
      const cap = m.move.captured.length > 0;
      return `${cap ? 'C' : 'M'}@${m.timeline}:` + m.move.path.map(sq).join(cap ? ':' : '-');
    }
    case 'pass': return `P@${m.timeline}`;
    case 'timeJump': return `T@${m.timeline}:${sq(m.square)}→t${m.toPly}${m.capture ? 'x' : ''}`;
    case 'hop': return `L@${m.timeline}:${sq(m.square)}→l${m.toTimeline}`;
  }
}

export const matchToString = (r: Match5DRecord): string => r.moves.map(subMoveToString).join('; ');