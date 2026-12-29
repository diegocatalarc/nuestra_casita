// Pistas: observar la partida (lo que la lógica pura de game/hints.js no puede ver sola) y hacer lo que dice una pista.
import { useHints } from '../store/hintStore';
import { useGame } from '../store/gameStore';
import { isUnlocked } from '../game/unlocks';
import { nodeAlive } from '../game/logic';
import { findPath } from '../game/movement';
import { regionOf } from '../game/hintNeeds';
import { touchesSite } from '../game/sites';
import { me, npcPos, others } from '../game/runtime';
import { serverNow } from '../game/time';
import { animalInteract, cropInteract, enterTunnel, gatherNode, goAndDo, goSleep, greetWild, openFerry, openMesa, openPot, openSites, touchComposter, usePass as takePass } from '../game/actions';
import { openDialogue } from './DialogueModal';
import { evidenceNow } from './useUnlocked';
import { t } from '../i18n';

const st = () => useGame.getState(), toast = (m) => st().toast(m);

/** Lo que necesitan las pistas además del store (posición, hora, qué está desbloqueado, quién está cerca). */
export function hintContext() {
  const s = st(), evidence = evidenceNow(s), uid = s.user?.uid;
  return {
    now: serverNow(), hour: (s.env?.hour ?? 12) % 24, uid, me: { x: me.x, z: me.z, boat: !!me.boat }, npcPos, sites: s.couple ? openSites() : [],
    unlocked: (id) => isUnlocked(s.couple, id, { evidence }), company: !!s.partner?.online || Object.entries(others).some(([u, o]) => u !== uid && o?.online),
    taken: (x, z) => touchesSite(s, x, z),
  };
}

const way = (x, z, reach) => Math.hypot(me.x - x, me.z - z) <= reach || !!findPath(me.x, me.z, Math.floor(x), Math.floor(z), Math.max(0.5, reach - 0.1), me.boat);
/** Hace lo que dice la pista: abrir algo o ir andando. Si no hay camino, lo explica en vez de fallar. Devuelve si ha podido. */
export function runHint(h) {
  const s = st(), a = h?.action;
  useHints.setState({ open: false, bubble: null });
  if (!a) return false;
  if (a.type === 'panel') { const { type: _t, ...patch } = a; s.set(patch); return true; }
  if (a.type === 'hand') { s.setTool('interact', { panel: null }); return true; }
  if (me.boat) { toast(t("⚓ Baja antes del bote: el sitio está en tierra.")); return false; }
  if (a.type === 'mesa') { openMesa(a.opts); return true; }
  if (a.type === 'pot') { openPot({ dish: a.dish, walk: false }); return true; }
  if (a.type === 'sleep') { goSleep(); return true; }
  if (a.type === 'plant') {
    s.setTool('plant', { panel: null, seedSel: a.crop });
    if (a.x != null && Math.hypot(me.x - a.x, me.z - a.z) > 3 && way(a.x, a.z, 2.2)) goAndDo(a.x, a.z, () => {}, 2.2);
    return true;
  }
  if (s.tool !== 'interact') s.setTool('interact');
  const go = (x, z, reach, fn) => { if (way(x, z, reach)) return fn(); toast(t("Desde aquí no se llega a pie: {0}", [h.how])); return false; };
  const live = a.type === 'npc' && npcPos[a.id]?.x != null && !npcPos[a.id].hidden ? npcPos[a.id] : a;
  switch (a.type) {
    case 'npc': return go(live.x, live.z, 2, () => goAndDo(live.x, live.z, () => openDialogue(a.id), 2));
    case 'crop': return go(a.x, a.z, 1.6, () => { cropInteract(a.key); return true; });
    case 'animal': return go(a.x, a.z, 1.6, () => { animalInteract(a.id); return true; });
    case 'wild': return go(a.x, a.z, 2.2, () => { greetWild(a.slot, a.sp); return true; });
    case 'composter': return go(a.x, a.z, 1.7, () => { touchComposter(s.decor[a.id] || a); return true; });
    case 'ferry': return go(a.x, a.z, 1.8, () => { openFerry(); return true; });
    case 'pass': takePass(); return true;
    case 'tunnel': enterTunnel('tunE'); return true;
    case 'node': { // el más cercano puede estar detrás del agua: se prueban unos cuantos
      const here = regionOf(me.x, me.z), now = serverNow();
      const list = s.world.nodes.filter((n) => (!a.node || n.type === a.node) && regionOf(n.x, n.z) === here && nodeAlive(n, s.nodes, now)).sort((p, q) => Math.hypot(p.x - me.x, p.z - me.z) - Math.hypot(q.x - me.x, q.z - me.z)).slice(0, 6);
      const n = list.find((q) => way(q.x + 0.5, q.z + 0.5, 1.6));
      if (n) { gatherNode(n); return true; }
      toast(t("Desde aquí no se llega a pie: {0}", [h.how])); return false;
    }
    default: return go(a.x, a.z, a.reach || 1.5, () => goAndDo(a.x, a.z, () => {}, a.reach || 1.5));
  }
}
