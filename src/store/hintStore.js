// Pistas: lo que está a la vista (tarjeta o globo), el ajuste y lo ya visto. Todo se queda en este dispositivo (localStorage), por partida y persona.
import { create } from 'zustand';
import { memoryOf } from '../game/hints';

export const useHints = create(() => ({ open: false, bubble: null })); // open: la tarjeta 💡 · bubble: la pista que se ofrece sola
const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento: solo esta sesión */ } };

const MODE = 'nc_hints';
let mode = null;
/** 'auto' (por defecto: también salen solas) · 'ask' (solo con 💡). */
export const hintMode = () => mode || (read(MODE) === 'ask' ? 'ask' : 'auto');
export function setHintMode(m) { mode = m; write(MODE, m); if (m === 'ask') useHints.setState({ bubble: null }); }

const live = {};
const keyOf = (s) => `nc_hints_${s.coupleId || s.couple?.id || 'demo'}_${s.user?.uid}`;
export function loadHintMemory(s, day) {
  const k = keyOf(s);
  if (!live[k]) { try { live[k] = JSON.parse(read(k) || '{}'); } catch { live[k] = {}; } }
  return memoryOf(live[k], day);
}
export function saveHintMemory(s, m) { const k = keyOf(s); live[k] = m; write(k, JSON.stringify(m)); }
/** ¿Es la primera vez que se ve esto en esta partida? Lo apunta. */
export function firstTime(s, id, day) {
  const m = loadHintMemory(s, day);
  if (m.once[id]) return false;
  saveHintMemory(s, { ...m, once: { ...m.once, [id]: 1 } });
  return true;
}
