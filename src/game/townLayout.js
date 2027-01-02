// Dónde está ahora mismo cada edificio del pueblo y cada casa de los vecinos. Puro (sin React ni red).
// Los datos (TOWN_BUILDINGS, NEIGHBORS, SPOT…) llevan el sitio nuevo. Si una partida antigua tiene algo suyo ahí, ese edificio sigue en el de antes, con todo lo que va con él (mesa, servicio, quien atiende, jardín).
// Sale de la partida compartida, como activeSites: lo mismo en los dos dispositivos y sin guardar nada.
import { DISCOVERIES_FIXED, NEIGHBORS, TOWN_BUILDINGS, TOWN_LANDMARKS } from './constants';
import { FRONT, TILES } from './expedienteSite';
import { SPOT } from './serviceSites';
import { MESA_D, MESA_W } from './mesaSite';
import { siteTaken } from './sites'; // en los dos sentidos: solo se usa dentro de funciones
import { TOWN_PATHS } from './townPaths';
import { t } from '../i18n';

/** Guarda el último resultado de `make(st)` y lo repite mientras `deps(st)` dé las mismas referencias. Para selectores que se llaman con cada cambio del estado. */
export function keep(deps, make) {
  let last = null;
  return (st) => { const d = deps(st); if (!last || d.some((v, i) => v !== last.d[i])) last = { d, v: make(st) }; return last.v; };
}

/** Cuánto hay que sumar al sitio nuevo de cada grupo para volver al de antes. La panadería y la capilla no se han movido. */
export const WAS = { hall: [2, 3], clock: [-2, 0], school: [-5, 0], store: [2, -1], cafe: [0, -1], cottageA: [-2, -1], cottageB: [18, -14], windmill: [-2, -1], marta: [-8, 3], pablo: [5, 1], luna: [4, -9] };
export const GROUPS = Object.keys(WAS);
/** Con qué edificio va el puesto de cada vecino. */
export const NPC_GROUP = { remedios: 'hall', inigo: 'clock', celia: 'school', tomas: 'store', marta: 'marta', pablo: 'pablo', luna: 'luna' };
const ZERO = [0, 0], FRONT_TILE = [Math.floor(FRONT.x), Math.floor(FRONT.z)], K = (x, z) => `${x}_${z}`;

/** Huellas en el sitio nuevo: los edificios y las tres casas (3×3). */
const PRINTS = [...TOWN_BUILDINGS.map(({ id, x, z, w, d }) => ({ id, x, z, w, d })), ...NEIGHBORS.map((n) => ({ id: n.id, x: n.house.x, z: n.house.z, w: 3, d: 3 }))];
const tilesOf = (b) => { const o = []; for (let j = 0; j < b.d; j++) for (let i = 0; i < b.w; i++) o.push([b.x + i, b.z + j]); return o; };
const doorOf = (b) => [Math.floor(b.x + b.w / 2), b.z + b.d];
/** Por edificio: `solid`, casillas que cierran el paso siempre; `soft`, la puerta y lo que ocupa su servicio, que tampoco se tapan. */
const AREA = Object.fromEntries(PRINTS.map((b) => {
  const serv = Object.values(SPOT).filter((s) => s.group === b.id);
  return [b.id, {
    solid: [...tilesOf(b), ...(b.id === 'hall' ? TILES : [])],
    soft: [doorOf(b), ...(b.id === 'hall' ? [FRONT_TILE] : []), ...serv.flatMap((s) => [...s.block.map((k) => k.split('_').map(Number)), ...[s.go, s.host].map((p) => p.map(Math.floor))])],
  }];
}));
/** El parque infantil va con la escuela. No cierra el paso, pero tampoco se tapa. */
const PARK = [74, 75, 76, 77].flatMap((x) => [12, 13, 14].map((z) => [x, z])), PARK_WAS = { x: 75.5, z: 20 }, PARK_NOW = TOWN_LANDMARKS.find((l) => l.id === 'playground');
AREA.school.soft.push(...PARK);
/** Todo lo que se reserva de un edificio, contando la hierba pisada de su servicio (`bare`). Para explicar por qué no se puede poner algo. */
const WIDE = Object.fromEntries(PRINTS.map((b) => [b.id, [...AREA[b.id].solid, ...AREA[b.id].soft, ...Object.values(SPOT).filter((s) => s.group === b.id).flatMap((s) => s.bare.flatMap(([x0, z0, x1, z1]) => tilesOf({ x: Math.floor(x0), z: Math.floor(z0), w: Math.ceil(x1) - Math.floor(x0), d: Math.ceil(z1 + 0.6) - Math.floor(z0) })))]]));
const at = (list, [dx, dz]) => list.map(([x, z]) => [x + dx, z + dz]);

/** Parejas incompatibles: `a` en su sitio nuevo se pegaría a `b` en el de antes. */
const CLASH = GROUPS.flatMap((a) => GROUPS.filter((b) => {
  if (a === b) return false;
  const park = (q) => !PARK.includes(q), A = [...AREA[a].solid, ...AREA[a].soft.filter(park)], B = at([...AREA[b].solid, ...AREA[b].soft.filter(park)], WAS[b]);
  return A.some(([x, z]) => B.some(([u, v]) => Math.abs(x - u) <= 1 && Math.abs(z - v) <= 1));
}).map((b) => [a, b]));

const made = new Map();
/** El pueblo con `stay` (lista de grupos) en su sitio de antes. Mismo objeto para la misma lista. */
export function layoutOf(stay = []) {
  const old = new Set(stay);
  for (let more = true; more;) { more = false; for (const [a, b] of CLASH) if (old.has(b) && !old.has(a)) { old.add(a); more = true; } } // el que choca con uno que se queda, se queda también
  const key = GROUPS.filter((g) => old.has(g)).join();
  if (!made.has(key)) {
    const off = (g) => (old.has(g) ? WAS[g] : ZERO), move = (b) => { const [dx, dz] = off(b.id); return dx || dz ? { ...b, x: b.x + dx, z: b.z + dz } : b; };
    const prints = PRINTS.map(move);
    made.set(key, {
      key, old, off, prints, buildings: TOWN_BUILDINGS.map(move),
      houses: Object.fromEntries(prints.filter((p) => NEIGHBORS.some((n) => n.id === p.id)).map((p) => [p.id, p])),
      solid: new Set(prints.flatMap((p) => at(AREA[p.id].solid, off(p.id)).map(([x, z]) => K(x, z)))),
      // lo que no se puede tapar: donde está cada uno y donde estará cuando su sitio quede libre
      kept: new Set([...PRINTS.flatMap((p) => [ZERO, off(p.id)].flatMap((o) => at([...AREA[p.id].solid, AREA[p.id].soft[0]], o).map(([x, z]) => K(x, z)))), ...PARK.map(([x, z]) => K(x, z))]),
      // sitios guardados y todavía vacíos: los de ahora de quien sigue en el de antes, menos lo que ya ocupa otro
      waiting: (() => { const here = new Set(PRINTS.flatMap((p) => at(AREA[p.id].solid.concat(AREA[p.id].soft.filter((q) => !PARK.includes(q) || !old.has(p.id))), off(p.id)).map(([x, z]) => K(x, z)))); return new Set([...old].flatMap((g) => WIDE[g].map(([x, z]) => K(x, z))).filter((k) => !here.has(k))); })(),
      park: old.has('school') ? PARK_WAS : { x: PARK_NOW.x, z: PARK_NOW.z },
      discoveries: DISCOVERIES_FIXED.map((d) => { const q = d.id === 'playground' ? (old.has('school') ? PARK_WAS : null) : d.town && WAS[d.id] && old.has(d.id) ? { x: d.x + WAS[d.id][0], z: d.z + WAS[d.id][1] } : null; return q ? { ...d, ...q } : d; }),
    });
  }
  return made.get(key);
}
/** El pueblo de una partida sin nada en medio. */
export const TOWN_NOW = layoutOf();

const taken = (g, st) => {
  const { solid, soft } = AREA[g], m = st.couple?.mesa;
  // los regalos solo cuentan donde no se podría pisar; delante de la puerta se pueden esconder
  return siteTaken({ block: solid.map(([x, z]) => K(x, z)), deck: soft.map(([x, z]) => K(x, z)) }, st)
    || !!m && [...solid, ...soft].some(([x, z]) => x >= m.x && x < m.x + MESA_W && z >= m.z && z < m.z + MESA_D);
};
/** Cómo está el pueblo en esta partida. Mismo objeto (===) mientras no cambie. */
const find = keep((st) => [st.couple?.mesa, st.buildings, st.decor, st.soil, st.crops, st.gifts], (st) => layoutOf(GROUPS.filter((g) => taken(g, st))));
export const townOf = (st) => (st ? find(st) : TOWN_NOW);
/** Un punto que va con un edificio, llevado a donde esté ese edificio. */
export function withTown(town, g, p) {
  const [dx, dz] = town.off(g);
  return p && (dx || dz) ? { ...p, x: p.x + dx, z: p.z + dz } : p;
}
/** Lo que hay que mover algo dibujado con las medidas de antes ([x, 0, z], para la escena). */
export const sinceWas = (town, g) => (town.old.has(g) ? [0, 0, 0] : [-WAS[g][0], 0, -WAS[g][1]]);
/** El puesto de un vecino (`work` y `home`; lo demás es la plaza, que no se mueve). */
export const stopAt = (town, id, p) => (NPC_GROUP[id] ? withTown(town, NPC_GROUP[id], p) : p);
/** Dónde está un grupo y dónde estará cuando su sitio quede libre: los dos se guardan. */
export const spotsOf = (town, g) => (town.old.has(g) ? [ZERO, WAS[g]] : [ZERO]);
/** ¿Un rectángulo tapa la mesa del Ayuntamiento, el tablón o el sitio desde el que se usan? Ahí no se construye, no se decora ni se ara. */
export const touchesDesk = (x, z, w, d, st) => spotsOf(townOf(st), 'hall').some(([p, q]) => [...TILES, FRONT_TILE].some(([a, b]) => x < a + p + 1 && x + w > a + p && z < b + q + 1 && z + d > b + q));
/** ¿Este rectángulo taparía un edificio del pueblo, una casa de un vecino o su puerta? */
export function touchesTown(x, z, w, d, st) {
  const { kept } = townOf(st);
  for (let j = Math.floor(z); j < z + d; j++) for (let i = Math.floor(x); i < x + w; i++) if (kept.has(K(i, j))) return true;
  return false;
}
/** El aviso de por qué no se puede: `text`, o que el sitio está guardado si ahí todavía no hay nada (su edificio sigue en el de antes). */
export function townText(x, z, w, d, st, text) {
  const { waiting, old } = townOf(st); if (!old.size) return text;
  for (let j = Math.floor(z); j < z + d; j++) for (let i = Math.floor(x); i < x + w; i++) if (waiting.has(K(i, j))) return t("Este sitio está guardado para un edificio del pueblo.");
  return text;
}
/** Casillas del huerto nuevo de Marta, del árbol rosa y del caballete de Luna: sin recursos dentro (townProps.js dibuja lo demás donde quepa). */
const GARDEN = [48, 49, 50, 51, 52].flatMap((x) => [7, 8, 9].map((z) => [x, z])).concat([[50, 18], [40, 28], [40, 29]]);
/** Árboles, rocas y flores que se quitan: donde van los edificios (y una casilla alrededor), el huerto de Marta y los caminos. Igual en todas las partidas. */
export const TOWN_CLEAR = new Set([
  ...GROUPS.flatMap((g) => [...AREA[g].solid, ...AREA[g].soft].flatMap(([x, z]) => [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => K(x + a, z + b))))),
  ...[...GARDEN, ...TOWN_PATHS].map(([x, z]) => K(x, z)),
]);
