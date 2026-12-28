// Cocinar a dúo: partitura, puntuación por ritmo y platos con estrellas. Puro (sin React ni red).
// Quien invita corta (toques 🔪) y quien acepta remueve (mantener pulsado 🥄). Los dos ven la misma partitura.
import { hashStr, mulberry32 } from './rng';
import { CROPS } from './constants';
import { premiumCount } from './garden';

export const BEAT = 600; // ms por tiempo (100 pulsaciones por minuto)
const CUT = [[0, 1, 2, 3], [0, 1, 2, 2.5, 3], [0, 0.5, 1, 2, 3], [0, 1, 1.5, 2, 3]];
const STIR = [[[0, 1.5], [2, 1.5]], [[0, 3]], [[0, 1], [2, 1]]];
const PHRASES = ['cut', 'stir', 'cut', 'stir', 'both', 'cut', 'stir', 'both']; // compases de 4 tiempos

/** Partitura de una receta (misma id = misma partitura en las dos pantallas). Tiempos en ms desde el inicio. */
export function cookChart(id) {
  const rng = mulberry32(hashStr(`cocina${id}`)), cut = [], stir = [];
  PHRASES.forEach((p, i) => {
    const t0 = i * 4 * BEAT, c = CUT[Math.floor(rng() * CUT.length)], s = STIR[Math.floor(rng() * STIR.length)];
    if (p !== 'stir') for (const b of c) cut.push({ t: t0 + b * BEAT, dur: 0 });
    if (p !== 'cut') for (const [b, d] of s) stir.push({ t: t0 + b * BEAT, dur: d * BEAT });
  });
  return { cut, stir, len: PHRASES.length * 4 * BEAT };
}

export const HIT = { perfect: 110, good: 220 };
const timing = (diff) => (Math.abs(diff) <= HIT.perfect ? 1 : Math.abs(diff) <= HIT.good ? 0.6 : 0);

/** Lleva la cuenta de una persona. press/release/tick devuelven 'perfect' | 'good' | 'miss' | null para mostrarlo. */
export function cookScorer(notes) {
  const q = notes.map(() => null); // calidad 0-1 de cada nota; null = pendiente
  let hold = null, stray = 0;
  const name = (v) => (v >= 0.9 ? 'perfect' : v >= 0.45 ? 'good' : 'miss');
  const closeHold = (t) => {
    const n = notes[hold.i], held = Math.min(1, Math.max(0, (t - n.t) / n.dur));
    q[hold.i] = hold.q * 0.5 + (held >= 0.8 ? 1 : held) * 0.5; hold = null;
    return name(q[notes.indexOf(n)]);
  };
  return {
    press(t) {
      if (hold) return null;
      const best = notes.findIndex((n, i) => q[i] === null && Math.abs(t - n.t) <= HIT.good); // la primera pendiente: si vas algo tarde, no te salta a la siguiente
      if (best < 0) { stray++; return 'miss'; } // pulsar sin ton ni son también cuenta
      const v = timing(t - notes[best].t);
      if (notes[best].dur) { hold = { i: best, q: v }; return null; }
      q[best] = v; return name(v);
    },
    release(t) { return hold ? closeHold(t) : null; },
    tick(t) {
      if (hold && t >= notes[hold.i].t + notes[hold.i].dur) return closeHold(t); // no hay que clavar el final
      let missed = null;
      notes.forEach((n, i) => { if (q[i] === null && hold?.i !== i && t > n.t + HIT.good) { q[i] = 0; missed = 'miss'; } });
      return missed;
    },
    holding: () => hold?.i ?? -1,
    state: (i) => q[i],
    /** Calidad 0-1 de lo tocado hasta ahora (o de toda la receta, al final). */
    quality(all = false) {
      const done = q.filter((v) => v !== null), n = all ? notes.length : done.length;
      return n ? Math.max(0, Math.round(((done.reduce((a, b) => a + b, 0) - stray * 0.25) / n) * 100) / 100) : 0;
    },
  };
}

// ---------- Platos con estrellas ----------
/** Energía extra al comer un plato con estrellas (por cosecha ⭐, por cocinar a dúo o por las dos cosas). */
export const STAR_ENERGY = { 2: 8, 3: 15 };
/** Estrellas del plato según la media de los dos. Nunca sale peor que cocinando a solas. */
export const cookStars = (a, b) => { const m = (a + b) / 2; return m >= 0.8 ? 3 : m >= 0.5 ? 2 : 1; };

/** Cuántos de los platos que quedan tienen estrellas (si se gastaron por otra vía, nunca más de los que hay). */
export function starred(couple, id) {
  const n = Math.max(0, couple?.inventory?.[id] || 0), raw = couple?.dishStars?.[id] || {};
  const s3 = Math.min(raw.s3 || 0, n);
  return { s3, s2: Math.min(raw.s2 || 0, n - s3) };
}
/** Las estrellas del siguiente plato que se come: primero los mejores. */
export const nextStars = (couple, id) => { const s = starred(couple, id); return s.s3 ? 3 : s.s2 ? 2 : 1; };
/** Nuevo recuento tras añadir (+n) o comer (-1) platos de `stars` estrellas; null si no hay nada que guardar. */
export function starsAfter(couple, id, stars, n) {
  const s = starred(couple, id);
  if (stars > 1) s[`s${stars}`] = Math.max(0, s[`s${stars}`] + n);
  else if (!couple?.dishStars?.[id]) return null;
  return s;
}

/** Cocinar con cosecha ⭐: cada una sube el plato una estrella, hasta tres. `base`: las que ya trae (2-3 a dúo).
 *  Con `best`, usa las justas para llegar arriba; sin él, solo las que no se pueden evitar (no queda cosecha normal), que también cuentan.
 *  Devuelve las estrellas, cuántas ⭐ se gastan (`used`) y el recuento nuevo de las que quedan (`left`). */
export function cookPlan(couple, need, base = 1, best = true) {
  const use = {}, left = {};
  let used = 0;
  const crops = Object.keys(need).filter((k) => CROPS[k]);
  for (const k of crops) { use[k] = Math.min(need[k], Math.max(0, need[k] - ((couple?.inventory?.[k] || 0) - premiumCount(couple, k)))); used += use[k]; }
  if (best) for (const k of crops) { const n = Math.max(0, Math.min(3 - base - used, need[k] - use[k], premiumCount(couple, k) - use[k])); use[k] += n; used += n; }
  for (const k of crops) if (couple?.premium?.[k]) left[k] = Math.max(0, premiumCount(couple, k) - use[k]);
  return { stars: Math.min(3, base + used), used, left };
}
/** ¿Lleva algo del huerto? (solo esos platos pueden mejorar con cosecha ⭐) */
export const hasCrop = (need) => Object.keys(need).some((k) => CROPS[k]);
