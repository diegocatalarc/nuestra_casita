// El expediente de estación del Ayuntamiento: seis encargos por estación que se cuentan solos mientras se hace la vida de siempre.
// LÓGICA PURA. Datos en el documento de la pareja, todos opcionales (si falta, está sin empezar):
//   expediente.<0-3> = { n: {encargo: cuenta | {cosa distinta: 1}}, ok: {encargo: cuándo se selló}, s4, s6: premios recogidos en esta vuelta,
//                        veces: cuántas veces se ha cerrado, bola, oro: cuándo se ganó la bola y su peana dorada }
//   expediente.cierre = cuándo se completaron las cuatro estaciones (vitrina del Ayuntamiento)
// Las cosas distintas (parcelas, peces, vecinos) se guardan por su nombre, no sumando: repetir la misma no cuenta dos veces.
import { CROPS, DISHES, FISH } from './constants';
import { msToSeason, seasonNo } from './nooksWild';
import { computeEnv } from './time';
import { t } from '../i18n';

/** Sitio de la mesa (centro de la huella y giro). Debe coincidir con AT en tools/blender/expediente.py. */
export const SPOT = { x: 56.98, z: 17.5, rot: 0.38 };
/** Dónde se para quien va a mirarlo, y a qué distancia ya se alcanza. */
export const FRONT = { x: 57.5, z: 18.9, reach: 1.5 };
/** Casillas que ocupa (movement.js) y rectángulo sin hierba (fogones.js). */
export const TILES = [[56, 17], [57, 17], [56, 18], [57, 16]];
export const onSpot = (x, z) => TILES.some(([a, b]) => a === Math.floor(x) && b === Math.floor(z));
export const BARE = [55.5, 16.4, 58.2, 18.6];

export const SEASONS = [
  { name: t("Primavera"), emoji: '🌸', globe: 'd_globe0' }, { name: t("Verano"), emoji: '☀️', globe: 'd_globe1' },
  { name: t("Otoño"), emoji: '🍂', globe: 'd_globe2' }, { name: t("Invierno"), emoji: '❄️', globe: 'd_globe3' },
];
export const PRIZE = { s4: { need: 4, coins: 80 }, s6: { need: 6, coins: 120 } };
/** Lo que dice Remedios al abrir cada expediente. */
export const NOTE = [
  t("Queda abierto el expediente de primavera. Se solicitan tres fresas excelentes. El formulario dice “excelentes” y no aclara más, así que decidirá el paladar de esta alcaldía."),
  t("Consta calor. Falta demostrar que ha servido para algo. Un tomate con estrella se acepta como prueba; dos, como confesión."),
  t("La tierra pide cambiar de cultivo. Lo ha solicitado sin instancia ni sello, y aun así el Ayuntamiento le da la razón."),
  t("Nieve registrada a las 6:10. Motivo declarado: “se echaba de menos a alguien”. Se archiva como causa justificada."),
];

// ---------- Los 24 encargos ----------
// Orden fijo, el de las hojas del tablón: calidad, cocina, tierra / pesca, paseo, otra. Los ids se guardan en la partida.
export const ORDEN = ['calidad', 'cocina', 'tierra', 'pesca', 'paseo', 'otra'];
const star = (id, n) => ({ tipo: 'estrella', id, n, emoji: CROPS[id].emoji, text: t("Cosechar {0} {1} ⭐", [n, CROPS[id].label.toLowerCase()]), how: t("Salen más con tres riegos y en tierra rica. Si una planta sale doble, cuentan las dos.") });
const dish = (id, how) => ({ tipo: 'plato', id, n: 1, emoji: DISHES[id].emoji, text: t("Cocinar un plato de ⭐⭐: {0}", [DISHES[id].label.toLowerCase()]), how });
const compost = { tipo: 'abono', n: 3, distinct: true, emoji: '🌿', text: t("Mejorar 3 parcelas con compost"), how: t("El compost sale del compostador. Se echa desde 🌱 Plantar, en tres parcelas distintas.") };
const swap = (n) => ({ tipo: 'rotar', n, distinct: true, emoji: '🔄', text: t("Cambiar de cultivo en {0} parcelas", [n]), how: t("Planta algo distinto de lo que había antes. Cada parcela cuenta una vez.") });
const fish = (id, n, text, how) => ({ tipo: 'pez', id, n, emoji: FISH[id].emoji, text, how });
const mush = (n) => ({ tipo: 'nodo', id: 'mush', n, emoji: '🍄', text: t("Recoger {0} setas del bosque", [n]), how: t("Crecen junto a los árboles y vuelven a salir a las 3 horas. Cuenta cada seta.") });

const LIST = [
  {
    calidad: star('strawberry', 3), cocina: dish('salad', t("Con un ingrediente ⭐ o con buen pulso en la olla. Lleva lechuga y tomate.")), tierra: compost,
    pesca: fish('trout', 2, t("Pescar 2 truchas"), t("En primavera pican más, y todavía más con lluvia.")),
    paseo: { tipo: 'nodo', id: 'flower', n: 8, emoji: '🌸', text: t("Recoger 8 flores silvestres"), how: t("Las matas del campo dan una o dos y vuelven en 15 minutos.") },
    otra: { tipo: 'destello', n: 3, emoji: '✨', text: t("Excavar 3 destellos en la arena"), how: t("Cada día aparecen destellos nuevos en la orilla. Tócalos para excavar.") },
  },
  {
    calidad: star('tomato', 3), cocina: dish('salad', t("Aviso: la lechuga no es de verano. Crece a la mitad de velocidad, o se guarda desde primavera.")), tierra: swap(3),
    pesca: fish('shrimp', 3, t("Pescar 3 gambas"), t("Pican a cualquier hora, en el río o en el lago.")), paseo: mush(6),
    otra: fish('catfish', 1, t("Pescar un siluro, mejor de noche"), t("De noche pica mucho más. De día también vale, si hay suerte.")),
  },
  {
    calidad: star('pumpkin', 2), cocina: dish('pie', t("Con una calabaza ⭐ o con buen pulso en la olla.")), tierra: swap(4),
    pesca: { tipo: 'pez', n: 3, distinct: true, emoji: '🎣', text: t("Pescar 3 peces de clases distintas"), how: t("Con lluvia y de noche cambian los que pican.") }, paseo: mush(8),
    otra: { tipo: 'restos', n: 1, emoji: '🍂', text: t("Recoger un compost hecho con 6 restos"), how: t("Echa seis cosas al compostador, tápalo y vuelve cuando esté listo.") },
  },
  {
    calidad: star('lettuce', 4), cocina: dish('stew', t("Lleva setas y zanahoria. La zanahoria no es de invierno: crece despacio y puede helarse, pero se cura.")), tierra: compost,
    pesca: fish('carp', 2, t("Pescar 2 carpas"), t("Es el pez más corriente del río.")), paseo: mush(3),
    otra: { tipo: 'regalo', n: 3, distinct: true, emoji: '🎁', text: t("Hacer un regalo a 3 vecinos"), how: t("Desde 🗺️ Explorar, en Vecinos. Uno al día por vecino; tienen que ser tres distintos.") },
  },
];
/** Encargos de una estación, en el orden del tablón: [{ key, tipo, id?, n, distinct?, text, how, emoji }]. */
export const TASKS = LIST.map((l) => ORDEN.map((key) => ({ key, ...l[key] })));

// ---------- Estado ----------
/** Se abre al terminar el capítulo 5 (ya hay cocina, pesca y exploración). */
export const isOpen = (couple) => !!couple?.story?.claimed?.c5;
export const sheetOf = (couple, k) => couple?.expediente?.[k] || {};
export const seasonAt = (couple, now) => computeEnv(now, couple?.startedAt, couple?.seed).season;
const num = (v) => (v && typeof v === 'object' ? Object.keys(v).length : v || 0);
export const countOf = (sheet, task) => Math.min(task.n, num(sheet.n?.[task.key]));
export const isFull = (sheet, task) => num(sheet.n?.[task.key]) >= task.n;
export const stampsOf = (sheet) => ORDEN.filter((k) => sheet.ok?.[k]).length;
/** Días que quedan de estación, contando hoy (1 = hoy es el último). */
export const daysLeft = (couple, now) => Math.max(1, Math.ceil(msToSeason(now, couple?.startedAt) / 86400000));
/** ¿Toca estrenar hoja? Un expediente cerrado se puede repetir cuando esa estación vuelve, al año siguiente. */
export const needsNew = (couple, k, now) => { const s = sheetOf(couple, k); return !!s.s6 && seasonAt(couple, now) === k && seasonNo(s.s6, couple.startedAt) < seasonNo(now, couple.startedAt); };
/** Pendón que cuelga hoy de la fachada: el del último expediente cerrado, hasta que acabe la estación en la que se cerró. */
export function bannerAt(couple, now) {
  const no = seasonNo(now, couple?.startedAt); let best = null;
  for (let k = 0; k < 4; k++) { const at = sheetOf(couple, k).s6; if (at && seasonNo(at, couple.startedAt) === no && (best === null || at > sheetOf(couple, best).s6)) best = k; }
  return best;
}
export const closedSeasons = (couple) => [0, 1, 2, 3].filter((k) => sheetOf(couple, k).veces > 0);
/** Sellos por estampar y premios por recoger: [{ k, key }] y [{ k, prize }]. */
export function pending(couple) {
  const stamps = [], prizes = [];
  if (isOpen(couple)) for (let k = 0; k < 4; k++) {
    const s = sheetOf(couple, k), n = stampsOf(s);
    for (const task of TASKS[k]) if (isFull(s, task) && !s.ok?.[task.key]) stamps.push({ k, key: task.key });
    for (const p of ['s4', 's6']) if (n >= PRIZE[p].need && !s[p]) prizes.push({ k, prize: p });
  }
  return { stamps, prizes };
}

// ---------- Contar ----------
const path = (k, rest) => `expediente.${k}.${rest}`;
/**
 * Operaciones que apuntan algo hecho en el encargo que lo pida (o ninguna). Se añaden a las de la propia acción, así que se guardan o fallan con ella.
 * tipo: 'estrella' | 'plato' | 'abono' | 'rotar' | 'pez' | 'nodo' | 'destello' | 'restos' | 'regalo' · id: qué o cuál (cultivo, parcela, pez, vecino) · n: cuántos.
 */
export function nota(couple, now, tipo, id, n = 1) {
  if (!isOpen(couple) || !(n > 0)) return [];
  const k = seasonAt(couple, now), s = sheetOf(couple, k), ops = [];
  if (needsNew(couple, k, now)) return []; // la hoja nueva la estrena renewPlan; hasta entonces la vieja no se toca
  for (const task of TASKS[k]) {
    if (task.tipo !== tipo || isFull(s, task) || s.ok?.[task.key]) continue;
    if (task.distinct) { if (id && !s.n?.[task.key]?.[id]) ops.push({ op: 'patch', data: { [path(k, `n.${task.key}.${id}`)]: 1 } }); }
    else if (!task.id || task.id === id) ops.push({ op: 'inc', field: path(k, `n.${task.key}`), by: n });
  }
  return ops;
}

// ---------- Planes (para `once`: leen lo que hay en el servidor) ----------
export const stampPlan = (k, key, now) => (c) => {
  const s = sheetOf(c, k), task = TASKS[k].find((q) => q.key === key);
  return !isOpen(c) || !task || s.ok?.[key] ? 'done' : !isFull(s, task) ? 'few' : [{ op: 'patch', data: { [path(k, `ok.${key}`)]: now } }];
};
/** Premio de cuatro o de seis sellos. El de seis recoge también el de cuatro si se había quedado en la mesa. */
export const prizePlan = (k, prize, now) => (c) => {
  const s = sheetOf(c, k);
  if (!isOpen(c) || s[prize]) return 'done';
  if (stampsOf(s) < PRIZE[prize].need) return 'few';
  const ops = [], data = { [path(k, prize)]: now }; let coins = PRIZE[prize].coins;
  if (prize === 's6' && !s.s4) { coins += PRIZE.s4.coins; data[path(k, 's4')] = now; }
  if (!s.s4) { if (s.bola) { if (!s.oro) data[path(k, 'oro')] = now; } else { data[path(k, 'bola')] = now; ops.push({ op: 'inc', field: `inventory.${SEASONS[k].globe}`, by: 1 }); } }
  if (prize === 's6') {
    data[path(k, 'veces')] = (s.veces || 0) + 1;
    if (!c.expediente?.cierre && [0, 1, 2, 3].every((q) => q === k || sheetOf(c, q).veces > 0)) data['expediente.cierre'] = now;
  }
  return [{ op: 'inc', field: 'coins', by: coins }, ...ops, { op: 'patch', data }];
};
/** Hoja en blanco al año siguiente de cerrarla: se conserva lo ganado. */
export const renewPlan = (k, now) => (c) => {
  if (!needsNew(c, k, now)) return 'done';
  const { veces, bola, oro } = sheetOf(c, k);
  return [{ op: 'patch', data: { [`expediente.${k}`]: { veces: veces || 1, ...(bola ? { bola } : {}), ...(oro ? { oro } : {}) } } }];
};

/** Encargos completos de la estación, para avisar al momento de cumplirse: 'k.encargo'. */
export const fullKeys = (couple, now) => { if (!isOpen(couple)) return []; const k = seasonAt(couple, now), s = sheetOf(couple, k); return needsNew(couple, k, now) ? [] : TASKS[k].filter((q) => isFull(s, q) && !s.ok?.[q.key]).map((q) => `${k}.${q.key}`); };

/** Piezas del modelo que se ven según la partida: { solid, glass } (nombres de expediente.glb). */
export function partsFor(couple, season, now) {
  const solid = ['exp'], glass = [];
  if (isOpen(couple)) { // antes de abrirse, el tablón está vacío
    solid.push(`exp.hoja${season}`);
    const s = sheetOf(couple, season);
    if (!needsNew(couple, season, now)) { ORDEN.forEach((key, i) => s.ok?.[key] && solid.push(`exp.sello${i}`)); if (s.s6) solid.push(`exp.acta${season}`); }
    for (let k = 0; k < 4; k++) { const q = sheetOf(couple, k); if (q.bola) { solid.push(`exp.bola${k}`, q.oro ? `exp.oro${k}` : `exp.pie${k}`); glass.push(`exp.cristal${k}`); } }
    const b = bannerAt(couple, now); if (b !== null) solid.push(`exp.pendon${b}`);
    if (couple.expediente?.cierre) { solid.push('exp.vitrina'); glass.push('exp.vidrio'); }
  }
  return { solid, glass };
}
