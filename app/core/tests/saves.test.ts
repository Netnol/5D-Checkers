import { describe, it, expect } from 'vitest';
import { saveClassic, saveMatch, listSaves, loadSave, deleteSave } from '../src/saves';
import type { KVStorage } from '../src/saves';
import { newRecord, appendPly } from '../src/notation';
import { newMatchRecord, appendSubMove } from '../src/notation5d';
import { start, legalMoves, play, status } from '../src/game';
import { startMatch, applySubMove, playableSubMoves } from '../src/state';

class MemStorage implements KVStorage {
  private m = new Map<string, string>();
  get length() { return this.m.size; }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, v); }
  removeItem(k: string) { this.m.delete(k); }
}

describe('сохранения', () => {
  it('классика: сохранение, список, загрузка готовой позиции', () => {
    const st = new MemStorage();
    let p = start(); let rec = newRecord();
    const mv = legalMoves(p)[0];
    rec = appendPly(rec, mv); p = play(p, mv);
    const id = saveClassic(st, rec, status(p));
    expect(listSaves(st).length).toBe(1);
    const loaded = loadSave(st, id)!;
    expect(loaded.kind).toBe('classic');
    if (loaded.kind === 'classic') expect(loaded.position.board).toEqual(p.board);
  });

  it('5D: сохранение и загрузка готового состояния', () => {
    const st = new MemStorage();
    let s = startMatch(); let rec = newMatchRecord();
    const mv = playableSubMoves(s)[0];
    rec = appendSubMove(rec, mv); s = applySubMove(s, mv);
    const id = saveMatch(st, rec, s.result);
    const sum = listSaves(st)[0];
    expect(sum.kind).toBe('5d');
    expect(sum.moves).toBe(1);
    const loaded = loadSave(st, id)!;
    expect(loaded.kind).toBe('5d');
    if (loaded.kind === '5d') {
      expect(loaded.state.heads.get(0)!.board).toEqual(s.heads.get(0)!.board);
      expect(loaded.state.turn).toBe(s.turn);
    }
  });

  it('удаление и пропуск битых записей', () => {
    const st = new MemStorage();
    const id = saveMatch(st, newMatchRecord(), 'ongoing');
    st.setItem('checkers5d:save:5d:broken', '{не json');
    st.setItem('посторонний ключ', 'x');
    expect(listSaves(st).length).toBe(1);
    deleteSave(st, id);
    expect(listSaves(st).length).toBe(0);
  });
});