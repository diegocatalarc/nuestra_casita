// Lo que se sigue (📌): una cosa a la vez, guardada solo en este dispositivo, por casita y persona. Aparte de gameStore porque lo leen la interfaz
// (ui/Pinned.jsx), la escena (scene/PinMarks.jsx), el libro de la mesa y las acciones que lo dan por terminado. Qué falta lo calcula game/pinned.js.
import { create } from 'zustand';
import { cleanPin, samePin } from '../game/pinned';
import { useGame } from './gameStore';

/** pin: { kind: 'recipe'|'dish'|'build', id, at } · view: pinView ya calculada (la escribe ui/Pinned.jsx) · open: desplegada, plegada o null (según la pantalla) */
export const usePin = create(() => ({ key: null, pin: null, view: null, open: null }));
const keyOf = (s) => (s.user?.uid && s.coupleId ? `nc_pin_${s.coupleId}_${s.user.uid}` : null);
const save = (key, pin) => { try { if (pin) localStorage.setItem(key, JSON.stringify(pin)); else localStorage.removeItem(key); } catch { /* sin almacenamiento: solo esta sesión */ } };
/** Al entrar en una casita (o cambiar de ella) se recupera lo que se seguía en esa. */
function sync(s) {
  const key = keyOf(s), now = usePin.getState();
  if (key === now.key) return;
  let pin = null;
  try { pin = key && cleanPin(JSON.parse(localStorage.getItem(key) || 'null')); } catch { /* dañado: como si no hubiera */ }
  usePin.setState({ key, pin, view: null, open: null });
}
useGame.subscribe(sync);

export const currentPin = () => usePin.getState().pin;
export function follow(kind, id) { sync(useGame.getState()); const pin = cleanPin({ kind, id, at: Date.now() }); save(usePin.getState().key, pin); usePin.setState({ pin, view: null, open: null }); }
export function unfollow() { save(usePin.getState().key, null); usePin.setState({ pin: null, view: null, open: null }); }
/** Fabricado, cocinado o construido: ya no hay que seguirlo. */
export function pinDone(kind, id) { if (samePin(currentPin(), kind, id)) unfollow(); }
