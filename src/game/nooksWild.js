// Qué se hace en los rincones del Bosque Hondo y el Pico (sites.js dice dónde están). Puro (sin React ni red). Lo de Costa y Lago, en nooks.js.
// Todo en couple.nooks, opcional: trueque = { day, item, by, n, taken? } · bebedero.<uid> = día · fauna.<especie> = { day, by } · fauna1 = premio del cuaderno ·
// vivero, cantera = semana · refugio.<uid> = { day, n } · notas = quien leyó la última · munecos = día · pasadizo = cuándo se apuntaló ·
// llave = { s, x, z, by, got? } y puerta = { s, crop }, con s = número de estación. Y couple.inventory.azurite = mineral azul.
import { COLLECT, CROPS, NODE_DEFS, RESOURCES, TILE, ZONES } from './constants';
import { isKnown, VARIETIES } from './varieties';
import { DAWN, covered, forecast } from './nooks';
import { idx } from './worldGen';
import { SEASON_MS, computeEnv } from './time';
import { hashStr, mulberry32 } from './rng';
import { t } from '../i18n';

const MIN = 60000; // una hora de juego
const rnd = (key) => mulberry32(hashStr(key)), pick = (r, list) => list[Math.floor(r() * list.length)];
const inc = (field, by) => ({ op: 'inc', field, by }), patch = (data) => ({ op: 'patch', data });
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// ---------- El tronco del trueque (uno al día por casita) ----------
/** Lo que se puede dejar: un recurso cualquiera. A cambio salen dos o tres de otro; de los cristales, uno. */
export const SWAP_ITEMS = Object.keys(RESOURCES), SWAP_WHO = 3, SWAP_PTS = 6;
/** Lo que aparece a cambio de lo que se dejó el día `day`. Nunca lo mismo que se dejó. */
export function swapFor(seed, { day, item }) {
  const r = rnd(`trueque${seed}${day}`), id = pick(r, SWAP_ITEMS.filter((k) => k !== item));
  return { item: id, n: id === 'crystal' ? 1 : 2 + Math.floor(r() * 2) };
}
/** 'free': se puede dejar algo · 'wait': hasta mañana no hay nada · 'ready': hay algo esperando. */
export function swapState(couple, day) {
  const q = couple?.nooks?.trueque;
  return !q || q.taken ? 'free' : q.day < day ? 'ready' : 'wait';
}
export const leavePlan = (uid, day, item) => (c) => {
  if (swapState(c, day) !== 'free' || c.nooks?.trueque?.day === day) return 'done';
  if (!SWAP_ITEMS.includes(item) || !(c.inventory?.[item] >= 1)) return 'poor';
  return [inc(`inventory.${item}`, -1), patch({ 'nooks.trueque': { day, item, by: uid, n: c.nooks?.trueque?.n || 0 } })];
};
/** Recoger el cambio. A la tercera se descubre quién viene, y Celia se entera. */
export const swapPlan = (uid, day) => (c) => {
  if (swapState(c, day) !== 'ready') return 'done';
  const q = c.nooks.trueque, g = swapFor(c.seed, q), n = (q.n || 0) + 1;
  return [inc(`inventory.${g.item}`, g.n), patch({ 'nooks.trueque': { ...q, n, taken: uid, got: g } }), ...(n === SWAP_WHO ? [inc('friends.celia.pts', SWAP_PTS)] : [])];
};

// ---------- El bebedero (una vez al día por persona) ----------
export const DRINK = [[5, 9], [17, 21]]; // amanecer y atardecer
export const FAUNA = {
  ciervo: { emoji: '🦌', label: t("Ciervo joven"), note: t("«Bebe con una oreja puesta en ti y la otra en el resto del mundo.»") },
  cervatillo: { emoji: '🐾', label: t("Cervatillo"), note: t("«Le sobran patas. Todavía no ha decidido cuáles.»") },
  erizo: { emoji: '🦔', label: t("Erizo"), note: t("«Llega tarde, bebe primero y se va como si tuviera una cita.»") },
  zorro: { emoji: '🦊', label: t("Zorro"), note: t("«Finge que pasaba por aquí. Lleva fingiéndolo desde ayer.»") },
  ardilla: { emoji: '🐿️', label: t("Ardilla"), note: t("«Se moja la punta de la cola y se ofende con el agua.»") },
  buho: { emoji: '🦉', label: t("Búho"), note: t("«Mira la hora en el cielo. No le gusta la que es.»") },
};
export const WATCH = { energy: 5, coins: 20, all: 200 };
const KINDS = Object.keys(FAUNA);
/** Quién se deja ver hoy: el mismo para toda la casita. Primero los que faltan en el cuaderno; con todos, uno distinto cada día. */
export function faunaOf(couple, day) {
  const f = couple?.nooks?.fauna || {}, today = KINDS.find((k) => f[k]?.day === day);
  if (today) return today;
  const order = KINDS.map((k) => [hashStr(`fauna${couple?.seed}${k}`), k]).sort((a, b) => a[0] - b[0]).map((q) => q[1]);
  return order.find((k) => !f[k]) || pick(rnd(`fauna${couple?.seed}${day}`), order);
}
/** `rest`: cómo se anota la energía (la acción sabe la de ahora). */
export const watchPlan = (uid, day, rest) => (c) => {
  if (c.nooks?.bebedero?.[uid] === day) return 'done';
  const id = faunaOf(c, day), fresh = !c.nooks?.fauna?.[id], full = !c.nooks?.fauna1 && KINDS.every((k) => k === id || c.nooks?.fauna?.[k]);
  const coins = (fresh ? WATCH.coins : 0) + (full ? WATCH.all : 0);
  return [patch({ [`nooks.bebedero.${uid}`]: day, ...(fresh ? { [`nooks.fauna.${id}`]: { day, by: uid } } : {}), ...(full ? { 'nooks.fauna1': uid } : {}) }), rest(c), ...(coins ? [inc('coins', coins)] : [])];
};

// ---------- El vivero perdido (una planta madre por semana y casita) ----------
/** La planta madre de la semana. */
export const motherOf = (seed, w) => pick(rnd(`madre${seed}${w}`), Object.keys(VARIETIES));
/** Dos semillas de su variedad, si ya la conocéis. Si no, una de cada cultivo del que nace: descubrirla sigue siendo cosa del huerto. */
export const motherGift = (couple, w) => { const id = motherOf(couple?.seed, w); return { id, seeds: isKnown(couple, id) ? { [`varSeeds.${id}`]: 2 } : Object.fromEntries(VARIETIES[id].parents.map((p) => [`seeds.${p}`, 1])) }; };
export const motherPlan = (w) => (c) => (c.nooks?.vivero === w ? 'done' : [patch({ 'nooks.vivero': w }), ...Object.entries(motherGift(c, w).seeds).map(([k, n]) => inc(k, n))]);

// ---------- Garita de la niebla ----------
/**
 * Niebla baja del Bosque Hondo: sube del suelo al amanecer (5:00-9:00) y mientras llueve. El clima del valle no tiene un tiempo «niebla» propio,
 * así que sale de la hora y la lluvia que ya calcula el juego. Lo usan el parte y los jirones de la garita (scene/Sites.jsx): dicen lo mismo.
 */
export const misty = (hour, weather) => weather === 'fog' || weather === 'rain' || weather === 'storm' || (hour >= DAWN[0][0] && hour < DAWN[0][1]);
/** ¿Hay niebla? { on, ms: lo que falta para que cambie, at: hora a la que cambia }. `ms` null: no cambia en lo que alcanza el pronóstico. */
export function mistCast(now, startedAt, seed, mins = 48) {
  const see = (ms) => { const e = computeEnv(now + ms, startedAt, seed); return [misty(e.hour, e.weather), e.hour]; }, [on] = see(0);
  for (let ms = 15000; ms <= mins * MIN; ms += 15000) { const [q, at] = see(ms); if (q !== on) return { on, ms, at }; }
  return { on, ms: null, at: null };
}

// ---------- La cantera azul (una veta por semana y casita) ----------
export const VEINS = [
  { id: 'honda', emoji: '🔷', label: t("La veta honda"), text: t("Solo mineral azul, y del bueno."), blue: 3 },
  { id: 'clara', emoji: '💎', label: t("La veta clara"), text: t("Mineral azul y un cristal pegado."), blue: 2, also: () => 'crystal' },
  { id: 'terca', emoji: '🪨', label: t("La veta terca"), text: t("Menos azul, y una piedra para el álbum."), blue: 1, also: (r) => pick(r, COLLECT.mineral.filter((q) => !q.rare)).id },
];
export const veinLoot = (seed, w, id) => { const v = VEINS.find((q) => q.id === id), also = v?.also?.(rnd(`veta${seed}${w}${id}`)); return v && { azurite: v.blue, ...(also ? { [also]: 1 } : {}) }; };
/** `ops(lote)`: cómo entra en la mochila (y en el álbum). */
export const veinPlan = (w, id, ops) => (c) => { const l = c.nooks?.cantera === w ? null : veinLoot(c.seed, w, id); return l ? [patch({ 'nooks.cantera': w }), ...ops(c, l)] : 'done'; };
/** El mineral azul no sale en la mochila hasta que se sabe de dónde viene. */
export const knowsAzurite = (couple) => !!couple?.sites?.cantera || couple?.inventory?.azurite > 0;
/** Templar: un mineral azul termina en el acto una pieza de la fragua. Con el trabajo tal como está en el servidor. */
export function temperPlan(couple, j, { id, forge, now }) {
  if (!j || j.state !== 'work' || now >= j.end) return 'late';
  if (!forge) return 'no';
  if (!(couple?.inventory?.azurite >= 1)) return 'poor';
  return [inc('inventory.azurite', -1), { op: 'set', col: 'crafts', id, data: { forged: 1, end: now } }];
}

// ---------- El refugio de Anselmo (una vez al día por persona) ----------
export const HEARTH = { wood: 1, energy: 12, mate: 4, marta: 8 };
/** Las notas, en el orden en que cada persona las encuentra: una por visita. */
export const NOTES = [
  t("«Riega.» Está clavada en la puerta, a la altura de los ojos de alguien más bajo."),
  t("«Descansa.» Detrás hay una lista de tareas con todo tachado menos esa palabra."),
  t("«Hay tortilla.» No la hay. Pero la sartén sigue colgada, y limpia."),
  t("«Si nieva, no me esperes levantada.» Debajo, con otra letra: «Te esperé.»"),
  t("«Marta: subo aquí a pensar qué decirte y siempre acabo escribiendo lo que hace falta en casa. Creo que era eso.»"),
];
export const notesRead = (couple, uid) => Math.min(NOTES.length, couple?.nooks?.refugio?.[uid]?.n || 0);
/** `rest(c, energía)`. Quien termina primero de leerlas se las cuenta a Marta. */
export const hearthPlan = (uid, day, mate, rest) => (c) => {
  if (c.nooks?.refugio?.[uid]?.day === day) return 'done';
  if (!(c.inventory?.wood >= HEARTH.wood)) return 'poor';
  const n = notesRead(c, uid) + 1, last = n >= NOTES.length && !c.nooks?.notas;
  return [inc('inventory.wood', -HEARTH.wood), rest(c, HEARTH.energy + (mate ? HEARTH.mate : 0)), patch({ [`nooks.refugio.${uid}`]: { day, n: Math.min(NOTES.length, n) }, ...(last ? { 'nooks.notas': uid } : {}) }), ...(last ? [inc('friends.marta.pts', HEARTH.marta)] : [])];
};

// ---------- Buscar una casilla cerca de un rincón ----------
/** Casillas a las que se llega andando desde la entrada, sin nada encima, entre `a` y `b` pasos. Cuenta los árboles como si nadie los hubiera talado: igual en todos los dispositivos. */
function around(st, site, [a, b]) {
  const [x0, z0, x1, z1] = ZONES[site.zone].rect, q = [site.front], seen = new Set([site.front.join('_')]), out = [];
  for (let i = 0; i < q.length; i++) {
    const [x, z] = q[i], k = `${x}_${z}`, d = Math.hypot(x + 0.5 - site.x, z + 0.5 - site.z);
    if (d >= a && d <= b && !st.world.byTile.has(k) && !st.world.pois.some((p) => Math.hypot(p.x - x - 0.5, p.z - z - 0.5) < 2.5)) out.push({ x, z });
    for (const [i2, j2] of DIRS) {
      const X = x + i2, Z = z + j2, K = `${X}_${Z}`, tl = st.world.tiles[idx(X, Z)], n = st.world.byTile.get(K);
      if (seen.has(K) || X <= x0 || Z <= z0 || X >= x1 - 1 || Z >= z1 - 1 || Math.hypot(X + 0.5 - site.x, Z + 0.5 - site.z) > b + 2) continue;
      seen.add(K); if (tl !== TILE.WATER && tl !== TILE.VOID && !(n && NODE_DEFS[n.type].blocks) && !covered(st, X, Z)) q.push([X, Z]);
    }
  }
  return out;
}
const lucky = (list, key) => { let best = null; for (const p of list) { const h = hashStr(`${key}:${p.x}_${p.z}`); if (!best || h < best.h) best = { ...p, h }; } return best && { x: best.x, z: best.z }; };

// ---------- El corro de los muñecos (una vez al día por casita) ----------
const DEPS = ['world', 'buildings', 'decor', 'soil', 'crops', 'gifts'];
let memo = null;
/** A dónde miran hoy: { x, z }. Si construyen encima, miran a otro sitio. */
export function gazeSpot(st, day) {
  const site = st.world?.sites?.find((s) => s.id === 'munecos');
  if (!site || !st.couple) return null;
  if (memo && memo.day === day && memo.seed === st.couple.seed && DEPS.every((k) => memo[k] === st[k])) return memo.spot;
  const spot = lucky(around(st, site, [5, 10]), `munecos${st.couple.seed}${day}`), keep = memo?.spot;
  memo = { day, seed: st.couple.seed, spot: keep && spot && keep.x === spot.x && keep.z === spot.z ? keep : spot, ...Object.fromEntries(DEPS.map((k) => [k, st[k]])) };
  return memo.spot;
}
export function snowLoot(seed, day) {
  const r = rnd(`corro${seed}${day}`), list = [...COLLECT.mineral, ...COLLECT.fossil], rare = r() < 0.08;
  return { coins: 30 + Math.floor(r() * 4) * 10, item: r() < 0.6 || rare ? pick(r, list.filter((q) => !!q.rare === rare)).id : null };
}

// ---------- El pasadizo del minero (una vez, y para siempre) ----------
export const SHORE = { wood: 20, stone: 10 };
/** Al otro lado está la mina: solo se pasa si las Colinas del Sureste ya son vuestras. */
export const tunnelOpen = (couple) => !!couple?.zones?.southeast;

// ---------- La puerta del invierno (una vez por estación y casita) ----------
export const seasonNo = (now, startedAt) => Math.floor(Math.max(0, now - (startedAt || now)) / SEASON_MS);
export const msToSeason = (now, startedAt) => SEASON_MS - (Math.max(0, now - (startedAt || now)) % SEASON_MS);
export const keySpot = (st, s) => { const site = st.world?.sites?.find((q) => q.id === 'puerta'); return site ? lucky(around(st, site, [6, 13]), `llave${st.couple.seed}${s}`) : null; };
/** La llave de esta estación si ya se sabe dónde está y nadie la ha cogido, o null. */
export const keyOut = (couple, s) => (couple?.nooks?.llave?.s === s && !couple.nooks.llave.got ? couple.nooks.llave : null);
export const hasKey = (couple, s) => couple?.nooks?.llave?.s === s && !!couple.nooks.llave.got;
/** `lost`: lo han tapado y hay que volver a mirar. */
export const peekPlan = (uid, s, spot, lost) => (c) => (c.nooks?.llave?.s === s && !(lost && !c.nooks.llave.got) ? 'done' : [patch({ 'nooks.llave': { s, ...spot, by: uid } })]);
export const keyPlan = (uid, s, at) => (c) => { const k = keyOut(c, s); return !k || k.x !== at.x || k.z !== at.z ? 'done' : [patch({ 'nooks.llave': { ...k, got: uid } })]; };
export const DOOR_SEEDS = 2;
/** Semilla de un cultivo que no es de esta estación. */
export const doorSeed = (seed, s, season) => pick(rnd(`puerta${seed}${s}`), Object.keys(CROPS).filter((k) => !CROPS[k].shade && !CROPS[k].seasons.includes(season)));
export const doorPlan = (uid, s, season) => (c) => {
  if (c.nooks?.puerta?.s === s) return 'done';
  if (!hasKey(c, s)) return 'key';
  const crop = doorSeed(c.seed, s, season);
  return [patch({ 'nooks.puerta': { s, crop, by: uid } }), inc(`seeds.${crop}`, DOOR_SEEDS)];
};

// ---------- Garita de la nieve ----------
/** Centímetros caídos en el valle en los últimos `mins` minutos (dos días del valle): medio por cada hora de juego nevando de verdad. */
export function snowFallen(now, startedAt, seed, mins = 48) {
  let n = 0;
  for (let m = 0; m < mins; m++) { const at = now - m * MIN; if (startedAt && at < startedAt) break; if (computeEnv(at, startedAt, seed).weather === 'snow') n++; }
  return Math.ceil(n / 2);
}
/** Cuándo volverá a nevar en lo que alcanza el pronóstico: 0 si nieva ya; null si no consta. */
export const nextSnow = (now, startedAt, seed) => forecast(now, startedAt, seed).find((f) => f.weather === 'snow')?.ms ?? null;

// ---------- Qué queda por hacer ----------
const WEEKLY = ['vivero', 'cantera'], ALWAYS = ['niebla', 'nieve', 'pasadizo'];
export const isWild = (id) => id in STATE || ALWAYS.includes(id);
const STATE = {
  tronco: (n, uid, day, w, c) => swapState(c, day) === 'wait', bebedero: (n, uid, day) => n.bebedero?.[uid] === day,
  vivero: (n, uid, day, w) => n.vivero === w, cantera: (n, uid, day, w) => n.cantera === w,
  refugio: (n, uid, day) => n.refugio?.[uid]?.day === day, munecos: (n, uid, day) => n.munecos === day,
  puerta: (n, uid, day, w, c, now) => n.puerta?.s === seasonNo(now, c?.startedAt),
};
/** { done, always, span: 'day' | 'week' | 'season' } */
export const wildState = (couple, id, uid, day, w, now) => ({ done: !!STATE[id]?.(couple?.nooks || {}, uid, day, w, couple, now), always: ALWAYS.includes(id), span: WEEKLY.includes(id) ? 'week' : id === 'puerta' ? 'season' : 'day' });
