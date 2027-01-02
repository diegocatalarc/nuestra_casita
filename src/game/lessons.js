// Lecciones guiadas: un vecino enseña un oficio la primera vez y las manos las pone quien juega. Lógica PURA (sin React ni red):
// a quién le toca sola y en qué paso está. El paso sale siempre de lo que hay en la mesa o en la olla, no de una lista que haya que seguir.
// Datos (opcionales): `couple.lessons.<uid>.<oficio>` = 'made' (mesa: taburete hecho, falta ponerlo) · 'done' · 'skip'. Pantalla en ui/Lesson.jsx.
import { ALL_RECIPES } from './constants';
import { matchGrid } from './patterns';
import { stepMark } from './story/engine';

export const LESSONS = { mesa: { who: 'inigo' }, olla: { who: 'rosa' } };
export const STOOL = 's_stool', SEAT = 'd_stool', WOOD = 'wood';
export const WOOD_NEED = ALL_RECIPES[STOOL].in[WOOD];
/** Los cuatro cuadrados que caben en la mesa: el taburete sale en cualquiera. */
const SQUARES = [[0, 1, 3, 4], [1, 2, 4, 5], [3, 4, 6, 7], [4, 5, 7, 8]];
export const GAP = 5 * 60000; // entre dos lecciones que salen solas en la misma visita

export const lessonOf = (couple, uid, id) => couple?.lessons?.[uid]?.[id] || null;
export const lessonData = (uid, id, how) => ({ [`lessons.${uid}.${id}`]: how });

const houseDid = { // ¿esta casita ya conoce el oficio?
  mesa: (c, crafts) => Object.values(c?.stats || {}).some((w) => w?.craft > 0) || Object.values(crafts || {}).some((j) => j.state === 'work'),
  olla: (c) => c?.skills?.cook > 0 || Object.values(c?.knack || {}).some((k) => Object.values(k || {}).some((n) => n > 0)),
};
const personDid = {
  mesa: (c, crafts, uid) => Object.values(crafts || {}).some((j) => j.state === 'work' && j.by === uid),
  olla: (c, crafts, uid) => Object.values(c?.knack?.[uid] || {}).some((n) => n > 0),
};
/**
 * ¿Le toca la lección sin pedirla? Una vez por persona, y nunca en una casita que ya sabía fabricar o cocinar antes de que hubiera lecciones.
 * Si alguien de la casita la tuvo ya en su día, lo que fabrique o cocine esa persona no se la quita a las demás.
 */
export function mayAuto(couple, uid, id, crafts) {
  if (!couple || !uid || lessonOf(couple, uid, id) || personDid[id](couple, crafts, uid)) return false;
  const taught = Object.entries(couple.lessons || {}).some(([u, l]) => u !== uid && l?.[id]);
  return taught || !houseDid[id](couple, crafts);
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
