// Los rincones secretos de la Costa, el Lago, el Bosque Hondo y el Pico. Lógica pura: no toca generateWorld ni las semillas.
// `placeSites(world)` elige su sitio solo con el terreno base de SU zona: sale igual en los dos dispositivos y no cambia al comprar otra zona
// ni al construir. `openWorld` = generateWorld + sitios, sin los árboles, piedras y plantas que tendrían encima.
// Si alguien ya tenía algo ahí, manda lo suyo: `activeSites` deja ese sitio fuera (ni se dibuja ni cierra el paso) hasta que quede libre.
import { DECOR, MAP, NODE_DEFS, TILE, WAYSTONES, ZONES } from './constants';
import { generateWorld, idx } from './worldGen';
import { waystoneSpot } from './travel';
import { TOWN_CLEAR } from './townLayout';
import { t } from '../i18n';

const { GRASS, MEADOW, SAND, FOREST, PATH, WATER } = TILE;
const GREEN = [GRASS, MEADOW], BEACH = [SAND, GRASS, MEADOW], WOODS = [GRASS, MEADOW, FOREST];
const NEW = ['deepwood', 'peak']; // donde se abre paso entre los árboles
/**
 * at: ancla (se busca lo más cerca posible) · size: casillas que cierra · on: suelos que admite · rot: giro del modelo.
 * sand: mínimo de casillas de arena · sea: [distancia, mínimo de casillas de agua a esa distancia] · view: sin árboles delante de la cámara.
 * open: en zona arbolada; despeja además esas casillas hacia la cámara, y admite el borde de la zona o del agua en lo que despeja.
 * shore: el agua tiene que estar a un lado concreto (pier: pasarela; swans: nido). see: a cuántas casillas del centro se descubre.
 */
export const SITES = [
  { id: 'pozas', zone: 'coast', emoji: '🦀', name: t("Las pozas de marea"), at: [105, 9], size: [4, 3], on: [SAND], sea: [1, 2], rot: 0.12, see: 4 },
  { id: 'salinas', zone: 'coast', emoji: '🧂', name: t("Las salinas viejas"), at: [103, 17], size: [4, 4], on: BEACH, sand: 11, sea: [3, 2], rot: 0, see: 4.2 },
  { id: 'botellas', zone: 'coast', emoji: '🍾', name: t("Cala de las botellas"), at: [104, 44], size: [4, 3], on: BEACH, sand: 10, sea: [2, 2], rot: 0.15, see: 4 },
  { id: 'cartero', zone: 'coast', emoji: '📮', name: t("La caseta del cartero"), at: [88, 12], size: [3, 3], on: GREEN, rot: 0.3, see: 4 },
  { id: 'cometas', zone: 'coast', emoji: '🪁', name: t("Loma de las Cometas"), at: [90, 36], size: [3, 3], pad: 2, on: GREEN, rot: 0.5, see: 4.5 },
  { id: 'barquero', zone: 'lake', emoji: '🛶', name: t("El embarcadero del barquero"), at: [25, 92], shore: 'pier', see: 3.6 },
  { id: 'cisnes', zone: 'lake', emoji: '🦢', name: t("La orilla de los cisnes"), at: [40, 104], shore: 'swans', see: 3.8 },
  { id: 'koi', zone: 'lake', emoji: '🎏', name: t("La hoya del koi"), at: [26, 113], size: [3, 3], on: BEACH, edge: 6, view: true, rot: 0.3, see: 4 },
  { id: 'lluvia', zone: 'lake', emoji: '☔', name: t("Garita de la lluvia"), at: [11, 88], size: [3, 2], on: GREEN, rot: 0.25, see: 3.8 },
  { id: 'merendero', zone: 'lake', emoji: '🧺', name: t("El merendero de los domingos"), at: [43, 88], size: [3, 3], on: GREEN, rot: 0.1, see: 4 },
  { id: 'tronco', zone: 'deepwood', emoji: '🪵', name: t("El tronco del trueque"), at: [87, 60], size: [4, 2], on: WOODS, open: 2, rot: 0.1, see: 4 },
  { id: 'bebedero', zone: 'deepwood', emoji: '🦌', name: t("El bebedero"), at: [102, 71], size: [4, 3], on: WOODS, open: 2, rot: 0, see: 4 },
  { id: 'vivero', zone: 'deepwood', emoji: '🌿', name: t("El vivero perdido"), at: [87, 74], size: [3, 4], on: WOODS, open: 2, rot: 0.1, see: 4 },
  { id: 'niebla', zone: 'deepwood', emoji: '🌫️', name: t("Garita de la niebla"), at: [113, 71], size: [3, 3], on: WOODS, open: 2, rot: 0.25, see: 4 },
  { id: 'cantera', zone: 'peak', emoji: '⛏️', name: t("La cantera azul"), at: [59, 94], size: [4, 4], on: WOODS, open: 2, rot: 0, see: 4 },
  { id: 'refugio', zone: 'peak', emoji: '🛖', name: t("El refugio de Anselmo"), at: [75, 101], size: [4, 3], on: WOODS, open: 2, rot: 0.1, see: 4 },
  { id: 'munecos', zone: 'peak', emoji: '⛄', name: t("El corro de los muñecos"), at: [59, 112], size: [4, 4], on: WOODS, open: 2, rot: 0, see: 4.5 },
  { id: 'pasadizo', zone: 'peak', emoji: '🔦', name: t("El pasadizo del minero"), at: [88, 112], size: [3, 3], on: WOODS, open: 2, rot: 0.15, see: 4 },
  { id: 'puerta', zone: 'peak', emoji: '🚪', name: t("La puerta del invierno"), at: [95, 87], size: [3, 2], on: WOODS, open: 2, rot: 0.35, see: 4 },
  { id: 'nieve', zone: 'peak', emoji: '❄️', name: t("Garita de la nieve"), at: [112, 94], size: [3, 3], on: WOODS, open: 2, rot: 0.3, see: 4 },
];
export const SITE = Object.fromEntries(SITES.map((s) => [s.id, s]));
const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]]; // hacia dónde queda el agua
const K = (x, z) => `${x}_${z}`, xz = (k) => k.split('_').map(Number);

/** Casillas de un muelle con el agua hacia `d`, desde la de tierra donde empieza: [a lo ancho, hacia el agua]. */
const PIER = {
  land: [[0, 0], [-1, 0], [-1, 1], [0, -1]], block: [[-1, 1]], deck: [[0, 1], [0, 2], [0, 3], [0, 4]],
  water: [[0, 2], ...[3, 4].flatMap((j) => [-1, 0, 1, 2, 3].map((i) => [i, j])), ...[-1, 0, 1, 2].map((i) => [i, 5])],
  boat: [3, 4, 5].flatMap((j) => [1, 2].map((i) => [i, j])),
};
const NEST = { land: [0, -1].flatMap((j) => [-1, 0, 1].map((i) => [i, j])), water: [1, 2, 3].flatMap((j) => [-1, 0, 1].map((i) => [i, j])) };

/** Terreno de una zona, con lo que hace falta para probar huecos. */
function survey(world, zone) {
  const [x0, z0, x1, z1] = ZONES[zone].rect, doors = Object.values(ZONES).map((z) => z.door || z.gate).filter(Boolean);
  const nodes = new Map(world.nodes.filter((n) => n.x >= x0 && n.x < x1 && n.z >= z0 && n.z < z1).map((n) => [K(n.x, n.z), n]));
  const inZone = (x, z, m = 0) => x >= x0 + m && z >= z0 + m && x < x1 - m && z < z1 - m;
  const door = (x, z) => doors.some((d) => x >= d[0] - 2 && x < d[2] + 2 && z >= d[1] - 2 && z < d[3] + 2);
  const at = (x, z) => (inZone(x, z) ? world.tiles[idx(x, z)] : TILE.VOID);
  const post = waystoneSpot(world, WAYSTONES.find((w) => w.id === zone));
  return { rect: ZONES[zone].rect, nodes, inZone, door, at, post, pois: world.pois.filter((p) => inZone(p.x, p.z)) };
}
const cell = (k) => { const [x, z] = xz(k); return z * MAP + x; };
const STEP = [MAP, 1, -MAP, -1]; // DIRS en casillas numeradas
/** Suelo de la zona en casillas numeradas: 0 no se pisa · 1 libre · 2 con un árbol o una piedra que cierra el paso. */
function floor(v, sites) {
  if (!v.floor) {
    const [x0, z0, x1, z1] = v.rect, g = new Uint8Array(MAP * MAP);
    for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) { const tl = v.at(x, z); g[z * MAP + x] = tl === WATER || tl === TILE.VOID ? 0 : 1; }
    for (const n of v.nodes.values()) if (NODE_DEFS[n.type].blocks) { const i = n.z * MAP + n.x; if (g[i]) g[i] = 2; }
    v.floor = g;
  }
  const g = v.floor.slice();
  for (const s of sites) for (const k of s.clear) { const i = cell(k); if (g[i] === 2) g[i] = 1; }
  for (const s of sites) for (const k of s.block) g[cell(k)] = 0;
  return g;
}
/** Casillas a las que se llega andando desde el poste de viaje, sin talar nada y sin salir de la zona (1 = se llega). */
function walkable(v, sites) {
  const g = floor(v, sites), seen = new Uint8Array(MAP * MAP), q = [];
  if (v.post) { const i = Math.floor(v.post.z) * MAP + Math.floor(v.post.x); seen[i] = 1; q.push(i); }
  for (let i = 0; i < q.length; i++) for (const d of STEP) { const k = q[i] + d; if (!seen[k] && g[k] === 1) { seen[k] = 1; q.push(k); } }
  return seen;
}
/** Senda más corta desde lo que ya se pisa hasta `goal(x, z)`, talando lo menos posible. Devuelve las casillas con árbol o piedra que hay que abrir. */
function trail(v, sites, seen, goal) {
  const g = floor(v, sites), D = new Map(), from = new Map(), B = [];
  const put = (d, k) => (B[d] ||= []).push(k);
  seen.forEach((on, k) => { if (on) { D.set(k, 0); put(0, k); } });
  for (let i = 0; i < B.length; i++) for (let j = 0; j < (B[i]?.length || 0); j++) {
    const k = B[i][j]; if (D.get(k) !== i) continue;
    if (goal(k % MAP, Math.floor(k / MAP))) { const out = []; for (let q = k; q !== undefined; q = from.get(q)) if (g[q] === 2) out.push(K(q % MAP, Math.floor(q / MAP))); return out; }
    for (const e of STEP) { const q = k + e; if (!g[q]) continue; const d = i + 1 + (g[q] === 2 ? 40 : 0); if (d < (D.get(q) ?? 1e9)) { D.set(q, d); from.set(q, k); put(d, q); } }
  }
  return [];
}
/** Lugares del Bosque Hondo y del Pico que en algunas partidas quedaban encerrados entre árboles. */
const TRAILS = ['mushring', 'summit'];
/**
 * Paso entre árboles: las casillas (de una a tres) que hay que abrir para llegar al Corro de setas o a la Cima. Vacío si ya se llegaba.
 * Solo cuenta el terreno de su propia zona: si contara la de al lado, al comprarla volverían a salir árboles donde quizá ya hay algo.
 * Mira el terreno sin nada talado: así sale igual para todas las personas, y un árbol talado que rebrota nunca vuelve a cerrar la senda.
 */
export function openTrails(world, zone, v = survey(world, zone)) {
  const cut = [];
  for (const p of v.pois.filter((q) => TRAILS.includes(q.id))) {
    const near = (x, z) => Math.hypot(x + 0.5 - p.x, z + 0.5 - p.z) <= 2.2, mock = [{ block: [], clear: cut }], seen = walkable(v, mock);
    if (!seen.some((on, k) => on && near(k % MAP, Math.floor(k / MAP)))) cut.push(...trail(v, mock, seen, near));
  }
  return cut;
}
const around = (tiles, m) => { const o = new Set(); for (const k of tiles) { const [x, z] = xz(k); for (let b = -m; b <= m; b++) for (let a = -m; a <= m; a++) o.add(K(x + a, z + b)); } return o; };

/** Un sitio con el agua a un lado: `d` es DIRS[i]; (x, z), la casilla de tierra que toca la orilla. */
function shoreSite(def, x, z, i) {
  const [dx, dz] = DIRS[i], pier = def.shore === 'pier', P = pier ? PIER : NEST;
  // a lo ancho: la X del modelo, que con el agua hacia +z apunta a +x
  const T = ([a, b]) => K(x + b * dx + a * dz, z + b * dz - a * dx), map = (l) => (l || []).map(T);
  const land = map(P.land), water = map(P.water), block = pier ? map(P.block) : land, deck = map(P.deck), boat = map(P.boat);
  const k = pier ? 0.5 : 0; // el origen del muelle está en el borde de su primera casilla; el del nido, entre las dos filas de tierra
  const cx = x + 0.5 + dx * (pier ? k : -0.5), cz = z + 0.5 + dz * (pier ? k : -0.5);
  const rot = pier ? Math.atan2(dx, dz) : [Math.PI / 2, Math.PI, -Math.PI / 2, 0][i]; // el nido mira al agua por su -X
  const clear = [...around([...land, ...deck], 1)];
  return { id: def.id, zone: def.zone, x: cx, z: cz, rot, dir: i, block, deck, boat, clear, land, water, front: pier ? [x, z] : null };
}
function rectSite(def, x, z) {
  const [w, d] = def.size, block = []; for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) block.push(K(x + a, z + b));
  return { id: def.id, zone: def.zone, x: x + w / 2, z: z + d / 2, rot: def.rot || 0, block, deck: [], boat: [], clear: [...new Set([...around(block, def.pad || 1), ...(def.open ? block.flatMap((k) => { const [a, b] = xz(k); return Array.from({ length: def.open + 1 }, (_, i) => K(a + 1 + i, b + 1 + i)); }) : [])])], land: block, water: [], front: null };
}

/** ¿Cumple el terreno lo que pide este sitio? (sin mirar si se llega) */
export function siteFits(world, s, v = survey(world, s.zone), others = []) {
  const def = SITE[s.id], T = (k) => v.at(...xz(k)), on = def.on || BEACH;
  if (!s.land.every((k) => on.includes(T(k)) && v.inZone(...xz(k), 3)) || !s.water.every((k) => T(k) === WATER)) return false;
  if (def.shore && ![...s.land].some((k) => T(k) === SAND)) return false;
  const E = def.edge || 3; if ([...s.land, ...s.water].some((k) => { const [x, z] = xz(k); return x < E || z < E || x >= MAP - E || z >= MAP - E; })) return false;
  if (def.sand && s.land.filter((k) => T(k) === SAND).length < def.sand) return false;
  if (def.sea) { let n = 0; for (const k of around(s.land, def.sea[0])) if (T(k) === WATER) n++; if (n < def.sea[1]) return false; }
  if (s.clear.some((k) => v.door(...xz(k)) || T(k) === TILE.VOID && !def.open)) return false;
  if (!def.sea && !def.shore && !def.open && s.clear.some((k) => T(k) === WATER)) return false;
  const all = [...s.land, ...s.deck, ...s.water].map(xz), far = (px, pz, r) => all.every(([x, z]) => Math.max(Math.abs(x + 0.5 - px), Math.abs(z + 0.5 - pz)) >= r);
  if (v.post && !far(v.post.x, v.post.z, 3)) return false;
  if (!v.pois.every((p) => far(p.x, p.z, 4.5))) return false;
  const mine = new Set(s.clear); if (others.some((o) => o.clear.some((k) => mine.has(k)) || o.water.some((k) => mine.has(k)) || s.water.some((k) => o.clear.includes(k)))) return false;
  return !def.view || !hiders(v, s);
}
/** Árboles entre el sitio y la cámara (que mira desde +x, +z). */
function hiders(v, s) {
  const clear = new Set(s.clear), x = Math.floor(s.x), z = Math.floor(s.z); let n = 0;
  for (let k = 1; k <= 4; k++) for (let a = -1; a <= 1; a++) { const q = K(x + k + Math.max(0, a), z + k + Math.max(0, -a)); if (v.nodes.get(q)?.type === 'tree' && !clear.has(q)) n++; }
  return n;
}
/** Casilla por la que se entra: de las que tocan el sitio y son accesibles, la de delante. */
function entry(s, seen) {
  if (s.front) return seen[cell(K(...s.front))] ? s.front : null;
  let best = null, top = -Infinity;
  for (const k of s.block) { const [x, z] = xz(k); for (const [a, b] of DIRS) { const v = (x + a + 0.5 - s.x) + (z + b + 0.5 - s.z) * 1.5; if (seen[(z + b) * MAP + x + a] && v > top) { top = v; best = [x + a, z + b]; } } }
  return best;
}

/** Los sitios de las zonas abiertas de este mundo (y en `trails`, las casillas del paso entre árboles). Uno sin hueco posible no sale (en 200 semillas no ha pasado: tools/sitios.mjs). */
export function placeSites(world, trails = []) {
  const out = [];
  for (const zone of [...new Set(SITES.map((s) => s.zone))]) {
    const [x0, z0, x1, z1] = ZONES[zone].rect;
    if (world.tiles[idx(x0 + 1, z0 + 1)] === TILE.VOID) continue;
    const v = survey(world, zone), done = [];
    if (NEW.includes(zone)) { const cut = openTrails(world, zone, v); for (const k of cut) v.nodes.delete(k); if (cut.length) v.floor = null; trails.push(...cut); }
    for (const def of SITES.filter((s) => s.zone === zone)) {
      const list = [];
      for (let z = z0 + 2; z < z1 - 2; z++) for (let x = x0 + 2; x < x1 - 2; x++) {
        const mid = def.size ? [def.size[0] >> 1, def.size[1] >> 1] : [0, 0], near = (x + mid[0] - def.at[0]) ** 2 + (z + mid[1] - def.at[1]) ** 2;
        // un árbol delante, hacia la cámara, cuenta como estar más lejos
        let trees = 0; if (near < 200) for (let k = 2; k <= 4; k++) for (let a = -1; a <= 1; a++) if (v.nodes.get(K(x + mid[0] + k + Math.max(0, a), z + mid[1] + k + Math.max(0, -a)))?.type === 'tree') trees += 5;
        for (let i = 0; i < (def.shore ? 4 : 1); i++) {
          // mejor de cara a la cámara: el muelle hacia abajo; el nido, con el agua detrás
          const turn = def.shore === 'pier' ? [0, 0, 100, 100][i] : def.shore ? [100, 100, 9, 0][i] : 0;
          list.push([near + turn + trees, x, z, i]);
        }
      }
      list.sort((a, b) => a[0] - b[0] || a[2] - b[2] || a[1] - b[1] || a[3] - b[3]);
      const before = walkable(v, done);
      for (const [, x, z, i] of list) {
        const s = def.shore ? shoreSite(def, x, z, i) : rectSite(def, x, z);
        if (!siteFits(world, s, v, done)) continue;
        const now = [...done, s], seen = walkable(v, now), shut = new Set(s.block.map(cell));
        if (!now.every((o) => entry(o, seen)) || before.some((on, k) => on && !seen[k] && !shut.has(k))) continue; // se llega, y no deja nada encerrado
        done.push(s); break;
      }
    }
    const seen = walkable(v, done);
    for (const s of done) out.push({ ...s, front: entry(s, seen) });
  }
  return out;
}

/** El mundo de la partida: el de siempre más los sitios, y con los solares del pueblo despejados. Lo que se quita solo deja de estar; sus claves no se reutilizan. */
export function openWorld(seed, zones) {
  const w = generateWorld(seed, zones), trails = [], sites = placeSites(w, trails);
  const cleared = new Set([...sites.flatMap((s) => s.clear), ...trails]), out = (k) => cleared.has(k) || TOWN_CLEAR.has(k), nodes = w.nodes.filter((n) => !out(K(n.x, n.z)));
  return { ...w, sites, cleared, nodes, tufts: w.tufts.filter((q) => !out(K(Math.floor(q.x), Math.floor(q.z)))), byTile: new Map(nodes.map((n) => [K(n.x, n.z), n])), byKey: new Map(nodes.map((n) => [n.key, n])) };
}
/** ¿Se ha despejado esta casilla para un sitio? */
export const siteCleared = (world, x, z) => !!world?.cleared?.has(K(Math.floor(x), Math.floor(z)));

/** ¿Hay algo de alguien encima? Edificio, objeto, tierra arada, planta o regalo escondido. */
export function siteTaken(s, st) {
  const tiles = [...s.block, ...s.deck], T = tiles.map(xz), hit = (x0, z0, x1, z1) => T.some(([x, z]) => x < x1 && x + 1 > x0 && z < z1 && z + 1 > z0);
  if (tiles.some((k) => st.soil?.[k] || (st.crops?.[k] && !st.crops[k].harvested))) return true;
  if (Object.values(st.buildings || {}).some((b) => hit(b.x, b.z, b.x + b.w, b.z + b.d))) return true;
  // en las tablas del muelle sí se puede esconder un regalo
  if (Object.values(st.gifts || {}).some((g) => !g.foundBy && s.block.includes(K(Math.floor(g.x), Math.floor(g.z))))) return true;
  return Object.values(st.decor || {}).some((o) => { const q = DECOR[o.type]; if (!q) return false; const [w, d] = (o.rot || 0) % 2 ? [q.d, q.w] : [q.w, q.d]; return hit(o.x - w / 2 + 0.05, o.z - d / 2 + 0.05, o.x + w / 2 - 0.05, o.z + d / 2 - 0.05); });
}
const NONE = [], DEPS = ['world', 'buildings', 'decor', 'soil', 'crops', 'gifts'];
let last = null;
/** Sitios que se ven ahora. Sale de la partida compartida: lo mismo en los dos dispositivos. Misma lista (===) mientras no cambie. */
export function activeSites(st) {
  if (!st.world?.sites?.length) return NONE;
  if (last && DEPS.every((k) => last.st[k] === st[k])) return last.list;
  const list = st.world.sites.filter((s) => !siteTaken(s, st)), dep = Object.fromEntries(DEPS.map((k) => [k, st[k]]));
  last = { st: dep, list: last && last.list.length === list.length && last.list.every((s, i) => s === list[i]) ? last.list : list };
  return last.list;
}
/** ¿Toca un sitio este rectángulo (en casillas o con decimales)? */
export const touchesSite = (st, x, z, w = 1, d = 1) => activeSites(st).some((s) => [...s.block, ...s.deck].some((k) => { const [a, b] = xz(k); return a < x + w && a + 1 > x && b < z + d && b + 1 > z; }));
/** Punto del modelo (en sus ejes) → mundo. */
export const sitePoint = (s, x, z) => ({ x: s.x + x * Math.cos(s.rot) + z * Math.sin(s.rot), z: s.z - x * Math.sin(s.rot) + z * Math.cos(s.rot) });
/** Altura de las tablas del muelle, con una rampa corta donde se sube; 0 fuera. */
export const DECK_Y = 0.175;
export function deckY(s, x, z) {
  const c = Math.cos(s.rot), n = Math.sin(s.rot), a = (x - s.x) * c - (z - s.z) * n, b = (x - s.x) * n + (z - s.z) * c;
  return Math.abs(a) > 0.62 || b < -0.95 || b > 4.3 ? 0 : DECK_Y * Math.min(1, (b + 0.95) / 0.25);
}
/** Quien estuviera de pie donde ahora hay un sitio sale a su entrada. null si no hace falta. */
export function stepOut(list, x, z) {
  const k = K(Math.floor(x), Math.floor(z)), s = list.find((q) => q.block.includes(k));
  return s ? { x: s.front[0] + 0.5, z: s.front[1] + 0.5 } : null;
}
/** Luces de noche, en los ejes de cada modelo. */
const LIGHTS = { cartero: [1.2, 1.1, 1.05, 0.9], lluvia: [0, 1, 1.1, 0.6], barquero: [0.82, 1.4, 3.86, 0.9], merendero: [0, 1.7, 0, 1.2], koi: [-0.98, 0.75, -0.98, 0.7],
  tronco: [0.09, 1.3, 0.9, 0.7], vivero: [0, 3.6, 0, 0.45, '#ffc4dc'], niebla: [0.1, 3.4, 1.4, 0.45], refugio: [0.6, 1, 2.1, 0.45], pasadizo: [0.67, 1.3, 1.1, 0.45], puerta: [0, 1.4, 1, 0.3, '#cfeaff'], nieve: [0, 1.2, 1.7, 0.35], cantera: [0, 1.4, 0.8, 0.3, '#9fd4ff'] };
export const siteLights = (list) => list.filter((s) => LIGHTS[s.id]).map((s) => { const [x, y, z, base, c = '#ffcf8a'] = LIGHTS[s.id]; return { ...sitePoint(s, x, z), y, c, base, dayMul: 0 }; });
