import { partnerUid } from '../../store/gameStore';
import { dayUTC, vitals } from '../logic';
import { serverNow } from '../time';
import { TEA_ENERGY, benchFront, benchSeat, teaDone } from '../monte';
import { stoneOf } from '../sierra';
import { blockedPoint } from '../movement';
import { getUp, me, others } from '../runtime';
import { sfx } from '../audio';
import { t } from '../../i18n';
import { goAndDo } from './base';
import { doAnim, fx, once, st, toast, vitalsPatch } from './core';
import { endDuo } from './duo';
import { leaveMount } from './mounts';
import { touchComposter } from './soil';

// =====================================================================
//  MUEBLES DE MONTAÑA: estufa de pizarra, banco de alerce y mesita del té
// =====================================================================
/** Encender o apagar la estufa (`off` en su documento: lo ven los dos). Con `once` porque, si la otra persona la acaba de quitar, `commit` la volvería a crear a medias. */
export function toggleStove(o) {
  goAndDo(o.x, o.z, async () => {
    const off = !st().decor[o.id]?.off;
    if (!await once(`stove.${o.id}`, (_, d) => (d ? [{ op: 'set', col: 'decor', id: o.id, data: { off } }] : 'done'), {}, { at: ['decor', o.id], keep: true })) return;
    sfx(off ? 'pop' : 'cast'); fx(off ? '💨' : '🔥', o.x, o.z);
  }, 1.7);
}

/** Sentarse en el banco. Cada persona tiene su lado (como en las termas): aunque toquen a la vez, nunca coinciden. */
export function sitBench(o) {
  if (me.bench?.id === o.id) return;
  if (me.boat) { toast(t("Baja antes del bote")); return; }
  goAndDo(o.x, o.z, () => {
    const s = st(), d = s.decor[o.id]; if (!d) return;
    if (me.mount) leaveMount(true);
    endDuo();
    me.bench = { id: o.id, side: stoneOf(s.couple, s.user.uid) === 0 ? 0 : 1, came: { x: me.x, z: me.z } };
    me.path = []; me.pending = null; me.moving = false; me.act = null;
    settle(d); sfx('pop');
    const u = partnerUid(s), p = u && others[u];
    if (p?.online && p.anim === 'bench' && Math.hypot(p.x - me.x, p.z - me.z) < 1) fx('✨', d.x, d.z);
    else if (!told) { told = true; toast(t("🪑 Hay sitio para alguien más. Camina para levantarte.")); }
  }, 1.6);
}
let told = false;
function settle(d) {
  const b = me.bench, q = benchSeat(d, b.side), f = benchFront(d, b.side);
  me.x = q.x; me.z = q.z; me.rot = q.rot; b.at = `${d.x} ${d.z} ${d.rot || 0}`;
  b.back = blockedPoint(f.x, f.z) ? b.came : { x: f.x, z: f.z };
}
/** Un paso sentado en el banco (Players.jsx): si alguien lo mueve, va con él; si lo quita, se levanta. true si lleva la posición. */
export function updateBench(input) {
  if (!me.bench) return false;
  const d = st().decor[me.bench.id];
  if (input || !d) { getUp(); return false; }
  if (me.bench.at !== `${d.x} ${d.z} ${d.rot || 0}`) settle(d);
  return true;
}

/** Un té al día por persona (día UTC), sea en la mesita que sea y desde el dispositivo que sea. */
export function drinkTea(o) {
  goAndDo(o.x, o.z, async () => {
    const uid = st().user.uid, late = t("🍵 El té de hoy ya te lo has tomado. Mañana habrá otro recién hecho.");
    if (teaDone(st().couple, uid, dayUTC(serverNow()))) return toast(late);
    const ok = await once('tea', (c) => {
      const day = dayUTC(serverNow()), v = vitals(c.players?.[uid], serverNow());
      return teaDone(c, uid, day) ? 'done' : [vitalsPatch({ ...v, energy: Math.min(100, v.energy + TEA_ENERGY) }), { op: 'patch', data: { [`tea.${uid}`]: day } }];
    }, { done: late });
    if (!ok) return;
    doAnim('eat', 1500); fx(`⚡ +${TEA_ENERGY}`, o.x, o.z);
    toast(t("🍵 Té de brezo bien caliente: +{0} de energía.", [TEA_ENERGY]));
  }, 1.6);
}

/** Lo que hace cada mueble al tocarlo (scene/Decor.jsx). */
export const DECOR_USE = { d_slatestove: toggleStove, d_larchbench: sitBench, d_teatable: drinkTea, d_composter: touchComposter };
