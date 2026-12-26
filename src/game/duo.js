// Animaciones de pareja: datos y geometría puros (sin React ni red). El acuerdo entre los dos viaja por la presencia
// en el campo `duo` ("estado:tipo:id"); quien propone lleva ('a') y quien acepta se coloca respecto a su pareja ('b').
// Las acciones están en actions/duo.js y las poses en scene/Avatar.jsx.

/** ms: duración (0 = hasta soltarse) · sep: separación entre los dos · front: cara a cara (si no, lado a lado). */
export const DUO = {
  hands: { emoji: '🤝', ms: 0, sep: 0.84, front: false },
  hug: { emoji: '🤗', ms: 4200, sep: 0.46, front: true, fx: '💗' },
  kiss: { emoji: '💋', ms: 3400, sep: 0.63, front: true, fx: '💋' },
  five: { emoji: '🙌', ms: 2200, sep: 0.72, front: true, fx: '✨' },
  dance: { emoji: '💃', ms: 14000, sep: 0.62, front: true, fx: '🎵' },
  spin: { emoji: '🌀', ms: 9000, sep: 0.76, front: true, fx: '✨' },
  brow: { emoji: '🥰', ms: 6500, sep: 0.54, front: true, fx: '💗' },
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

/** Sitio (y orientación) de quien acepta, según dónde esté quien lleva. w: 1 = a su lado, 0 = detrás (paso estrecho). */
export function duoSlot(kind, a, w = 1) {
  const { sep, front } = DUO[kind], s = Math.sin(a.rot), c = Math.cos(a.rot);
  if (front) return { x: a.x + s * sep, z: a.z + c * sep, rot: a.rot + Math.PI };
  const side = { x: a.x + c * sep, z: a.z - s * sep }, back = { x: a.x - s * 0.7, z: a.z - c * 0.7 };
  return { x: back.x + (side.x - back.x) * w, z: back.z + (side.z - back.z) * w, rot: a.rot };
}

/**
 * Hacia dónde mira quien lleva, cara a cara: de perfil a la cámara (si no, una cabeza tapa a la otra), por el lado en
 * que ya está la pareja. `free(x, z)` dice si se puede estar ahí; si ningún perfil cabe, se miran donde están.
 */
export function duoFacing(kind, a, b, free, yaw = Math.PI / 4) {
  const to = Math.atan2(b.x - a.x, b.z - a.z);
  const sides = [yaw + Math.PI / 2, yaw - Math.PI / 2].sort((p, q) => Math.cos(q - to) - Math.cos(p - to));
  return sides.find((rot) => { const s = duoSlot(kind, { ...a, rot }); return free(s.x, s.z); }) ?? to;
}

/** Nombre de la animación: duo_<tipo>_<papel>, con «w» al ir de la mano andando. */
export const duoAnim = (d, moving) => `duo_${d.kind}${d.kind === 'hands' && moving ? 'w' : ''}_${d.role}`;

/** ¿Toca premio? Una vez al día por tipo (el abrazo mantiene su regla de siempre: cada 30 min). */
export const duoRewardReady = (couple, kind, now) => (kind === 'hug'
  ? now - (couple?.lastHug || 0) >= 30 * 60000
  : couple?.duoDay?.[kind] !== Math.floor(now / 86400000));
