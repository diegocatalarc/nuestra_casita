// Qué se hace en los rincones de la Costa y el Lago (sites.js dice dónde están). Puro (sin React ni red). Los del Bosque Hondo y el Pico, en nooksWild.js.
// Todo se guarda en couple.nooks (opcional): pozas|cometas|koi.<uid> = día · merendero.<uid> = { day, npc } · salinas, cisnes = día ·
// mail = { w, to, by, done? } · bottle = { w, x, z, by, dug? } · ferry = cuándo se arregló la barca. Y couple.dishSalt.<plato> = platos con sal.
import { COLLECT, DISHES, FRIEND, ITEMS, TILE, ZONES } from './constants';
import { dayUTC, msToNextDay, weekIdx } from './logic';
import { idx } from './worldGen';
import { nextStars, starsAfter } from './cookDuo';
import { hashStr, mulberry32 } from './rng';
import { SITE, siteTaken } from './sites';
import { FRIENDS } from './story/friendship';
import { BOOK1 } from './story/chapters';
import { computeEnv } from './time';
import { isWild, msToSeason, wildState } from './nooksWild'; // en los dos sentidos: aquí solo se usan dentro de funciones
import { t } from '../i18n';

const HOUR = 60000, DAY = 86400000; // una hora de juego dura un minuto
const rnd = (key) => mulberry32(hashStr(key));
const inc = (field, by) => ({ op: 'inc', field, by }), patch = (data) => ({ op: 'patch', data });

export const SITE_REACH = 6.5; // hay que estar delante

// ---------- Horarios (en horas de juego) ----------
export const TIDE = [[5, 9], [17, 21]], DAWN = [[5, 9]], PICNIC = [[9, 21]];
/** ¿Está abierta la ventana? { open, ms: lo que falta para que cierre o para que abra, at: a qué hora abre }. */
export function windowAt(hour, list) {
  const on = list.find(([a, b]) => hour >= a && hour < b);
  if (on) return { open: true, ms: (on[1] - hour) * HOUR, at: on[1] };
  const [a, wait] = list.map(([a]) => [a, (a - hour + 24) % 24]).sort((p, q) => p[1] - q[1])[0];
  return { open: false, ms: wait * HOUR, at: a };
}
export const msToWeek = (now) => (weekIdx(now) + 1) * 7 * DAY + 4 * DAY - now;

// ---------- El tiempo que hará ----------
/** Pronóstico: el mismo cálculo que usará el juego. Tramos seguidos: [{ weather, ms: dentro de cuánto empieza, hour }]. */
export function forecast(now, startedAt, seed, mins = 48) {
  const out = [], step = 15000;
  for (let ms = 0; ms <= mins * HOUR; ms += step) {
    const e = computeEnv(now + ms, startedAt, seed);
    if (out.at(-1)?.weather !== e.weather) out.push({ weather: e.weather, ms, hour: e.hour });
  }
  return out;
}
export const isRain = (w) => w === 'rain' || w === 'storm'; // la nieve no riega (actions/base.js, rainWater)
/** Los partes manuscritos del Negociado: hasta terminar el Libro I solo insinúan. */
export const partsOpen = (couple) => (couple?.story?.chapter || 1) > BOOK1;

// ---------- Pozas ----------
export const POOLS = 3;
const picks = (r, list) => list[Math.floor(r() * list.length)];
/** Lo que hay hoy en una charca, para una persona: dos conchas; a veces una es rara. */
export function poolLoot(seed, day, uid, pool) {
  const r = rnd(`poza${seed}${day}${uid}${pool}`), common = COLLECT.shell.filter((q) => !q.rare), rare = COLLECT.shell.filter((q) => q.rare);
  const a = picks(r, common).id;
  return [a, r() < 0.12 ? picks(r, rare).id : picks(r, common.filter((q) => q.id !== a)).id];
}

// ---------- Sal ----------
export const SALT = { rake: 3, energy: 4 };
/** Platos con sal que quedan (nunca más de los que hay). */
export const salted = (couple, id) => Math.min(couple?.dishSalt?.[id] || 0, Math.max(0, couple?.inventory?.[id] || 0));

export const KITE = { energy: 10 };
export const SWAN_FOOD = ['lettuce', 'carrot', 'strawberry'];
export const SWAN = { cloth: 1, spring: 2 };
export const FERRY = { wood: 15, cloth: 2 };
export const KOI = { pablo: 6 };

// ---------- Cartas ----------
export const MAIL = { coins: 60, pts: FRIEND.like, tomas: 4 };
/** Señas de cada carta: nunca dicen el nombre. */
export const CLUES = {
  marta: t("«Para quien lleva cuarenta años hablando con los tomates.»"), pablo: t("«Para quien solo levanta la voz cuando pica algo.»"),
  luna: t("«Para quien pinta cada mañana la misma colina.»"), remedios: t("«Para quien manda en la plaza y nunca se deja el paraguas.»"),
  rosa: t("«Para quien se levanta antes que el pan.»"), inigo: t("«Para quien discute con los relojes y a veces gana.»"),
  celia: t("«Para quien enseña a contar con lechugas.»"), tomas: t("«Para quien siempre está a punto de cerrar.»"),
  pozas: t("«Para quien vive donde el mar se deja olvidados los charcos.»"), salinas: t("«A la atención del mar, en el sitio donde lo ponen a secar.»"),
  cometas: t("«A quien sujeta el viento por un hilo, en lo alto de la loma.»"), botellas: t("«Devuélvase a la cala donde se escribe sobre vidrio.»"),
  lluvia: t("«A la oficina donde la lluvia pide cita.»"), barquero: t("«A quien espera al final de unas tablas, junto a una campana.»"),
  merendero: t("«A la mesa donde siempre es domingo.»"), cisnes: t("«A las dos siluetas blancas de la orilla. No contestan nunca.»"),
  koi: t("«Al vecino naranja de la hoya de piedra. Entregar sin hacer ruido.»"),
  tronco: t("«A quien deja una cosa y se lleva otra. Meter por el hueco.»"), bebedero: t("«Para quien baja a beber dos veces al día y nunca saluda.»"),
  vivero: t("«A la madre de todas las plantas. Cristales rotos, sin timbre.»"), niebla: t("«A la oficina donde no se ve al funcionario. Hablar por la trompeta.»"),
  cantera: t("«A la piedra que quiso ser cielo.»"), refugio: t("«A quien dejaba notas por todas partes. Por si le falta papel.»"),
  munecos: t("«A los seis de blanco, en corro. Contestan con la mirada.»"), pasadizo: t("«A quien entró por un monte y salió por otro.»"),
  puerta: t("«A la casa que solo tiene puerta.»"), nieve: t("«A la oficina del tejado hasta el suelo. Sacudirse antes de entrar.»"),
};
/** Destinatario de la semana: un vecino o un rincón ya encontrado (`open`: los que están a la vista). */
export function mailTo(couple, w, open) {
  const nooks = open.filter((id) => id !== 'cartero' && couple.sites?.[id]).sort(), r = rnd(`saca${couple.seed}${w}`);
  return picks(r, nooks.length && r() < 0.6 ? nooks : FRIENDS.map((n) => n.id));
}
/** La carta que lleváis encima esta semana, o null. Si su rincón ha quedado tapado, vuelve a la caseta. */
export function mailNow(couple, w, open) {
  const m = couple?.nooks?.mail;
  if (m?.w !== w || m.done) return null;
  return { ...m, drop: SITE[m.to] && !open.includes(m.to) ? 'cartero' : m.to };
}
export const takeMail = (uid, w, open) => (c) => (c.nooks?.mail?.w === w ? 'done' : [patch({ 'nooks.mail': { w, to: mailTo(c, w, open), by: uid } })]);
export const giveMail = (uid, w, open, at) => (c) => {
  const m = mailNow(c, w, open);
  if (!m || m.drop !== at) return 'done';
  const npc = SITE[m.to] ? 'tomas' : m.to;
  return [patch({ 'nooks.mail': { w, to: m.to, by: m.by, done: uid } }), inc('coins', MAIL.coins), inc(`friends.${npc}.pts`, npc === m.to ? MAIL.pts : MAIL.tomas)];
};

// ---------- Botellas ----------
const FAR = [7, 26]; // casillas desde la cala
/** ¿Tapa algo esta casilla? (edificio, adorno, tierra arada, planta, regalo o un rincón) */
export const covered = (st, x, z) => siteTaken({ block: [`${x}_${z}`], deck: [] }, st) || (st.world?.sites || []).some((s) => s.block.includes(`${x}_${z}`) || s.deck.includes(`${x}_${z}`));
/** Dónde se entierra el tesoro de la semana: se llega andando desde la cala y no hay nada encima. */
export function treasureSpot(st, w, blocked) {
  const site = st.world?.sites?.find((s) => s.id === 'botellas');
  if (!site) return null;
  const [x0, z0, x1, z1] = ZONES.coast.rect, q = [site.front], seen = new Set([site.front.join('_')]);
  let best = null;
  for (let i = 0; i < q.length; i++) {
    const [x, z] = q[i], k = `${x}_${z}`, d = Math.hypot(x + 0.5 - site.x, z + 0.5 - site.z), tl = st.world.tiles[idx(x, z)];
    if (d >= FAR[0] && d <= FAR[1] && x > x0 && z > z0 && x < x1 - 1 && z < z1 - 1 && (tl === TILE.SAND || tl === TILE.GRASS || tl === TILE.MEADOW) && !st.world.byTile.has(k) && !covered(st, x, z)) {
      const h = hashStr(`tesoro${st.couple.seed}${w}:${k}`);
      if (!best || h < best.h) best = { x, z, h };
    }
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Z = z + b, K = `${X}_${Z}`; if (X >= x0 && Z >= z0 && X < x1 && Z < z1 && !seen.has(K) && !blocked(X, Z)) { seen.add(K); q.push([X, Z]); } }
  }
  return best && { x: best.x, z: best.z };
}
export function treasureLoot(seed, w) {
  const r = rnd(`cofre${seed}${w}`), all = Object.values(COLLECT).flat(), rare = r() < 0.3;
  return { coins: 80 + Math.floor(r() * 5) * 10, item: picks(r, all.filter((q) => !!q.rare === rare)).id };
}
/** Tesoro ya leído y sin cavar esta semana, o null. */
export const treasure = (couple, w) => (couple?.nooks?.bottle?.w === w && !couple.nooks.bottle.dug ? couple.nooks.bottle : null);
/** `lost`: lo han tapado y hay que volver a leer. */
export const readBottle = (uid, w, spot, lost) => (c) => (c.nooks?.bottle?.w === w && !(lost && !c.nooks.bottle.dug) ? 'done' : [patch({ 'nooks.bottle': { w, ...spot, by: uid } })]);
const RUMBO = [t("hacia abajo a la derecha"), t("hacia abajo"), t("hacia abajo a la izquierda"), t("hacia la izquierda"), t("hacia arriba a la izquierda"), t("hacia arriba"), t("hacia arriba a la derecha"), t("hacia la derecha")];
/** Pasos y rumbo (tal como se ve en el mapa: arriba es -z) desde la cala. */
export function bearing(from, to) {
  const dx = to.x + 0.5 - from.x, dz = to.z + 0.5 - from.z, a = Math.atan2(dz, dx) * 4 / Math.PI;
  return { steps: Math.round(Math.hypot(dx, dz)), dir: RUMBO[(Math.round(a) + 7) % 8] };
}

// ---------- Merendero ----------
export const SHARE = { 1: 4, 2: 5, 3: 7 };
/** Quién ha bajado hoy a merendar. `busy`: a quien espera la historia en su sitio. */
export function guestOf(couple, day, busy = null) {
  const r = rnd(`domingo${couple?.seed}${day}`), ids = FRIENDS.map((n) => n.id), i = Math.floor(r() * ids.length);
  return ids[i] === busy ? ids[(i + 1) % ids.length] : ids[i];
}
/** Dónde se pone: junto a la mesa, sin ocupar la entrada. */
export function guestSpot(site, blocked) {
  const x = Math.floor(site.x), z = Math.floor(site.z), list = [];
  for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (Math.max(Math.abs(a), Math.abs(b)) === 2 && !(x + a === site.front[0] && z + b === site.front[1]) && !blocked(x + a, z + b)) list.push([Math.hypot(x + a - site.front[0], z + b - site.front[1]), x + a, z + b]);
  const p = list.sort((q, w) => q[0] - w[0] || q[2] - w[2] || q[1] - w[1])[0];
  return p ? { x: p[1] + 0.5, z: p[2] + 0.5 } : null;
}
export const dishesAt = (couple) => Object.keys(DISHES).filter((id) => couple?.inventory?.[id] >= 1);
export const sharePlan = (uid, day, dish, npc) => (c) => {
  if (c.nooks?.merendero?.[uid]?.day === day) return 'done';
  if (!(c.inventory?.[dish] >= 1)) return 'poor';
  const stars = nextStars(c, dish), sa = starsAfter(c, dish, stars, -1);
  return [inc(`inventory.${dish}`, -1), inc(`friends.${npc}.pts`, SHARE[stars]), patch({ [`nooks.merendero.${uid}`]: { day, npc }, ...(sa ? { [`dishStars.${dish}`]: sa } : {}) })];
};

// ---------- Planes de una vez al día ----------
const daily = (key, day, ops) => (c) => (key.split('.').reduce((o, k) => o?.[k], c.nooks) === day ? 'done' : [patch({ [`nooks.${key}`]: day }), ...ops(c)]);
export const saltPlan = (day) => daily('salinas', day, () => [inc('inventory.salt', SALT.rake)]);
export const kitePlan = (uid, day, rest) => daily(`cometas.${uid}`, day, (c) => [rest(c)]);
export const swanPlan = (day, food, season) => (c) => (c.nooks?.cisnes === day ? 'done' : !(c.inventory?.[food] >= 1) ? 'poor' : [patch({ 'nooks.cisnes': day }), inc(`inventory.${food}`, -1), inc('inventory.cloth', season === 0 ? SWAN.spring : SWAN.cloth)]);
export const poolPlan = (uid, day, loot) => daily(`pozas.${uid}`, day, loot);
export const koiPlan = (uid, day, ops) => daily(`koi.${uid}`, day, ops);

// ---------- Qué queda por hacer ----------
/** Estado de un rincón para una persona: { done, back: ms hasta que vuelve } o { done: false }. */
export function nookState(couple, id, uid, now) {
  const n = couple?.nooks || {}, day = dayUTC(now), w = weekIdx(now);
  if (isWild(id)) { const s = wildState(couple, id, uid, day, w, now); return { done: s.done, always: s.always, back: !s.done ? 0 : s.span === 'week' ? msToWeek(now) : s.span === 'season' ? msToSeason(now, couple?.startedAt) : msToNextDay(now) }; }
  const done = { pozas: n.pozas?.[uid] === day, salinas: n.salinas === day, cometas: n.cometas?.[uid] === day, cisnes: n.cisnes === day, koi: n.koi?.[uid] === day, merendero: n.merendero?.[uid]?.day === day, cartero: n.mail?.w === w && !!n.mail.done, botellas: n.bottle?.w === w && !!n.bottle.dug }[id];
  return { done: !!done, always: id === 'lluvia' || id === 'barquero', back: done ? (id === 'cartero' || id === 'botellas' ? msToWeek(now) : msToNextDay(now)) : 0 };
}
/** Rincones con algo pendiente. Solo los ENCONTRADOS y a la vista: de los demás no se dice nada en ningún sitio. */
export const nooksPending = (couple, uid, now, open) => open.filter((id) => couple?.sites?.[id]).filter((id) => { const s = nookState(couple, id, uid, now); return !s.done && !s.always; });
/** La sal no sale en la mochila hasta que se sabe de dónde viene. */
export const knowsSalt = (couple) => !!couple?.sites?.salinas || couple?.inventory?.salt > 0;
export const foodName = (id) => `${ITEMS[id].emoji} ${ITEMS[id].label}`;
