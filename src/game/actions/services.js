import { useMesa } from '../../store/mesaStore';
import { calmRun, useFogon } from '../../store/fogonStore';
import { CAPTION_MAX, albumPhotos } from '../photo';
import { townOf } from '../townLayout';
import { SERVICES, serviceSpot, millPlan, packArg, schoolPlan, serviceOpen, towerPlan } from '../services';
import { company, me, others } from '../runtime';
import { partnerUid } from '../../store/gameStore';
import { groundY } from '../sierra';
import { sfx } from '../audio';
import { serverNow } from '../time';
import { buildingAt } from '../logic';
import { t } from '../../i18n';
import { addMemory, goAndDo } from './base';
import { once, st, statOp, toast } from './core';
import { albumLimit } from './photos';
import { proposePlay } from './play';

// =====================================================================
//  LOS TRES SERVICIOS DEL PUEBLO (reglas en game/services.js)
// =====================================================================
/** Abre la vista de cerca. `walk`: antes se va andando. `item`: lo que se paga, si ya se ha elegido (en compañía). */
export function openService(id, { walk = false, item = null } = {}) {
  const s = st(), q = SERVICES[id] && serviceSpot(id, townOf(s));
  if (!q || !serviceOpen(s.couple, id)) return undefined;
  const go = () => {
    me.path = []; me.moving = false; calmRun(); useMesa.getState().set({ open: false, jobs: false, sheet: false }); st().set({ panel: null, hover: null });
    useFogon.getState().set({ open: id, at: { x: q.at[0], y: groundY(q.at[0], q.at[1]), z: q.at[1], yaw: q.at[2], s: 1, dist: q.dist }, item, decorId: null });
    if (!company.host) company.host = { key: 'service', npc: SERVICES[id].npc, x: q.host[0], z: q.host[1], until: Infinity }; // quien atiende se acerca
    sfx('pop');
  };
  if (!walk || buildingAt(s.buildings, Math.floor(q.go[0]), Math.floor(q.go[1]))) return go(); // una partida antigua puede tener algo construido justo ahí: se abre desde donde se esté
  s.set({ panel: null }); if (s.tool !== 'interact') s.setTool('interact');
  return goAndDo(q.go[0], q.go[1], go, 2);
}
/** Al cerrar, quien atendía vuelve a lo suyo. */
export const leaveService = () => { if (company.host?.key === 'service') company.host = null; };

const PLANS = { school: schoolPlan, tower: towerPlan };
/** Cobra y da, una sola vez entre las dos personas. Devuelve true, o el motivo: 'done', 'poor', 'pick', 'empty' o 'fail'. `duo`: el gesto ha sido entre dos. `out`: recibe lo que se ha apuntado (la copia local puede tardar en llegar). */
export async function useService(id, { pay, good = false, memory = false, duo = false }, out = {}) {
  let why = 'fail';
  const s = st(), pu = duo && partnerUid(s), o = { good, memory, uids: [s.user.uid, ...(pu ? [pu] : [])], pay, crops: pay }, ids = id === 'mill' ? Object.keys(s.animals || {}) : [];
  const ok = await once(`service.${id}`, (c, docs) => {
    const now = serverNow(), r = id === 'mill' ? millPlan(c, ids.map((k, i) => [k, docs?.[i]]), { ...o, now }) : PLANS[id](c, { ...o, now });
    if (typeof r === 'string') { why = r; return r; }
    Object.assign(out, r.find((x) => x.op === 'patch').data[`services.${id}`]);
    return id === 'mill' ? [...r, statOp('feed', out.n)] : r; // para la meta semanal, moler es dar de comer a cada uno
  }, {}, ids.length ? { at: ids.map((k) => ['animals', k]) } : {});
  if (ok) sfx(id === 'tower' ? 'bell' : 'love');
  return ok || why;
}

// ---------- En compañía ----------
/** La otra persona, si está conectada y en el pueblo (a unos pasos del sitio). */
export function serviceMate(id) { const u = partnerUid(st()), o = u && others[u], [x, z] = serviceSpot(id, townOf(st())).go; return o?.online && !o.inside && Math.hypot(o.x - x, o.z - z) < 14 ? o : null; }
export const askService = (id, pay) => proposePlay('serv', packArg(id, pay));
/** El dibujo que Lola hace de los dos en el huerto, para el álbum. */
export function keepDrawing(image) {
  const s = st();
  if (albumPhotos(s.memories).length >= albumLimit()) { toast(t("El álbum está lleno ({0} fotos): quitad alguna para hacer sitio", [albumLimit()])); return false; }
  addMemory({ kind: 'photo', cam: true, title: t("El huerto de la escuela, por Lola").slice(0, CAPTION_MAX), text: '', image, both: true, day: s.env.day, season: s.env.season });
  return true;
}
