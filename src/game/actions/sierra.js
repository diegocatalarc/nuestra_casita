import { GRID } from '../constants';
import { canAfford } from '../logic';
import { serverNow } from '../time';
import { BRIDGE_FIX, EDEL, EDEL_ALL, EDEL_COINS, ALL_LADDERS, SPOT, SPOT2, groundY, onSierra, progress, progress2, valleyPass } from '../sierra';
import { me } from '../runtime';
import { ctx } from '../movement';
import { sfx } from '../audio';
import { t } from '../../i18n';
import { goAndDo } from './base';
import { coinOp, commit, doAnim, fx, logActivity, once, payOnce, st, taken, toast } from './core';
import { jumpTo, leaveMount } from './mounts';

// =====================================================================
//  LA SIERRA: paso, puente, cuerda, farol, escalas, cueva y flores
// =====================================================================
const mark = (k) => ({ op: 'patch', data: { [`sierra.${k}`]: serverNow() } });
const have = () => progress(st().couple);

/** Cruzar el peñasco en cualquiera de los dos sentidos (gratis). */
export function usePass() {
  const back = onSierra(me.x, me.z), v = valleyPass(st().world), from = back ? SPOT.gate : v;
  goAndDo(from.x, from.z, () => (back ? jumpTo(v.x, v.z + 0.9, t("🌼 De vuelta en el Valle")) : jumpTo(SPOT.gate.x + 0.6, SPOT.gate.z, t("⛰️ La Sierra: aquí el camino va hacia arriba"))), 2);
}
/** Arreglar el puente colgante entre los dos: madera y tela, una vez. */
export function fixBridge() {
  goAndDo(SPOT.bridgeE.x, SPOT.bridgeE.z, async () => {
    if (have().bridge) return;
    if (!canAfford(st().couple.inventory, BRIDGE_FIX)) return toast(t("🌉 Para arreglar el puente hacen falta 🪵 {0} y 🧶 {1}", [BRIDGE_FIX.wood, BRIDGE_FIX.cloth]));
    if (!await payOnce('sierra.bridge', BRIDGE_FIX, { 'sierra.bridge': serverNow() })) return;
    doAnim('build', 1800); sfx('build'); logActivity('discover', t("🌉 Puente de la Sierra arreglado"));
    toast(t("🌉 ¡Puente arreglado! Ya se puede cruzar al otro lado."));
  }, 2);
}
/** Baúl del refugio: la cuerda para echar las escalas. */
export function openTrunk() {
  goAndDo(SPOT.chest.x, SPOT.chest.z, async () => {
    if (have().rope) return toast(t("El baúl está vacío. Solo queda una nota: «Volved cuando queráis»."));
    if (!await once('sierra.rope', (c) => (c.sierra?.rope ? 'done' : [mark('rope'), coinOp(40)]), taken())) return;
    doAnim('harvest', 1300); sfx('love'); fx('🪢 +40 🪙', SPOT.chest.x, SPOT.chest.z); logActivity('discover', t("🪢 Cuerda del refugio"));
    toast(t("🪢 ¡Una cuerda larga! Con ella podéis echar las escalas desde arriba y ahorraros la vuelta."));
  }, 1.8);
}
/** El farol del mirador: con él se cruza la cueva. */
export function takeLamp() {
  goAndDo(SPOT.lamp.x, SPOT.lamp.z, () => {
    if (have().lamp) return;
    commit([mark('lamp')]);
    doAnim('harvest', 1300); sfx('love'); fx('🏮', SPOT.lamp.x, SPOT.lamp.z); logActivity('discover', t("🏮 Farol del mirador"));
    toast(t("🏮 ¡Un farol! Ahora podéis entrar en las cuevas: se comunican por dentro."));
  }, 1.8);
}
/** Las dos bocas de la cueva están unidas: hace falta el farol. */
export function enterCave(k) {
  const a = SPOT[k], b = SPOT[k === 'caveE' ? 'caveW' : 'caveE'];
  goAndDo(a.x, a.z, () => (have().lamp ? jumpTo(b.x, b.z + 0.3, t("🏮 Salís al otro lado de la montaña")) : toast(t("🕯️ Está muy oscuro para entrar. Hace falta un farol."))), 1.8);
}
/** Túnel de la Umbría, entre el camino del refugio y la laguna: también hace falta el farol, a la ida y a la vuelta. */
export function enterTunnel(k) {
  const a = SPOT2[k], inn = k === 'tunW', b = SPOT2[inn ? 'tunE' : 'tunW'];
  goAndDo(a.x, a.z, () => (have().lamp ? jumpTo(b.x, b.z + 0.3, inn ? t("🏔️ La Laguna Espejo: aquí dentro no se oye nada") : t("🌲 De vuelta en el camino del refugio")) : toast(t("🕯️ Un túnel largo y sin una luz. Con el farol del mirador se podría pasar."))), 1.8);
}
/** Escala de cuerda: la primera vez se echa desde arriba; después se sube y se baja andando. */
export function useLadder(i) {
  const L = ALL_LADDERS[i], open = i < 2 ? have().l[i] : progress2(st().couple).l2, y = groundY(me.x, me.z), near = (z) => Math.hypot(me.x - L.x, me.z - z) + 3 * Math.abs(y - groundY(L.x, z));
  const k = [0, 1, 2, 3].sort((a, b) => near(L.z[a]) - near(L.z[b]))[0], up = k === 0 || k === 2;
  if (!open && k !== 3) return toast(t("🪢 La escala está recogida: hay que echarla desde arriba."));
  if (!open && !have().rope) return goAndDo(L.x, L.z[3], () => toast(t("🪢 Dos estacas firmes. Con una cuerda larga se podría bajar por aquí.")), 1.3);
  if (me.mount) leaveMount(true);
  goAndDo(L.x, L.z[k], () => {
    if (!open) {
      commit([mark(`l${i}`)]); doAnim('build', 1400); sfx('build'); logActivity('discover', t("🪢 Escala echada en la Sierra"));
      return toast(t("🪢 ¡Escala echada! Un atajo menos que andar. Tócala para bajar."));
    }
    me.climb = { x: L.x, z: up ? L.z[3] - 0.2 : L.z[0] + 0.2 };
  }, 0.75);
}
/** Paso de la subida por la escala (lo llama Players.jsx en cada fotograma): va recto, más despacio cuanto más vertical. */
export function updateClimb(dt, stop) {
  const c = me.climb; if (!c) return false;
  const dz = c.z - me.z, s = Math.sign(dz) || 1;
  if (stop && !ctx.blocked[Math.floor(me.z) * GRID + Math.floor(me.x)]) { me.climb = null; return false; } // en las repisas se puede uno bajar
  let left = Math.min(dt, 0.1) * 2.6;
  while (left > 0) {
    const h = 0.04, rise = Math.abs(groundY(c.x, me.z + s * h) - groundY(c.x, me.z)), len = Math.hypot(h, rise); left -= len; me.z += s * h;
    if ((c.z - me.z) * s <= 0) { me.z = c.z; me.climb = null; break; }
  }
  me.x += (c.x - me.x) * Math.min(1, dt * 10); me.rot = s > 0 && Math.abs(groundY(c.x, me.z + 0.3) - groundY(c.x, me.z - 0.3)) < 0.5 ? 0 : Math.PI; // de cara a la pared
  me.moving = true; me.path = []; me.pending = null;
  return true;
}
/** Coger una flor de nieve (cada una, una sola vez para los dos). */
export function pickEdel(i) {
  const p = EDEL[i];
  goAndDo(p.x, p.z, async () => {
    if (have().fl[i]) return;
    let n, all;
    const ok = await once(`sierra.fl.${i}`, (c) => {
      const fl = progress(c).fl; if (fl[i]) return 'done';
      n = fl.filter(Boolean).length + 1; all = n === EDEL.length;
      return [mark(`fl.${i}`), coinOp(EDEL_COINS + (all ? EDEL_ALL : 0))];
    }, taken());
    if (!ok) return;
    doAnim('harvest', 1000); sfx(all ? 'love' : 'harvest'); fx(`🤍 +${EDEL_COINS} 🪙`, p.x, p.z);
    toast(all ? t("🤍 ¡Las {0} flores de nieve! +{1} 🪙 de premio", [n, EDEL_ALL]) : t("🤍 Flor de nieve {0}/{1}", [n, EDEL.length]));
    if (all) logActivity('discover', t("🤍 Todas las flores de nieve"));
  }, 1.4);
}
