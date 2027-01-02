// Condiciones declarativas de los pasos de la historia (contrato en docs/historia.md). Funciones PURAS, sin red ni React.
// evalCondition(cond, state, ctx) → { done, progress, target }
//   state = estado del store (usa state.couple); ctx = { base, marked, chapterId, stepId }
//     ctx.base   = couple.story.base (contadores al empezar el capítulo)
//     ctx.marked = el paso ya está marcado como hecho en couple.story.steps (lo escriben las acciones)
import { TOWN_NOW, withTown } from '../townLayout';
import { friendLevel, friendPts } from '../logic';
import { HOUSE } from '../constants';
import { islePoi } from '../austral';

/** Tipos de condición que se calculan solos a partir del estado (el tick los marca como hechos). */
export const AUTO_TYPES = ['stat', 'letter', 'talks', 'gesture', 'friend', 'project', 'flag', 'discover'];
/** Tipos que exigen una acción o presencia (completeStep / detección de presencia). */
export const ACTION_TYPES = ['deliver', 'talk', 'together', 'dusk'];

/** Total acumulado de una métrica: suma de couple.stats.<semana>.<métrica> de todas las semanas. */
export function totalStat(couple, metric) {
  let n = 0;
  for (const w of Object.values(couple?.stats || {})) n += (w && w[metric]) || 0;
  return n;
}

/** Totales de TODAS las métricas conocidas (para guardar la base al empezar un capítulo). */
export function totalsSnapshot(couple) {
  const out = {};
  for (const w of Object.values(couple?.stats || {})) {
    for (const [k, v] of Object.entries(w || {})) if (typeof v === 'number') out[k] = (out[k] || 0) + v;
  }
  return out;
}

/** Lo apuntado a medias en un paso (con quién se ha hablado, qué gestos se han hecho): story.steps.<cap>.<paso>.got */
export const stepGot = (couple, ctx) => couple?.story?.steps?.[ctx?.chapterId]?.[ctx?.stepId]?.got || {};

const res = (done, progress, target) => ({ done: !!done, progress: Math.max(0, Math.min(progress, target)), target });

export function evalCondition(cond, state, ctx = {}) {
  const couple = state?.couple;
  const marked = !!ctx.marked;
  // `legacy`: lo que pedía el paso antes (cartas). Quien ya lo cumplía lo tiene hecho.
  if (cond?.legacy && !marked && evalCondition(cond.legacy, state, ctx).done) return evalCondition(cond, state, { ...ctx, marked: true });
  switch (cond?.type) {
    case 'stat': {
      const target = cond.n || 1;
      const got = totalStat(couple, cond.metric) - (ctx.base?.[cond.metric] || 0);
      return res(marked || got >= target, marked ? target : got, target);
    }
    case 'letter': {
      const target = cond.n || 1;
      const got = totalStat(couple, 'letter') - (ctx.base?.letter || 0);
      return res(marked || got >= target, marked ? target : got, target);
    }
    case 'talks': { // hablar con varios vecinos, en cualquier orden; una carta ya enviada con las reglas de antes vale por uno
      const target = cond.npcs.length, got = stepGot(couple, ctx);
      const n = cond.npcs.filter((id) => got[id]).length + (cond.legacy ? evalCondition(cond.legacy, state, ctx).progress : 0);
      return res(marked || n >= target, marked ? target : n, target);
    }
    case 'gesture': { // gestos distintos cerca de alguien; el abrazo entre dos ya lo cuenta la estadística `hug`
      const target = cond.n || 1, got = stepGot(couple, ctx);
      const hugs = totalStat(couple, 'hug') - (ctx.base?.hug || 0);
      const n = Object.keys(got).filter((k) => k !== DUO_HUG).length + Math.max(hugs, got[DUO_HUG] ? 1 : 0);
      return res(marked || n >= target, marked ? target : n, target);
    }
    case 'deliver': {
      const target = cond.n || 1;
      const have = couple?.inventory?.[cond.item] || 0;
      return res(marked, marked ? target : have, target); // done solo cuando se entrega (completeStep)
    }
    case 'talk':
      return res(marked, marked ? 1 : 0, 1);
    case 'friend': {
      const lv = friendLevel(friendPts(couple, cond.npc));
      return res(marked || lv >= cond.level, marked ? cond.level : lv, cond.level);
    }
    case 'project': {
      const ok = !!couple?.projects?.[cond.id]?.done;
      return res(marked || ok, marked || ok ? 1 : 0, 1);
    }
    case 'discover': { // rincones de la isla: cuentan también los ya vistos
      const got = Object.keys(couple?.discovered || {}).filter((k) => k.startsWith('aus_')).length;
      return res(marked || got >= cond.n, marked ? cond.n : got, cond.n);
    }
    case 'together':
    case 'dusk':
      return res(marked, marked ? 1 : 0, 1);
    case 'flag': {
      const ok = !!couple?.story?.flags?.[cond.id];
      return res(marked || ok, marked || ok ? 1 : 0, 1);
    }
    default:
      return res(marked, marked ? 1 : 0, 1); // condición desconocida: solo se completa a mano
  }
}

// ---------- Gestos de cariño ----------
/** Gestos del menú 😊 que valen como muestra de cariño, y animaciones entre dos personas. */
export const WARM_EMOTES = ['wave', 'hug', 'dance', 'clap', 'heart', 'cheer', 'bow', 'laugh'];
export const WARM_DUOS = ['hug', 'five', 'dance', 'spin', 'hands'];
export const DUO_HUG = 'd_hug';

// ---------- Presencia (together / dusk) ----------
export const PLACES = {
  plaza: { x: 60, z: 19.5, r: 9 },   // Plaza Mayor (exploreData: 'square')
  clock: { x: 67, z: 16, r: 6 },     // Torre del reloj (en una partida antigua puede seguir en su sitio de antes: clockAt)
  benchA: { x: 41.2, z: 19.6, r: 3 },
  benchB: { x: 45.8, z: 18.6, r: 3 },
  // Libro II (el muelle, 'dock', depende de la semilla: lo pone quien observa)
  beach: { x: 236, z: 75, r: 8 },
  stars: { x: islePoi('aus_stars').x, z: islePoi('aus_stars').z, r: 5 },
  home: { x: HOUSE.x + HOUSE.w / 2, z: HOUSE.z + HOUSE.d / 2, r: 7 },
};
const clockAt = (town) => withTown(town || TOWN_NOW, 'clock', PLACES.clock);
const near = (p, place) => !!p && Math.hypot(p.x - place.x, p.z - place.z) <= place.r;
export const isNight = (hour) => hour >= 19 || hour < 5;
export const isDusk = (hour) => hour >= 18 && hour < 21;

/** ¿Está `p` en el sitio (y a la hora) que pide la condición? */
function inPlace(cond, p, obs) {
  if (cond.type === 'dusk') return isDusk(obs.hour) && (near(p, PLACES.plaza) || near(p, clockAt(obs.town)));
  switch (cond.what) {
    case 'clock': return near(p, clockAt(obs.town));
    case 'plaza': case 'beach': case 'home': return near(p, PLACES[cond.what]);
    case 'bench': return [PLACES.benchA, PLACES.benchB].some((b) => near(p, b));
    case 'dock': return !!obs.dock && near(p, { ...obs.dock, r: 7 });
    case 'stars': return isNight(obs.hour) && near(p, PLACES.stars);
    case 'chat': return !!obs.chatOpen; // conectados con el chat abierto
    default: return false;
  }
}

/**
 * ¿Quién cumple ahora una condición de presencia? 'duo' (hay otra persona contigo en el sitio), 'solo' (estás en el sitio y no hay
 * nadie más conectado: te acompaña `cond.host`) o null. Puro: recibe lo observado.
 * obs = { others: [{ x, z }] (las demás personas conectadas), me: { x, z }, hour, chatOpen, dock: { x, z }, town (townOf) }
 */
export function presenceWho(cond, obs) {
  if (!obs || !['together', 'dusk'].includes(cond?.type) || !inPlace(cond, obs.me, obs)) return null;
  const rest = obs.others || [];
  if (!rest.length) return 'solo';
  return rest.some((p) => inPlace(cond, p, obs)) ? 'duo' : null;
}
export const presenceMet = (cond, obs) => !!presenceWho(cond, obs);

/** Centro del sitio de un paso de presencia (`dock` depende de la semilla). */
export const placeOf = (cond, dock, town) => (cond?.type === 'dusk' ? PLACES.plaza : cond?.what === 'dock' ? dock && { ...dock, r: 7 } : cond?.what === 'clock' ? clockAt(town) : PLACES[cond?.what] || null);
/** Dónde espera el vecino que acompaña en solitario. Matilda, Wes y Theo ya están en su sitio. */
export const HOST_SPOT = {
  plaza: { x: 60.3, z: 22.4 }, dusk: { x: 60.3, z: 22.4 }, clock: { x: 67.8, z: 19 }, home: { x: HOUSE.x + HOUSE.w / 2 + 1.7, z: HOUSE.z + HOUSE.d + 0.9 },
};
