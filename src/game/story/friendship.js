// Amistad con los ocho vecinos: qué capítulo de su historia toca y si ya se puede escuchar. Puro (sin React ni red).
// Se guarda en couple.friends.<id> = { pts, talkDay, giftDay, ch: capítulos escuchados, chDay: último día en que contó uno }.
import { NEIGHBORS, STORIES, FRIEND_LEVELS } from '../constants';
import { friendPts, dayUTC } from '../logic';
import { BOOK1 } from './chapters';
import { CAST } from './characters';
import { STORIES_NEW } from './dialogue';

/** Vecinos con amistad: los tres del puente (con casa y premio de ropa) y los cinco del pueblo. */
export const FRIENDS = [...NEIGHBORS, ...CAST.filter((c) => STORIES_NEW[c.id])];
export const FRIEND_STORIES = { ...STORIES, ...STORIES_NEW };
const END = BOOK1 + 1; // capítulo de la historia en cuanto termina el Libro I

/** Capítulo de la trama desde el que se cuenta cada historia, para no destripar nada. */
const FROM = {
  remedios: [1, 2, 3, 4, END], rosa: [1, 1, 2, 3, END], inigo: [1, 3, 6, 7, END], celia: [1, 2, 5, 5, END], tomas: [1, 3, 3, 4, END],
};
/** Desde este capítulo la trama ya ha pasado de largo: se cuenta como recuerdo de entonces. */
const MEMORY = { rosa: { 1: 3, 2: 3 }, inigo: { 1: 7, 2: 7 }, tomas: { 2: 4, 3: 7 } };

const chapter = (couple) => couple?.story?.chapter || 1;
export const isMemory = (couple, id, i) => chapter(couple) >= (MEMORY[id]?.[i] ?? Infinity);

/** Estado de la historia de un vecino: { done, total, next (título), ready, why: 'points'|'chapter'|'day'|'end', need } */
export function friendStory(couple, id, day = dayUTC(Date.now())) {
  const list = FRIEND_STORIES[id] || [], fr = couple?.friends?.[id] || {}, done = Math.min(fr.ch || 0, list.length);
  const base = { done, total: list.length, ready: false };
  if (done >= list.length) return { ...base, why: 'end' };
  const need = FRIEND_LEVELS[Math.min(done + 1, FRIEND_LEVELS.length - 1)], from = FROM[id]?.[done] || 1; // el quinto pide lo mismo que el cuarto, y el Libro I
  if (friendPts(couple, id) < need) return { ...base, why: 'points', need };
  if (chapter(couple) < from) return { ...base, why: 'chapter', need: from };
  if (fr.chDay === day) return { ...base, why: 'day' };
  return { ...base, ready: true, next: list[done].title };
}
