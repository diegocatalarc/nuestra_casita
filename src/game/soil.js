// Tierra viva y compost. Lógica pura: los números y las reglas; las acciones, en actions/soil.js; se ve en scene/Land.jsx y scene/Crops.jsx.
// El estado va en el documento de la parcela (`crops/<x_z>`: `land` 0-100 y `landAt`), que tras cosechar conserva su último cultivo.
// Sin esos campos (partidas de antes, tierra sin estrenar) la tierra está buena, que es como ha funcionado siempre el huerto.
import { CROPS } from './constants';
import { TIME_SCALE } from './time';

export const LAND = { base: 70, rich: 80, tired: 40, max: 100, repeat: 25, use: 15, flower: 10, restHour: 5, compost: 40 };
/** Efecto de cada nivel (0 cansada · 1 buena · 2 rica): velocidad, probabilidad de ⭐ (suma y factor) y de una unidad de más. */
export const LAND_FX = [{ rate: 0.75, star: 0, starK: 0.5, extra: 0 }, { rate: 1, star: 0, starK: 1, extra: 0 }, { rate: 1.15, star: 0.2, starK: 1, extra: 0.2 }];
export const FLOWERS = ['rose', 'sunflower', 'lavender'];
const HOUR = 3600000;

/** Fertilidad de una parcela ahora mismo. Vacía, descansa y vuelve sola a «buena»; para pasar de ahí hace falta compost. */
export function landNow(c, now) {
  const v = Number.isFinite(c?.land) ? c.land : LAND.base;
  if (!c?.harvested || v >= LAND.base) return v;
  const from = Math.max(c.harvestedAt || 0, c.landAt || 0) || now;
  return Math.min(LAND.base, v + (Math.max(0, now - from) * TIME_SCALE / HOUR) * LAND.restHour);
}
export const landLevel = (v) => (v >= LAND.rich ? 2 : v < LAND.tired ? 0 : 1);
export const landFx = (v) => LAND_FX[landLevel(Number.isFinite(v) ? v : LAND.base)];
/** Los hongos viven de la sombra: ni cansan la tierra ni notan cómo está. */
export const tiresLand = (type) => !!CROPS[type] && !CROPS[type].shade;
export const isRepeat = (c, type) => !!c?.type && c.type === type;

/** Fertilidad que queda al sembrar `type`: repetir la cansa; cambiar solo gasta lo que hubiera de rica; una flor la recupera. */
export function landAfter(c, type, now) {
  const v = landNow(c, now);
  if (!tiresLand(type)) return v;
  if (isRepeat(c, type)) return Math.max(0, v - LAND.repeat);
  if (v > LAND.base) return Math.max(LAND.base, v - LAND.use);
  return c?.type && FLOWERS.includes(type) ? Math.min(LAND.base, v + LAND.flower) : v;
}
/** Horas que faltan para que una parcela vacía vuelva a estar buena (0 si ya lo está). */
export const restLeft = (v) => (v >= LAND.tired ? 0 : (LAND.tired - v) / LAND.restHour / TIME_SCALE);
/** Al cambiar la velocidad a media planta (compost), lo ya crecido no se pierde ni se regala. */
export const rebase = (c, rate, now) => now - (now - c.wateredAt) * ((c.rate || 1) / rate);

// ---------- Compostador (couple.compost: uno para toda la casita, aunque haya varios muebles) ----------
export const COMPOST = { per: 3, max: 12, ms: 90 * 60000, turnGap: 8 * 60000, turnCut: 12 * 60000, turnsForBonus: 3 };
/** Lo que se puede echar: los restos de cosechar y cualquier cosecha o flor que sobre. */
export const COMPOSTABLE = ['scraps', ...Object.keys(CROPS), 'flower'];
/** phase: 'fill' (se echa) · 'work' (tapado) · 'ready'. `left`: ms que faltan; `turnIn`: ms para poder remover; `out`: compost que dará. */
export function compostState(couple, now) {
  const b = couple?.compost || {}, n = Math.max(0, b.n || 0), turns = b.turns || 0;
  if (!b.at) return { phase: 'fill', n, turns: 0, left: 0, turnIn: 0, out: Math.floor(n / COMPOST.per) };
  const end = b.at + (COMPOST.ms - turns * COMPOST.turnCut) / TIME_SCALE, left = Math.max(0, end - now);
  const out = Math.floor(n / COMPOST.per) + (turns >= COMPOST.turnsForBonus ? 1 : 0);
  return { phase: left ? 'work' : 'ready', n, turns, left, turnIn: Math.max(0, (b.turnAt || b.at) + COMPOST.turnGap / TIME_SCALE - now), out };
}
export const compostCount = (couple) => Math.max(0, couple?.inventory?.compost || 0);
