import { COLLECT_ITEMS, CROPS, DISHES, FISH, ITEMS } from '../constants';
import { biteWait, dayUTC, fishMods, vitals, weekIdx } from '../logic';
import { serverNow } from '../time';
import { FRIENDS } from '../story/friendship';
import { SITE, activeSites } from '../sites';
import { findPath, tileBlocked } from '../movement';
import { waystonesFor } from '../travel';
import { npcPos, goal, me, others } from '../runtime';
import { sfx } from '../audio';
import { t } from '../../i18n';
import { DAWN, FERRY, KITE, KOI, MAIL, PICNIC, SALT, SHARE, SITE_REACH, SWAN, TIDE, covered, giveMail, guestOf, kitePlan, koiPlan, mailNow, poolLoot, poolPlan, readBottle, saltPlan, sharePlan, swanPlan, takeMail, treasure, treasureLoot, treasureSpot, windowAt } from '../nooks';
import { DRINK, FAUNA, WATCH, HEARTH, SHORE, VEINS, gazeSpot, hasKey, hearthPlan, keyOut, keyPlan, keySpot, leavePlan, motherGift, motherPlan, peekPlan, doorPlan, doorSeed, DOOR_SEEDS, faunaOf, seasonNo, snowLoot, swapFor, swapPlan, tunnelOpen, veinPlan, watchPlan } from '../nooksWild';
import { CAVE } from '../worldGen';
import { VARIETIES } from '../varieties';
import { nextStars } from '../cookDuo';
import { goAndDo } from './base';
import { ALBUM_COINS, firstFound, loot } from './explore';
import { NEW_FISH_COINS, setFishState } from './fishing';
import { jumpTo } from './mounts';
import { coinOp, doAnim, fx, gain, logActivity, once, payOnce, st, statOp, toast, vitalsPatch, xpOp } from './core';
import { nota } from './expediente';

// =====================================================================
//  RINCONES SECRETOS: lo que se hace en cada uno. Costa y Lago (game/nooks.js); Bosque Hondo y Pico (game/nooksWild.js), al final
// =====================================================================
const today = () => dayUTC(serverNow()), week = () => weekIdx(serverNow()), uid = () => st().user.uid;
/** Rincones a la vista ahora (los tapados por algo de la casita no cuentan). */
export const openSites = () => activeSites(st()).map((s) => s.id);
const at = (id) => { const s = activeSites(st()).find((q) => q.id === id); return s && Math.hypot(me.x - s.x, me.z - s.z) < SITE_REACH && !me.sleeping ? s : null; };
const DONE = () => ({ done: t("Ya está hecho por hoy.") });

/** Anota `n` de energía sobre la que tenga ahora esa persona en el servidor. */
const rest = (n) => { const u = uid(), now = serverNow(); return (c) => { const v = vitals(c.players?.[u], now); return vitalsPatch({ ...v, energy: Math.min(100, v.energy + n) }); }; };

/** Tocar un rincón: acercarse a su entrada y abrir su ventana. */
export const openSite = (s) => goAndDo(s.front[0] + 0.5, s.front[1] + 0.5, () => { me.rot = Math.atan2(s.x - me.x, s.z - me.z); st().set({ panel: 'site', siteId: s.id }); }, 0.6);

/** Mirar una de las charcas, con marea baja. Devuelve lo que había, o null. */
export async function lookPool(pool) {
  if (!at('pozas') || !windowAt(st().env.hour, TIDE).open) return null;
  const u = uid(), day = today(), got = poolLoot(st().couple.seed, day, u, pool);
  let extra = 0;
  const ops = (c) => { extra = ALBUM_COINS * new Set(got.filter((id) => firstFound(c, id))).size; return [...got.flatMap((id) => loot(id)), ...(extra ? [coinOp(extra)] : [])]; };
  if (!await once('nooks.pozas', poolPlan(u, day, ops), DONE())) return null;
  doAnim('harvest', 1200); sfx('harvest');
  fx(got.map((id) => ITEMS[id].emoji).join(' '), me.x, me.z);
  toast(t("🦀 En la charca había: {0}{1}", [got.map((id) => `${COLLECT_ITEMS[id].emoji} ${COLLECT_ITEMS[id].label}`).join(' · '), extra ? t(" ¡nueva para el álbum! +{0} 🪙", [extra]) : '']));
  return got;
}

export async function rakeSalt() {
  if (!at('salinas') || !await once('nooks.salinas', saltPlan(today()), DONE())) return false;
  doAnim('dig', 1400); sfx('harvest'); fx(`+${SALT.rake} 🧂`, me.x, me.z);
  return true;
}

export async function flyKite() {
  if (!at('cometas') || !await once('nooks.cometas', kitePlan(uid(), today(), rest(KITE.energy)), DONE())) return false;
  doAnim('wave', 1600); sfx('love'); fx(`🪁 +${KITE.energy} ⚡`, me.x, me.z);
  return true;
}

export async function feedSwans(food) {
  const season = st().env.season;
  if (!at('cisnes') || !await once('nooks.cisnes', swanPlan(today(), food, season), { ...DONE(), poor: t("No tenéis de eso") })) return false;
  doAnim('feed', 1200); sfx('pop'); fx(`🪶 +${season === 0 ? SWAN.spring : SWAN.cloth} ${ITEMS.cloth.emoji}`, me.x, me.z);
  return true;
}

// ---------- La hoya del koi ----------
/** La pesca de siempre, en la charca de piedra y solo al alba. */
export function fishKoi() {
  const s = st(), p = at('koi');
  if (!p || me.fish || !windowAt(s.env.hour, DAWN).open) return;
  s.set({ panel: null });
  const mods = fishMods(s.couple);
  me.rot = Math.atan2(p.x - me.x, p.z - me.z); me.path = []; me.pending = null;
  me.fish = { x: p.x, z: p.z, y: 0.22, state: 'wait', biteAt: performance.now() + biteWait(s.env) * mods.wait * 1000, missAt: 0, win: mods.window, land: landKoi };
  setFishState('wait'); doAnim('reel', 700); sfx('cast');
}
export async function landKoi() {
  const u = uid(), cm = 70 + Math.floor(Math.random() * 11); // FISH.koi llega a 80
  let first, bonus;
  const ops = (c) => {
    first = !Object.keys(c.nooks?.koi || {}).length; bonus = c.fishLog?.koi > 0 ? 0 : NEW_FISH_COINS;
    return [gain('koi', 1), statOp('fish', 1), xpOp('fish', 6), { op: 'inc', field: 'fishLog.koi', by: 1 }, ...(bonus ? [coinOp(bonus)] : []), ...(first ? [{ op: 'inc', field: 'friends.pablo.pts', by: KOI.pablo }] : []),
      ...nota(c, 'pez', 'koi'), ...(cm > (c.fishBest?.koi || 0) ? [{ op: 'patch', data: { 'fishBest.koi': cm } }] : [])];
  };
  if (!await once('nooks.koi', koiPlan(u, today(), ops), DONE())) return false;
  fx(`${FISH.koi.emoji} ${cm} cm${bonus ? ` +${bonus} 🪙` : ''}`, me.x, me.z);
  toast(t("{0} ¡Has pescado: {1} ({2} cm)!", [FISH.koi.emoji, FISH.koi.label, cm]));
  if (first) { logActivity('fish', FISH.koi.label); st().set({ panel: 'site', siteId: 'koi' }); } // la ventana cuenta lo de Pablo
  return true;
}

// ---------- Cartas y botellas (una por semana y casita) ----------
export async function takeBag() {
  if (!at('cartero') || !await once('nooks.mail', takeMail(uid(), week(), openSites()), { done: t("🤝 Alguien de la casita ya lleva la saca.") })) return false;
  doAnim('harvest', 900); sfx('pop');
  return true;
}
export const mailHere = (place) => mailNow(st().couple, week(), openSites())?.drop === place;
/** Entregar la carta: en la ventana de un rincón o en la conversación con un vecino. */
export async function deliverMail(place) {
  if (SITE[place] && !at(place)) return false;
  const m = mailNow(st().couple, week(), openSites());
  if (!await once('nooks.mail', giveMail(uid(), week(), openSites(), place), { done: t("🤝 Esa carta ya está entregada.") })) return false;
  const who = SITE[m.to] ? 'tomas' : m.to, n = FRIENDS.find((q) => q.id === who);
  sfx('love'); doAnim('wave', 1200); fx(`✉️ +${MAIL.coins} 🪙`, me.x, me.z);
  toast(t("✉️ Carta entregada: +{0} 🪙 y +{1} de amistad con {2}", [MAIL.coins, who === m.to ? MAIL.pts : MAIL.tomas, n.name]));
  logActivity('story', t("Una carta entregada"));
  return true;
}

/** Leer el mensaje: fija para los dos dónde está enterrado. Si algo ha tapado el sitio, se vuelve a leer y sale otro. */
export async function readMessage() {
  const s = st(), w = week(), old = treasure(s.couple, w), lost = !!old && covered(s, old.x, old.z);
  if (!at('botellas')) return false;
  const spot = treasureSpot(s, w, tileBlocked);
  if (!spot) { toast(t("La tinta está corrida: esta semana no se entiende nada.")); return false; }
  if (!await once('nooks.bottle', readBottle(uid(), w, spot, lost), { done: t("🤝 Alguien de la casita ya lo ha leído.") })) return false;
  sfx('pop');
  return true;
}
export function digTreasure() {
  const b = treasure(st().couple, week());
  if (!b) return;
  goAndDo(b.x + 0.5, b.z + 0.5, async () => {
    const s = st(), w = week(), l = treasureLoot(s.couple.seed, w), q = ITEMS[l.item];
    if (covered(s, b.x, b.z)) return toast(t("Hay algo encima. En la cala se puede volver a leer el mensaje."));
    let extra = 0;
    const ok = await once('nooks.dig', (c) => {
      const o = treasure(c, w);
      if (!o || o.x !== b.x || o.z !== b.z) return 'done';
      extra = firstFound(c, l.item) ? ALBUM_COINS : 0;
      return [{ op: 'patch', data: { 'nooks.bottle': { ...o, dug: s.user.uid } } }, coinOp(l.coins + extra), ...loot(l.item)];
    }, { done: t("Aquí ya se ha excavado") });
    if (!ok) return;
    doAnim('dig', 1200); sfx('love'); fx(`+${l.coins} 🪙 ${q.emoji}`, b.x + 0.5, b.z + 0.5);
    toast(t("🍾 El tesoro del mensaje: +{0} 🪙 y {1} {2}{3}", [l.coins, q.emoji, q.label, extra ? t(" ¡nueva para el álbum! +{0} 🪙", [extra]) : '']));
    logActivity('story', t("El tesoro de la botella"));
  }, 1.6);
}

// ---------- El merendero ----------
/** Quién está hoy merendando (nunca quien tiene un papel en el paso actual de la historia). */
export const guestToday = () => guestOf(st().couple, today(), goal.npc);
export async function shareDish(dish) {
  const s = st(), u = uid(), npc = guestToday();
  if (!at('merendero') || !windowAt(s.env.hour, PICNIC).open || !DISHES[dish]) return false;
  let pts = 0;
  const plan = sharePlan(u, today(), dish, npc);
  if (!await once('nooks.merendero', (c) => { pts = SHARE[nextStars(c, dish)]; return plan(c); }, { ...DONE(), poor: t("No tenéis de eso") })) return false;
  doAnim('eat', 1500); sfx('love'); fx(`${DISHES[dish].emoji} +${pts} ♥`, npcPos[npc]?.x ?? me.x, npcPos[npc]?.z ?? me.z);
  return true;
}

// ---------- El barquero ----------
export const fixFerry = async () => { if (!at('barquero') || !await payOnce('nooks.ferry', FERRY, { 'nooks.ferry': serverNow() })) return false; sfx('build'); doAnim('build', 1200); return true; };
/** Casilla donde se llega: la entrada del rincón (o el punto `p`) o, si algo la tapa, la libre más cercana desde la que se llega al poste de la zona. */
export function landing(id, p = null, zone = 'lake') {
  const s = st(), q = s.world?.sites?.find((o) => o.id === id), post = waystonesFor(s.world, s.couple).find((w) => w.id === zone);
  if (!q && !p) return null;
  const [cx, cz] = p || q.front;
  for (let r = 0; r <= 6; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) {
    if (Math.max(Math.abs(a), Math.abs(b)) !== r || tileBlocked(cx + a, cz + b)) continue;
    if (!post || findPath(cx + a + 0.5, cz + b + 0.5, Math.floor(post.x), Math.floor(post.z), 2)) return { x: cx + a + 0.5, z: cz + b + 0.5 };
  }
  return null;
}
/** Cruzar el lago, a un lado o al otro. Gratis y siempre. */
export function crossLake(from) {
  if (!at(from) || !st().couple.nooks?.ferry) return false;
  const p = landing(from === 'koi' ? 'barquero' : 'koi');
  if (!p) { toast(t("Al otro lado no queda sitio donde dejaros.")); return false; }
  st().set({ panel: null });
  jumpTo(p.x, p.z, t("🛶 Al otro lado del lago"), 'splash');
  return true;
}

// ---------- El tronco del trueque ----------
export async function leaveItem(item) {
  if (!at('tronco') || !await once('nooks.tronco', leavePlan(uid(), today(), item), { done: t("🤝 Ya hay algo dentro del tronco."), poor: t("No tenéis de eso") })) return false;
  doAnim('harvest', 900); sfx('pop'); fx(`${ITEMS[item].emoji} −1`, me.x, me.z);
  return true;
}
/** Recoger lo que han dejado a cambio. Devuelve { item, n } o null. */
export async function takeSwap() {
  const q = st().couple.nooks?.trueque, g = q && swapFor(st().couple.seed, q);
  if (!g || !at('tronco') || !await once('nooks.tronco', swapPlan(uid(), today()), { done: t("🤝 Ya está recogido: se te han adelantado.") })) return null;
  doAnim('harvest', 900); sfx('love'); fx(`+${g.n} ${ITEMS[g.item].emoji}`, me.x, me.z);
  return g;
}

// ---------- El bebedero ----------
/** Los animales están: es su hora y no hay ninguna montura cerca. Lo usa también la escena. */
export const faunaHere = (hour, s) => windowAt(hour, DRINK).open && ![me, ...Object.values(others)].some((o) => o.mount && Math.hypot(o.x - s.x, o.z - s.z) < 7);
export async function watchFauna() {
  const s = at('bebedero'); if (!s) return false;
  if (!faunaHere(st().env.hour, s)) { if (me.mount) toast(t("Con la montura al lado no se acerca nadie.")); return false; }
  const id = faunaOf(st().couple, today()), known = st().couple.nooks?.fauna?.[id];
  if (!await once('nooks.bebedero', watchPlan(uid(), today(), rest(WATCH.energy)), DONE())) return false;
  sfx('love'); fx(`${FAUNA[id].emoji} +${WATCH.energy} ⚡`, me.x, me.z);
  if (!known) toast(t("📓 Nuevo en el cuaderno de fauna: {0} {1} · +{2} 🪙", [FAUNA[id].emoji, FAUNA[id].label, WATCH.coins]));
  return true;
}

// ---------- El vivero perdido ----------
export async function saveMother() {
  const g = motherGift(st().couple, week());
  if (!at('vivero') || !await once('nooks.vivero', motherPlan(week()), { done: t("Ya está hecho por esta semana.") })) return false;
  doAnim('harvest', 1200); sfx('harvest'); fx(`🌱 ${VARIETIES[g.id].emoji}`, me.x, me.z);
  return true;
}

// ---------- La cantera azul ----------
export async function pickVein(id) {
  let got = null, extra = 0;
  const ops = (c, l) => { got = l; const ids = Object.entries(l); extra = ALBUM_COINS * ids.filter(([k]) => firstFound(c, k)).length; return [...ids.flatMap(([k, n]) => loot(k, n)), ...(extra ? [coinOp(extra)] : [])]; };
  if (!VEINS.some((v) => v.id === id) || !at('cantera') || !await once('nooks.cantera', veinPlan(week(), id, ops), { done: t("Ya está hecho por esta semana.") })) return null;
  doAnim('dig', 1400); sfx('dig'); fx(Object.entries(got).map(([k, n]) => `+${n} ${ITEMS[k].emoji}`).join(' '), me.x, me.z);
  toast(t("⛏️ De la veta: {0}{1}", [Object.entries(got).map(([k, n]) => `${n} ${ITEMS[k].emoji} ${ITEMS[k].label}`).join(' · '), extra ? t(" ¡nueva para el álbum! +{0} 🪙", [extra]) : '']));
  return got;
}

// ---------- El refugio de Anselmo ----------
/** Otra persona de la casita al lado del rincón. */
export const mateAt = (s) => Object.values(others).find((o) => o.online && Math.hypot(o.x - s.x, o.z - s.z) < 7) || null;
export async function lightHearth() {
  const s = at('refugio'); if (!s) return false;
  const mate = !!mateAt(s), r = (c, n) => rest(n)(c);
  if (!await once('nooks.refugio', hearthPlan(uid(), today(), mate, r), { ...DONE(), poor: t("Falta leña: 1 {0}", [ITEMS.wood.emoji]) })) return false;
  doAnim('build', 1200); sfx('love'); fx(`🔥 +${HEARTH.energy + (mate ? HEARTH.mate : 0)} ⚡`, me.x, me.z);
  return true;
}

// ---------- El corro de los muñecos ----------
export function digSnow() {
  const p = gazeSpot(st(), today());
  if (!p) return;
  goAndDo(p.x + 0.5, p.z + 0.5, async () => {
    const day = today(), q = gazeSpot(st(), day);
    if (!q || q.x !== p.x || q.z !== p.z) return; // ha cambiado el día por el camino
    const l = snowLoot(st().couple.seed, day);
    let extra = 0;
    const ok = await once('nooks.munecos', (c) => {
      if (c.nooks?.munecos === day) return 'done';
      extra = l.item && firstFound(c, l.item) ? ALBUM_COINS : 0;
      return [{ op: 'patch', data: { 'nooks.munecos': day } }, coinOp(l.coins + extra), ...(l.item ? loot(l.item) : [])];
    }, { done: t("Aquí ya se ha excavado") });
    if (!ok) return;
    const i = l.item && ITEMS[l.item];
    doAnim('dig', 1200); sfx('love'); fx(`+${l.coins} 🪙${i ? ` ${i.emoji}` : ''}`, p.x + 0.5, p.z + 0.5);
    toast(t("⛄ Bajo la nieve: +{0} 🪙{1}{2}", [l.coins, i ? ` · ${i.emoji} ${i.label}` : '', extra ? t(" ¡nueva para el álbum! +{0} 🪙", [extra]) : '']));
  }, 1.6);
}

// ---------- El pasadizo del minero ----------
export const shoreTunnel = async () => { if (!at('pasadizo') || !tunnelOpen(st().couple) || !await payOnce('nooks.pasadizo', SHORE, { 'nooks.pasadizo': serverNow() })) return false; sfx('build'); doAnim('build', 1200); return true; };
const MOUTH = [Math.floor(CAVE.x), Math.floor(CAVE.z + 1.7)]; // delante de la entrada de la mina
export const atMine = () => Math.hypot(me.x - CAVE.x, me.z - CAVE.z) < 4;
/** Cruzar el monte: del Pico a la mina, o de vuelta (`back`). Gratis y siempre, con las dos zonas abiertas. */
export function crossTunnel(back = false) {
  const c = st().couple;
  if (!c.nooks?.pasadizo || !tunnelOpen(c) || !c.zones?.peak || (back ? !atMine() : !at('pasadizo'))) return false;
  if (back && !openSites().includes('pasadizo')) { toast(t("Algo tapa la salida al otro lado del monte.")); return false; }
  const p = back ? landing('pasadizo', null, 'peak') : landing('pasadizo', MOUTH, 'southeast');
  if (!p) { toast(t("Al otro lado no queda sitio donde salir.")); return false; }
  st().set({ panel: null });
  jumpTo(p.x, p.z, back ? t("🔦 De vuelta en el Pico Nevado") : t("🔦 Al otro lado: la mina"), 'dig');
  return true;
}

// ---------- La puerta del invierno ----------
const season = () => seasonNo(serverNow(), st().couple.startedAt);
/** Mirar por la cerradura: fija para toda la casita dónde está la llave de esta estación. */
export async function peekKeyhole() {
  const s = st(), n = season(), old = keyOut(s.couple, n), lost = !!old && covered(s, old.x, old.z);
  if (!at('puerta')) return false;
  const spot = keySpot(s, n);
  if (!spot) { toast(t("Al otro lado hay demasiada luz: ahora mismo no se ve nada.")); return false; }
  if (!await once('nooks.llave', peekPlan(uid(), n, spot, lost), { done: t("🤝 Alguien de la casita ya ha mirado.") })) return false;
  sfx('pop');
  return true;
}
export function pickKey() {
  const k = keyOut(st().couple, season());
  if (!k) return;
  goAndDo(k.x + 0.5, k.z + 0.5, async () => {
    if (!await once('nooks.llave', keyPlan(uid(), season(), k), { done: t("🤝 Ya está recogido: se te han adelantado.") })) return;
    doAnim('harvest', 900); sfx('love'); fx('🗝️', k.x + 0.5, k.z + 0.5);
    toast(t("🗝️ La llave estaba bajo la nieve. Y está templada."));
  }, 1.4);
}
export async function openDoor() {
  const n = season(), now = st().env.season;
  if (!at('puerta') || !hasKey(st().couple, n)) return false;
  const crop = doorSeed(st().couple.seed, n, now);
  if (!await once('nooks.puerta', doorPlan(uid(), n, now), { done: t("🤝 Ya está recogido: se te han adelantado.") })) return false;
  doAnim('harvest', 1200); sfx('love'); fx(`🌱 +${DOOR_SEEDS} ${CROPS[crop].emoji}`, me.x, me.z);
  logActivity('story', t("La puerta del invierno"));
  return true;
}
