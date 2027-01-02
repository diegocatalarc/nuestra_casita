// Cada paso de la historia, explicado en una frase: dónde es, cómo se hace y qué falta con lo que hay AHORA en la partida.
// PURO. stepHint(capítulo, paso, st, ctx) → { how, action, wait } (ver game/hintNeeds.js). Lo usan la tarjeta 💡 y el Diario.
import { friendLevel, friendPts } from '../logic';
import { orderTier } from '../market';
import { dailyOrders, dayUTC } from '../logic';
import { chapterOf } from '../unlocks';
import { WILD, WILD_SLOTS, wildAt, ISLE_POIS, valleyDock } from '../austral';
import { fmtHour } from '../time';
import { CROPS, DISHES, FISH, ITEMS, NEIGHBORS } from '../constants';
import { castById } from './characters';
import { TOWN_NOW, stopAt } from '../townLayout';
import { isDusk, isNight, placeOf, stepGot } from './conditions';
import { projectProgress, projectReady } from './projects';
import { across, dishHint, growHint, itemHint, itemText, lackOf, lackText, nearNode, regionOf, sellable } from '../hintNeeds';
import { t } from '../../i18n';

const WHERE = {
  remedios: () => t("en el Ayuntamiento o por la plaza del pueblo"), rosa: () => t("en la panadería del pueblo"), tomas: () => t("en su tienda, en el pueblo"), inigo: () => t("junto a la torre del reloj, en el pueblo"),
  celia: () => t("en la escuela del pueblo"), marta: () => t("cerca de su granja, camino del pueblo"), pablo: () => t("cerca del río, camino del pueblo"), luna: () => t("cerca de su casa, camino del pueblo"),
  matilda: () => t("en su refugio de la isla"), wes: () => t("en el chiringuito de la playa, en la isla"),
};
const SPOT_HOW = {
  plaza: () => t("Ve a la plaza del pueblo y espera un momento."), clock: () => t("Ve al pie de la torre del reloj, en el pueblo, y espera un momento."), dock: () => t("El muelle está en la orilla del Valle: ve hasta las tablas y espera un momento."),
  beach: () => t("Es en la playa de la isla, junto al chiringuito: acércate al agua."), stars: () => t("Es en el mirador del sur de la isla, de 19 a 5 h."), home: () => t("Vuelve a la casita y espera un momento junto a la puerta."),
  dusk: () => t("Es en la plaza o la torre del reloj, de 18 a 21 h."),
};
const name = (id) => castById[id]?.name || id;
const homeOf = (id, town) => { const h = town.houses[id]; return h ? { x: h.x + 1.5, z: h.z + 4 } : null; }; // mientras no se sabe dónde anda
const posOf = (id, ctx) => { const p = ctx.npcPos?.[id]; return p?.x != null && !p.hidden ? p : stopAt(ctx.town || TOWN_NOW, id, castById[id]?.stops?.work) || homeOf(id, ctx.town || TOWN_NOW); };

/** Ir a ver a alguien: dónde suele estar y, si ahora está dentro de casa, a qué horas sale. */
export function personHint(st, ctx, id, extra = '') {
  const c = castById[id], p = posOf(id, ctx), inside = !!ctx.npcPos?.[id]?.hidden;
  const how = inside ? t("{0} está ahora dentro de casa. Suele salir entre las {1} y las {2} h.", [c.name, ...(c.hours || [8, 20])])
    : [t("{0} suele estar {1}. Acércate y tócale para hablar.", [`${c.emoji} ${c.name}`, WHERE[id]()]), extra].filter(Boolean).join(' ');
  return across(st, ctx, p, { how, action: inside ? null : { type: 'npc', id, x: p.x, z: p.z }, wait: inside });
}

/** Pedidos de hoy sin entregar: el que ya se puede entregar o el que tiene menos cosas pendientes (sin contar lo que aún no se puede hacer). */
export function ordersNow(st, ctx) {
  const c = st.couple, day = dayUTC(ctx.now), inv = c?.inventory || {};
  const list = dailyOrders(c.seed, day, st.env?.season, orderTier(c.startedAt, ctx.now), chapterOf(c) === 1).filter((o) => !c.orders?.[day]?.[o.slot]);
  const ok = (k) => (CROPS[k] ? !CROPS[k].rare || !!c.unlocks?.[`crop_${k}`] : FISH[k] ? ctx.unlocked('fish') && !FISH[k].rare : DISHES[k] ? ctx.unlocked('food') : true);
  const rows = list.map((o) => ({ o, lack: lackOf(inv, o.need) }));
  const ready = rows.find((r) => !r.lack.length) || null;
  const next = rows.filter((r) => r.lack.length && r.lack.every(([k]) => ok(k))).sort((a, b) => sum(a.lack) - sum(b.lack))[0] || null;
  return { left: list.length, ready: ready?.o || null, next };
}
const sum = (lack) => lack.reduce((n, [k, v]) => n + v * (DISHES[k] ? 3 : 1), 0);
export function orderHint(st, ctx) {
  const { left, ready, next } = ordersNow(st, ctx);
  if (ready) return { how: t("Ya tienes lo que pide {0}: abre 📋 Pedidos y pulsa Entregar.", [ready.npc.name]), action: { type: 'panel', panel: 'orders' } };
  if (!left) return { how: t("Los pedidos de hoy ya están entregados: mañana llegan otros cuatro."), action: null, wait: true };
  if (!next) return { how: t("Mira en 📋 Pedidos qué piden hoy y elige el más fácil."), action: { type: 'panel', panel: 'orders' } };
  const h = itemHint(st, ctx, next.lack[0][0], next.lack[0][1]);
  return { ...h, how: t("Para el pedido de {0} falta: {1}.", [next.o.npc.name, lackText(next.lack)]) + ' ' + h.how };
}

const STAT = {
  harvest: (st, ctx, left) => growHint(st, ctx, null, left),
  order: orderHint,
  sell: (st, ctx) => (sellable(st) ? { how: t("Abre 🏪 Mercado (en Comercio) y vende cosecha de la mochila."), action: { type: 'panel', panel: 'market' } } : prefix(t("Para vender hace falta cosecha."), growHint(st, ctx, null, 3))),
  fish: () => ({ how: t("Abre 🎣 Pescar (en Mundo), toca el agua y tira cuando salga ❗."), action: { type: 'panel', panel: 'fishing' } }),
  memory: () => ({ how: t("Abre 🖼️ Recuerdos (en Juntos), elige foto, nota, audio o fecha, ponle título y guárdalo."), action: { type: 'panel', panel: 'memories' } }),
  gather: (st, ctx) => { const n = nearNode(st, ctx); return { how: t("Toca árboles, rocas, barro o flores: cada uno que recojas cuenta."), action: n ? { type: 'node', node: null, key: n.key, x: n.x + 0.5, z: n.z + 0.5 } : null, wait: !n }; },
  wild: (st, ctx) => {
    const day = dayUTC(ctx.now), left = WILD_SLOTS.map((s, i) => ({ sp: s.sp, slot: i, ...wildAt(i, ctx.now) })).filter((w) => st.couple?.wild?.[w.sp]?.day !== day);
    if (!left.length) return { how: t("Hoy ya has saludado a todas las especies: mañana cuentan otra vez."), action: null, wait: true };
    const w = left.reduce((a, b) => (Math.hypot(b.x - ctx.me.x, b.z - ctx.me.z) < Math.hypot(a.x - ctx.me.x, a.z - ctx.me.z) ? b : a));
    return across(st, ctx, w, { how: t("Acércate a un animal de la isla y tócalo. Vale uno de cada especie: falta {0}.", [`${WILD[w.sp].emoji} ${WILD[w.sp].name}`]), action: { type: 'wild', slot: w.slot, sp: w.sp, x: w.x, z: w.z } });
  },
};
const prefix = (a, h) => ({ ...h, how: `${a} ${h.how}` });

export function condHint(ch, step, st, ctx) {
  const c = step.cond || {}, inv = st.couple?.inventory || {}, ids = { chapterId: ch.id, stepId: step.id };
  switch (c.type) {
    case 'talk': return personHint(st, ctx, c.npc);
    case 'talks': {
      const got = stepGot(st.couple, ids), left = c.npcs.filter((id) => !got[id]), out = left.filter((id) => !ctx.npcPos?.[id]?.hidden), pool = out.length ? out : left.length ? left : c.npcs;
      const id = pool.reduce((a, b) => { const p = posOf(a, ctx), q = posOf(b, ctx); return Math.hypot(q.x - ctx.me.x, q.z - ctx.me.z) < Math.hypot(p.x - ctx.me.x, p.z - ctx.me.z) ? b : a; });
      return personHint(st, ctx, id, left.length > 1 ? t("Faltan {0}, en cualquier orden.", [left.map(name).join(', ')]) : '');
    }
    case 'deliver': {
      const lack = c.n - (inv[c.item] || 0);
      if (lack <= 0) return { how: t("Ya lo tienes: abre el 📖 Diario del Valle y pulsa Entregar. Vale desde cualquier sitio."), action: { type: 'panel', panel: 'story' } };
      return DISHES[c.item] ? dishHint(st, ctx, c.item) : prefix(t("Falta: {0}.", [itemText(c.item, lack)]), itemHint(st, ctx, c.item, lack));
    }
    case 'stat': {
      const left = Math.max(1, c.n - (ctx.progress || 0));
      return (STAT[c.metric] || STAT.gather)(st, ctx, left);
    }
    case 'friend': {
      const f = st.couple?.friends?.[c.npc] || {}, day = dayUTC(ctx.now), who = castById[c.npc];
      const lv = t("Amistad {0} de {1}.", [friendLevel(friendPts(st.couple, c.npc)), c.level]);
      if (f.talkDay === day && f.giftDay === day) return { how: `${lv} ${t("Hoy ya habéis charlado y tiene su regalo: mañana, otra vez.")}`, action: null, wait: true };
      return prefix(lv, personHint(st, ctx, c.npc, t("Cada día suma una charla y un regalo: le gusta {0}.", [who.likes.map((k) => ITEMS[k]?.emoji || '').join(' ')])));
    }
    case 'project': {
      const r = projectReady(st.couple, c.id), open = { type: 'panel', panel: 'project', projectId: c.id };
      if (!r.ok) return { how: t("Hacen falta las cinco piezas del reloj: llegan al completar los capítulos."), action: { type: 'panel', panel: 'story' } };
      const left = projectProgress(st.couple, c.id).items.filter((i) => i.left > 0);
      if (!left.length || left.some((i) => inv[i.item] > 0)) return { how: t("Aporta lo que llevas en la mochila. Falta: {0}.", [lackText(left.map((i) => [i.item, i.left]))]), action: open };
      return prefix(t("Al proyecto le falta: {0}.", [lackText(left.map((i) => [i.item, i.left]))]), itemHint(st, ctx, left[0].item, left[0].left));
    }
    case 'discover': {
      const p = ISLE_POIS.filter((q) => ['refuge', 'hut', 'rock'].includes(q.kind) && !st.couple?.discovered?.[q.id]).sort((a, b) => Math.hypot(a.x - ctx.me.x, a.z - ctx.me.z) - Math.hypot(b.x - ctx.me.x, b.z - ctx.me.z))[0];
      const how = t("Pasea por la isla: el refugio, el chiringuito, la gran roca… Se apuntan solos al acercarte.");
      return across(st, ctx, p || ISLE_POIS[0], { how, action: p ? { type: 'go', x: p.x, z: p.z, reach: 3 } : null });
    }
    case 'gesture': {
      const near = Object.entries(ctx.npcPos || {}).filter(([, p]) => p.x != null && !p.hidden && regionOf(p.x, p.z) === regionOf(ctx.me.x, ctx.me.z)).sort(([, a], [, b]) => Math.hypot(a.x - ctx.me.x, a.z - ctx.me.z) - Math.hypot(b.x - ctx.me.x, b.z - ctx.me.z))[0];
      const how = t("Ponte cerca de alguien del valle o de otra persona, abre 😊 (junto al chat) y haz dos gestos distintos.");
      return { how, action: near ? { type: 'go', x: near[1].x, z: near[1].z, reach: 2 } : null, wait: !near && !ctx.company };
    }
    case 'together': case 'dusk': {
      const what = c.type === 'dusk' ? 'dusk' : c.what, p = placeOf(c, valleyDock(st.world), ctx.town), night = what === 'stars' ? !isNight(ctx.hour) : what === 'dusk' ? !isDusk(ctx.hour) : false;
      const who = ctx.company ? t("Tenéis que estar a la vez.") : ctx.last === false ? t("Déjalo para el final: entonces te acompañará {0}.", [name(c.host)]) : t("Te acompañará {0}.", [name(c.host)]);
      const how = [SPOT_HOW[what]?.() || t("Ve al sitio que marca la flecha."), night ? t("Ahora son las {0}.", [fmtHour(ctx.hour)]) : who].join(' ');
      if (!p) return { how, action: null, wait: true };
      if (Math.hypot(ctx.me.x - p.x, ctx.me.z - p.z) < Math.min(4, p.r - 1)) return { how: night ? how : `${t("Es justo aquí: espera un momento.")} ${who}`, action: null, wait: true };
      return across(st, ctx, p, { how, action: { type: 'go', x: p.x, z: p.z, reach: Math.min(3, p.r - 2) }, wait: night });
    }
    default: return { how: t("Abre el 📖 Diario del Valle para ver qué pide este paso."), action: { type: 'panel', panel: 'story' } };
  }
}
/** Pista de un paso de la historia. `progress`: lo que ya lleva hecho. */
export const stepHint = (ch, step, st, ctx, progress = 0) => condHint(ch, step, st, { ...ctx, progress });
