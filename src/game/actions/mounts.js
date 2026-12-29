import { useGame, partnerUid } from '../../store/gameStore';
import { MOUNTS, WAYSTONE_COST } from '../constants';
import { serverNow } from '../time';
import { canAfford } from '../logic';
import { mountBlock, waystonesFor } from '../travel';
import { blockedPoint, parkedAt } from '../movement';
import { me, others } from '../runtime';
import { sfx } from '../audio';
import { t } from '../../i18n';
import { goAndDo } from './base';
import { commit, logActivity, payOnce, st, toast } from './core';
import { wake } from './vitals';
import { cancelFish, leaveBoat } from './fishing';

// =====================================================================
//  MONTURAS (burro, caballo) · como el bote: quien la lleva y, si quiere, su pareja detrás
// =====================================================================
export async function buyMount(kind) {
  const s = st(), d = MOUNTS[kind];
  if (!d) return;
  const why = mountBlock(d, s.couple);
  if (why === 'owned') return;
  if (why === 'coins') return toast(t("Faltan monedas"));
  const x = +(me.x + 1).toFixed(2), z = +(me.z + 0.5).toFixed(2);
  if (!await payOnce(`mounts.${kind}`, {}, { [`mounts.${kind}`]: { x, z, rot: 0, at: serverNow() } }, d.coins)) return;
  logActivity('adopt', t("{0} {1} se une a la familia", [d.emoji, d.label]));
  toast(t("{0} ¡Ya tenéis {1}! Tócalo para montar.", [d.emoji, d.label.toLowerCase()]));
  sfx('build');
}

const partnerRiding = (kind) => {
  const pu = partnerUid(st()), po = pu && others[pu];
  return po?.online && po.mount === kind ? po.mountRole : 0;
};

/** Montar: llevándola tú, o detrás si tu pareja ya va en ella. */
export function boardMount(kind) {
  const s = st(), m = parkedAt(s.couple?.mounts?.[kind]);
  if (!m || me.mount || me.sled?.go) return;
  if (me.boat) return toast(t("Baja del bote primero"));
  if (me.sleeping) wake();
  if (me.fish) cancelFish();
  const pu = partnerUid(s), po = pu && others[pu];
  const role = partnerRiding(kind);
  const go = (x, z, passenger) => goAndDo(x, z, () => {
    me.mount = kind; me.mountPassenger = passenger ? pu : null;
    if (!passenger) { me.x = m.x; me.z = m.z; me.rot = m.rot || 0; }
    me.path = []; me.pending = null;
    useGame.setState({ riding: kind });
    sfx('pop');
    toast(passenger ? t("{0} Vas detrás: agárrate bien", [MOUNTS[kind].emoji]) : t("{0} A lomos: toca el suelo para ir · «Bajar» para desmontar", [MOUNTS[kind].emoji]));
  }, 1.8);
  if (role === 1) go(po.x, po.z, true);
  else if (role === 2) toast(t("Ya vais dos encima"));
  else go(m.x, m.z, false);
}

/** Desmontar: la montura se queda donde la dejes. */
export function leaveMount(silent = false) {
  if (!me.mount) return;
  const kind = me.mount, driver = !me.mountPassenger;
  const mx = me.x, mz = me.z, mrot = me.rot;
  me.mount = null; me.mountPassenger = null; me.moving = false; me.path = [];
  // bajar a un lado (si está libre)
  const sx = me.x + Math.cos(mrot) * 0.8, sz = me.z - Math.sin(mrot) * 0.8;
  if (!blockedPoint(sx, sz)) { me.x = sx; me.z = sz; }
  useGame.setState({ riding: null });
  if (driver) commit([{ op: 'patch', data: { [`mounts.${kind}`]: { x: +mx.toFixed(2), z: +mz.toFixed(2), rot: +mrot.toFixed(2), at: serverNow() } } }]);
  if (!silent) toast(t("Has bajado de la montura"));
}

/** Silbar: la montura viene trotando hasta tu lado (estés donde estés). */
export function callMount(kind) {
  const s = st();
  if (!s.couple?.mounts?.[kind] || me.mount === kind || me.sled || me.soak || me.bench || partnerRiding(kind)) return;
  const x = me.x + Math.sin(me.rot + 1.6) * 1.2, z = me.z + Math.cos(me.rot + 1.6) * 1.2;
  const ok = !blockedPoint(x, z);
  commit([{ op: 'patch', data: { [`mounts.${kind}`]: { x: +(ok ? x : me.x).toFixed(2), z: +(ok ? z : me.z).toFixed(2), rot: +me.rot.toFixed(2), at: serverNow() } } }]);
  sfx('wave');
  toast(t("🎵 ¡Fiuuu! {0} viene hacia ti", [MOUNTS[kind].emoji]));
}

// =====================================================================
//  POSTES DE VIAJE RÁPIDO
// =====================================================================
/** Tocar un poste: si no está activo, activarlo (materiales); si lo está, abrir la lista de destinos. */
export function useWaystone(id) {
  const s = st();
  const ws = waystonesFor(s.world, s.couple).find((w) => w.id === id);
  if (!ws) return;
  goAndDo(ws.x, ws.z, async () => {
    if (!ws.active) {
      if (!canAfford(s.couple.inventory, WAYSTONE_COST)) return toast(t("Para activar el poste hacen falta 🪨 {0}, 🪵 {1} y 💎 {2}", [WAYSTONE_COST.stone, WAYSTONE_COST.wood, WAYSTONE_COST.crystal]));
      if (!await payOnce(`waystones.${id}`, WAYSTONE_COST, { [`waystones.${id}`]: serverNow() })) return;
      logActivity('discover', t("🪧 Poste de viaje activado: {0}", [ws.label]));
      toast(t("🪧 ¡Poste activado! Ya podéis viajar desde aquí."));
      sfx('build');
      return;
    }
    useGame.setState({ travelFrom: id });
  }, 1.6);
}

/** Viajar a otro poste activo (con la montura si vas en ella; si llevas pasajera/o, se baja). */
export function travelTo(id) {
  const s = st();
  const list = waystonesFor(s.world, s.couple);
  const dest = list.find((w) => w.id === id && w.active);
  useGame.setState({ travelFrom: null });
  if (!dest) return;
  jumpTo(dest.x + 0.9, dest.z + 0.4, t("🪧 Llegáis a {0}", [dest.label]));
}

/** Fundido y salto a otro punto del mapa (poste de viaje o transbordador). */
export function jumpTo(x, z, msg, sound = 'bell') {
  if (me.fish) cancelFish();
  if (me.boat) leaveBoat(true);
  if (me.mountPassenger) leaveMount(true);
  useGame.setState({ travelFade: serverNow() });
  sfx(sound);
  setTimeout(() => {
    me.x = x; me.z = z; me.path = []; me.pending = null; me.climb = null; me.sled = null; me.soak = null; me.bench = null; me.moving = false;
    if (me.mount) commit([{ op: 'patch', data: { [`mounts.${me.mount}`]: { x: +me.x.toFixed(2), z: +me.z.toFixed(2), rot: +me.rot.toFixed(2), at: serverNow() } } }]);
    toast(msg);
  }, 450);
}
