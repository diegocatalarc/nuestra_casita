// Qué hace cada animal cuando no camina. Lógica pura y determinista: los dos veis dormir al mismo gato a la misma hora.
import { hashStr, mulberry32 } from './rng';

/** Reparto de ratos quietos por especie (el resto hasta 1 es `idle`). De noche casi todos duermen. */
const HABITS = {
  chicken: { eat: 0.5, sleep: 0.05, scratch: 0.15 }, rabbit: { eat: 0.35, sleep: 0.15, scratch: 0.2 },
  cat: { eat: 0.08, sleep: 0.42, scratch: 0.22 }, dog: { eat: 0.12, sleep: 0.22, scratch: 0.22 },
  sheep: { eat: 0.5, sleep: 0.15, scratch: 0.1 }, cow: { eat: 0.45, sleep: 0.2, scratch: 0.1 },
  donkey: { eat: 0.4, sleep: 0.1, scratch: 0.15 }, horse: { eat: 0.4, sleep: 0.1, scratch: 0.15 },
  kangaroo: { eat: 0.4, sleep: 0.12, scratch: 0.2 }, koala: { eat: 0.25, sleep: 0.55, scratch: 0.08 },
  quokka: { eat: 0.4, sleep: 0.08, scratch: 0.2 }, wombat: { eat: 0.4, sleep: 0.25, scratch: 0.15 },
};
export const CLIPS = ['idle', 'walk', 'eat', 'sleep', 'scratch', 'happy'];
export const KINDS = Object.keys(HABITS);

/** Animación del rato `slot` del animal `id` (de la especie `kind`). */
export function restClip(kind, id, slot, night = false) {
  const h = HABITS[kind]; if (!h) return 'idle';
  const r = mulberry32(hashStr(`${id}~${slot}`))();
  if (night && r < 0.85) return 'sleep';
  if (r < h.eat) return 'eat';
  if (r < h.eat + h.sleep) return 'sleep';
  return r < h.eat + h.sleep + h.scratch ? 'scratch' : 'idle';
}
export const isNight = (hour) => hour >= 21 || hour < 6;

/** Las mascotas se acercan a quien tengan cerca; el ganado y la fauna solo miran. */
export const FRIENDLY = { chicken: 1, rabbit: 1, cat: 1, dog: 1 };
const SEE = 3.6, GAP = 0.95, REACH = 1.5, PACE = 1.1;

/** Un paso del acercamiento. `s` = {dx, dz} desvío respecto a su sitio (x, z); (px, pz) = persona más cercana o null.
 *  Es solo visual y corto (≤ REACH): su sitio «oficial» no cambia. `spread` (radianes) reparte a varios alrededor de la
 *  persona para que no se amontonen. Devuelve true si está andando. */
export function approach(s, x, z, px, pz, dt, spread = 0) {
  let tx = 0, tz = 0;
  if (px != null) {
    const d = Math.hypot(px - x, pz - z), a = Math.atan2(x - px, z - pz) + spread;
    if (d < SEE && d > GAP) { tx = px + Math.sin(a) * GAP - x; tz = pz + Math.cos(a) * GAP - z; const k = Math.min(1, REACH / (Math.hypot(tx, tz) || 1)); tx *= k; tz *= k; }
  }
  const ex = tx - s.dx, ez = tz - s.dz, e = Math.hypot(ex, ez);
  if (e < (s.go ? 0.04 : 0.3)) { s.go = false; return false; } // histéresis: no da pasitos por cada movimiento tuyo
  const k = Math.min(1, (PACE * dt) / e); s.dx += ex * k; s.dz += ez * k; s.go = true; return true;
}

/** Saludos y mimos recientes: animal → instante (performance.now) hasta el que está contento. */
export const cheer = {};
export const makeHappy = (id, ms = 1700) => { cheer[id] = performance.now() + ms; };
