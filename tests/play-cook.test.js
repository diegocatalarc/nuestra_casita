import { describe, it, expect } from 'vitest';
import { encodePlay, parsePlay } from '../src/game/play';
import { cookChart, cookScorer, cookStars, starred, nextStars, starsAfter } from '../src/game/cookDuo';
import { miniReward, MINIGAMES, miniLook } from '../src/game/minigames';

describe('actividades para dos: mensaje de presencia', () => {
  it('va y vuelve, y se rechaza lo que no es válido', () => {
    expect(parsePlay(encodePlay({ id: 'x1', kind: 'cook', state: 'on', arg: 'salad', d: { q: 1 } }))).toEqual({ id: 'x1', kind: 'cook', state: 'on', arg: 'salad', d: { q: 1 } });
    for (const bad of [null, 5, '', '{', 'null', '{"id":"a","k":"otro","s":"on"}', '{"id":1,"k":"cook","s":"on"}', '{"id":"a","k":"cook","s":"zz"}', JSON.stringify({ id: 'a', k: 'cook', s: 'on', a: 'z'.repeat(2000) })]) expect(parsePlay(bad)).toBeNull();
  });
});

describe('cocinar a dúo', () => {
  const play = (notes, off, hold = 1) => { const s = cookScorer(notes); for (const n of notes) { s.tick(n.t + off - 1); s.press(n.t + off); if (n.dur) s.release(n.t + n.dur * hold); } s.tick(1e6); return s.quality(true); };
  it('la partitura es la misma para la misma partida y las notas no se pisan', () => {
    for (const id of ['a', 'b', 'c', 'd', 'e']) {
      const c = cookChart(id);
      expect(cookChart(id)).toEqual(c);
      for (const l of [c.cut, c.stir]) {
        expect(l.length).toBeGreaterThan(5);
        l.forEach((n, i) => { if (i) expect(n.t - (l[i - 1].t + l[i - 1].dur)).toBeGreaterThanOrEqual(300); expect(n.t + n.dur).toBeLessThanOrEqual(c.len); });
      }
    }
  });
  it('a compás sale perfecto; algo tarde, bien; sin tocar o aporreando, mal', () => {
    const { cut, stir } = cookChart('prueba');
    expect(play(cut, 30)).toBe(1); expect(play(stir, 30)).toBe(1);
    expect(play(cut, 180)).toBeCloseTo(0.6, 1);
    expect(play(stir, 0, 0.4)).toBeLessThan(0.75);
    const idle = cookScorer(cut); idle.tick(1e6); expect(idle.quality(true)).toBe(0);
    const mash = cookScorer(cut); for (let x = 0; x < 19200; x += 90) { mash.tick(x); mash.press(x); }
    mash.tick(1e6); expect(mash.quality(true)).toBeLessThan(0.3);
  });
  it('las estrellas salen de la media de los dos', () => {
    expect([cookStars(1, 1), cookStars(1, 0.6), cookStars(0.6, 0.5), cookStars(0.2, 0.3)]).toEqual([3, 3, 2, 1]);
  });
  it('se comen primero los mejores platos y nunca hay más estrellas que platos', () => {
    const c = { inventory: { salad: 3 }, dishStars: { salad: { s2: 1, s3: 1 } } };
    expect(nextStars(c, 'salad')).toBe(3);
    expect(starsAfter(c, 'salad', 3, -1)).toEqual({ s2: 1, s3: 0 });
    expect(starsAfter(c, 'salad', 2, 2)).toEqual({ s2: 3, s3: 1 });
    expect(starred({ inventory: { salad: 1 }, dishStars: c.dishStars }, 'salad')).toEqual({ s2: 0, s3: 1 });
    expect(nextStars({ inventory: { salad: 2 } }, 'salad')).toBe(1);
    expect(starsAfter({ inventory: {} }, 'salad', 1, 1)).toBeNull();
    expect(starsAfter({ inventory: { salad: 0 }, dishStars: c.dishStars }, 'salad', 1, 1)).toEqual({ s2: 0, s3: 0 });
  });
});

describe('remar juntos', () => {
  it('premia con flores y corazones, y manda los colores de cada personaje', () => {
    const g = MINIGAMES.find((x) => x.id === 'remo');
    expect(miniReward(20, 0, 50, g)).toMatchObject({ coins: 40, item: 'flower', items: 2, hearts: 3, record: false });
    expect(miniReward(20, 3, 50, g)).toMatchObject({ coins: 0, items: 0, hearts: 0 });
    expect(miniLook({ skin: 1, hairColor: 2, top: 3 })).toMatch(/^[0-9a-f]{6},[0-9a-f]{6},[0-9a-f]{6}$/);
    expect(miniLook(undefined).split(',')).toHaveLength(3);
  });
});
