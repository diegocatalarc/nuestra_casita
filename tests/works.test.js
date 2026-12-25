import { describe, it, expect } from 'vitest';
import { WORKS, WORK_RECIPES, WORK_ITEMS, workStatus, workOpen } from '../src/game/story/works';
import { CHAPTERS } from '../src/game/story/chapters';
import { ITEMS, ALL_RECIPES } from '../src/game/constants';

describe('Obras del Valle', () => {
  it('una obra por capítulo y todo lo que piden existe', () => {
    expect(WORKS.map((w) => w.chapter)).toEqual(CHAPTERS.filter((c) => !c.book).map((c) => c.id)); // las obras son del Libro I
    for (const w of WORKS) {
      for (const k of Object.keys(w.need)) expect(WORK_ITEMS[k]).toBeDefined();
      for (const p of w.parts) for (const k of Object.keys(p.in)) expect(ITEMS[k], `${p.id} usa ${k}`).toBeDefined();
    }
    for (const id of Object.keys(WORK_RECIPES)) expect(ALL_RECIPES[id].simple).toBe(true);
  });
  it('se abren con el capítulo y saben si están listas', () => {
    const w = WORKS[2]; // capítulo 3
    expect(workOpen({ chapter: 2 }, w, CHAPTERS)).toBe(false);
    expect(workOpen({ chapter: 3 }, w, CHAPTERS)).toBe(true);
    const c = { story: { chapter: 3 }, inventory: { wp_box: 1, wp_envelope: 2 }, works: { [w.id]: { makers: { a: true, b: true } } } };
    expect(workStatus(c, w, CHAPTERS)).toMatchObject({ open: true, ready: true, together: true, done: false });
    expect(workStatus({ story: { chapter: 3 }, inventory: { wp_box: 1 } }, w, CHAPTERS).ready).toBe(false);
  });
});
