import { partnerUid } from '../../store/gameStore';
import { canAfford, dayUTC } from '../logic';
import { serverNow } from '../time';
import { BATH_ENERGY, GATE_FIX, HITO, SLED_FIX, SPOT2, TRACK_LEN, bathSeat, hitoInfo, progress2, rescueSpot, sledSpeed, stoneOf, trackAt } from '../sierra';
import { blockedPoint } from '../movement';
import { getUp, me, others } from '../runtime';
import { sfx } from '../audio';
import { t } from '../../i18n';
import { goAndDo } from './base';
import { commit, doAnim, fx, gain, logActivity, myVitals, spend, st, toast, vitalsPatch } from './core';
import { endDuo } from './duo';
import { cancelFish } from './fishing';
import { leaveMount } from './mounts';

// =====================================================================
//  LA LAGUNA ESPEJO: compuerta, hito de los dos, termas y trineo (la escala, en sierra.js)
// =====================================================================
const mark = (k) => ({ op: 'patch', data: { [`sierra.${k}`]: serverNow() } });
const have = () => progress2(st().couple);
const partner = () => { const u = partnerUid(st()), o = u && others[u]; return o?.online ? o : null; };
/** Un segundo toque mientras se guarda el primero no cobra dos veces. */
const lately = {};
const again = (k, ms = 3000) => { const now = performance.now(); if (now - (lately[k] || -1e9) < ms) return true; lately[k] = now; return false; };
const missing = (cost) => { const inv = st().couple.inventory || {}, E = { wood: '🪵', stone: '🪨', cloth: '🧶' }; return Object.entries(cost).filter(([k, n]) => (inv[k] || 0) < n).map(([k, n]) => `${E[k]} ${n - (inv[k] || 0)}`).join(' · '); };

/** Abrir la compuerta entre los dos, una vez: la laguna baja y asoma la calzada. No se vuelve a cerrar (nadie se queda en la isla). */
export function openSluice() {
  goAndDo(SPOT2.sluice.x, SPOT2.sluice.z, () => {
    if (have().lake) return toast(t("🎡 La compuerta ya está abierta: la calzada lleva a la isla."));
    if (!canAfford(st().couple.inventory, GATE_FIX)) return toast(t("🎡 Para mover la rueda hacen falta 🪵 {0} y 🪨 {1}. Os falta: {2}", [GATE_FIX.wood, GATE_FIX.stone, missing(GATE_FIX)]));
    if (again('lake')) return;
    commit([...spend(GATE_FIX), mark('lake')]);
    doAnim('build', 2200); sfx('build'); logActivity('discover', t("🎡 Compuerta de la laguna abierta"));
    toast(t("🎡 ¡La rueda gira! La laguna baja y asoma un camino de piedra hasta la isla."));
  }, 1.8);
}

/** El hito: una piedra al día por persona. Al llegar a 10 entre los dos, un adorno para la casita (uno solo). */
export function putStone() {
  goAndDo(SPOT2.hito.x, SPOT2.hito.z, () => {
    const s = st(), uid = s.user.uid, day = dayUTC(serverNow()), h = hitoInfo(s.couple, day), pu = partnerUid(s), theirs = !!(pu && h.today[pu]);
    // `patch` escribe siempre lo mismo: si los dos llegan a 10 a la vez, el adorno sigue siendo uno
    const gift = (n) => (n >= HITO.lamp && !s.couple.sierra?.gift ? [{ op: 'patch', data: { 'sierra.gift': serverNow(), 'inventory.d_stonelantern': 1 } }] : []);
    const given = () => { sfx('love'); logActivity('discover', t("🏮 Farolillo de piedra")); toast(t("🏮 ¡{0} piedras entre los dos! El hito ya tiene farolillo, y hay otro para la casita: está en 🛋️ Decorar.", [HITO.lamp])); };
    if (h.today[uid]) {
      const g = gift(h.total);
      if (g.length && !again('gift')) { commit(g); return given(); }
      return toast(theirs ? t("🪨 Hoy ya habéis pasado los dos por aquí 💗 Mañana, otra piedra.") : t("🪨 Tu piedra de hoy ya está puesta. Mañana cabe otra."));
    }
    if ((s.couple.inventory?.stone || 0) < 1) return toast(t("🪨 No os queda ninguna piedra en la mochila. Trae una y ponla aquí."));
    if (again('hito')) return;
    const mine = s.couple.sierra?.hito?.[uid]?.n || 0, n = h.total + 1, g = gift(n);
    commit([gain('stone', -1), { op: 'patch', data: { [`sierra.hito.${uid}`]: { n: mine + 1, d: day } } }, ...g]);
    doAnim('build', 1300); fx('🪨', SPOT2.hito.x, SPOT2.hito.z); logActivity('discover', t("🪨 Una piedra en el hito"));
    if (g.length) return given();
    sfx('harvest');
    toast(n === HITO.flags ? t("🎏 ¡{0} piedras! Alguien ha colgado banderines sobre la laguna.", [n])
      : n === HITO.glow ? t("✨ ¡{0} piedras! Desde hoy, el farolillo del hito se enciende cada noche.", [n])
      : !mine ? t("🪨 Antes de los farolillos de la plaza, quien tenía a alguien lejos subía una piedra hasta aquí. Esta es la tuya.")
      : theirs ? t("🪨 Van {0}. {1} también ha pasado hoy 💗", [n, s.partner.name]) : t("🪨 Van {0}. {1} verá tu piedra la próxima vez que venga.", [n, s.partner.name]));
  }, 1.7);
}

/** Meterse en la poza: se puede cuantas veces se quiera, pero la energía llega una vez al día. */
export function takeBath() {
  if (me.soak) return;
  goAndDo(SPOT2.bath.x, SPOT2.bath.z, () => {
    const s = st(), uid = s.user.uid, day = dayUTC(serverNow()), q = bathSeat(stoneOf(s.couple, uid) === 0 ? 0 : 1), first = !(s.couple.sierra?.bath?.[uid] >= day);
    if (me.mount) leaveMount(true);
    endDuo();
    me.soak = { back: { ...SPOT2.bath } }; me.x = q.x; me.z = q.z; me.rot = q.rot; me.path = []; me.pending = null; me.moving = false; me.act = null;
    sfx('water');
    if (!first || again('bath')) return toast(t("♨️ Se está igual de bien, aunque la energía ya te la dio hoy. Camina para salir."));
    const v = myVitals();
    commit([vitalsPatch({ ...v, energy: Math.min(100, v.energy + BATH_ENERGY) }), { op: 'patch', data: { [`sierra.bath.${uid}`]: day } }]);
    fx(`⚡ +${BATH_ENERGY}`, q.x, q.z);
    toast(t("♨️ Qué gusto… +{0} de energía. Camina cuando quieras salir.", [BATH_ENERGY]));
  }, 1.4);
}
let heartAt = 0;
/** Un paso en la poza (Players.jsx). Con los dos dentro salen corazones: solo se ven, no suman cariño. */
export function updateSoak(input) {
  if (!me.soak) return false;
  if (input) { getUp(); return false; }
  const o = partner(), now = performance.now();
  if (o?.anim === 'soak' && now - heartAt > 1700) { heartAt = now; fx('💗', (me.x + o.x) / 2, (me.z + o.z) / 2); }
  return true;
}

/** Trineo: la primera vez se arregla; después, baja solo hasta el prado. Con la pareja al lado, espera un poco por si se sube. */
export function useSled() {
  if (me.sled) { if (!me.sled.go && me.sled.role === 'a') me.sled.until = 0; return; }
  goAndDo(SPOT2.sled.x, SPOT2.sled.z, () => {
    if (!have().sled) {
      if (!canAfford(st().couple.inventory, SLED_FIX)) return toast(t("🛷 Para arreglar el trineo hacen falta 🪵 {0} y 🧶 {1}. Os falta: {2}", [SLED_FIX.wood, SLED_FIX.cloth, missing(SLED_FIX)]));
      if (again('sled')) return;
      commit([...spend(SLED_FIX), mark('sled')]);
      doAnim('build', 1800); sfx('build'); logActivity('discover', t("🛷 Trineo del Balcón arreglado"));
      return toast(t("🛷 ¡Trineo listo! Tócalo y baja hasta el prado: es gratis y se puede repetir."));
    }
    const o = partner(), a = o?.anim;
    if (a === 'sled' || a === 'sledb') return toast(t("🛷 {0} está bajando. El trineo vuelve solo enseguida.", [st().partner.name]));
    if (me.fish) cancelFish();
    if (me.mount) leaveMount(true);
    endDuo();
    const near = o && Math.hypot(o.x - me.x, o.z - me.z) < 7, role = a === 'sledw' ? 'b' : 'a', p = trackAt(0);
    me.sled = { role, go: false, s: 0, until: performance.now() + (role === 'b' ? 2500 : near ? 7000 : 500), back: { ...SPOT2.sled } };
    me.x = p.x; me.z = p.z; me.rot = p.yaw; me.path = []; me.pending = null; me.act = null; sfx('pop');
    if (role === 'a' && near) toast(t("🛷 Hay sitio para {0}. Toca otra vez para salir ya.", [st().partner.name]));
  }, 1.6);
}
let slid = false;
/** Fin de la bajada, llegue como llegue (meta, cambio de casita, cierre de la escena): siempre de pie en el prado. */
export function landSled(quiet) {
  const m = me.sled; if (!m) return;
  if (!m.go) { getUp(); return; }
  const p = trackAt(TRACK_LEN), k = m.role === 'b' ? 0.9 : 0;
  me.sled = null; me.x = p.x; me.z = p.z - k; if (blockedPoint(me.x, me.z)) { me.x = SPOT2.goal.x; me.z = SPOT2.goal.z; }
  me.path = []; me.pending = null; me.moving = false;
  if (quiet) return;
  sfx('pop'); fx('❄️', me.x, me.z);
  if (!slid) { slid = true; toast(t("🛷 ¡Hasta abajo! El trineo vuelve solo al Balcón.")); }
}
/** Un paso del trineo (Players.jsx). Devuelve true si lleva la posición. Cada pantalla mueve a su persona: no depende de la red. */
export function updateSled(dt, input) {
  const m = me.sled; if (!m) return false;
  const o = partner(), a = o?.anim, now = performance.now();
  me.path = []; me.pending = null;
  if (!m.go) {
    if (input) { getUp(); return false; }
    if (m.role === 'b') { if (a === 'sled') m.go = true; else if (a !== 'sledw' && now > m.until) { m.role = 'a'; m.go = true; } }
    else if (a === 'sledw' && st().user.uid > partnerUid(st())) m.role = 'b'; // los dos a la vez: uno pasa detrás
    else if (a === 'sledb' || now > m.until) m.go = true;
    if (!m.go) { me.moving = false; return true; }
    sfx('wave');
  }
  for (let left = Math.min(dt, 0.5); left > 0; left -= 0.05) m.s += sledSpeed(m.s) * Math.min(left, 0.05);
  if (m.s >= TRACK_LEN - 0.05) { landSled(); return true; }
  const p = trackAt(m.s); me.x = p.x; me.z = p.z; me.rot = p.yaw; me.moving = true;
  return true;
}

/** Cada segundo (App.jsx): si el suelo que pisa alguien está cerrado en esta casita (p. ej. al cambiar de una a otra), sale a la orilla. */
export function sierraTick() {
  const s = st();
  if (!s.couple || me.sled || me.soak || me.climb) return;
  const p = rescueSpot(s.couple, me.x, me.z);
  if (p) { me.x = p.x; me.z = p.z; me.path = []; me.pending = null; }
}
