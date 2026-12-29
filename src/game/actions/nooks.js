import { COLLECT_ITEMS, DISHES, FISH, ITEMS } from '../constants';
import { biteWait, dayUTC, fishMods, vitals, weekIdx } from '../logic';
import { serverNow } from '../time';
import { FRIENDS } from '../story/friendship';
import { SITE, activeSites } from '../sites';
import { findPath, tileBlocked } from '../movement';
import { waystonesFor } from '../travel';
import { npcPos, goal, me } from '../runtime';
import { sfx } from '../audio';
import { t } from '../../i18n';
import { DAWN, FERRY, KITE, KOI, MAIL, PICNIC, SALT, SHARE, SITE_REACH, SWAN, TIDE, covered, giveMail, guestOf, kitePlan, koiPlan, mailNow, poolLoot, poolPlan, readBottle, saltPlan, sharePlan, swanPlan, takeMail, treasure, treasureLoot, treasureSpot, windowAt } from '../nooks';
import { nextStars } from '../cookDuo';
import { goAndDo } from './base';
import { ALBUM_COINS, firstFound, loot } from './explore';
import { NEW_FISH_COINS, setFishState } from './fishing';
import { jumpTo } from './mounts';
import { coinOp, doAnim, fx, gain, logActivity, once, payOnce, st, statOp, toast, vitalsPatch, xpOp } from './core';

// =====================================================================
//  RINCONES DE LA COSTA Y EL LAGO: lo que se hace en cada uno (game/nooks.js)
// =====================================================================
const today = () => dayUTC(serverNow()), week = () => weekIdx(serverNow()), uid = () => st().user.uid;
/** Rincones a la vista ahora (los tapados por algo de la casita no cuentan). */
export const openSites = () => activeSites(st()).map((s) => s.id);
const at = (id) => { const s = activeSites(st()).find((q) => q.id === id); return s && Math.hypot(me.x - s.x, me.z - s.z) < SITE_REACH && !me.sleeping ? s : null; };
const DONE = () => ({ done: t("Ya está hecho por hoy.") });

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
  const u = uid(), now = serverNow();
  const rest = (c) => { const v = vitals(c.players?.[u], now); return vitalsPatch({ ...v, energy: Math.min(100, v.energy + KITE.energy) }); };
  if (!at('cometas') || !await once('nooks.cometas', kitePlan(u, today(), rest), DONE())) return false;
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
      ...(cm > (c.fishBest?.koi || 0) ? [{ op: 'patch', data: { 'fishBest.koi': cm } }] : [])];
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
/** Casilla donde deja la barca: la entrada del rincón o, si algo la tapa, la libre más cercana desde la que se llega al poste del Lago. */
export function landing(id) {
  const s = st(), p = s.world?.sites?.find((q) => q.id === id), post = waystonesFor(s.world, s.couple).find((w) => w.id === 'lake');
  if (!p) return null;
  const [cx, cz] = p.front;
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
