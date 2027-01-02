// Resumen del día (funciones puras, sin React ni red). El «día» es el del juego (24 min reales, ver time.js).
// No guarda nada nuevo en la partida: compara los contadores semanales (`stats`), monedas y renombre con una
// foto tomada al empezar el día (en localStorage de cada persona) y usa el registro `activity` para los momentos.
import { weekKey } from './logic';

/** Contadores que salen en el resumen, en este orden (claves de `stats.<semana>`). */
export const DAY_METRICS = ['harvest', 'fish', 'gather', 'craft', 'build', 'order', 'sell', 'feed', 'cook', 'talk', 'gift', 'hug', 'memory'];
/** Tipos de `activity` que cuentan como momento destacado del día. */
export const HIGHLIGHT_KINDS = ['story', 'zone', 'discover', 'chest', 'festival', 'baby', 'adopt', 'visitor', 'contest', 'boat', 'build', 'memory', 'gift'];

/** El día solo se puede dar por terminado al anochecer. Antes (también justo después de medianoche, que ya es otro día) dormir es una siesta. */
export const EVENING = 18;
export const canEndDay = (hour) => hour >= EVENING;

export function daySnapshot(couple, day, now) {
  const wk = weekKey(now);
  return { day, at: now, week: wk, stats: { ...(couple?.stats?.[wk] || {}) }, coins: couple?.coins || 0, hearts: couple?.heartsTotal || 0 };
}

/** Lo conseguido desde la foto `snap` hasta ahora. Si cambió la semana, cuenta la semana nueva entera. */
export function summarizeDay(snap, couple, activity, uid, now) {
  const wk = weekKey(now);
  const cur = couple?.stats?.[wk] || {};
  const base = snap && snap.week === wk ? snap.stats || {} : {};
  const counts = DAY_METRICS.map((m) => ({ metric: m, n: Math.max(0, (cur[m] || 0) - (base[m] || 0)) })).filter((c) => c.n > 0);
  const since = snap?.at ?? now;
  const acts = Object.values(activity || {}).filter((a) => a && a.at >= since && a.at <= now + 1000).sort((a, b) => a.at - b.at);
  const highlights = acts.filter((a) => HIGHLIGHT_KINDS.includes(a.kind) && a.label).slice(-6);
  const mine = acts.filter((a) => a.by === uid).length, theirs = acts.length - mine;
  const coins = (couple?.coins || 0) - (snap?.coins ?? couple?.coins ?? 0);
  const hearts = Math.max(0, (couple?.heartsTotal || 0) - (snap?.hearts ?? couple?.heartsTotal ?? 0));
  const total = counts.reduce((s, c) => s + c.n, 0) + highlights.length;
  return { counts, highlights, mine, theirs, coins, hearts, total, rating: dayRating(total, hearts) };
}

/** 0..3 estrellas según lo hecho en el día. */
export const dayRating = (total, hearts) => (total + hearts >= 30 ? 3 : total + hearts >= 12 ? 2 : total + hearts >= 3 ? 1 : 0);
