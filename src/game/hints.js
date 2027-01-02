// «¿Qué hago ahora?»: del estado de la partida a una lista corta y ordenada de cosas que se pueden hacer YA. Lógica PURA, sin azar:
// con lo mismo sale siempre lo mismo. Se calcula al abrir la tarjeta 💡 o cuando toca ayudar, nunca por fotograma.
// Orden: urgencias (sueño, hambre) → historia → lo que está listo para recoger → sistemas abiertos sin probar → explorar.
// Pista: { id, kind, emoji, title, how, action, wait }. `action` la ejecuta actions/hints.js; `wait`: ahora solo cabe esperar.
import { ANIMALS, BUILDINGS, DISHES, FOOD, ITEMS, SIMPLE_RECIPES, ZONES } from './constants';
import { animalPos, animalStats, canAfford, dayUTC, jobList, vitals } from './logic';
import { craftSuggestion, recipeName } from './today';
import { objectiveFor } from './story/director';
import { currentChapter, hasStory } from './story/engine';
import { totalStat } from './story/conditions';
import { FRIENDS, friendStory } from './story/friendship';
import { ordersNow, personHint, stepHint } from './story/stepHints';
import { bestCrop, canBuild, field, freeSoil, growHint, itemHint, lackOf, lackText, nearNode, regionOf, sellable } from './hintNeeds';
import { compostState } from './soil';
import { crossesFor, seedBlock, varietyName } from './varieties';
import { nooksPending } from './nooks';
import { SITE } from './sites';
import { pinHint } from './pinned';
import { serviceSpot, SERVICES, servicesReady } from './services';
import { TASKS, countOf, isOpen, needsNew, pending, seasonAt, sheetOf } from './expediente';
import { t } from '../i18n';

const near = (ctx, list) => list.reduce((a, b) => (!a || Math.hypot(b.x - ctx.me.x, b.z - ctx.me.z) < Math.hypot(a.x - ctx.me.x, a.z - ctx.me.z) ? b : a), null);
const panel = (p, extra) => ({ type: 'panel', panel: p, ...extra });

function urgent(st, ctx, add) {
  if (!ctx.unlocked('vitals')) return;
  const c = st.couple, v = vitals(c.players?.[ctx.uid], ctx.now), inv = c.inventory || {};
  if (v.tired) add('energy', '😴', t("Queda poca energía"), { how: t("Un rato en la cama la llena en segundos."), action: { type: 'sleep' } });
  if (!v.hungry) return;
  const eat = [...FOOD, ...Object.keys(DISHES)].find((k) => inv[k] > 0), dish = Object.keys(DISHES).find((k) => inv[k] > 0);
  if (eat) return add('hunger', '🍽️', t("Hay hambre"), { how: t("En la mochila hay {0}. Con el estómago lleno, la energía dura el doble.", [`${ITEMS[dish || eat].emoji} ${ITEMS[dish || eat].label}`]), action: panel('food') });
  const ripe = field(st, ctx).ready.find((q) => FOOD.includes(q.type));
  if (ripe) return add('hunger', '🍽️', t("Hay hambre"), growHint(st, ctx, ripe.type));
  const m = nearNode(st, ctx, 'mush');
  if (m) add('hunger', '🍽️', t("Hay hambre"), itemHint(st, ctx, 'mushroom'));
}

/** La pista del paso actual de la historia (o de reclamar, o de abrir el diario), o null si la historia ha terminado. */
export function storyHint(st, ctx) {
  if (!hasStory(st)) return { id: 'story.start', kind: 'story', emoji: '📖', title: t("Empieza la historia del Valle"), how: t("Abre Diario › Historia: la primera carta ya está dentro."), action: panel('story') };
  const obj = objectiveFor(st);
  if (!obj) return null;
  if (obj.ready) return { id: `story.${obj.chapter.id}.claim`, kind: 'story', emoji: '🎁', title: obj.text, how: t("Abre Diario › Historia y pulsa Reclamar."), action: panel('story') };
  return { id: `story.${obj.chapter.id}.${obj.step.id}`, kind: 'story', emoji: '📖', title: obj.text, ...stepHint(obj.chapter, obj.step, st, ctx, obj.progress) };
}

function ready(st, ctx, add) {
  const c = st.couple, f = field(st, ctx), here = regionOf(ctx.me.x, ctx.me.z), jobs = jobList(st.crafts).filter((j) => ctx.now >= j.end).length;
  const crop = (id, emoji, title, list, how) => { const q = near(ctx, list.filter((o) => regionOf(o.x, o.z) === here)); if (q) add(id, emoji, title, { how, action: { type: 'crop', key: q.key, x: q.x + 0.5, z: q.z + 0.5 } }); };
  crop('sick', '🐛', t("Una planta necesita ayuda"), f.sick, t("Tócala con ✋ antes de que se eche a perder."));
  crop('harvest', '🧺', t("Hay cosecha en su punto ({0})", [f.ready.length]), f.ready, t("Toca cada planta con ✋ para recogerla."));
  if (jobs && here === 'valley' && !ctx.me.boat) add('jobs', '🛠️', t("Hay trabajos terminados en la mesa"), { how: t("Recógelos en la pizarra de la mesa de trabajo."), action: { type: 'mesa', opts: { jobs: true } } });
  if (ctx.unlocked('orders')) { const o = ordersNow(st, ctx).ready; if (o) add('order', '📋', t("Puedes entregar un pedido"), { how: t("Ya tienes todo lo que pide {0}.", [o.npc.name]), action: panel('orders') }); }
  const beasts = Object.entries(st.animals || {}).filter(([, a]) => ANIMALS[a.type]).map(([id, a]) => ({ id, a, s: animalStats(a, ctx.now), ...animalPos({ id, ...a }, ctx.now) })).filter((o) => regionOf(o.x, o.z) === here);
  const gift = near(ctx, beasts.filter((o) => o.s.ready));
  if (gift) add('animal', ANIMALS[gift.a.type].emoji, t("{0} tiene algo para ti", [gift.a.name]), { how: t("Acércate y toca para recoger {0}.", [`${ITEMS[gift.s.def.prod.item].emoji} ${ITEMS[gift.s.def.prod.item].label}`]), action: { type: 'animal', id: gift.id, x: gift.x, z: gift.z } });
  const due = here === 'valley' && pending(c);
  if (due?.prizes.length) add('exp.prize', '📮', t("Hay un premio del expediente por recoger"), { how: t("Está en la mesa de Remedios, junto al Ayuntamiento."), action: { type: 'expediente' } });
  else if (due?.stamps.length) add('exp.stamp', '📮', t("Hay encargos listos para estampar ({0})", [due.stamps.length]), { how: t("En el tablón de la plaza, junto al Ayuntamiento."), action: { type: 'expediente' } });
  const bin = Object.entries(st.decor || {}).find(([, d]) => d.type === 'd_composter');
  if (bin && here === 'valley' && compostState(c, ctx.now).phase === 'ready') add('compost.ready', '🌿', t("El compost está listo"), { how: t("Toca el compostador y espárcelo luego con 🌱 Plantar."), action: { type: 'composter', id: bin[0], x: bin[1].x, z: bin[1].z } });
  crop('water', '💧', t("Hay plantas sin regar ({0})", [f.dry.length]), f.dry, t("Hasta que se riegan no crecen: tócalas con ✋."));
  const best = bestCrop(st, ctx);
  if (!f.all.length && best && freeSoil(st, ctx)) add('sow', '🌱', t("El huerto está vacío"), growHint(st, ctx, null, 1));
}

function untried(st, ctx, add) {
  const c = st.couple, inv = c.inventory || {}, valley = regionOf(ctx.me.x, ctx.me.z) === 'valley' && !ctx.me.boat, on = ctx.unlocked, did = (m) => totalStat(c, m) > 0;
  const has = (type) => Object.values(st.buildings || {}).some((b) => b.type === type);
  if (on('market') && !did('sell') && sellable(st)) add('try.sell', '🏪', t("Ya puedes vender"), { how: t("En Valle › Mercado, cada cosa que vendes da 🪙 para semillas y mejoras."), action: panel('market') });
  if (on('build') && !has('kitchen') && canAfford(inv, BUILDINGS.kitchen.cost)) add('try.kitchen', '🍳', t("Puedes construir la Cocina"), { how: t("Está en Construir › Edificios: con ella salen platos que quitan el hambre y pagan mejor."), action: panel('build') });
  const dish = on('food') && has('kitchen') && !(c.skills?.cook > 0) && Object.keys(DISHES).find((k) => canAfford(inv, DISHES[k].need));
  if (dish) add('try.cook', DISHES[dish].emoji, t("Puedes cocinar: {0}", [DISHES[dish].label]), { how: t("Elige el plato en la olla y remueve hasta que esté en su punto."), action: { type: 'pot', dish } });
  if (on('animals') && !Object.keys(st.animals || {}).length && (c.coins || 0) >= ANIMALS.chicken.cost) add('try.hens', '🐔', t("Hay sitio para una gallina"), { how: t("Cuesta {0} 🪙 en Valle › Animales y da huevos para cocinar.", [ANIMALS.chicken.cost]), action: panel('animals') });
  if (on('fish') && !Object.keys(c.fishLog || {}).length) add('try.fish', '🎣', t("Prueba a pescar"), { how: t("Abre Valle › Pesca, toca el agua y tira cuando salga ❗."), action: panel('fishing') });
  const sug = on('craft') && valley && !did('craft') && craftSuggestion(c, st.decor || {});
  if (sug?.kind === 'ready') { const r = recipeName(sug.id); add('try.craft', '🛠️', t("Puedes fabricar: {0}", [`${r.emoji} ${r.label}`]), { how: t("Se coloca sola en la mesa de trabajo: solo queda pulsar «Fabricar»."), action: { type: 'mesa', opts: { recipe: sug.id } } }); }
  if (valley && (inv.scraps || 0) >= 3 && !inv.compost && !c.compost?.at) {
    const bin = Object.entries(st.decor || {}).find(([, d]) => d.type === 'd_composter'), title = t("Los restos 🍂 sirven para algo");
    if (bin) add('try.compost', '🍂', title, { how: t("Échalos al compostador: dan compost, y la tierra crece mejor."), action: { type: 'composter', id: bin[0], x: bin[1].x, z: bin[1].z } });
    else if (inv.d_composter > 0 && on('decor')) add('try.compost', '🍂', title, { how: t("Coloca el compostador que llevas con Construir › Decorar."), action: panel('decor') });
    else if (canAfford(inv, SIMPLE_RECIPES.s_composter.in)) add('try.compost', '🍂', title, { how: t("Fabrica un compostador en la mesa: ya tienes los materiales."), action: { type: 'mesa', opts: { recipe: 's_composter' } } });
  }
  if (!Object.keys(c.varBook || {}).length) {
    const pair = Object.entries(st.crops || {}).map(([key, q]) => ({ ...q, key })).find((q) => !seedBlock(q, ctx.now) && crossesFor(st.crops, q, ctx.now).some((o) => !o.block && !c.varBook?.[o.id]));
    if (pair) add('try.cross', '🫙', t("Dos plantas vecinas se llevan bien"), { how: t("Con 🌱 Plantar y 🫙 Semillas, toca una de las dos: puede salir una variedad nueva."), action: { type: 'plant', crop: 'save', x: pair.x + 0.5, z: pair.z + 0.5 } });
  }
  const b = on('build') && has('kitchen') && !Object.values(st.buildings).some((q) => !['house', 'kitchen'].includes(q.type)) && canBuild(st);
  if (b) add('try.build', BUILDINGS[b].emoji, t("Puedes construir: {0}", [BUILDINGS[b].label]), { how: t("Ya tienes los materiales: está en Construir › Edificios."), action: panel('build') });
}

function explore(st, ctx, add) {
  const c = st.couple, here = regionOf(ctx.me.x, ctx.me.z), day = dayUTC(ctx.now);
  const out = here === 'valley' ? FRIENDS.map((n) => ({ n, ...(ctx.npcPos?.[n.id] || {}) })).filter((p) => p.x != null && !p.hidden) : [];
  const teller = near(ctx, out.filter((p) => friendStory(c, p.n.id, day).ready && ctx.unlocked('explore')));
  if (teller) add('tale', '💬', t("{0} tiene algo que contar", [teller.n.name]), personHint(st, ctx, teller.n.id));
  const nook = here === 'valley' && nooksPending(c, ctx.uid, ctx.now, ctx.sites || []).map((id) => st.world?.sites?.find((s) => s.id === id)).filter(Boolean);
  const spot = nook && near(ctx, nook);
  if (spot) add('nook', SITE[spot.id].emoji, t("Un rincón conocido tiene algo para hoy"), { how: `${SITE[spot.id].name}.`, action: { type: 'go', x: spot.x, z: spot.z, reach: 3.5 } });
  const job = here === 'valley' && !ctx.me.boat && servicesReady(c, st.animals, ctx.now)[0];
  if (job) add(`service.${job}`, SERVICES[job].emoji, { school: t("Celia espera tres cosechas ⭐"), mill: t("Tomás puede moler para los animales"), tower: t("Íñigo puede dar cuerda a la torre") }[job], {
    how: { school: t("En los bancales de la escuela se cambian por compost, una vez por semana."), mill: t("Junto al molino del pueblo, con restos o cosecha, comen todos de una vez."), tower: t("Junto al reloj: las cinco fabricaciones siguientes tardan la mitad.") }[job], action: { type: 'service', id: job, x: serviceSpot(job, ctx.town).go[0], z: serviceSpot(job, ctx.town).go[1] } });
  if (here === 'valley' && isOpen(c)) { // el expediente del Ayuntamiento: lo primero que falte de esta estación
    const k = seasonAt(c, ctx.now), sh = sheetOf(c, k), task = !needsNew(c, k, ctx.now) && TASKS[k].find((q) => !sh.ok?.[q.key] && countOf(sh, q) < q.n);
    if (task) add('exp.task', task.emoji, t("El expediente pide: {0}", [task.text]), { how: task.how, action: { type: 'expediente' } });
  }
  const chat = near(ctx, out.filter((p) => c.friends?.[p.n.id]?.talkDay !== day));
  if (chat) add('chat', '👋', t("Hoy falta saludar a {0}", [chat.n.name]), personHint(st, ctx, chat.n.id));
  // De los rincones secretos solo se da a entender que existen: ni cuál, ni dónde, ni camino.
  const hidden = (ctx.sites || []).find((id) => !c.sites?.[id]);
  if (hidden) add('secret', '🤫', t("Se cuenta algo por el Valle"), { how: t("Dicen que en {0} queda algún rincón que no sale en ningún mapa.", [ZONES[SITE[hidden].zone]?.label || t("el Valle")]), action: null, kind: 'secret' });
  const n = nearNode(st, ctx);
  if (n && here !== 'sierra') add('gather', '🪵', t("Recoge materiales por el camino"), { how: t("Árboles, rocas y flores: con madera y piedra se construye casi todo."), action: { type: 'node', node: null, key: n.key, x: n.x + 0.5, z: n.z + 0.5 } });
  if (ctx.unlocked('today')) add('today', '☀️', t("Mira lo que hay para hoy"), { how: t("En Diario › Hoy están la meta de la semana, los pedidos y lo que pasa en el pueblo."), action: panel('today') });
}

const same = (a, b) => !!a && !!b && a.type === b.type && (a.key || a.id || a.panel || a.x) === (b.key || b.id || b.panel || b.x) && a.dish === b.dish && JSON.stringify(a.opts) === JSON.stringify(b.opts);
/** Todas las pistas, de más a menos importante. ctx: { now, hour, uid, me, unlocked(id), npcPos, sites (ids a la vista), company } */
export function hintsFor(st, ctx) {
  if (!st?.couple || !st.world) return [];
  const out = [], add = (kind) => (id, emoji, title, h) => { if (h && !out.some((o) => same(o.action, h.action))) out.push({ id, kind, emoji, title, ...h }); };
  urgent(st, ctx, add('urgent'));
  const pin = ctx.pin && pinHint(st, ctx, ctx.pin); if (pin) out.push(pin); // con una receta seguida 📌, lo primero es lo que falta (salvo hambre, sueño y demás urgencias)
  const s = currentChapter(st) || !hasStory(st) ? storyHint(st, ctx) : null;
  if (s && !out.some((o) => same(o.action, s.action))) out.push(s);
  ready(st, ctx, add('ready')); untried(st, ctx, add('try')); explore(st, ctx, add('explore'));
  return out;
}
export const CARD = 3;
/** Lo que enseña la tarjeta: hasta tres, y siempre alguna que se pueda hacer ya. */
export function cardHints(list) {
  const top = list.slice(0, CARD);
  if (top.length < CARD || top.some((h) => h.action)) return top;
  const go = list.find((h) => h.action);
  return go ? [...top.slice(0, CARD - 1), go] : top;
}

// ---------- Ayuda sola: cuándo y cuál ----------
export const RULES = { idle: 75000, gap: 4 * 60000, stay: 22000, fails: 3, failMs: 120000, twice: 600, quiet: 3 };
/** Lo que se recuerda por dispositivo y partida: { day, shown: [ids de hoy], at: último globo, skips: descartados seguidos, once: {} } */
export const memoryOf = (raw, day) => { const m = raw && typeof raw === 'object' ? raw : {}; return { day, shown: m.day === day && Array.isArray(m.shown) ? m.shown : [], at: +m.at || 0, skips: +m.skips || 0, once: m.once && typeof m.once === 'object' ? m.once : {} }; };
/** ¿Se puede ofrecer algo ahora? Cuatro minutos entre globos, y silencio tras descartar tres seguidos (hasta pulsar 💡). */
export const mayOffer = (m, now) => m.skips < RULES.quiet && !(now - m.at < RULES.gap && now >= m.at);
/** La pista del globo: la primera que se puede hacer ya y no se ha dicho hoy. */
export const pickOffer = (list, m) => list.find((h) => !h.wait && (h.action || h.kind === 'secret') && !m.shown.includes(h.id)) || null;
export const offered = (m, id, now) => ({ ...m, at: now, shown: [...new Set([...m.shown, id])] });
export const skipped = (m) => ({ ...m, skips: m.skips + 1 });
export const used = (m) => ({ ...m, skips: 0 });

/** Intentos fallidos: lo que dice el juego al fallar (sus textos de siempre) → qué pista ayuda. Se comparan por el principio, sin los valores. */
export const FAILS = [
  { id: 'fail.mats', keys: () => [t("Faltan recursos"), t("Faltan materiales")], hint: (st, ctx) => { const inv = st.couple.inventory || {}, k = ['wood', 'stone', 'clay'].sort((a, b) => (inv[a] || 0) - (inv[b] || 0))[0]; return { emoji: ITEMS[k].emoji, title: t("Faltan materiales para eso"), ...itemHint(st, ctx, k) }; } },
  { id: 'fail.food', keys: () => [t("Faltan ingredientes")], hint: () => ({ emoji: '🍳', title: t("A ese plato le falta algo"), how: t("En 🍽️ Comer, Cocinar, se ve qué lleva cada plato y cuánto falta."), action: panel('food', { foodTab: 'cook' }) }) },
  { id: 'fail.coins', keys: () => [t("Faltan monedas 🪙"), t("Una semilla de {0} cuesta {1} 🪙 y no os llega. Vended algo en Valle › Mercado.")], hint: (st, ctx) => ({ emoji: '🪙', title: t("Faltan monedas"), ...(sellable(st) && ctx.unlocked('market') ? { how: t("Lo que sobra de la cosecha se vende en Valle › Mercado."), action: panel('market') } : { how: t("Los pedidos de los vecinos pagan bien."), action: panel('orders') }) }) },
  { id: 'fail.order', keys: () => [t("Aún os faltan cosas para este pedido")], hint: (st, ctx) => { const n = ordersNow(st, ctx).next; return n && { emoji: '📋', title: t("Al pedido de {0} le faltan cosas", [n.o.npc.name]), ...itemHint(st, ctx, n.lack[0][0], n.lack[0][1]), how: `${t("Falta: {0}.", [lackText(n.lack)])} ${itemHint(st, ctx, n.lack[0][0], n.lack[0][1]).how}` }; } },
  { id: 'fail.kitchen', keys: () => [t("Necesitáis construir la Cocina")], hint: (st, ctx) => { const lack = lackOf(st.couple.inventory, BUILDINGS.kitchen.cost); return { emoji: '🍳', title: t("Antes hace falta la Cocina"), ...(lack.length ? itemHint(st, ctx, lack[0][0], lack[0][1]) : { action: panel('build') }), how: lack.length ? t("Falta: {0}.", [lackText(lack)]) : t("Ya tienes los materiales: está en Construir › Edificios.") }; } },
  { id: 'fail.way', keys: () => [t("No puedo llegar hasta ahí")], hint: () => ({ emoji: '🧭', title: t("Por ahí no hay paso"), how: t("El agua, las casas y las rocas cortan el camino: busca un puente o rodea tocando el suelo más cerca."), action: null }) },
  { id: 'fail.boat', keys: () => [t("El bote solo navega por el agua")], hint: () => ({ emoji: '⚓', title: t("El bote no sale del agua"), how: t("Pulsa «Bajar del bote» junto a la orilla para seguir a pie."), action: null }) },
  { id: 'fail.zone', keys: () => [t("🔒 Terreno sin comprar")], hint: (st, ctx) => ({ emoji: '📐', title: t("Ese terreno todavía no es tuyo"), ...(ctx.unlocked('land') ? { how: t("En Construir › Terreno se ve qué zonas se pueden abrir y cuánto cuestan."), action: panel('land') } : { how: t("Se podrá abrir más adelante, según avance la historia."), action: null }) }) },
  { id: 'fail.soil', keys: () => [t("Aquí no se puede plantar"), t("Solo se ara la hierba o la pradera"), t("La parcela está vacía. Elige 🌱 para plantar.")], hint: (st, ctx) => { const at = freeSoil(st, ctx), id = bestCrop(st, ctx); return { emoji: '🌱', title: t("Se siembra en la tierra marrón"), how: t("Con 🌱 Plantar, toca una parcela marrón vacía. Si no quedan, ⛏️ Arar convierte hierba en huerto."), action: at && id ? { type: 'plant', crop: id, ...at } : { type: 'plant', crop: 'till' } }; } },
  { id: 'fail.shade', keys: () => [t("Los hongos crecen en el suelo del bosque o en el Cobertizo de hongos")], hint: () => ({ emoji: '🍄', title: t("Los hongos quieren sombra"), how: t("Siémbralos entre los árboles, en el suelo oscuro del bosque."), action: null }) },
  { id: 'fail.tool', keys: () => [t("Ya hay algo plantado ahí")], hint: () => ({ emoji: '✋', title: t("Tienes las semillas en la mano"), how: t("Para regar o cosechar, cambia a ✋ Mano y toca la planta."), action: { type: 'hand' } }) },
  { id: 'fail.tired', keys: () => [t("Estás demasiado cansada/o para picar. ¡Descansa!"), t("🥱 Estás agotada/o: ve a dormir (Mochila › Dormir)")], hint: () => ({ emoji: '😴', title: t("Queda poca energía"), how: t("Un rato en la cama la llena en segundos."), action: { type: 'sleep' } }) },
];
const head = (s) => s.split('{')[0].trim();
export const failOf = (text) => FAILS.find((f) => f.keys().some((k) => String(text || '').startsWith(head(k)))) || null;
export function failHint(f, st, ctx) { const h = f.hint(st, ctx); return h ? { id: f.id, kind: 'fail', wait: false, ...h, ...(h.wait ? { wait: false, action: null } : {}) } : null; }
/** Apunta un fallo. Devuelve el tipo de fallo si es la tercera vez seguida en dos minutos (dos avisos casi a la vez cuentan como uno). */
export function countFail(log, text, now) {
  const f = failOf(text); if (!f) return null;
  if (log.id !== f.id || now - log.first > RULES.failMs) Object.assign(log, { id: f.id, n: 0, first: now, last: -1e9 });
  if (now - log.last < RULES.twice) return null;
  log.last = now; log.n += 1;
  if (log.n < RULES.fails) return null;
  log.n = 0; log.first = now;
  return f;
}
