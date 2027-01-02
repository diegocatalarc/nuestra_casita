// Olla y fragua con gesto: reglas, sitio de la olla y encuadre. Puro (sin React ni red). Acciones en actions/fogones.js; dibujo en scene/Fogones.jsx; pantalla en ui/FogonUI.jsx.
// Datos (opcionales): `couple.knack.<uid>.<receta>` cuenta los gestos buenos de cada persona (hasta KNACK) y `crafts.<id>.forged` lo que se adelantó ese trabajo.
import { BARE } from './expedienteSite';
import { touchesDesk, touchesTown, townOf } from './townLayout';
import { ALL_RECIPES, DECOR, NODE_DEFS, TILE, WAYSTONES } from './constants';
import { idx, inBounds } from './worldGen';
import { FIXED, blocksMesa } from './mesaSite';
import { touchesSite } from './sites';
import { touchesVillageProp } from './villageProps';
import { waystoneSpot } from './travel';
import { serviceBare, touchesService } from './services';

export const KNACK = 3; // gestos buenos para sabérselo de memoria
/** Cuánto se adelanta la pieza según los golpes acertados. Con menos de dos (o sin llegar a naranja), el tiempo de siempre. */
export const FORGE_CUT = { 2: 0.25, 3: 0.35, 4: 0.5 };
export const FORGE_GOOD = 3; // golpes que cuentan para la memoria; de memoria sale lo mismo que con esos golpes
/** Tiempos (ms) y zona buena. `calm`: movimiento reducido o teclado. */
export const TUNE = {
  easy: { fill: 4200, heat: 3700, lo: 0.7, hi: 0.9, gold: 1100, ring: 1250, tol: 180 },
  calm: { fill: 6000, heat: 5600, lo: 0.6, hi: 0.93, gold: 2600, ring: 2000, tol: 380 },
};
const RING_AT = 0.7, DEAF = 350; // punto del aro en que toca golpear · ms en que no se escucha tras soltar (un rebote del dedo no cuenta)
const tune = (calm) => TUNE[calm ? 'calm' : 'easy'];

/** Lo común: mantener llena el arco, soltar en la zona lo da por bueno, soltar antes solo lo enfría, y llegar al rojo lo estropea. */
function holdStep(g, dt, full) {
  if (g.down) { g.v = Math.min(1, g.v + dt / full); if (g.v >= 1) { g.down = false; return 'over'; } } else g.v = Math.max(0, g.v - dt / full / 2);
  return null;
}
const release = (g, T) => { if (!g.down) return null; g.down = false; return g.v < T.lo ? 'early' : g.v <= T.hi ? 'good' : 'over'; };

/** Olla. phase: hold → steam → end. `wait`: ms hasta que el vapor se dora. */
export function potGame({ calm = false, wait = 1700 } = {}) {
  const g = { phase: 'hold', v: 0, down: false, t: 0, good: false, why: '', dots: 0, calm };
  const end = (good, why) => { g.phase = 'end'; g.good = good; g.why = why; g.down = false; if (good) g.dots = 2; };
  g.gold = () => g.phase === 'steam' && g.t >= wait;
  g.setCalm = () => { g.calm = true; };
  g.cancel = () => { g.down = false; }; // el dedo se pierde (llamada, cambio de ventana): ni bien ni mal, se enfría
  g.press = () => {
    if (g.phase === 'hold') g.down = true;
    else if (g.phase === 'steam' && g.t > DEAF) end(g.gold(), g.gold() ? 'good' : 'early');
  };
  g.release = () => { if (g.phase !== 'hold') return; const r = release(g, tune(g.calm)); if (r === 'over') end(false, 'over'); else if (r === 'good') { g.phase = 'steam'; g.t = 0; g.dots = 1; } };
  g.step = (dt) => {
    if (g.phase === 'hold') { if (holdStep(g, dt, tune(g.calm).fill)) end(false, 'over'); } else if (g.phase === 'steam') { g.t += dt; if (g.t > wait + tune(g.calm).gold) end(false, 'late'); }
  };
  return g;
}

/** Fragua. phase: hold → strike (cuatro aros) → end. `hits`: golpes acertados; `last`: cómo fue el último. */
export function forgeGame({ calm = false, patient = false } = {}) {
  const g = { phase: 'hold', v: 0, down: false, t: -700, good: false, why: '', dots: 0, calm, hits: 0, n: 0, done: false, last: '', patient, soft: 0 };
  const first = () => g.patient && g.n === 0; // en la lección, el primer golpe espera: el aro se cierra y se queda, y darle antes de tiempo no cuenta
  const end = (why) => { g.phase = 'end'; g.good = g.hits >= 2; g.why = why || (g.good ? 'good' : 'miss'); g.down = false; };
  const strike = (ok) => { g.done = true; g.last = ok ? 'hit' : 'miss'; if (ok) { g.hits++; g.dots = g.hits; } };
  const aim = () => tune(g.calm).ring * RING_AT;
  g.setCalm = () => { if (g.phase === 'hold') g.calm = true; };
  /** Quitar la paciencia (al saltar la lección) con el golpe esperando: el aro vuelve a empezar. */
  g.setPatient = (on) => { if (!on && first() && g.phase === 'strike' && !g.done) g.t = -700; g.patient = on; };
  g.cancel = () => { g.down = false; };
  g.press = () => { if (g.phase === 'hold') g.down = true; else if (g.phase === 'strike' && !g.done && g.t > 0) { const ok = Math.abs(g.t - aim()) <= tune(g.calm).tol; if (!ok && first()) { g.soft++; g.t = -200; } else strike(ok); } };
  g.release = () => { if (g.phase !== 'hold') return; const r = release(g, tune(g.calm)); if (r === 'over') end('over'); else if (r === 'good') { g.phase = 'strike'; g.t = -700; } };
  /** Radio del aro blanco: 1 cuando toca golpear. */
  g.ring = () => 1 + (1 - Math.max(0, g.t) / aim()) * 0.95;
  g.step = (dt) => {
    if (g.phase === 'hold') { if (holdStep(g, dt, tune(g.calm).heat)) end('over'); return; }
    if (g.phase !== 'strike') return;
    const T = tune(g.calm); g.t += dt;
    if (!g.done && first()) g.t = Math.min(g.t, aim());
    if (!g.done && g.t > aim() + T.tol) strike(false);
    if (g.t >= T.ring && g.done) { g.n++; if (g.n >= 4) end(); else { g.t = 0; g.done = false; g.last = ''; } }
  };
  return g;
}
export const zoneOf = (calm) => { const { lo, hi } = tune(calm); return { lo, hi }; };

// ---------- Memoria ----------
export const knack = (couple, uid, id) => Math.min(KNACK, couple?.knack?.[uid]?.[id] || 0);
export const knows = (couple, uid, id) => knack(couple, uid, id) >= KNACK;
/** Apunta un gesto bueno (nada si ya se lo sabe). */
export const learnData = (couple, uid, id) => (knows(couple, uid, id) ? {} : { [`knack.${uid}.${id}`]: knack(couple, uid, id) + 1 });

// ---------- Fragua ----------
export const isForge = (j) => ALL_RECIPES[j?.recipe]?.station === 'forge';
/** Trabajos de la fragua que todavía se pueden adelantar. */
export const forgeJobs = (crafts, now) => Object.entries(crafts || {}).filter(([, j]) => j.state === 'work' && isForge(j) && !j.forged && j.end > now).map(([id, j]) => ({ ...j, id })).sort((a, b) => a.end - b.end);
/** Qué escribir al terminar el gesto, con el trabajo tal como está en el servidor. `memory`: sin gesto, si se lo sabe. */
export function forgePlan(couple, j, { uid, id, hits = 0, memory = false, now }) {
  if (!j || j.state !== 'work' || now >= j.end) return 'late';
  if (!isForge(j)) return 'no';
  if (j.forged) return 'twice';
  if (memory && !knows(couple, uid, j.recipe)) return 'no';
  const cut = FORGE_CUT[memory ? FORGE_GOOD : Math.min(4, hits)];
  if (!cut) return 'no';
  const learn = !memory && hits >= FORGE_GOOD ? learnData(couple, uid, j.recipe) : {};
  const left = Math.max((j.end - now) * (1 - cut), j.tower ? Math.min(5000, j.end - now) : 0); // con la torre, nunca menos de 5 s
  return [{ op: 'set', col: 'crafts', id, data: { forged: cut, end: now + left } }, ...(Object.keys(learn).length ? [{ op: 'patch', data: learn }] : [])];
}

// ---------- Sitio de la olla ----------
export const POT_S = 0.8; // tamaño en el jardín
/** Huella dibujada (el fuego, la mesita y el tocón) desde el centro de la olla. */
const BOX = { x0: -1.82 * POT_S, x1: 1.71 * POT_S, z0: -0.96 * POT_S, z1: 0.96 * POT_S };
/** Lados de la Cocina por orden de preferencia: delante a la izquierda, a la derecha, a la izquierda, delante a la derecha, delante y detrás. */
const SIDES = (b) => [[b.x + 0.3, b.z + b.d + 1.5], [b.x + b.w + 2, b.z + 2], [b.x - 1.9, b.z + 2], [b.x + b.w + 1.6, b.z + b.d + 1.5], [b.x + b.w / 2, b.z + b.d + 2.6], [b.x + b.w + 2, b.z + 0.4], [b.x - 1.9, b.z + 0.4], [b.x + b.w / 2, b.z - 1.4]];
const LAND = [TILE.GRASS, TILE.MEADOW, TILE.FOREST];

function potFits(st, x, z) {
  const { world } = st, x0 = x + BOX.x0, x1 = x + BOX.x1, z0 = z + BOX.z0, z1 = z + BOX.z1, w = x1 - x0, d = z1 - z0;
  const hit = (a0, b0, a1, b1, m = 0.05) => x0 < a1 - m && x1 > a0 + m && z0 < b1 - m && z1 > b0 + m;
  for (let j = Math.floor(z0); j <= Math.floor(z1); j++) for (let i = Math.floor(x0); i <= Math.floor(x1); i++) {
    if (!inBounds(i, j, 2) || !LAND.includes(world.tiles[idx(i, j)])) return false;
    const k = `${i}_${j}`, n = world.byTile.get(k), c = st.crops?.[k];
    if (st.soil?.[k] || (c && !c.harvested)) return false;
    if (n) { const m = NODE_DEFS[n.type].blocks ? 0 : 0.2; if (hit(i + m, j + m, i + 1 - m, j + 1 - m)) return false; }
  }
  if (Object.values(st.buildings || {}).some((b) => hit(b.x, b.z, b.x + b.w, b.z + b.d))) return false;
  if (Object.values(st.decor || {}).some((o) => { const D = DECOR[o.type]; if (!D) return false; const q = (o.rot || 0) % 2 ? [D.d, D.w] : [D.w, D.d]; return hit(o.x - q[0] / 2, o.z - q[1] / 2, o.x + q[0] / 2, o.z + q[1] / 2); })) return false;
  if (blocksMesa(st.couple, x0, z0, w, d) || touchesSite(st, x0, z0, w, d) || touchesVillageProp(x0, z0, w, d) || touchesService(x0, z0, w, d, st) || touchesTown(x0, z0, w, d, st) || touchesDesk(x0, z0, w, d, st)) return false;
  const h = waystoneSpot(world, WAYSTONES[0]);
  return ![...FIXED, ...(h ? [[h.x, h.z]] : [])].some(([a, b]) => a > x0 - 0.4 && a < x1 + 0.4 && b > z0 - 0.4 && b < z1 + 0.4);
}
let seen = [], spot = null;
/** Dónde se dibuja la olla: {x, z} o null si no hay lado libre. Sale solo de la partida (igual para todas las personas) y no reserva nada. */
export function potSpot(st) {
  const key = [st.world, st.buildings, st.decor, st.crops, st.soil, st.couple?.mesa, st.couple?.sites];
  if (key.every((v, i) => v === seen[i]) && seen.length) return spot;
  seen = key; let next = null;
  if (st.world && st.couple && ['buildings', 'decor', 'crops', 'soil'].every((k) => st.loaded?.[k])) {
    const list = Object.entries(st.buildings).filter(([, b]) => b.type === 'kitchen').sort(([a, p], [b, q]) => (p.builtAt || 0) - (q.builtAt || 0) || (a < b ? -1 : 1));
    for (const [, b] of list) { const s = SIDES(b).find(([x, z]) => potFits(st, x, z)); if (s) { next = { x: s[0], z: s[1] }; break; } }
  }
  if (next?.x !== spot?.x || next?.z !== spot?.z) spot = next; // el mismo objeto mientras no se mueva
  return spot;
}

// ---------- Suelo sin hierba debajo ----------
export const FORGE_S = 0.5, FORGE_DX = 0.105; // el modelo (3,84 × 1,85) a la huella de la fragua de siempre, centrado
/** Rectángulos [x0, z0, x1, z1] de la olla, las fraguas, la mesa del Ayuntamiento y los servicios del pueblo: ahí no se dibujan hierba ni flores. */
export function bareKey(st) {
  const town = townOf(st), [dx, dz] = town.off('hall'), out = [[BARE[0] + dx, BARE[1] + dz, BARE[2] + dx, BARE[3] + dz]], p = potSpot(st);
  if (p) out.push([p.x + BOX.x0, p.z + BOX.z0, p.x + BOX.x1, p.z + BOX.z1]);
  for (const o of Object.values(st.decor || {})) if (o.type === 'st_forge') { const D = DECOR.st_forge, q = (o.rot || 0) % 2 ? [D.d, D.w] : [D.w, D.d]; out.push([o.x - q[0] / 2, o.z - q[1] / 2, o.x + q[0] / 2, o.z + q[1] / 2]); }
  out.push(...serviceBare(st.couple, town));
  return out.map((r) => r.map((v) => v.toFixed(2)).join()).sort().join(';');
}
export const bareList = (key) => (key ? key.split(';').map((r) => r.split(',').map(Number)) : []);
export const isBare = (list, x, z, m = 0.15) => list.some(([a, b, c, d]) => x > a - m && x < c + m && z > b - m && z < d + m);

// ---------- Encuadre (como mesaView.js: cámara ortográfica quieta, todo sale del tamaño de la pantalla) ----------
export const PITCH = 0.97, DIST = 2.2;
const C = Math.cos(PITCH), S = Math.sin(PITCH);
/** f.u: píxeles por unidad del modelo; (fx, fy, fz) cae en (cx, cy). `side`: en pantallas estrechas la fragua enseña primero el fuelle y luego el yunque.
 * `lesson`: deja sitio a la tarjeta de quien enseña, arriba (pantalla de pie) o a la izquierda (móvil tumbado); lo demás se encoge o se aparta, no se tapa. */
export function fogonFrame(kind, w, h, side = 0, lesson = false) {
  const narrow = w / h < 0.9, top = lesson && narrow ? (w < 620 ? 168 : 200) : 0, low = w < 900, left = lesson && !narrow ? (low ? Math.min(270, w * 0.33) : Math.min(290, w * 0.27) + 24) : 0;
  const room = h - top - (h < 520 ? 96 : 170);
  const wide = kind === 'olla' ? 1.9 : narrow ? 1.9 : 3.05, u = Math.min((w - left) / wide, room / (kind === 'olla' ? 1.95 : 1.95));
  const f = { w, h, u, cx: left && !low && kind === 'olla' ? Math.max(w / 2, left + 0.98 * u) : left + (w - left) / 2, cy: top + (h - top) / 2 - (h < 520 ? 22 : 34), narrow, top, left, low };
  return kind === 'olla' ? { ...f, fx: 0, fy: 0.78, fz: 0 } : { ...f, fx: narrow ? (side ? 0.45 : -0.75) : -0.12, fy: 0.62, fz: -0.1 };
}
export const project = (f, [x, y, z]) => [f.cx + (x - f.fx) * f.u, f.cy - ((y - f.fy) * C - (z - f.fz) * S) * f.u];
/** Punto (local, en unidades del modelo) que debe quedar en el centro de la pantalla. */
export const focusOf = (f) => { const a = (f.w / 2 - f.cx) / f.u, b = (f.cy - f.h / 2) / f.u; return [f.fx + a, f.fy + b * C, f.fz - b * S]; };
