// Seguir una receta (📌): de lo que se quiere hacer (una receta de la mesa, un plato o un edificio) a lo que hay, lo que falta, de dónde sale y qué
// toca ahora. Lógica PURA: la usan la tarjeta (ui/Pinned.jsx), las marcas del mundo (scene/PinMarks.jsx) y las pistas 💡 (hints.js).
import { ALL_RECIPES, ANIMALS, BUILDINGS, COLLECT, CROPS, DECOR, DISHES, FISH, ITEMS, NODE_DEFS, SIERRA_RES, STATIONS, ZONES } from './constants';
import { jobList, nodeAlive, rareCrop, recipeOwned, recipeStatus, stationPlaced } from './logic';
import { premiumCount } from './garden';
import { across, dishHint, field, itemHint, itemText, lackOf, lackText, nodesFor, regionOf } from './hintNeeds';
import { inCirque } from './sierra';
import { knowsRecipe } from './patterns';
import { recipeName } from './today';
import { FEATURE_CHAPTER } from './unlocks';
import { fmtDuration } from './time';
import { t } from '../i18n';

const DEF = { recipe: (id) => ALL_RECIPES[id], dish: (id) => DISHES[id], build: (id) => (BUILDINGS[id]?.fixed ? null : BUILDINGS[id]) };
/** Lo guardado en el dispositivo puede venir de otra versión: si no existe, no se sigue nada. */
export const cleanPin = (p) => (p && Object.hasOwn(DEF, p.kind) && typeof p.id === 'string' && DEF[p.kind](p.id) ? { kind: p.kind, id: p.id, at: +p.at || 0 } : null);
export const samePin = (p, kind, id) => p?.kind === kind && p.id === id;
export const pinNeed = (p) => (p.kind === 'recipe' ? ALL_RECIPES[p.id].in : p.kind === 'dish' ? DISHES[p.id].need : BUILDINGS[p.id].cost);
/** Nombre, emoji y el objeto cuyo retrato se enseña (los edificios no tienen: su emoji). */
export function pinInfo(p) {
  if (p.kind === 'recipe') return { ...recipeName(p.id), thing: Object.keys(ALL_RECIPES[p.id].out)[0] };
  const d = DEF[p.kind](p.id);
  return { label: d.label, emoji: d.emoji, thing: p.kind === 'dish' ? p.id : `b.${p.id}` };
}

/** La receta que da un material intermedio (tablón, hilo, vidrio, piezas de obra…), si se fabrica. */
const MAKER = Object.fromEntries(Object.entries(ALL_RECIPES).flatMap(([id, r]) => Object.keys(r.out).filter((k) => ITEMS[k] && !DECOR[k]).map((k) => [k, id])));
export const makerOf = (item) => MAKER[item] || null;

/**
 * Lo que hace falta, contra lo que hay. Lo que la receta pide tal cual se aparta antes que lo que gastarán sus piezas intermedias, para no contar
 * dos veces la misma madera. Fila: { k, need, have, coming (haciéndose en la mesa), eta, left (lo que queda por conseguir), star, maker }.
 * spend: cosechas ⭐ que habría que gastar aunque se prefiera guardarlas (como hace la olla, cookPlan).
 * maker: { id, station, runs, known, parts (filas de lo que gasta) }.
 */
export function needRows(st, need, { keepStars = false, pool = { ...(st.couple?.inventory || {}) }, jobs = jobList(st.crafts).map((j) => ({ ...j })), deep = 0 } = {}) {
  const rows = Object.entries(need).map(([k, n]) => {
    const star = CROPS[k] ? premiumCount(st.couple, k) : 0, all = pool[k] || 0, have = Math.min(n, all);
    pool[k] = (pool[k] || 0) - have;
    return { k, need: n, have, star, spend: keepStars ? Math.min(have, Math.max(0, n - Math.max(0, all - star))) : 0, coming: 0, eta: 0, left: n - have, maker: null };
  });
  for (const r of rows) {
    if (!r.left || !MAKER[r.k]) continue;
    for (const j of jobs) { const out = ALL_RECIPES[j.recipe]?.out[r.k]; if (!out || j.used || r.coming >= r.left) continue; j.used = true; r.coming += out; r.eta = Math.max(r.eta, j.end); }
    r.left = Math.max(0, r.left - r.coming);
    if (!r.left) continue;
    const id = MAKER[r.k], rec = ALL_RECIPES[id], runs = Math.ceil(r.left / rec.out[r.k]), known = knowsRecipe(st.couple, id);
    r.maker = { id, station: rec.station, runs, known, parts: known && deep < 4 ? needRows(st, Object.fromEntries(Object.entries(rec.in).map(([k, n]) => [k, n * runs])), { pool, jobs, deep: deep + 1 }) : [] };
  }
  return rows;
}
export const pinRows = (st, pin) => needRows(st, pinNeed(pin), { keepStars: pin.kind === 'dish' && st.cookBest === false });
const costText = (need) => Object.entries(need).map(([k, n]) => `${n}\u00a0${ITEMS[k]?.emoji || ''}`).join(' + ');
/** «se hace en la mesa con 3 🪵», sin contar lo que todavía no se ha descubierto. */
export function makerText(m) {
  const of = costText(Object.fromEntries(Object.entries(ALL_RECIPES[m.id].in).map(([k, n]) => [k, n * m.runs]))), d = m.station !== 'bench' && DECOR[STATIONS[m.station].decor], name = d && `${d.emoji} ${d.label}`;
  if (!m.known) return t("se hace con {0}: falta descubrir cómo", [name || t("la mesa")]);
  return name ? t("se hace con {0} y {1}", [name, of]) : t("se hace en la mesa con {0}", [of]);
}

// ---------- De dónde sale ----------
const later = (how) => ({ how, action: null, wait: true });
const PANEL_FEATURE = { market: 'market', animals: 'animals', build: 'build', orders: 'orders', fishing: 'fish', decor: 'decor', food: 'food', land: 'land', explore: 'explore' };
/** Una acción que abre un menú que todavía no ha llegado no se ofrece: se dice cuándo llega. */
function gate(ctx, h) {
  const f = h?.action?.type === 'panel' && PANEL_FEATURE[h.action.panel];
  return !f || ctx.unlocked(f) ? h : later(`${h.how} ${t("Ese menú llega en el capítulo {0} de la historia.", [FEATURE_CHAPTER[f]])}`);
}
/** En pocas palabras, para ir entre paréntesis: «Falta: 1 🪵 Madera (de los árboles)». Lo que no se ha descubierto no se cuenta. */
export function fromText(k, couple) {
  if (SIERRA_RES[k]) return SIERRA_RES[k].from;
  if (MAKER[k]) return makerText({ id: MAKER[k], station: ALL_RECIPES[MAKER[k]].station, runs: 1, known: knowsRecipe(couple, MAKER[k]) });
  const an = Object.keys(ANIMALS).find((a) => ANIMALS[a].prod?.item === k && ['egg', 'milk'].includes(k));
  if (an) return t("de {0} {1}", [ANIMALS[an].emoji, ANIMALS[an].label]);
  if (FISH[k]) return t("se pesca");
  if (CROPS[k]) return CROPS[k].shade ? t("se cultiva a la sombra") : t("del huerto");
  if (COLLECT.mineral.some((c) => c.id === k)) return t("de la mina");
  if (COLLECT.shell.some((c) => c.id === k)) return t("excavando en la arena");
  return { wood: t("de los árboles"), stone: t("de las rocas"), clay: t("de los montones de barro"), cloth: t("de las matas de algodón"), crystal: t("de los cristales entre las rocas"), flower: t("de la pradera"), mushroom: t("del suelo del bosque") }[k] || '';
}

const NODE_OF = Object.fromEntries(Object.entries(NODE_DEFS).map(([k, d]) => [d.res, k]));
/** Un recurso del campo: el más cercano aquí; si aquí no hay, el camino a donde sí; si está todo recogido, cuándo vuelve. */
function nodeSource(st, ctx, k, n) {
  const type = NODE_OF[k], all = nodesFor(st, ctx, type), how = itemHint(st, ctx, k, n).how, here = regionOf(ctx.me.x, ctx.me.z), up = all.filter((o) => nodeAlive(o, st.nodes || {}, ctx.now));
  if (SIERRA_RES[k]) {
    const circo = k !== 'heather', open = !!st.couple?.sierra?.lamp;
    if (circo && !open) return later(t("{0} aparece más adelante, en la Laguna Espejo: al otro lado de un túnel de la Sierra que todavía está a oscuras.", [itemText(k)]));
    if (circo && here === 'sierra' && !inCirque(ctx.me.x, ctx.me.z)) return { how: t("{0} está en la Laguna Espejo: se llega por el túnel.", [itemText(k)]), action: { type: 'tunnel', to: 'tunW' } };
    if (here === 'austral') return later(t("{0} está en la Sierra: hay que volver antes al Valle.", [itemText(k)]));
    if (here === 'valley') return { how: `${how} ${t("Se sube por el paso del norte.")}`, action: { type: 'pass' } };
  }
  const near = up.filter((o) => regionOf(o.x, o.z) === here).map((o) => ({ key: o.key, x: o.x + 0.5, z: o.z + 0.5 })).sort((a, b) => far(ctx, a) - far(ctx, b))[0];
  if (near) return { how, action: { type: 'node', node: type, ...near } };
  const home = up.find((o) => regionOf(o.x, o.z) === 'valley');
  if (home && here !== 'valley') return across(st, ctx, home, { how, action: null });
  const soon = all.map((o) => st.nodes?.[o.key]?.until).filter((u) => u > ctx.now).sort((a, b) => a - b)[0];
  return later(soon ? `${how} ${t("Ahora está todo recogido: vuelve a salir en {0}.", [fmtDuration(soon - ctx.now)])}` : how);
}
const far = (ctx, p) => Math.hypot(p.x - ctx.me.x, p.z - ctx.me.z);

/** Cómo conseguir `n` de algo que no se fabrica. Lo que está en un sitio cerrado se dice tal cual, sin botón que no lleve a nada. */
export function sourceHint(st, ctx, k, n = 1) {
  const c = st.couple;
  if (NODE_OF[k]) return nodeSource(st, ctx, k, n);
  if (CROPS[k] && !rareCrop(c, k)) return gate(ctx, { how: t("La semilla de {0} se compra una vez en Valle › Mercado, y desde entonces se puede sembrar.", [`${CROPS[k].emoji} ${CROPS[k].label}`]), action: { type: 'panel', panel: 'market' } });
  if (CROPS[k]?.shade) return { how: t("{0} crece a la sombra: siémbralo en el suelo oscuro del bosque o en el 🍄 Cobertizo de hongos.", [itemText(k)]), action: { type: 'plant', crop: k } };
  if (COLLECT.mineral.some((m) => m.id === k)) {
    const z = ZONES.southeast;
    if (!c?.zones?.southeast) return gate(ctx, { how: t("{0} sale en la mina, que está más adelante: en {1}, un terreno por abrir.", [itemText(k), `${z.emoji} ${z.label}`]), action: { type: 'panel', panel: 'land' } });
    return gate(ctx, { how: t("{0} sale en la mina de {1}. Cuanto más abajo, más fácil.", [itemText(k), z.label]), action: { type: 'panel', panel: 'explore' } });
  }
  if (COLLECT.shell.some((m) => m.id === k)) return gate(ctx, { how: t("{0} es rara: a veces sale al excavar los destellos ✨ de la arena.", [itemText(k)]), action: { type: 'panel', panel: 'explore' } });
  return gate(ctx, itemHint(st, ctx, k, n));
}

const toMesa = (st, ctx, how, opts) => { const m = st.couple?.mesa, h = { how, action: { type: 'mesa', opts } }; return m ? across(st, ctx, { x: m.x, z: m.z }, h) : h; };
/** Al tocar una estación en el libro: se puede colocar ya, lo que falta, o cuándo llega Decorar. */
export function stationLine(st, ctx, id) {
  const d = DECOR[STATIONS[id].decor], name = `${d.emoji} ${d.label}`, lack = lackOf(st.couple?.inventory, d.cost).map(([k, short]) => ({ k, short }));
  if (!ctx.unlocked('decor')) return { text: t("{0} se coloca con Construir › Decorar, que llega en el capítulo {1}", [name, FEATURE_CHAPTER.decor]) };
  return lack.length ? { lack } : { ready: true, text: t("Coloca aquí {0}: ya tienes los materiales", [name]) };
}
/** Una estación sin colocar: con su nombre de verdad, lo que cuesta y qué falta. */
export function stationHint(st, ctx, id) {
  const d = DECOR[STATIONS[id].decor], name = `${d.emoji} ${d.label}`, lack = lackOf(st.couple?.inventory, d.cost);
  if (!ctx.unlocked('decor')) return later(t("Hace falta {0}. Se coloca con Construir › Decorar, que llega en el capítulo {1} de la historia.", [name, FEATURE_CHAPTER.decor]));
  if (!lack.length) return { how: t("Hace falta {0} en el jardín, y ya tienes los materiales: está en Construir › Decorar.", [name]), action: { type: 'panel', panel: 'decor' } };
  const h = sourceHint(st, ctx, ...lack[0]);
  return { ...h, how: `${t("Hace falta {0} en el jardín. Falta por reunir: {1}.", [name, lackText(lack)])} ${h.how}` };
}
function makeHint(st, ctx, r) {
  const m = r.maker, name = itemText(r.k);
  if (!stationPlaced(st.decor, m.station)) return stationHint(st, ctx, m.station);
  if (!m.known) return toMesa(st, ctx, t("Falta descubrir cómo se hace: prueba formas en la mesa, en ❔ Descubrir."), { tab: 'find', station: m.station });
  const next = nextOf(st, ctx, m.parts);
  if (!next) return toMesa(st, ctx, t("Ya puedes hacer {0} en la mesa: se coloca sola y solo queda pulsar «Fabricar».", [name]), { recipe: m.id });
  const lack = m.parts.filter((p) => p.left > 0).map((p) => [p.k, p.left]);
  return { ...next, how: `${t("Para {0} falta: {1}.", [name, lackText(lack.length ? lack : [[next.k, next.n]])])} ${next.how}` };
}
/** Lo primero que se puede hacer ya para completar las filas; si todo es cuestión de esperar, a qué se espera. null: está todo. */
function nextOf(st, ctx, rows) {
  let wait = null;
  for (const r of rows) {
    if (r.have >= r.need) continue;
    let h;
    if (r.left) h = r.maker ? makeHint(st, ctx, r) : sourceHint(st, ctx, r.k, r.left);
    else if (r.eta > ctx.now) h = later(t("{0} se está haciendo en la mesa: estará en {1}.", [itemText(r.k), fmtDuration(r.eta - ctx.now)]));
    else h = toMesa(st, ctx, t("{0} ya está hecho: recógelo en la pizarra de la mesa.", [itemText(r.k)]), { jobs: true });
    h = { k: r.k, n: r.left || r.need - r.have, ...h };
    if (h.action && !h.wait) return h;
    wait ??= h;
  }
  return wait;
}
/** Está todo: a la mesa, a la olla o a Construir. O lo que lo impide, que también se dice. */
function finish(st, ctx, pin) {
  if (pin.kind === 'build') return regionOf(ctx.me.x, ctx.me.z) === 'valley' ? { how: t("Ya está todo: elige dónde va y construye."), action: { type: 'build', id: pin.id }, done: true } : { ...across(st, ctx, { x: 25, z: 25 }, { how: t("Ya está todo: se construye en el Valle."), action: null }), done: true };
  if (pin.kind === 'dish') return Object.values(st.buildings || {}).some((b) => b.type === 'kitchen') ? { how: t("Ya está todo: a la olla."), action: { type: 'pot', dish: pin.id }, done: true } : gate(ctx, dishHint(st, ctx, pin.id));
  const r = ALL_RECIPES[pin.id], s = recipeStatus(st.couple, r);
  if (recipeOwned(st.couple, r)) return later(t("Esta prenda ya está en el Vestidor."));
  if (!stationPlaced(st.decor, r.station)) return stationHint(st, ctx, r.station);
  if (!s.ok) return later(t("Los materiales están. Todavía hace falta: {0}.", [s.why]));
  return { ...toMesa(st, ctx, t("Ya está todo: a la mesa."), { recipe: pin.id }), done: true };
}
/** Lo que, además de los materiales, hace falta para terminar (se avisa desde el principio). */
export function pinAlso(st, pin) {
  if (pin.kind === 'dish' && !Object.values(st.buildings || {}).some((b) => b.type === 'kitchen')) return t("Además hace falta la 🍳 Cocina.");
  if (pin.kind !== 'recipe') return '';
  const r = ALL_RECIPES[pin.id], s = recipeStatus(st.couple, r), d = !stationPlaced(st.decor, r.station) && DECOR[STATIONS[r.station].decor];
  return d ? t("Además hace falta {0}.", [`${d.emoji} ${d.label}`]) : s.ok ? '' : t("Además hace falta: {0}.", [s.why]);
}

/** Todo lo que enseña la tarjeta. `next`: { how, action, wait, done, k, n }. */
export function pinView(st, ctx, raw) {
  const pin = cleanPin(raw);
  if (!pin || !st?.couple || !st.world) return null;
  const rows = pinRows(st, pin), full = rows.every((r) => r.have >= r.need), next = full ? finish(st, ctx, pin) : nextOf(st, ctx, rows);
  return { pin, ...pinInfo(pin), rows, full, next, also: full ? '' : pinAlso(st, pin) };
}
/** La línea plegada del móvil: «🪵 5/8». Null si están todos los materiales. */
export const pinLine = (v) => { const r = v.rows.find((x) => x.k === v.next?.k) || v.rows.find((x) => x.have < x.need); return v.full || !r ? null : { emoji: ITEMS[r.k]?.emoji || '', have: r.have, need: r.need }; };

/** Con algo seguido, la primera pista 💡. */
export function pinHint(st, ctx, raw) {
  const v = pinView(st, ctx, raw); if (!v) return null;
  const { how, action, wait, k, n } = v.next, name = `${v.emoji} ${v.label}`;
  return { id: `pin.${v.pin.kind}.${v.pin.id}.${k || 'done'}`, kind: 'pin', emoji: '📌', title: v.full ? t("{0}: están los materiales", [name]) : t("Para {0} falta {1}", [name, itemText(k, n)]), how, action, wait };
}

/** Dónde van las marcas del mundo: los sitios cercanos de lo que toca ahora, de cerca a lejos y sin amontonarse. */
export function pinSpots(st, ctx, view, max = 8) {
  const a = view?.next?.action, k = view?.next?.k; if (!a) return [];
  const here = regionOf(ctx.me.x, ctx.me.z);
  let list = [];
  if (a.type === 'node') list = nodesFor(st, ctx, a.node).filter((n) => regionOf(n.x, n.z) === here && nodeAlive(n, st.nodes || {}, ctx.now)).map((n) => ({ key: n.key, type: n.type, x: n.x + 0.5, z: n.z + 0.5 }));
  else if (a.type === 'crop') { const f = field(st, ctx, CROPS[k] ? k : null), of = [f.ready, f.sick, f.dry].find((l) => l.length) || []; list = of.filter((c) => regionOf(c.x, c.z) === here).map((c) => ({ key: c.key, type: 'crop', x: c.x + 0.5, z: c.z + 0.5 })); }
  const out = [];
  for (const p of list.sort((p, q) => far(ctx, p) - far(ctx, q))) { if (out.length >= max) break; if (out.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > 3.5)) out.push({ ...p, item: a.type === 'node' ? NODE_DEFS[a.node].res : k }); }
  return out;
}
