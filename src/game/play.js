// Actividades para dos en directo (remar, cocinar a dúo): formato del mensaje que viaja por la presencia (campo `play`).
// Texto JSON {id, k: tipo, s: estado, a?: argumento, d?: datos en vivo}. Las acciones están en actions/play.js.
export const PLAY_KINDS = ['remo', 'cook', 'serv'];
export const PLAY_ASK_MS = 30000;
const STATES = ['ask', 'on', 'no'];

export const encodePlay = (p) => (p ? JSON.stringify({ id: p.id, k: p.kind, s: p.state, ...(p.arg ? { a: p.arg } : {}), ...(p.d ? { d: p.d } : {}) }) : null);
/** Lee el mensaje de la pareja; null si no es válido (nunca fiarse de lo que llega por la red). */
export function parsePlay(v) {
  if (typeof v !== 'string' || v.length > 1500) return null;
  let o; try { o = JSON.parse(v); } catch { return null; }
  if (!o || typeof o.id !== 'string' || !o.id || !PLAY_KINDS.includes(o.k) || !STATES.includes(o.s)) return null;
  return { id: o.id, kind: o.k, state: o.s, arg: typeof o.a === 'string' ? o.a : null, d: o.d && typeof o.d === 'object' ? o.d : null };
}
