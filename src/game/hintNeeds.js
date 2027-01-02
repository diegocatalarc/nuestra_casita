// «¿De dónde sale esto?» con lo que hay ahora mismo en la partida: qué hacer para conseguir un objeto, dicho en una frase y con una acción
// que lleva allí. Lógica PURA (sin React ni red): la usan los pasos de la historia (story/stepHints.js) y las pistas sueltas (hints.js).
// Una pista: { how, action, wait }. `action` la ejecuta actions/hints.js; `wait`: ahora solo cabe esperar (se explica, no se empuja a nadie).
import { ANIMALS, BUILDINGS, CROPS, DISHES, FISH, ITEMS, MAP_BASE, NODE_DEFS, PRICES } from './constants';
import { animalPos, animalStats, canAfford, cropInfo, isPlantable, nodeAlive } from './logic';
import { cropTrouble, seedCount, seedPrice } from './garden';
import { onIsle, seasonAt, dockHere } from './austral';
import { inCirque, onSierra } from './sierra';
import { fmtDuration } from './time';
import { t } from '../i18n';

export const itemText = (k, n) => `${n ? `${n} ` : ''}${ITEMS[k]?.emoji || ''} ${ITEMS[k]?.label || k}`;
export const lackOf = (inv, need) => Object.entries(need || {}).map(([k, n]) => [k, n - (inv?.[k] || 0)]).filter(([, n]) => n > 0);
export const lackText = (lack) => lack.map(([k, n]) => itemText(k, n)).join(' · ');
const join = (...a) => a.filter(Boolean).join(' ');
const dist = (ctx, p) => Math.hypot(p.x - ctx.me.x, p.z - ctx.me.z);
const nearest = (ctx, list) => list.reduce((a, b) => (!a || dist(ctx, b) < dist(ctx, a) ? b : a), null);

export const regionOf = (x, z) => (onSierra(x, z) ? 'sierra' : onIsle(x) ? 'austral' : 'valley');
/** Si el sitio está en otra región, la pista pasa a ser cómo cruzar; si no, la deja igual. */
export function across(st, ctx, at, hint) {
  const here = regionOf(ctx.me.x, ctx.me.z), there = regionOf(at.x, at.z);
  if (here === there) return hint;
  if (here === 'sierra') return { how: join(t("Estás en la Sierra: vuelve antes al Valle por el paso."), hint.how), action: { type: inCirque(ctx.me.x, ctx.me.z) ? 'tunnel' : 'pass' }, wait: hint.wait };
  const d = dockHere(st.world, ctx.me.x);
  return { how: join(there === 'austral' ? t("Está en la isla: cruza en el transbordador.") : t("Está en el Valle: cruza en el transbordador."), hint.how), action: d ? { type: 'ferry', x: d.x, z: d.z } : null, wait: hint.wait };
}

const alive = (st) => Object.entries(st.crops || {}).map(([key, c]) => ({ ...c, key })).filter((c) => c.type && !c.harvested && CROPS[c.type]);
/** Lo que hay sembrado, por estado. `type`: solo ese cultivo. */
export function field(st, ctx, type) {
  const all = alive(st).filter((c) => !type || c.type === type), of = (f) => all.filter(f);
  const info = new Map(all.map((c) => [c, cropInfo(c, ctx.now)])), sick = (c) => cropTrouble(c, ctx.now);
  return {
    all,
    ready: of((c) => info.get(c).stage === 4 && !sick(c)), sick: of((c) => sick(c) && sick(c) !== 'lost'), dry: of((c) => info.get(c).stage === 1 && !sick(c)),
    soon: all.map((c) => info.get(c).remaining).filter((r) => r > 0).sort((a, b) => a - b)[0] ?? null,
  };
}
/** Casilla de tierra libre más cercana en la región donde se está, o null. */
export function freeSoil(st, ctx) {
  const w = st.world, out = [], here = regionOf(ctx.me.x, ctx.me.z);
  if (!w?.tiles || here === 'sierra') return null;
  const add = (x, z) => { const c = st.crops?.[`${x}_${z}`]; if ((!c || c.harvested) && isPlantable(w, st.buildings || {}, x, z, null, st.soil) && !ctx.taken?.(x, z)) out.push({ x: x + 0.5, z: z + 0.5 }); };
  if (here === 'valley') for (let z = 0; z < MAP_BASE; z++) for (let x = 0; x < MAP_BASE; x++) add(x, z);
  for (const k of Object.keys(st.soil || {})) { const [x, z] = k.split('_').map(Number); if (regionOf(x, z) === here && !(here === 'valley' && x < MAP_BASE && z < MAP_BASE)) add(x, z); }
  return nearest(ctx, out);
}
const season = (st, ctx) => seasonAt(st.env?.season ?? 0, ctx.me.x);
const afford = (st, id) => seedCount(st.couple, id) > 0 || (st.couple?.coins || 0) >= seedPrice(id, st.couple);
/** Qué conviene sembrar ahora: de temporada, lo que antes crece y se puede pagar. */
export function bestCrop(st, ctx) {
  const s = season(st, ctx), list = Object.keys(CROPS).filter((k) => !CROPS[k].shade && !CROPS[k].rare && afford(st, k));
  return list.filter((k) => CROPS[k].seasons.includes(s)).sort((a, b) => CROPS[a].growMin - CROPS[b].growMin)[0] || null;
}
const sow = (st, ctx, id) => {
  const at = freeSoil(st, ctx), late = !CROPS[id].seasons.includes(season(st, ctx));
  if (!at) return regionOf(ctx.me.x, ctx.me.z) === 'austral'
    ? { how: t("Pulsa Plantar, elige ⛏️ Arar y prepara un trozo de hierba de la isla. Luego, siembra."), action: { type: 'plant', crop: 'till' } }
    : { how: t("El huerto está lleno: cosecha algo antes de sembrar más."), action: null, wait: true };
  return { how: join(t("Pulsa Plantar, elige {0} y toca la tierra marrón. Después, riega con ✋.", [`${CROPS[id].emoji} ${CROPS[id].label}`]), late && t("Ahora está fuera de temporada: tardará más.")), action: { type: 'plant', crop: id, ...at } };
};
/** Cosechar `n` de un cultivo (o de lo que sea, sin `type`): lo maduro, lo que pide agua, esperar o sembrar. */
export function growHint(st, ctx, type, n = 1) {
  const f = field(st, ctx, type), name = (c) => `${CROPS[c.type].emoji} ${CROPS[c.type].label}`, go = (list, how) => { const c = nearest(ctx, list); return across(st, ctx, c, { how: how(c), action: { type: 'crop', key: c.key, x: c.x + 0.5, z: c.z + 0.5 } }); };
  if (f.ready.length) return go(f.ready, (c) => t("En el huerto hay {0} en su punto: toca la planta con ✋ para cosechar.", [name(c)]));
  if (f.sick.length) return go(f.sick, (c) => t("Una planta necesita ayuda ({0}): tócala con ✋ para curarla.", [name(c)]));
  if (f.dry.length) return go(f.dry, (c) => t("Falta regar ({0}): toca la planta con ✋ y empezará a crecer.", [name(c)]));
  const id = type || bestCrop(st, ctx);
  if (f.all.length < n && id && afford(st, id)) { const s = sow(st, ctx, id); if (!s.wait) return s; }
  if (f.all.length) return { how: f.soon ? t("Ya está creciendo: lo primero estará listo en {0}.", [fmtDuration(f.soon)]) : t("Ya está creciendo."), action: null, wait: true };
  if (id && afford(st, id)) return sow(st, ctx, id);
  return { how: t("No llega para semillas: vende algo en Valle › Mercado o recoge lo que haya por el campo."), action: sellable(st) && ctx.unlocked('market') ? { type: 'panel', panel: 'market' } : null };
}

/** ¿Hay algo que vender? (cosecha, peces, platos…) */
export const sellable = (st) => Object.entries(st.couple?.inventory || {}).some(([k, n]) => n > 0 && PRICES[k] > 0 && (CROPS[k] || FISH[k]));

const NODE_OF = Object.fromEntries(Object.entries(NODE_DEFS).map(([k, d]) => [d.res, k]));
const NODE_HOW = {
  wood: () => t("La madera sale de los árboles: toca uno y tu personaje va a por ella."), stone: () => t("La piedra sale de las rocas: toca una."), clay: () => t("La arcilla está en los montones de barro, cerca del agua."),
  mushroom: () => t("Las setas crecen en el suelo del bosque: tócalas al pasar."), flower: () => t("Las flores silvestres están por la pradera: tócalas al pasar."), cloth: () => t("La tela sale de las matas de algodón."),
  crystal: () => t("Los cristales asoman entre las rocas, lejos de la casita. También se compran y se ganan en la historia."),
  larch: () => t("El alerce crece en la Sierra."), slate: () => t("La pizarra está en la Sierra."), heather: () => t("El brezo crece en la Sierra."),
};
/** Todos los recursos de un tipo. Las setas del bosque y los árboles y piedras de la Sierra no van en `world.nodes`: los trae `ctx.extra` (ui/hintActions.js). */
export const nodesFor = (st, ctx, type) => [...(st.world?.nodes || []).filter((n) => !type || n.type === type), ...((type && ctx.extra?.(type)) || [])];
/** El recurso vivo más cercano de un tipo en la región donde se está. */
export function nearNode(st, ctx, type) {
  const here = regionOf(ctx.me.x, ctx.me.z);
  return nearest(ctx, nodesFor(st, ctx, type).filter((n) => regionOf(n.x, n.z) === here && nodeAlive(n, st.nodes || {}, ctx.now)));
}
function nodeHint(st, ctx, item) {
  const n = nearNode(st, ctx, NODE_OF[item]), how = NODE_HOW[item]();
  return n ? { how, action: { type: 'node', node: NODE_OF[item], key: n.key, x: n.x + 0.5, z: n.z + 0.5 } } : { how, action: null, wait: true };
}

function animalHint(st, ctx, type) {
  const def = ANIMALS[type], list = Object.entries(st.animals || {}).filter(([, a]) => a.type === type).map(([id, a]) => ({ id, a, s: animalStats(a, ctx.now), ...animalPos({ id, ...a }, ctx.now) }));
  const go = (o, how) => across(st, ctx, o, { how, action: { type: 'animal', id: o.id, x: o.x, z: o.z } }), prod = itemText(def.prod.item);
  const ready = nearest(ctx, list.filter((o) => o.s.ready)), hungry = nearest(ctx, list.filter((o) => o.s.hunger > 0.3));
  if (ready) return go(ready, t("{0} {1} ya tiene {2} para ti: acércate y toca.", [def.emoji, ready.a.name, prod]));
  if (hungry) return go(hungry, t("{0} {1} tiene hambre: acércate con algo de comida en la mochila y toca.", [def.emoji, hungry.a.name]));
  if (list.length) return { how: t("{0} {1}: el siguiente llegará en {2}.", [def.emoji, prod, fmtDuration(Math.min(...list.map((o) => o.s.readyIn)))]), action: null, wait: true };
  if (def.needsBarn && !Object.values(st.buildings || {}).some((b) => b.type === 'barn')) return { how: t("Para tener {0} hace falta una {1}, y antes un Granero: está en Construir › Edificios.", [prod, `${def.emoji} ${def.label}`]), action: { type: 'panel', panel: 'build' } };
  const poor = def.cost - (st.couple?.coins || 0);
  const sell = poor > 0 && sellable(st) && ctx.unlocked('market');
  return { how: poor > 0 ? join(t("Para tener {0} hace falta una {1}: cuesta {2} 🪙 y faltan {3}.", [prod, `${def.emoji} ${def.label}`, def.cost, poor]), sell ? t("Lo que sobra de la cosecha se vende en Valle › Mercado.") : t("Los pedidos de los vecinos pagan bien.")) : t("Para tener {0} hace falta una {1}: se adopta en Valle › Animales por {2} 🪙.", [prod, `${def.emoji} ${def.label}`, def.cost]),
    action: poor > 0 ? (sell ? { type: 'panel', panel: 'market' } : { type: 'panel', panel: 'orders' }) : { type: 'panel', panel: 'animals' } };
}

/** Cocinar un plato: la Cocina, los ingredientes (de uno en uno) y la olla. */
export function dishHint(st, ctx, id) {
  const inv = st.couple?.inventory || {}, d = DISHES[id], name = `${d.emoji} ${d.label}`;
  if (!Object.values(st.buildings || {}).some((b) => b.type === 'kitchen')) {
    const lack = lackOf(inv, BUILDINGS.kitchen.cost);
    if (!lack.length) return { how: t("Para cocinar hace falta la 🍳 Cocina, y ya tienes los materiales: está en Construir › Edificios."), action: { type: 'panel', panel: 'build' } };
    const next = itemHint(st, ctx, lack[0][0], lack[0][1]);
    return { ...next, how: join(t("Para cocinar hace falta la 🍳 Cocina. Falta por reunir: {0}.", [lackText(lack)]), next.how) };
  }
  const lack = lackOf(inv, d.need);
  if (!lack.length) return { how: t("Tienes los ingredientes: prepara {0} en la olla de la Cocina.", [name]), action: { type: 'pot', dish: id } };
  const next = itemHint(st, ctx, lack[0][0], lack[0][1]);
  return { ...next, how: join(t("Para {0} falta: {1}.", [name, lackText(lack)]), next.how) };
}

/** Cómo conseguir `n` unidades más de cualquier objeto. */
export function itemHint(st, ctx, item, n = 1) {
  if (CROPS[item] && !CROPS[item].shade) return growHint(st, ctx, item, n);
  if (DISHES[item]) return dishHint(st, ctx, item);
  if (FISH[item]) return ctx.unlocked('fish') ? { how: t("Se pesca: abre Valle › Pesca, toca el agua y tira cuando salga ❗."), action: { type: 'panel', panel: 'fishing' } } : { how: t("Se pesca, pero la caña llega más adelante en la historia."), action: null, wait: true };
  const an = Object.keys(ANIMALS).find((k) => ANIMALS[k].prod.item === item && ['egg', 'milk'].includes(item));
  if (an) return animalHint(st, ctx, an);
  if (NODE_HOW[item]) return nodeHint(st, ctx, item);
  return { how: t("Mira en Mochila › Mis cosas qué tienes y en Valle › Mercado qué se compra."), action: null, wait: true };
}

/** Un edificio que se puede levantar ya con lo que hay. */
export const canBuild = (st) => Object.keys(BUILDINGS).find((k) => k !== 'house' && canAfford(st.couple?.inventory, BUILDINGS[k].cost) && !Object.values(st.buildings || {}).some((b) => b.type === k)) || null;
