// Los tres servicios del pueblo: escuela (Celia), molino (Tomás) y torre (Íñigo). Puro (sin React ni red): qué piden, qué dan, los tres gestos, el sitio y el encuadre.
// Acciones en actions/services.js; dibujo en scene/Services.jsx; pantalla en ui/ServiceUI.jsx; modelos en tools/blender/servicios.py.
// Datos (opcionales): `couple.services.school` = { week, day, crops, n } · `.mill` = { day, n } · `.tower` = { week, left, first } y `knack.<uid>.{school,mill,tower}`, como la olla.
import { ANIMALS, CROPS, PRICES } from './constants';
import { animalStats, dayUTC, msToNextDay, weekIdx } from './logic';
import { premiumCount } from './garden';
import { PITCH, knows, learnData } from './fogones';
import { hashStr, mulberry32 } from './rng';
import { projectDone } from './story/projects';
import { SPOT } from './serviceSites';
import { TOWN_NOW, spotsOf, townOf } from './townLayout';
import { t } from '../i18n';

export * from './serviceSites';
export const SERVICE_IDS = ['school', 'mill', 'tower'];
export const SCHOOL = { crops: 3, compost: 6, extra: 1 };
export const MILL = { min: 3, max: 8, bond: 1 };
export const TOWER = { jobs: 5, half: 1 / 2, third: 1 / 3, min: 5, cost: { larch: 2, slate: 2, crystal: 3 } };
/** Obra que abre cada uno y quién lo atiende. */
export const SERVICES = {
  school: { project: 'school_garden', npc: 'celia', emoji: '🍎' },
  mill: { project: 'store', npc: 'tomas', emoji: '🌾' },
  tower: { project: 'clock', npc: 'inigo', emoji: '🕰️' },
};

// ---------- Sitio (las medidas, en serviceSites.js) ----------
export const serviceOpen = (couple, id) => projectDone(couple, SERVICES[id].project);
export const openServices = (couple) => SERVICE_IDS.filter((id) => serviceOpen(couple, id));
/** Como texto, para usarlo de selector: qué servicios hay en pie. */
export const serviceKey = (st) => (st.couple ? openServices(st.couple).join() : '');
/** Lo que se suma a las medidas de un servicio: va con su edificio. */
export const serviceOff = (id, town = TOWN_NOW) => town.off(SPOT[id].group);
/** `go`, `host` y `at` de un servicio en esta partida. */
export function serviceSpot(id, town = TOWN_NOW) {
  const q = SPOT[id], [dx, dz] = serviceOff(id, town), to = ([x, z, ...r]) => [x + dx, z + dz, ...r];
  return { ...q, at: to(q.at), go: to(q.go), host: to(q.host) };
}
export const serviceBlocks = (couple, town = TOWN_NOW) => (couple ? openServices(couple).flatMap((id) => { const [dx, dz] = serviceOff(id, town); return SPOT[id].block.map((k) => { const [x, z] = k.split('_'); return `${+x + dx}_${+z + dz}`; }); }) : []);
export const serviceBare = (couple, town = TOWN_NOW) => (couple ? openServices(couple).flatMap((id) => { const [p, q] = serviceOff(id, town); return SPOT[id].bare.map(([a, b, c, d]) => [a + p, b + q, c + p, d + q]); }) : []);
/** ¿Algo nuevo en (x, z, w, d) taparía un servicio o su acceso? Se reserva desde antes de abrirlo, y también su sitio nuevo si el edificio sigue en el de antes. */
const USED = Object.fromEntries(SERVICE_IDS.map((id) => [id, [...SPOT[id].block.map((k) => k.split('_').map(Number)), ...[SPOT[id].go, SPOT[id].host].map((p) => p.map(Math.floor))]]));
export const touchesService = (x, z, w, d, st) => { const town = townOf(st); return SERVICE_IDS.some((id) => spotsOf(town, SPOT[id].group).some(([p, q]) => SPOT[id].bare.some(([a, b, c, e]) => x < c + p && x + w > a + p && z < e + q + 0.6 && z + d > b + q)
  || USED[id].some(([a, b]) => x < a + p + 1 && x + w > a + p && z < b + q + 1 && z + d > b + q))); }; // y enteras, las casillas que ocupa (con algo en ellas el edificio vuelve a su sitio de antes) y desde las que se usa y se atiende

// ---------- Cuándo ----------
const DAY = 86400000, msToWeek = (now) => (weekIdx(now) + 1) * 7 * DAY + 4 * DAY - now;
/** { open, done, back (ms que faltan), left (torre) } */
export function serviceState(couple, id, now) {
  const s = couple?.services?.[id], open = serviceOpen(couple, id);
  if (id === 'mill') { const done = s?.day === dayUTC(now); return { open, done, back: done ? msToNextDay(now) : 0 }; }
  const done = s?.week === weekIdx(now);
  return { open, done, back: done ? msToWeek(now) : 0, ...(id === 'tower' ? { left: done ? Math.max(0, s.left || 0) : 0 } : {}) };
}

// ---------- Escuela ----------
export const starCrops = (couple) => Object.keys(CROPS).filter((k) => premiumCount(couple, k) > 0).sort((a, b) => (PRICES[a] || 0) - (PRICES[b] || 0) || (a < b ? -1 : 1));
/** Por defecto, las tres más baratas. */
export const schoolPick = (couple) => starCrops(couple).slice(0, SCHOOL.crops);
/** Cuánto ha crecido lo entregado (fase del modelo del huerto). */
export const schoolStage = (s, now) => Math.min(3, 1 + Math.max(0, Math.round((Date.parse(dayUTC(now)) - Date.parse(s?.day || dayUTC(now))) / DAY)));

const learn = (couple, uids, id, good, memory) => (good && !memory ? uids.reduce((o, u) => Object.assign(o, learnData(couple, u, id)), {}) : {});
const inc = (k, by) => ({ op: 'inc', field: `inventory.${k}`, by }), patch = (data) => ({ op: 'patch', data });
/** Los cobros deciden con lo que hay en el servidor: devuelven las ops o el motivo. `uids`: a quién se le apunta el gesto bueno (la primera, quien lo hace). */
export function schoolPlan(couple, { crops, good = false, memory = false, uids, now }) {
  const q = serviceState(couple, 'school', now);
  if (!q.open) return 'locked';
  if (q.done) return 'done';
  if (memory && !knows(couple, uids[0], 'school')) return 'no';
  if (!Array.isArray(crops) || crops.length !== SCHOOL.crops || new Set(crops).size !== SCHOOL.crops || crops.some((k) => !CROPS[k])) return 'pick';
  if (crops.some((k) => premiumCount(couple, k) < 1)) return 'poor';
  const n = SCHOOL.compost + (good || memory ? SCHOOL.extra : 0), stars = Object.fromEntries(crops.map((k) => [`premium.${k}`, premiumCount(couple, k) - 1]));
  return [...crops.map((k) => inc(k, -1)), inc('compost', n), patch({ ...stars, 'services.school': { week: weekIdx(now), day: dayUTC(now), crops: [...crops], n }, ...learn(couple, uids, 'school', good, memory) })];
}

// ---------- Molino ----------
export const millCost = (n) => Math.max(MILL.min, Math.min(MILL.max, n));
/** Lo que se puede moler: [clave, cuántas]. Con «*» van las ⭐, aparte. Los restos, primero; luego la cosecha más abundante. */
export function millStock(couple) {
  const inv = couple?.inventory || {}, plain = (k) => Math.max(0, (inv[k] || 0) - premiumCount(couple, k));
  const crops = Object.keys(CROPS).filter((k) => plain(k) > 0).sort((a, b) => plain(b) - plain(a) || (PRICES[a] || 0) - (PRICES[b] || 0) || (a < b ? -1 : 1));
  return [...(inv.scraps > 0 ? [['scraps', inv.scraps]] : []), ...crops.map((k) => [k, plain(k)]), ...starCrops(couple).map((k) => [`${k}*`, premiumCount(couple, k)])];
}
/** Por defecto: restos y luego cosecha corriente; nunca ⭐. */
export function millPick(couple, n) {
  const out = {}; let need = millCost(n);
  for (const [k, have] of millStock(couple)) { if (!need || k.endsWith('*')) break; out[k] = Math.min(have, need); need -= out[k]; }
  return out;
}
export const payCount = (pay) => Object.values(pay || {}).reduce((a, n) => a + n, 0);
/** `animals`: [[id, documento], …] tal como están en el servidor. */
export function millPlan(couple, animals, { pay, good = false, memory = false, uids, now }) {
  const q = serviceState(couple, 'mill', now), list = (animals || []).filter(([, a]) => a);
  if (!q.open) return 'locked';
  if (q.done) return 'done';
  if (!list.length) return 'empty';
  if (memory && !knows(couple, uids[0], 'mill')) return 'no';
  const stock = Object.fromEntries(millStock(couple)), use = Object.entries(pay || {}).filter(([, n]) => n !== 0);
  if (use.some(([, n]) => !Number.isInteger(n) || n < 0) || payCount(pay) !== millCost(list.length)) return 'pick';
  if (use.some(([k, n]) => (stock[k] || 0) < n)) return 'poor';
  const total = {}, stars = {};
  for (const [k, n] of use) { const id = k.replace('*', ''); total[id] = (total[id] || 0) + n; if (k.endsWith('*')) stars[`premium.${id}`] = premiumCount(couple, id) - n; }
  return [...Object.entries(total).map(([k, n]) => inc(k, -n)),
    ...list.map(([id, a]) => ({ op: 'set', col: 'animals', id, data: { fedAt: now, ...(good || memory ? { bond: (a.bond || 0) + MILL.bond } : {}) } })),
    patch({ ...stars, 'services.mill': { day: dayUTC(now), n: list.length }, ...learn(couple, uids, 'mill', good, memory) })];
}
/** De dónde viene el viento hoy (radianes desde +Z hacia +X): igual para todas las personas. Nunca sopla de frente a la cámara, para que se vean las aspas y la manga. */
export const windOf = (seed, day) => { const r = mulberry32(hashStr(`${seed}:viento:${day}`)), side = r() < 0.5 ? -1 : 1; return side * (1.1 + r() * 1.5); };
const PI2 = Math.PI * 2;
export const wrap = (a) => a - PI2 * Math.round(a / PI2);
/** La viga está al otro lado de las aspas: al acabar queda en línea con la manga. */
export const beamGoal = (seed, day) => wrap(windOf(seed, day) + Math.PI);
/** Cómo estaba la viga antes de moler hoy: a un buen trecho de la manga. */
export const beamStart = (seed, day) => { const r = mulberry32(hashStr(`${seed}:viga:${day}`)), side = r() < 0.5 ? -1 : 1; return wrap(beamGoal(seed, day) + side * (1.4 + r() * 1)); };
export const beamNow = (couple, seed, now) => { const d = dayUTC(now); return couple?.services?.mill?.day === d ? beamGoal(seed, d) : beamStart(seed, d); };

// ---------- Torre ----------
export const towerPick = (couple) => { const inv = couple?.inventory || {}; return Object.keys(TOWER.cost).find((k) => (inv[k] || 0) >= TOWER.cost[k]) || null; };
export function towerPlan(couple, { pay, good = false, memory = false, uids, now }) {
  const q = serviceState(couple, 'tower', now);
  if (!q.open) return 'locked';
  if (q.done) return 'done';
  if (memory && !knows(couple, uids[0], 'tower')) return 'no';
  const n = Object.hasOwn(TOWER.cost, pay || '') && TOWER.cost[pay];
  if (!n) return 'pick';
  if ((couple.inventory?.[pay] || 0) < n) return 'poor';
  return [inc(pay, -n), patch({ 'services.tower': { week: weekIdx(now), left: TOWER.jobs, first: good || memory }, ...learn(couple, uids, 'tower', good, memory) })];
}
/** La ventaja que toca a la fabricación siguiente: { k (parte del tiempo), left } o null. */
export function towerBoost(couple, now) {
  const { left } = serviceState(couple, 'tower', now);
  return left ? { left, k: left === TOWER.jobs && couple.services.tower.first ? TOWER.third : TOWER.half } : null;
}
/** Segundos de una fabricación con la torre en marcha: nunca menos de 5 s (ni más de lo que duraba). */
export const towerDur = (couple, dur, now) => { const b = towerBoost(couple, now); return b ? Math.max(Math.min(TOWER.min, dur), Math.round(dur * b.k)) : dur; };
/** Lo que se escribe al gastar una: se resta, no se fija, para que sin conexión no pise lo de la otra persona. */
export const towerUse = (couple, now) => { const b = towerBoost(couple, now); return b ? [{ op: 'inc', field: 'services.tower.left', by: -1 }] : []; };

/** Cómo se llama en los carteles, en ☀️ Hoy y en 💡. */
export const serviceLabel = (id) => ({ school: t("Surcos"), mill: t("Molienda"), tower: t("Pesas") }[id]);
/** Los que se pueden usar ahora mismo: abiertos, sin hacer y con lo que piden en la mochila (el molino, solo si alguien tiene hambre y sin contar las ⭐). */
export function servicesReady(couple, animals, now) {
  const can = {
    school: () => starCrops(couple).length >= SCHOOL.crops,
    mill: () => { const l = Object.values(animals || {}).filter((a) => ANIMALS[a.type]); return l.some((a) => animalStats(a, now).hunger > 0.4) && payCount(millPick(couple, l.length)) === millCost(l.length); },
    tower: () => !!towerPick(couple),
  };
  return SERVICE_IDS.filter((id) => { const q = serviceState(couple, id, now); return q.open && !q.done && can[id](); });
}

// ---------- Lo que se manda a la otra persona en la invitación ----------
/** `school:carrot,rose,tomato` · `mill:scraps=3,carrot=2` · `tower:slate` */
export const packArg = (id, pay) => `${id}:${id === 'mill' ? Object.entries(pay).filter(([, n]) => n).map(([k, n]) => `${k}=${n}`).join() : id === 'school' ? pay.join() : pay}`;
export function readArg(arg) {
  const [id, v = ''] = String(arg || '').split(':');
  if (!SERVICES[id]) return null;
  return { id, pay: id === 'mill' ? Object.fromEntries(v.split(',').filter(Boolean).map((q) => { const [k, n] = q.split('='); return [k, +n]; })) : id === 'school' ? v.split(',') : v };
}

// ---------- Gestos ----------
// Los tres comparten `phase` ('play' | 'end'), `good`, `why`, `dots`, `setCalm()` (movimiento reducido o teclado: más margen) y `step(ms)`.
/** Surcos: carriles { z, x0, x1 }. Trazar despacio y sin salirse; se puede levantar el dedo y seguir. */
export const LANES = [-0.5, 0, 0.5].map((z) => ({ z, x0: -0.42, x1: 0.42 }));
export const FIELD = { easy: { band: 0.17, fast: 1.5 }, calm: { band: 0.23, fast: 2.6 }, grab: 0.3, seeds: 6 };
/** En compañía: cada persona, el surco de su lado y media tira del de en medio. */
export const sharedLanes = (role) => (role === 'a' ? [LANES[0], { z: 0, x0: -0.42, x1: 0 }] : [LANES[2], { z: 0, x0: 0, x1: 0.42 }]);
export function fieldGame({ calm = false, lanes = LANES, need = null } = {}) {
  const g = { kind: 'school', phase: 'play', good: false, why: '', dots: 0, calm, down: false, t: 0, lanes: lanes.map((l) => ({ ...l, p: 0, dir: 0, off: 0, fast: 0, run: 0, ok: null })) };
  const want = need ?? Math.max(1, lanes.length - 1); let last = null, keyAt = -999;
  const T = () => FIELD[g.calm ? 'calm' : 'easy'];
  g.cur = () => g.lanes.find((l) => l.ok === null) || null;
  const pace = (l) => { const dt = Math.max(24, g.t - last.t); if ((l.run * (l.x1 - l.x0) * 1000) / dt > T().fast) l.fast += l.run; l.run = 0; last.t = g.t; }; // se mide a ratos: en un fotograma llegan varios movimientos
  const finish = (l) => {
    l.p = 1; l.ok = l.off < 0.3 && l.fast < 0.4; if (l.ok) g.dots++; last = null; g.down = false;
    if (!g.cur()) { g.good = g.lanes.filter((q) => q.ok).length >= want; g.phase = 'end'; g.why = g.good ? 'good' : g.lanes.reduce((a, q) => a + q.fast, 0) >= g.lanes.reduce((a, q) => a + q.off, 0) ? 'fast' : 'off'; }
  };
  const tip = (l) => (l.dir < 0 ? l.x1 - (l.x1 - l.x0) * l.p : l.x0 + (l.x1 - l.x0) * l.p);
  /** Dónde está la punta del surco en curso. */
  g.tip = () => { const l = g.cur(); return l ? [tip(l), l.z] : null; };
  g.press = (x, z) => {
    const l = g.cur(); if (g.phase === 'end' || !l) return false;
    const ends = l.p ? [[tip(l), l.dir]] : [[l.x0, 1], [l.x1, -1]], [e, d] = ends.sort((a, b) => Math.abs(a[0] - x) - Math.abs(b[0] - x))[0];
    if (Math.hypot(e - x, l.z - z) > FIELD.grab) return false;
    l.dir = d; l.run = 0; g.down = true; last = { t: g.t }; return true;
  };
  g.move = (x, z) => {
    const l = g.cur(); if (!g.down || !l || !last) return;
    const len = l.x1 - l.x0, q = l.dir < 0 ? (l.x1 - x) / len : (x - l.x0) / len, d = Math.min(1, q) - l.p; if (d <= 0.004) return;
    if (Math.abs(z - l.z) > T().band) l.off += d;
    l.p += d; l.run += d; const end = l.p >= 0.985;
    if (end || g.t - last.t >= 60) pace(l);
    if (end) finish(l);
  };
  g.release = g.cancel = () => { g.down = false; last = null; };
  /** Teclado: una semilla por pulsación (las repeticiones muy seguidas no cuentan). */
  g.key = () => { const l = g.cur(); if (!l || g.phase === 'end' || g.t - keyAt < 90) return; keyAt = g.t; g.calm = true; l.dir ||= 1; l.p = Math.min(1, l.p + 1 / FIELD.seeds); if (l.p >= 0.985) finish(l); };
  /** La otra persona se ha ido: lo que le quedaba pasa a ser de quien sigue. */
  g.adopt = (more) => { for (const l of more) g.lanes.push({ dir: 0, off: 0, fast: 0, ok: null, ...l }); if (g.phase === 'end' && g.cur()) { g.phase = 'play'; g.dots = g.lanes.filter((l) => l.ok).length; } };
  g.setCalm = () => { g.calm = true; };
  g.step = (dt) => { g.t += dt; };
  return g;
}

/** Viga: se arrastra en redondo y se suelta cuando está en línea con la manga. Tres veces mal soltada, a repetir. En compañía cada persona empuja la mitad y basta con dejarla quieta en su sitio. */
export const VANE = { easy: 0.26, calm: 0.4, tries: 3, turn: 0.2, hold: 600 };
export function vaneGame({ calm = false, start = 0, goal = 0, duo = false } = {}) {
  const g = { kind: 'mill', phase: 'play', good: false, why: '', dots: 0, calm, down: false, t: 0, own: 0, other: 0, duo, tries: 0, last: '', still: 0 };
  let from = null, moved = 0;
  g.angle = () => wrap(start + g.own + g.other);
  g.gap = () => wrap(goal - g.angle());
  g.aligned = () => Math.abs(g.gap()) <= (g.calm ? VANE.calm : VANE.easy);
  const win = () => { g.phase = 'end'; g.good = true; g.why = 'good'; g.dots = 1; g.down = false; };
  const turn = (d) => { const k = g.duo ? 0.5 : 1, e = Math.max(-0.5, Math.min(0.5, d)) * k; g.own += e; moved += Math.abs(e); g.still = 0; g.last = ''; };
  g.press = (a) => { if (g.phase === 'end') return; g.down = true; from = a; moved = 0; };
  g.move = (a) => { if (!g.down || g.phase === 'end') return; turn(wrap(a - from)); from = a; };
  g.release = () => {
    if (g.phase === 'end' || !g.down) return; g.down = false;
    if (g.duo || moved < 0.14) return;
    if (g.aligned()) win(); else { g.tries++; g.last = 'miss'; if (g.tries >= VANE.tries) { g.phase = 'end'; g.why = 'off'; } }
  };
  g.cancel = () => { g.down = false; };
  g.key = (d) => { if (g.phase === 'end') return; g.calm = true; if (!g.down) { g.down = true; moved = 0; } turn(d * VANE.turn); };
  g.setCalm = () => { g.calm = true; };
  g.step = (dt) => { g.t += dt; if (!g.duo || g.phase === 'end') return; g.still = g.aligned() && g.own && g.other ? g.still + dt : 0; if (g.still >= VANE.hold) win(); };
  return g;
}

/** Cadena: tres tirones. Bajar la bola hasta que suena el clic y soltar; soltar antes resbala y de un tirón brusco salta el trinquete. Dos fallos, a repetir. */
export const CHAIN = { pulls: 3, click: 0.92, miss: 2, easy: 190, calm: 90, jerk: 0.5 };
export function chainGame({ calm = false, role = null } = {}) {
  const g = { kind: 'tower', phase: 'play', good: false, why: '', dots: 0, calm, role, down: false, t: 0, v: 0, n: 0, miss: 0, set: false, last: '', at: -999 };
  let v0 = 0, t0 = 0, dead = false;
  const bad = (why) => { g.last = why; g.at = g.t; g.down = false; dead = true; if (g.role) return; g.miss++; if (g.miss >= CHAIN.miss) { g.phase = 'end'; g.why = why; } };
  const count = () => { g.n++; g.dots = g.n; g.set = false; g.down = false; dead = true; g.last = 'ok'; g.at = g.t; if (g.n >= CHAIN.pulls) { g.phase = 'end'; g.good = true; g.why = 'good'; } };
  /** ¿Hace falta que la otra persona encaje el trinquete? */
  g.waits = () => !!g.role && g.set;
  g.press = () => { if (g.phase === 'end' || g.role === 'b') return; g.down = true; dead = false; v0 = g.v; t0 = g.t; };
  g.move = (d) => { // d: cuánto se ha bajado desde que se agarró (0-1)
    if (!g.down || dead || g.phase === 'end') return;
    const was = g.v; g.v = Math.max(0, Math.min(1, v0 + d));
    if (was < CHAIN.click && g.v >= CHAIN.click) { if (v0 < CHAIN.jerk && g.t - t0 < (g.calm ? CHAIN.calm : CHAIN.easy)) return bad('fast'); g.set = true; g.last = 'click'; g.at = g.t; }
  };
  g.release = () => { if (!g.down || g.phase === 'end') return; if (g.set && !g.role) return count(); g.down = false; if (!g.set && g.v > 0.25) bad('early'); g.set = false; };
  g.cancel = () => { g.down = false; g.set = false; };
  /** La otra persona ha encajado el trinquete. */
  g.latch = () => { if (g.role && g.set && g.phase === 'play') count(); };
  g.key = () => { if (g.phase === 'end' || g.role === 'b') return; g.calm = true; if (!g.down) { g.press(); } if (!g.set) { t0 = -9999; g.v = Math.min(1, g.v + 0.25); if (g.v >= CHAIN.click) { g.v = 1; g.set = true; g.last = 'click'; g.at = g.t; } } };
  g.setCalm = () => { g.calm = true; };
  g.step = (dt) => { g.t += dt; if (g.role !== 'b' && !g.down && g.v > 0) g.v = Math.max(0, g.v - dt / 260); };
  return g;
}

// ---------- Encuadre (misma cámara que la olla) ----------
const C = Math.cos(PITCH), S = Math.sin(PITCH);
const VIEW = { school: { wide: 1.5, tall: 2.45, f: [0, 0.2, -0.3] }, mill: { wide: 2.5, tall: 2.75, f: [0, 1.05, 0.3] }, tower: { wide: 1.9, tall: 1.75, f: [0, 0.95, 0.1] } };
/** `card`: con la tarjeta abajo, el dibujo sube y se encoge. */
export function serviceFrame(id, w, h, card) {
  const v = VIEW[id], low = h < 520, side = card && w > h * 1.5 && low, foot = low ? (card ? 0 : 76) : card ? Math.min(h * 0.5, 330) : 170, top = low ? 8 : 60, room = h - foot - top, W = side ? w * 0.42 : w;
  const u = Math.min(W / v.wide, room / v.tall, 420), [fx, fy, fz] = v.f;
  return { w, h, u, cx: side ? W / 2 : w / 2, cy: top + room / 2, narrow: w / h < 0.9, side, fx, fy, fz };
}
/** Del punto de la pantalla al plano horizontal `y` del modelo. */
export const unproject = (f, px, py, y) => [f.fx + (px - f.cx) / f.u, f.fz + ((py - f.cy) / f.u + (y - f.fy) * C) / S];
