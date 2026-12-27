import { describe, expect, it } from 'vitest';
import { backupName, backupReady, makeBackup, parseBackup, practiceDb } from '../src/game/backup';
import { COLLECTIONS, initialCouple } from '../src/game/initialState';

const state = () => {
  const s = { user: { uid: 'a', name: 'Ana' }, couple: { ...initialCouple('a', 'Ana', 'ABC234'), coins: 321, zones: { east: true }, story: { chapter: 2 } }, loaded: {} };
  for (const c of COLLECTIONS) { s[c] = {}; s.loaded[c] = true; }
  s.crops['12_25'] = { id: '12_25', type: 'tomato', x: 12, z: 25, plantedAt: 5 };
  s.memories.m1 = { id: 'm1', title: 'Foto', image: 'data:image/jpeg;base64,AAAA' };
  return s;
};

describe('copia de seguridad', () => {
  it('guarda la partida entera y se vuelve a leer igual', () => {
    const s = state(), b = parseBackup(JSON.stringify(makeBackup(s, 1000)));
    expect(b.couple).toMatchObject({ coins: 321, seed: s.couple.seed, story: { chapter: 2 }, zones: { east: true } });
    expect(b.cols.crops['12_25']).toEqual({ type: 'tomato', x: 12, z: 25, plantedAt: 5 });
    expect(Object.keys(b.cols)).toEqual(COLLECTIONS);
  });
  it('no lleva el código de invitación ni toca la partida original', () => {
    const s = state();
    expect(JSON.stringify(makeBackup(s))).not.toContain('ABC234');
    expect(s.couple.inviteCode).toBe('ABC234');
  });
  it('espera a tener todos los datos', () => {
    const s = state(); expect(backupReady(s)).toBe(true);
    delete s.loaded.crafts; expect(backupReady(s)).toBe(false);
    expect(backupReady({ couple: null, loaded: {} })).toBe(false);
  });
  it('rechaza archivos que no son una copia', () => {
    for (const x of ['hola', 'null', '[]', '{}', '{"app":"nuestra-casita","v":1}']) expect(() => parseBackup(x)).toThrow();
    const b = makeBackup(state());
    expect(() => parseBackup(JSON.stringify({ ...b, v: 99 }))).toThrow();
    expect(() => parseBackup(JSON.stringify({ ...b, uid: 'otra' }))).toThrow();
  });
  it('la partida de prueba quita las fotos solo si no caben', () => {
    const b = makeBackup(state());
    expect(practiceDb(b).memories.m1.image).toBeTruthy();
    b.cols.memories.m1.image = 'x'.repeat(2e6);
    const db = practiceDb(b);
    expect(db.memories.m1).toEqual({ title: 'Foto' });
    expect(b.cols.memories.m1.image).toHaveLength(2e6);
    expect(db.crops['12_25'].type).toBe('tomato');
  });
  it('nombre con la fecha', () => { expect(backupName(new Date(2026, 11, 28, 9).getTime())).toBe('nuestra-casita-2026-12-28.json'); });
});
