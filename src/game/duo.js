// Gestos de dos: datos y geometría puros (sin React ni red). El acuerdo entre los dos viaja por la presencia
// en el campo `duo` ("estado:tipo:id"); quien propone lleva ('a') y quien acepta se coloca respecto a la otra persona ('b').
// Las acciones están en actions/duo.js y las poses en scene/Avatar.jsx.

/** ms: duración · sep: separación entre los dos (siempre cara a cara). */
export const DUO = {
  hug: { emoji: '🤗', ms: 4200, sep: 0.46, fx: '✨' },
  five: { emoji: '🙌', ms: 2200, sep: 0.72, fx: '✨' },
  dance: { emoji: '💃', ms: 14000, sep: 0.62, fx: '🎵' },
  spin: { emoji: '🌀', ms: 9000, sep: 0.76, fx: '✨' },
  brow: { emoji: '😌', ms: 6500, sep: 0.54, fx: '✨' },
};
export const DUO_IDS = Object.keys(DUO);
export const DUO_RANGE = 9; // casillas a las que se puede proponer
export const DUO_ASK_MS = 25000; // lo que dura una propuesta sin respuesta
const STATES = ['ask', 'go', 'on', 'no'];

export const encodeDuo = (d) => (d ? `${d.state}:${d.kind}:${d.id}` : null);
/** Lee el campo de la presencia; null si no es válido (nunca fiarse de lo que llega por la red). */
export function parseDuo(v) {
  if (typeof v !== 'string' || v.length > 40) return null;
  const [state, kind, id] = v.split(':');
  return STATES.includes(state) && Object.hasOwn(DUO, kind) && id ? { state, kind, id } : null;
}

/** Sitio (y orientación) de quien acepta, según dónde esté quien lleva. */
export function duoSlot(kind, a) {
  const { sep } = DUO[kind];
  return { x: a.x + Math.sin(a.rot) * sep, z: a.z + Math.cos(a.rot) * sep, rot: a.rot + Math.PI };
}

/**
 * Hacia dónde mira quien lleva, cara a cara: de perfil a la cámara (si no, una cabeza tapa a la otra), por el lado en
 * que ya está la otra persona. `free(x, z)` dice si se puede estar ahí; si ningún perfil cabe, se miran donde están.
 */
export function duoFacing(kind, a, b, free, yaw = Math.PI / 4) {
  const to = Math.atan2(b.x - a.x, b.z - a.z);
  const sides = [yaw + Math.PI / 2, yaw - Math.PI / 2].sort((p, q) => Math.cos(q - to) - Math.cos(p - to));
  return sides.find((rot) => { const s = duoSlot(kind, { ...a, rot }); return free(s.x, s.z); }) ?? to;
}

/** Nombre de la animación: duo_<tipo>_<papel>. */
export const duoAnim = (d) => `duo_${d.kind}_${d.role}`;

/** ¿Se apunta este abrazo? Como mucho uno cada 30 min. */
export const hugCounts = (couple, now) => now - (couple?.lastHug || 0) >= 30 * 60000;
