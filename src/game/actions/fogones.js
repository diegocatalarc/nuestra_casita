import { useMesa } from '../../store/mesaStore';
import { calmRun, useFogon } from '../../store/fogonStore';
import { FORGE_DX, FORGE_S, POT_S, forgeJobs, forgePlan, isForge, potSpot } from '../fogones';
import { temperPlan } from '../nooksWild';
import { findPath } from '../movement';
import { me } from '../runtime';
import { groundY } from '../sierra';
import { sfx } from '../audio';
import { serverNow } from '../time';
import { t } from '../../i18n';
import { goAndDo } from './base';
import { once, st, toast } from './core';
import { openMesa } from './mesa';

// =====================================================================
//  OLLA Y FRAGUA DE CERCA (con gesto)
// =====================================================================
/** Sin sitio a mano (la olla tapada, o cocinar desde lejos) se ve igual, sobre un suelo de cocina por encima de todo. */
const afar = (s) => ({ x: me.x, y: groundY(me.x, me.z) + 16, z: me.z, yaw: 0, s, float: true });
const open = (patch) => { me.path = []; me.moving = false; calmRun(); useMesa.getState().set({ open: false, jobs: false, sheet: false }); st().set({ panel: null, hover: null }); useFogon.getState().set(patch); sfx('pop'); };
const canWalk = (p) => st().region === 'valley' && !me.boat && !me.passenger && Math.hypot(me.x - p.x, me.z - p.z) < 14 && (Math.hypot(me.x - p.x, me.z - p.z) < 2.4 || !!findPath(me.x, me.z, Math.floor(p.x), Math.floor(p.z), 2.3, false));

/** Abre la olla. `dish`: directamente con ese plato. Desde el panel se abre donde se esté; tocándola, el personaje va. */
export function openPot({ dish = null, walk = false } = {}) {
  const s = st(), p = potSpot(s);
  if (!Object.values(s.buildings).some((b) => b.type === 'kitchen')) return toast(t("Necesitáis construir la Cocina"));
  const go = (at) => open({ open: 'olla', at, item: dish, decorId: null });
  if (!p || (!walk && !canWalk(p))) return go(afar(POT_S));
  s.set({ panel: null }); if (s.tool !== 'interact') s.setTool('interact');
  goAndDo(p.x, p.z, () => go({ x: p.x, y: 0, z: p.z, yaw: 0, s: POT_S }), 2.4);
}

/** Toca la fragua: si hay algo suyo en marcha que adelantar, se ve de cerca; si no, la mesa con las recetas de Herrería, como siempre. */
export function tapForge(o) {
  if (forgeJobs(st().crafts, serverNow()).length) openForge({ decor: o, walk: true }); else openMesa({ station: 'forge' });
}
export function openForge({ decor = null, job = null, walk = false } = {}) {
  const s = st(), list = Object.values(s.decor).filter((o) => o.type === 'st_forge').sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z));
  const o = decor || list[0], j = job && s.crafts[job];
  if (!o) return toast(t("Coloca antes la fragua con Construir › Decorar"));
  const go = (at, id) => open({ open: 'fragua', at, decorId: id, item: j ? { id: job, recipe: j.recipe } : null });
  if (!walk && !canWalk(o)) return go(afar(FORGE_S), null);
  s.set({ panel: null }); if (s.tool !== 'interact') s.setTool('interact');
  const yaw = (o.rot || 0) * Math.PI / 2;
  goAndDo(o.x, o.z, () => go({ x: o.x + Math.cos(yaw) * FORGE_DX, y: 0, z: o.z - Math.sin(yaw) * FORGE_DX, yaw, s: FORGE_S }, o.id), 2.4);
}
export function closeFogon() { if (useFogon.getState().open) { calmRun(); useFogon.getState().set({ open: null, item: null }); sfx('pop', 0.6); } }

/** Templar con mineral azul (Pico): la pieza termina en el acto. true, o el motivo: 'late', 'poor' o 'fail'. */
export async function temperJob(id) {
  let why = 'fail';
  const ok = await once(`forge.${id}`, (c, j) => { const r = temperPlan(c, j, { id, forge: isForge(j), now: serverNow() }); if (typeof r === 'string') why = r; return r; }, {}, { at: ['crafts', id] });
  return ok || why;
}

/** Cobra el gesto de la fragua: una vez por trabajo, con lo que hay en el servidor. Devuelve lo que se ha adelantado (0,25-0,5), o el motivo: 'late' (ya estaba lista), 'twice' o 'fail'. */
export async function forgeJob(id, { hits = 0, memory = false } = {}) {
  let why = 'fail', cut = 0;
  const uid = st().user.uid;
  const ok = await once(`forge.${id}`, (c, j) => {
    const r = forgePlan(c, j, { uid, id, hits, memory, now: serverNow() });
    if (typeof r === 'string') why = r; else cut = r[0].data.forged;
    return r;
  }, {}, { at: ['crafts', id] });
  return ok ? cut : why;
}
