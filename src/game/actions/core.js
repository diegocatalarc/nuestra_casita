import { useGame, partnerUid } from '../../store/gameStore';
import { getBackend } from '../../services/backend';
import { payPlan } from '../../services/backend/once';
import { CARE, VITALS } from '../constants';
import { serverNow, dateKey } from '../time';
import { newId, vitals, weekKey } from '../logic';
import { me, others, doAnim as rawAnim } from '../runtime';
import { asCoins, lovePerk, TEAM_RANGE } from '../love';
import { explainError } from '../errors';
import { t } from '../../i18n';

export const st = () => useGame.getState();

export const statOp = (metric, n = 1) => ({ op: 'inc', field: `stats.${weekKey(serverNow())}.${metric}`, by: n });

/** Registro de actividad (alimenta el resumen "mientras no estabas") */
export function logActivity(kind, label = '') {
  const s = st();
  if (!s.user || !s.coupleId) return;
  commit([{ op: 'set', col: 'activity', id: newId('e'), data: { by: s.user.uid, kind, label, at: serverNow() } }]);
}

/** Escribe energía y saciedad actuales (con marca de tiempo) y campos extra del jugador. */
export function vitalsPatch(v, extra = {}) {
  const uid = st().user.uid, now = serverNow();
  const d = { [`players.${uid}.energy`]: v.energy, [`players.${uid}.energyAt`]: now, [`players.${uid}.full`]: v.full, [`players.${uid}.fullAt`]: now };
  for (const [k, val] of Object.entries(extra)) d[`players.${uid}.${k}`] = val;
  return { op: 'patch', data: d };
}
export const myVitals = () => { const s = st(); return vitals(s.couple?.players?.[s.user.uid], serverNow()); };

/** ¿Está la otra persona conectada y a menos de `r` casillas? (trabajáis en compañía) */
export const partnerNear = (r = TEAM_RANGE) => { const u = partnerUid(st()), o = u && others[u]; return !!o?.online && Math.hypot(o.x - me.x, o.z - me.z) <= r; };

/** Animación + coste de energía de la acción (la mitad si trabajáis en compañía y el renombre lo da). */
export function doAnim(name, ms) {
  rawAnim(name, ms);
  const cost = VITALS.actionCost[name] * (partnerNear() ? 1 - lovePerk(st().couple, 'energy') : 1);
  if (cost && !me.sleeping) {
    const v = myVitals();
    getBackend().write(st().coupleId, [vitalsPatch({ ...v, energy: Math.max(0, v.energy - cost) })]).catch(() => {});
  }
}
export const toast = (t) => st().toast(t);
export const fx = (t, x, z) => st().addFx(t, x, z);

// Colecciones cuyas acciones dependen de "¿sigue listo?": cosechar, recolectar, ordeñar…
// Se reflejan en el store al instante. Si no, entre el clic y el snapshot de la nube (cientos de ms o más)
// el mismo cultivo/recurso/animal seguiría "listo" y se podría cobrar varias veces.
const OPTIMISTIC = ['crops', 'nodes', 'animals'];

function applyLocal(col, id, data) {
  const prev = st()[col]?.[id];
  useGame.setState((s) => ({ [col]: { ...s[col], [id]: { ...(s[col]?.[id] || { id }), ...data } } }));
  return prev;
}
function revertLocal(col, id, prev) {
  useGame.setState((s) => { const next = { ...s[col] }; if (prev) next[id] = prev; else delete next[id]; return { [col]: next }; });
}

export function commit(ops) {
  if (!ops.length) return Promise.resolve();
  const undo = [];
  for (const o of ops) if (o.op === 'set' && OPTIMISTIC.includes(o.col)) undo.push([o.col, o.id, applyLocal(o.col, o.id, o.data)]);
  return getBackend().write(st().coupleId, ops).catch((e) => {
    for (const [col, id, prev] of undo.reverse()) revertLocal(col, id, prev); // no se guardó: se deshace
    console.error(e);
    toast(t("No se pudo guardar: ") + explainError(e));
  });
}

const busy = new Set();
let line = Promise.resolve();
/** Algo que solo puede pasar una vez entre los dos (cobrar una obra, entregar un pedido, recoger una caja): `plan(pareja, documento)` decide
 *  con lo que hay en el servidor y devuelve las ops o el motivo para no hacer nada (si está en `why`, se avisa). true si se ha hecho ahora.
 *  `key` evita el doble toque (null: cada toque cuenta y espera su turno). `at`: [colección, id] de lo que se recoge, si es un documento (o una lista de pares: se leen y se escriben todos o ninguno).
 *  Necesita conexión; con `keep` (lo que se perdería sin remedio, p. ej. un pez), si no la hay se guarda con `commit` y se envía al volver. */
export async function once(key, plan, why = {}, { at = null, keep = false } = {}) {
  if (key && busy.has(key)) return false;
  if (key) busy.add(key);
  const seen = ([col, id]) => st()[col]?.[id];
  const local = () => { const r = plan(st().couple, at && (Array.isArray(at[0]) ? at.map(seen) : seen(at))); if (typeof r === 'string') return r; commit(r); return 'ok'; };
  try {
    // de una en una: las propias no se estorban entre sí
    const turn = line.then(() => (keep && globalThis.navigator?.onLine === false ? local() : getBackend().transact(st().coupleId, plan, at)));
    line = turn.catch(() => {});
    const r = await turn.catch((e) => { if (!keep) throw e; console.warn(e); return local(); });
    if (r !== 'ok' && why[r]) toast(why[r]);
    return r === 'ok';
  } catch (e) {
    console.error(e);
    toast(t("No se pudo guardar: ") + explainError(e));
    return false;
  } finally { busy.delete(key); }
}
/** Avisos para una recompensa que ya recogió la otra persona. */
export const taken = () => ({ done: t("🤝 Ya está recogido: se te han adelantado.") });
/** Obra o compra que se paga una sola vez (`key`: la marca de «hecho» en la pareja; con `level`, el nivel al que se llega). */
export const payOnce = (key, cost, data, coins = 0, level = 0) => once(key, payPlan({ key, cost, coins, level, data }), {
  done: t("🤝 Esto ya está pagado: no se os cobra otra vez."), poor: t("Ya no os alcanza: puede que alguien de la casita lo acabe de gastar."),
});

export const spend = (cost, mult = 1) => Object.entries(cost).map(([k, v]) => ({ op: 'inc', field: `inventory.${k}`, by: -v * mult }));
export const gain = (item, n) => ({ op: 'inc', field: `inventory.${item}`, by: n });
export const xpOp = (skill, n) => ({ op: 'inc', field: `skills.${skill}`, by: n });
export const coinOp = (n) => ({ op: 'inc', field: 'coins', by: n });
/** Renombre del Valle: solo sube (ver game/love.js). Se guarda en `heartsTotal`, como siempre; el antiguo saldo `hearts` ya no se usa. */
export const heartOps = (n) => (n ? [{ op: 'inc', field: 'heartsTotal', by: n }] : []);

/** Monedas por cuidar a un peque, con límite diario por persona (se cuenta en `daily.<uid>.care`, en las mismas unidades de siempre). */
export function earnCare() {
  const s = st(), uid = s.user.uid, date = dateKey();
  const day = s.couple?.daily?.[uid], today = day?.date === date, cur = today ? day.care || 0 : 0;
  if (cur + CARE.each > CARE.cap) return { ops: [], coins: 0 };
  const coins = asCoins(CARE.each), n = cur + CARE.each;
  return { coins, ops: [coinOp(coins), { op: 'patch', data: today ? { [`daily.${uid}.care`]: n } : { [`daily.${uid}`]: { date, care: n } } }] };
}

// ---------- Movimiento hacia un objetivo y acción al llegar ----------
