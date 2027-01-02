// Lecciones guiadas: un vecino enseña un oficio la primera vez y las manos las pone quien juega. Lógica PURA (sin React ni red):
// a quién le toca sola y en qué paso está. El paso sale siempre de lo que hay en la mesa o en la olla, no de una lista que haya que seguir.
// Las del huerto, la pesca y construir se dan en el jardín: su estado de paso va en `useLesson.data` y la pantalla, en ui/FieldLesson.jsx.
// Datos (opcionales): `couple.lessons.<uid>.<oficio>` = 'made' (mesa: taburete hecho, falta ponerlo) · 'done' · 'skip'. Pantallas en ui/Lesson.jsx y ui/FieldLesson.jsx.
import { ALL_RECIPES, BUILDINGS, DISHES } from './constants';
import { matchGrid } from './patterns';
import { stepMark } from './story/engine';
import { validateBuilding } from './logic';
import { LAND, FLOWERS, landLevel, landNow } from './soil';
import { VARIETIES, seedBlock } from './varieties';

export const LESSONS = {
  mesa: { who: 'inigo' }, olla: { who: 'rosa' }, fragua: { who: 'inigo' }, tierra: { who: 'celia' }, semillas: { who: 'celia' }, pesca: { who: 'pablo' }, construir: { who: null },
};
export const STOOL = 's_stool', SEAT = 'd_stool', WOOD = 'wood';
export const WOOD_NEED = ALL_RECIPES[STOOL].in[WOOD];
/** Los cuatro cuadrados que caben en la mesa: el taburete sale en cualquiera. */
const SQUARES = [[0, 1, 3, 4], [1, 2, 4, 5], [3, 4, 6, 7], [4, 5, 7, 8]];
export const GAP = 5 * 60000; // entre dos lecciones que salen solas en la misma visita

export const lessonOf = (couple, uid, id) => couple?.lessons?.[uid]?.[id] || null;
export const lessonData = (uid, id, how) => ({ [`lessons.${uid}.${id}`]: how });

const isForge = (id) => ALL_RECIPES[id]?.station === 'forge';
/** Gestos buenos que alguien tiene apuntados, de los que cumplen `f` (platos, piezas de fragua). */
const learnt = (k, f) => Object.entries(k || {}).some(([id, n]) => n > 0 && f(id));
const anyone = (c, f) => Object.values(c?.knack || {}).some((k) => learnt(k, f));
const built = (b, f = () => true) => Object.values(b || {}).some((x) => x.type !== 'house' && !BUILDINGS[x.type]?.fixed && f(x));
const houseDid = { // ¿esta casita ya conoce el oficio? `w`: lo demás que hace falta mirar ({ crafts, buildings })
  mesa: (c, w) => Object.values(c?.stats || {}).some((s) => s?.craft > 0) || Object.values(w.crafts || {}).some((j) => j.state === 'work'),
  olla: (c) => c?.skills?.cook > 0 || anyone(c, (id) => DISHES[id]),
  fragua: (c, w) => anyone(c, isForge) || Object.values(w.crafts || {}).some((j) => j.forged),
  tierra: (c) => !!c?.compost || c?.inventory?.compost != null,
  semillas: (c) => Object.keys(c?.varBook || {}).length > 0 || Object.keys(c?.varSeeds || {}).length > 0,
  pesca: (c) => Object.values(c?.fishLog || {}).some((n) => n > 0),
  construir: (c, w) => built(w.buildings),
};
const personDid = {
  mesa: (c, w, uid) => Object.values(w.crafts || {}).some((j) => j.state === 'work' && j.by === uid),
  olla: (c, w, uid) => learnt(c?.knack?.[uid], (id) => DISHES[id]),
  fragua: (c, w, uid) => learnt(c?.knack?.[uid], isForge),
  semillas: (c, w, uid) => Object.values(c?.varBook || {}).some((v) => v?.by === uid),
  construir: (c, w, uid) => built(w.buildings, (b) => b.by === uid),
};
/**
 * ¿Le toca la lección sin pedirla? Una vez por persona, y nunca en una casita que ya conocía el oficio antes de que hubiera lecciones.
 * Si alguien de la casita la tuvo ya en su día, lo que haga esa persona no se la quita a las demás.
 */
export function mayAuto(couple, uid, id, crafts, buildings) {
  const w = { crafts, buildings };
  if (!couple || !uid || lessonOf(couple, uid, id) || personDid[id]?.(couple, w, uid)) return false;
  const taught = Object.entries(couple.lessons || {}).some(([u, l]) => u !== uid && l?.[id]);
  return taught || !houseDid[id](couple, w);
}

/** El cuadrado que mejor encaja con lo ya puesto; null si con eso no sale un taburete. */
export function squareFor(cells) {
  const full = cells.map((k, i) => (k ? i : -1)).filter((i) => i >= 0);
  if (full.some((i) => cells[i] !== WOOD)) return null;
  return SQUARES.find((s) => full.every((i) => s.includes(i))) || null;
}
export const MESA_STEPS = ['take', 'place', 'make', 'wait', 'seat'];
/**
 * Paso de la lección de la mesa.
 * job: el taburete de esta persona se está haciendo · made: ya lo hizo en esta lección · seats: taburetes en la mochila
 */
export function mesaStep({ cells, held, wood = 0, made = false, job = false, seats = 0 }) {
  if (made) return job || !seats ? 'wait' : 'seat';
  if (matchGrid(cells) === STOOL) return wood >= WOOD_NEED ? 'make' : 'gather';
  if (wood < WOOD_NEED) return 'gather';
  if (!squareFor(cells)) return 'wrong';
  return held === WOOD ? 'place' : 'take';
}

export const POT_STEPS = ['start', 'now', 'steam', 'end'];
/** Paso de la lección de la olla, según cómo va el gesto (game/fogones.js, potGame). */
export function potStep({ phase, down, zone, gold, good }) {
  if (phase === 'hold') return down ? (zone ? 'now' : 'stir') : 'start';
  if (phase === 'steam') return gold ? 'gold' : 'steam';
  return good ? 'good' : 'bad';
}
/** ¿Es la tortilla que pide el capítulo 2? Entonces no se ofrece comérsela. */
export const forStory = (couple, dish) => dish === 'omelette' && couple?.story?.chapter === 2 && !stepMark(couple.story, 'c2', 'c');

/** Paso de la fragua, según el gesto (game/fogones.js, forgeGame con `patient`). */
export function forgeStep({ phase, down, zone, n = 0, good, why }) {
  if (phase === 'hold') return down ? (zone ? 'now' : 'stir') : 'start';
  if (phase === 'strike') return n ? 'beat' : 'first';
  return good ? 'good' : why === 'over' ? 'over' : 'miss';
}

// ---------- Tierra (Celia) ----------
/** ¿Está esta parcela para enseñarla? Vacía y cansada. */
export const isTired = (c, now) => !!c?.harvested && landLevel(landNow(c, now)) === 0;
/**
 * Paso de la lección de la tierra. `c`: la parcela tal como está; `from`: fertilidad al empezar; `since`: cuándo empezó; `crop`: lo que la cansó.
 * look → change → y según lo que se haga: same (otra vez lo mismo) · flower · other (otro cultivo) · compost · rest (ya ha descansado).
 */
export function landStep({ c, from, since, crop, tool, now }) {
  if (!c) return 'rest';
  if (!c.harvested) return c.plantedAt < since ? 'look' : (c.type === crop ? 'same' : FLOWERS.includes(c.type) ? 'flower' : 'other');
  if (landNow(c, now) >= Math.min(LAND.max, from + LAND.compost) - 1) return 'compost';
  if (landLevel(landNow(c, now)) > 0) return 'rest';
  return tool === 'plant' ? 'change' : 'look';
}
/** Qué dejar elegido en la barra de semillas: una flor si queda (es la que cura), si no otro cultivo; null si no hay semillas de otra cosa. Nunca algo que haya que comprar. */
export function otherSeed(seeds, crop, allowed = () => true) {
  const have = Object.keys(seeds || {}).filter((k) => seeds[k] > 0 && k !== crop && allowed(k));
  return have.find((k) => FLOWERS.includes(k)) || have[0] || null;
}

// ---------- Semillas (Celia) ----------
/** Con qué cultivos se entiende una planta (sin decir qué sale: eso es cosa del cuaderno). */
export const matesOf = (type) => [...new Set(Object.values(VARIETIES).filter((v) => v.parents.includes(type)).map((v) => v.parents.find((p) => p !== type)))];
/** Más lejos, la planta no se ve en pantalla. */
export const SEED_REACH = 14;
export const near = (c, me, reach = SEED_REACH) => Math.hypot(c.x + 0.5 - me.x, c.z + 0.5 - me.z) <= reach;
/** La planta madura y regada más cercana a la que se le puede guardar la semilla; mejor si tiene con quién cruzarse. */
export function seedPlant(crops, me, now, reach = Infinity) {
  const far = (c) => Math.hypot(c.x + 0.5 - me.x, c.z + 0.5 - me.z) + (matesOf(c.type).length ? 0 : 6);
  return Object.entries(crops || {}).filter(([, c]) => !seedBlock(c, now) && near(c, me, reach)).map(([key, c]) => ({ ...c, key })).sort((a, b) => far(a) - far(b))[0] || null;
}

// ---------- Pesca (Pablo) ----------
/** Paso: lanzar, esperar, tirar y lo que ha salido. `got`: lo pescado en esta lección. */
export const fishStep = ({ state, got }) => (got ? 'got' : state === 'bite' ? 'bite' : state === 'wait' ? 'wait' : 'cast');

// ---------- Construir ----------
/**
 * Un sitio donde ya cabe el edificio, cerca y a la vista: {x, z} (esquina) o null. Ni encima de quien juega ni pegado a otra casa si se puede evitar.
 * `yaw`: giro de la cámara; lo que queda entre ella y la persona puntúa peor, porque ahí va la tarjeta.
 */
export function buildSpot(world, st, type, me, now, yaw = 0, reach = 12) {
  const { w, d } = BUILDINGS[type], ox = Math.round(me.x), oz = Math.round(me.z), homes = Object.values(st.buildings || {});
  let best = null;
  for (let z = oz - reach - d; z <= oz + reach; z++) for (let x = ox - reach - w; x <= ox + reach; x++) {
    if (me.x > x - 1 && me.x < x + w + 1 && me.z > z - 1 && me.z < z + d + 1) continue;
    const dx = x + w / 2 - me.x, dz = z + d / 2 - me.z, near = homes.some((b) => x < b.x + b.w + 1 && x + w > b.x - 1 && z < b.z + b.d + 1 && z + d > b.z - 1);
    const score = Math.hypot(dx, dz) + 0.7 * Math.max(0, dx * Math.sin(yaw) + dz * Math.cos(yaw)) + (near ? 4 : 0);
    if (score > reach + 4 || (best && score >= best.score) || !validateBuilding(world, st, type, x, z, now).ok) continue;
    best = { x, z, score };
  }
  return best && { x: best.x, z: best.z };
}
