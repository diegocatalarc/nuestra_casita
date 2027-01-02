import { useGame } from '../../store/gameStore';
import { getBackend } from '../../services/backend';
import { townOf } from '../townLayout';
import { ITEMS, EXPLORE, COLLECT, COLLECT_ITEMS, COLLECT_PAGES, DIG, MINE } from '../constants';
import { serverNow } from '../time';
import { digLoot, weekIdx, chestReady, albumProgress, dayUTC } from '../logic';
import { ISLAND } from '../worldGen';
import { me } from '../runtime';
import { activeSites, SITE } from '../sites';
import { sfx } from '../audio';
import { mulberry32, hashStr } from '../rng';
import { t } from '../../i18n';
import { goAndDo, wave } from './base';
import { asCoins } from '../love';
import { coinOp, doAnim, fx, gain, logActivity, myVitals, once, st, taken, toast, vitalsPatch, xpOp } from './core';
import { nota } from './expediente';

// =====================================================================
//  EXPLORACIÓN: excavar, cofre de la isla, álbum y mina
// =====================================================================
/** Suma un objeto y, si es un coleccionable, lo apunta en el álbum. */
export const loot = (id, n = 1) => [gain(id, n), ...(COLLECT_ITEMS[id] ? [{ op: 'inc', field: `found.${id}`, by: n }] : [])];
export const firstFound = (couple, id) => COLLECT_ITEMS[id] && !(couple?.found?.[id] > 0);

export function digAt(spot) {
  goAndDo(spot.x, spot.z, async () => {
    const s = st(), now = serverNow(), day = dayUTC(now);
    if (s.couple.digs?.[day]?.[spot.i]) return toast(t("Aquí ya se ha excavado"));
    const l = digLoot(s.couple.seed, day, spot.i);
    let msg;
    const ok = await once(`digs.${spot.i}`, (c) => {
      if (c.digs?.[day]?.[spot.i]) return 'done';
      const ops = [{ op: 'patch', data: { [`digs.${day}.${spot.i}`]: s.user.uid } }, xpOp('fish', 1), ...nota(c, 'destello', spot.i)];
      if (l.kind === 'coins') { ops.push({ op: 'inc', field: 'coins', by: l.coins }); msg = `+${l.coins} 🪙`; }
      else { ops.push(...loot(l.item)); const q = ITEMS[l.item]; msg = `${q.emoji} ${q.label}`; if (firstFound(c, l.item)) { ops.push(coinOp(ALBUM_COINS)); msg += t(" ¡nueva para el álbum! +{0} 🪙", [ALBUM_COINS]); } }
      return ops;
    }, { done: t("Aquí ya se ha excavado") });
    if (!ok) return;
    doAnim('dig', 1200);
    fx(msg, spot.x, spot.z);
    toast(t("⛏️ ¡Excavando has encontrado: {0}!", [msg]));
  }, DIG.reach);
}

/** Cofre del tesoro de la isla: uno por semana. */
export function openChest() {
  goAndDo(ISLAND.x, ISLAND.z, async () => {
    const s = st(), now = serverNow();
    if (!chestReady(s.couple, now)) return toast(t("El cofre está vacío. Volverá a llenarse el lunes 🏴‍☠️"));
    const w = weekIdx(now), r = mulberry32(hashStr('chest' + s.couple.seed + w));
    const coins = DIG.chestCoins[0] + Math.floor(r() * (DIG.chestCoins[1] - DIG.chestCoins[0]));
    const rares = Object.values(COLLECT).flat().filter((c) => c.rare), rare = rares[Math.floor(r() * rares.length)];
    if (!await once('chestWeek', (c) => (chestReady(c, now) ? [{ op: 'patch', data: { chestWeek: w } }, coinOp(coins), ...loot(rare.id)] : 'done'), taken())) return;
    logActivity('chest', DIG.islandName);
    sfx('love'); doAnim('harvest', 1500);
    fx(`🏴‍☠️ +${coins}🪙 ${rare.emoji}`, ISLAND.x, ISLAND.z);
    toast(t("🏴‍☠️ ¡Cofre del tesoro! +{0} 🪙, {1} {2}", [coins, rare.emoji, rare.label]));
  }, 2.4);
}

export async function claimAlbum(page) {
  const s = st(), pg = COLLECT_PAGES.find((x) => x.id === page);
  const pr = albumProgress(s.couple, page);
  if (!pg || pr.have < pr.total || s.couple.albumClaimed?.[page]) return;
  if (!await once(`albumClaimed.${page}`, (c) => (c.albumClaimed?.[page] ? 'done' : [{ op: 'patch', data: { [`albumClaimed.${page}`]: true } }, coinOp(pg.reward.coins)]), taken())) return;
  sfx('love');
  toast(t("📚 ¡Página completada! +{0} 🪙", [pg.reward.coins]));
}

/** Empieza una visita a la mina: cuesta energía. */
export function mineStart() {
  const s = st();
  const v = myVitals();
  if (v.energy < MINE.energy) { toast(t("Estás demasiado cansada/o para picar. ¡Descansa!")); return false; }
  getBackend().write(s.coupleId, [vitalsPatch({ ...v, energy: v.energy - MINE.energy })]).catch(() => {});
  return true;
}
/** Fin de la visita: items = {id: n} */
export async function mineFinish(items, floor) {
  const bag = Object.entries(items).filter(([, n]) => n);
  if (!bag.length) return;
  let coins = 0;
  await once(null, (c) => {
    coins = ALBUM_COINS * bag.filter(([id]) => firstFound(c, id)).length;
    return [...bag.flatMap(([id, n]) => loot(id, n)), ...((c.mineBest || 0) < floor ? [{ op: 'patch', data: { mineBest: floor } }] : []), ...(coins ? [coinOp(coins)] : [])];
  }, {}, { keep: true });
  sfx('harvest');
  toast(t("⛏️ Mina: has subido al piso {0} y lo recogido está en la mochila{1}", [floor, coins ? t(" · ¡piezas nuevas para el álbum! +{0} 🪙", [coins]) : '']));
}

// =====================================================================
//  EXPLORACIÓN: niebla y descubrimientos
// =====================================================================
/** Todo lo descubrible del mundo actual (puntos de interés + pueblo) */
export const allDiscoveries = () => [...(st().world?.pois || []), ...townOf(st()).discoveries];

/** Cada segundo: recoge los descubrimientos (rincones y edificios del pueblo) cuando alguien pasa cerca. */
export function exploreTick() {
  const s = st();
  if (!s.couple || !s.world || !s.user) return;
  // descubrimientos
  for (const d of allDiscoveries()) {
    if (s.couple.discovered?.[d.id] || discovering.has(d.id)) continue;
    if (Math.hypot(me.x - d.x, me.z - d.z) > EXPLORE.discoverDist) continue;
    discovering.add(d.id);
    const rw = d.reward || {};
    const ops = [{ op: 'patch', data: { [`discovered.${d.id}`]: s.user.uid } }];
    let msg = '';
    const coins = (rw.coins || 0) + asCoins(rw.hearts);
    if (coins) { ops.push(coinOp(coins)); msg += ` +${coins} 🪙`; }
    if (rw.item) { ops.push(...loot(rw.item)); msg += ` ${ITEMS[rw.item].emoji}`; }
    once(`discovered.${d.id}`, (c) => (c.discovered?.[d.id] ? 'done' : ops), {}, { keep: true }).then((ok) => {
      if (!ok) return; // la otra persona pasó en el mismo instante
      logActivity('discover', d.name);
      sfx('love'); doAnim('wave', 1500);
      useGame.setState({ discoverFx: { ...d, msg, at: Date.now() } });
      toast(t("🧭 ¡Descubierto: {0} {1}!{2}", [d.emoji, d.name, msg]));
    });
  }
}
export const discovering = new Set();

/** Rincones secretos (game/sites.js): al llegar cerca se apuntan una sola vez en `couple.sites.<id>` = {at, by}. Sin premio: lo que dan son sus actividades. */
export function findSites() {
  const s = st();
  if (!s.couple || !s.user || !s.world?.sites?.length) return;
  for (const p of activeSites(s)) {
    const d = SITE[p.id], k = `${s.coupleId}:${p.id}`;
    if (s.couple.sites?.[p.id] || discovering.has(k) || Math.hypot(me.x - p.x, me.z - p.z) > d.see) continue;
    discovering.add(k);
    once(`sites.${p.id}`, (c) => (c.sites?.[p.id] ? 'done' : [{ op: 'patch', data: { [`sites.${p.id}`]: { at: serverNow(), by: s.user.uid } } }]), {}, { keep: true }).then((ok) => {
      if (!ok) { discovering.delete(k); return; }
      logActivity('discover', d.name);
      sfx('love'); doAnim('wave', 1500);
      toast(t("🧭 ¡Un rincón secreto! {0} {1}. Ya sale en el mapa.", [d.emoji, d.name]));
    });
  }
}

export const ALBUM_COINS = 10; // por cada pieza nueva del álbum
export const EXPLORER_REWARDS = [
  { at: 6, coins: 100 },
  { at: 12, coins: 250 },
  { at: 20, coins: 500 },
];
export async function claimExplorer(at) {
  const s = st(), r = EXPLORER_REWARDS.find((x) => x.at === at);
  const n = Object.keys(s.couple.discovered || {}).length;
  if (!r || n < at || s.couple.explorerClaimed?.[at]) return;
  if (!await once(`explorerClaimed.${at}`, (c) => (c.explorerClaimed?.[at] ? 'done' : [{ op: 'patch', data: { [`explorerClaimed.${at}`]: true } }, coinOp(r.coins)]), taken())) return;
  sfx('love');
  toast(t("🧭 ¡Explorador/a! +{0} 🪙", [r.coins]));
}

