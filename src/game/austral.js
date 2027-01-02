// Tierra Austral: una isla aparte del mapa principal, inspirada en Australia. Funciones puras y datos (sin React ni red).
// Vive lejos (x ≥ 200) en la misma rejilla de casillas (GRID), así que colisiones, recursos y cultivos funcionan igual que en el Valle.
// ¡OJO! El terreno y los recursos salen de aquí por semilla: cambiarlo altera la isla de partidas guardadas (tests/austral.test.js lo vigila).
import { TILE, GRID } from './constants';
import { mulberry32, hashStr } from './rng';
import { t } from '../i18n';

export const ISLE_ID = 'austral';
export const ISLE = { x0: 200, z0: 60, x1: 248, z1: 108, cx: 224, cz: 84 };
/** ¿Está este punto (en unidades del mundo) en la isla o en su mar? */
export const onIsle = (x) => x >= ISLE.x0 - 40;
export const inIsle = (x, z) => x >= ISLE.x0 && x < ISLE.x1 && z >= ISLE.z0 && z < ISLE.z1;
/** En el sur las estaciones van al revés: cuando en el Valle es invierno, en la isla es verano. */
export const seasonAt = (season, x) => (onIsle(x) ? (season + 2) % 4 : season);
/** Entorno tal y como se vive en (x): estación local y sin nieve en la isla (el agua que cae es lluvia fina o nada). */
export const localEnv = (env, x) => (onIsle(x) ? { ...env, season: (env.season + 2) % 4, weather: env.weather === 'snow' ? 'clear' : env.weather } : env);

// ---------- Forma de la isla (coordenadas locales u, v = casilla − esquina) ----------
const coastR = (a) => 19.6 + 1.5 * Math.sin(3 * a + 0.6) + 1.0 * Math.sin(5 * a + 2) + 0.5 * Math.sin(9 * a);
const ell = (u, v, cx, cz, rx, rz) => Math.hypot((u + 0.5 - cx) / rx, (v + 0.5 - cz) / rz);
/** Desierto rojo: 0 fuera … 1 dentro (también lo usa el color del suelo). x, z en unidades del mundo. */
export const redness = (x, z) => {
  const u = x - ISLE.x0, v = z - ISLE.z0, d = Math.hypot((u - 33) / 10.5, (v - 30) / 9.5) + 0.07 * Math.sin(u * 0.8 + v * 0.5) + 0.05 * Math.sin(v * 1.1);
  return Math.min(1, Math.max(0, (1.08 - d) / 0.16));
};
const POND = { cx: 15, cz: 34, rx: 4.0, rz: 2.8 };
/** Distancia al mar en casillas (positiva = tierra adentro). */
export const inland = (x, z) => { const du = x - ISLE.cx, dv = z - ISLE.cz; return coastR(Math.atan2(dv, du)) - Math.hypot(du, dv); };

// Plantas de lo construido (bloquean el paso): esquina local y tamaño
export const FOOT = { refuge: [18, 11, 5, 3], hut: [34, 9, 3, 3], rock: [32, 26, 7, 4], pump: [29, 21, 1, 1] };
/** Eucaliptos con koala (no se talan). Casilla local. */
export const KOALA_TREES = [[16, 17], [25, 15]];
const PATHS = [[5, 24, 20, 23], [20, 23, 21, 16], [20, 23, 29, 13], [29, 13, 34, 13], [20, 23, 27, 25], [27, 25, 30, 32], [30, 32, 26, 39], [20, 23, 18, 30]];

function tileOf(u, v) {
  const x = ISLE.x0 + u + 0.5, z = ISLE.z0 + v + 0.5, d = inland(x, z);
  if (d < 0) return TILE.WATER;
  const a = Math.atan2(z - ISLE.cz, x - ISLE.cx), beach = 2.4 + 3.4 * Math.max(0, Math.cos(a + 0.85)) ** 3; // playa ancha al noreste (la de Wes)
  if (d < beach) return TILE.SAND;
  const p = ell(u, v, POND.cx, POND.cz, POND.rx, POND.rz);
  if (p < 1) return TILE.WATER;
  if (p < 1.32) return TILE.SAND;
  if (redness(x, z) > 0.5) return TILE.MEADOW;
  if (ell(u, v, 13, 14, 6.5, 6) < 1) return TILE.FOREST;
  return TILE.GRASS;
}
/** Línea de casillas (dos de ancho) de un punto a otro. */
function line([xa, za, xb, zb], f) {
  const n = Math.max(Math.abs(xb - xa), Math.abs(zb - za));
  for (let i = 0; i <= n; i++) { const x = Math.round(xa + ((xb - xa) * i) / n), z = Math.round(za + ((zb - za) * i) / n); f(x, z); f(x, z + 1); if (Math.abs(zb - za) > Math.abs(xb - xa)) f(x + 1, z); }
}

export const BLOCKED = new Set(); // casillas ocupadas por construcciones, en claves `x_z`
for (const [u, v, w, d] of Object.values(FOOT)) for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) BLOCKED.add(`${ISLE.x0 + u + i}_${ISLE.z0 + v + j}`);
for (const [u, v] of KOALA_TREES) BLOCKED.add(`${ISLE.x0 + u}_${ISLE.z0 + v}`);

const W = (u, v) => ({ x: ISLE.x0 + u, z: ISLE.z0 + v });
/** Embarcadero de la isla: primera casilla de tierra de la costa oeste. (El del Valle depende de la bahía: ver valleyDock.) */
export const ISLE_DOCK = (() => { for (let u = 1; u < 24; u++) if (tileOf(u, 24) !== TILE.WATER) return { x: ISLE.x0 + u + 0.5, z: ISLE.z0 + 24.5 }; return W(6.5, 24.5); })();

/** Rincones por descubrir de la isla. */
export const ISLE_POIS = [
  { id: 'aus_refuge', kind: 'refuge', emoji: '🦘', name: t("Refugio de Matilda"), ...W(20.5, 15.2), reward: { coins: 50 }, hint: t("Un porche de chapa, una hamaca y biberones para canguros huérfanos.") },
  { id: 'aus_hut', kind: 'hut', emoji: '🏄', name: t("Chiringuito de Wes"), ...W(35.5, 13), reward: { coins: 50 }, hint: t("Tablas de surf, una parrilla y la mejor vista del arrecife.") },
  { id: 'aus_rock', kind: 'rock', emoji: '🪨', name: t("La Roca que Cambia de Color"), ...W(33, 31.5), reward: { coins: 80 }, hint: t("Al amanecer es rosa, a mediodía naranja y al caer el sol, roja como una brasa.") },
  { id: 'aus_pond', kind: 'pond', emoji: '🪷', name: t("El billabong"), ...W(19, 32), reward: { coins: 45 }, hint: t("Una poza tranquila que se queda cuando el río se va.") },
  { id: 'aus_stars', kind: 'stars', emoji: '✨', name: t("Mirador de la Cruz del Sur"), ...W(26.5, 39), reward: { coins: 60 }, hint: t("De noche se ven las estrellas que al norte no salen nunca.") },
  { id: 'aus_sign', kind: 'sign', emoji: '🚸', name: t("La señal del canguro"), ...W(12.5, 23), reward: { coins: 30 }, hint: t("«Próximos 5 km». Alguien le ha dibujado un sombrero.") },
];
export const islePoi = (id) => ISLE_POIS.find((p) => p.id === id);

/** Terreno, recursos y rincones de la isla: determinista por semilla. Solo toca sus casillas. */
export function expandAustral(seed, tiles, nodes) {
  const r = mulberry32(hashStr('austral' + seed)), S = 48, at = (u, v) => (ISLE.z0 + v) * GRID + ISLE.x0 + u;
  for (let v = 0; v < S; v++) for (let u = 0; u < S; u++) tiles[at(u, v)] = tileOf(u, v);
  for (const p of PATHS) line(p, (u, v) => { const k = at(u, v); if (tiles[k] !== TILE.WATER && tiles[k] !== TILE.SAND) tiles[k] = TILE.PATH; });
  const clear = [...ISLE_POIS.map((p) => [p.x - ISLE.x0, p.z - ISLE.z0, 2.6]), ...KOALA_TREES.map(([u, v]) => [u + 0.5, v + 0.5, 2]), [ISLE_DOCK.x - ISLE.x0, 24.5, 3]];
  const free = [], count = { tree: 0, rock: 0, crystal: 0, flower: 0, clay: 0 };
  for (let v = 1; v < S - 1; v++) for (let u = 1; u < S - 1; u++) {
    const tl = tiles[at(u, v)], q = r(), val = r(), x = ISLE.x0 + u, z = ISLE.z0 + v;
    if (tl === TILE.WATER || tl === TILE.PATH || BLOCKED.has(`${x}_${z}`)) continue;
    if (Object.values(FOOT).some(([a, b, w, d]) => u >= a - 1 && u <= a + w && v >= b - 1 && v <= b + d + 1)) continue;
    if (clear.some(([a, b, R]) => Math.hypot(u + 0.5 - a, v + 0.5 - b) < R)) continue;
    let type = null;
    if (tl === TILE.FOREST) type = q < 0.3 ? 'tree' : q < 0.35 ? 'flower' : null;
    else if (tl === TILE.GRASS) type = q < 0.06 ? 'tree' : q < 0.12 ? 'flower' : q < 0.13 ? 'rock' : null;
    else if (tl === TILE.MEADOW) type = q < 0.055 ? 'rock' : q < 0.085 ? 'crystal' : q < 0.1 ? 'tree' : null;
    else if (tl === TILE.SAND) type = q < 0.05 ? 'clay' : null;
    if (type) { nodes.push({ key: `${type}_${x}_${z}`, type, x, z, v: val, far: true }); count[type]++; } else free.push([tl, x, z, val]);
  }
  // mínimos: ninguna semilla se queda sin ópalos, rocas o acacias
  const HOME = { crystal: TILE.MEADOW, rock: TILE.MEADOW, flower: TILE.GRASS, tree: TILE.GRASS, clay: TILE.SAND };
  for (const [type, home] of Object.entries(HOME)) {
    const list = free.filter((f) => f[0] === home);
    while (count[type] < 9 && list.length) { const [f] = list.splice(Math.floor(r() * list.length), 1); nodes.push({ key: `${type}_${f[1]}_${f[2]}`, type, x: f[1], z: f[2], v: f[3], far: true }); count[type]++; free.splice(free.indexOf(f), 1); }
  }
}

// ---------- Transbordador ----------
/** Embarcadero del Valle: orilla oeste de la bahía del sur (la misma casilla para los dos; solo mira el terreno). */
export function valleyDock(world) {
  if (!world) return null;
  const T = (x, z) => world.tiles[z * GRID + x];
  for (const z of [70, 71, 69, 72, 68]) for (let x = 27; x > 12; x--) {
    if (T(x, z) !== TILE.WATER) { if (T(x + 1, z) === TILE.WATER && T(x + 3, z) === TILE.WATER && !world.byTile.has(`${x}_${z}`)) return { x: x + 0.5, z: z + 0.5 }; break; }
  }
  return null;
}
export const dockHere = (world, x) => (onIsle(x) ? ISLE_DOCK : valleyDock(world));

// ---------- Fauna: paseos deterministas (los dos la veis en el mismo sitio) ----------
export const WILD = {
  kangaroo: { id: 'kangaroo', emoji: '🦘', name: t("Canguro"), coins: 40, facts: [t("Os mira, se rasca la barriga y sigue a lo suyo. Eso, en canguro, es un «hola»."), t("Los canguros no saben caminar hacia atrás. Como quien ya ha tomado una decisión."), t("Asoma una cabecita por la bolsa. Vuelve a esconderse. Asoma otra vez.")] },
  koala: { id: 'koala', emoji: '🐨', name: t("Koala"), coins: 40, facts: [t("Duerme veinte horas al día. Las otras cuatro, bosteza."), t("Abre un ojo, os da el visto bueno y lo cierra."), t("Huele a eucalipto y a domingo.")] },
  quokka: { id: 'quokka', emoji: '🐹', name: t("Quokka"), coins: 40, facts: [t("Sonríe. Siempre sonríe. Os habéis contagiado."), t("Se acerca a oler los zapatos. Aprobados."), t("Cabe en un abrazo, pero no hay que tocarlo: con mirarlo basta.")] },
  wombat: { id: 'wombat', emoji: '🐻', name: t("Wombat"), coins: 40, facts: [t("Es un sofá con patas. Pasa entre los dos sin pedir permiso."), t("Hace la caca en forma de cubo. No es broma, pregúntale a Matilda."), t("Se mete en su madriguera, asoma el culo y ahí se queda, tan a gusto.")] },
};
/** Cada animal: especie, centro de su paseo (local), radio y ritmo (segundos por tramo). */
export const WILD_SLOTS = [
  { sp: 'kangaroo', u: 28.5, v: 35, r: 4.2, T: 13 }, { sp: 'kangaroo', u: 36, v: 34, r: 4.4, T: 16 }, { sp: 'kangaroo', u: 40, v: 26, r: 3.4, T: 19, small: true },
  { sp: 'quokka', u: 31.5, v: 15.5, r: 2.8, T: 9 }, { sp: 'quokka', u: 38.5, v: 14.5, r: 2.2, T: 11 },
  { sp: 'wombat', u: 21.5, v: 30, r: 3.0, T: 26 },
  { sp: 'koala', tree: 0 }, { sp: 'koala', tree: 1 },
];
const okTile = (x, z) => { const u = Math.floor(x - ISLE.x0), v = Math.floor(z - ISLE.z0), tl = tileOf(u, v); return tl !== TILE.WATER && !BLOCKED.has(`${Math.floor(x)}_${Math.floor(z)}`); };
const okLine = (a, b) => { for (let i = 0; i <= 12; i++) if (!okTile(a.x + ((b.x - a.x) * i) / 12, a.z + ((b.z - a.z) * i) / 12)) return false; return true; };
const SPOTS = WILD_SLOTS.map((s, i) => {
  if (s.tree != null) return null;
  const c = W(s.u, s.v), out = [];
  for (let k = 0; k < 24 && out.length < 9; k++) { const h = mulberry32(hashStr(`wild${i}:${k}`)), a = h() * 6.283, d = s.r * (0.45 + 0.55 * h()), p = { x: c.x + Math.cos(a) * d, z: c.z + Math.sin(a) * d }; if (okLine(c, p)) out.push(p); }
  return { c, out };
});
/** Dónde está el animal i en el instante `now` (ms) → {x, z, rot, moving, k}. k = avance del salto o del paso. Escribe en `o`. */
export function wildAt(i, now, o = {}) {
  const s = WILD_SLOTS[i], S = SPOTS[i];
  if (!S) { const [u, v] = KOALA_TREES[s.tree]; o.x = ISLE.x0 + u + 0.5; o.z = ISLE.z0 + v + 0.5; o.rot = Math.PI / 4; o.moving = false; o.k = 0; o.n = Math.floor(now / 24000); return o; }
  const T = s.T * 1000, n = Math.floor(now / T), f = (now - n * T) / T;
  const pt = (k) => (k % 2 === 0 || !S.out.length ? S.c : S.out[hashStr(`w${i}:${k}`) % S.out.length]);
  const a = pt(n), b = pt(n + 1), d = Math.hypot(b.x - a.x, b.z - a.z), go = Math.min(0.6, (d / (s.sp === 'wombat' ? 0.7 : s.sp === 'quokka' ? 1.5 : 2.1)) / s.T), k = Math.min(1, f / go);
  o.x = a.x + (b.x - a.x) * k; o.z = a.z + (b.z - a.z) * k; o.moving = k < 1 && d > 0.05; o.k = k * d; o.n = n; o.rot = Math.atan2(b.x - a.x, b.z - a.z);
  return o;
}
