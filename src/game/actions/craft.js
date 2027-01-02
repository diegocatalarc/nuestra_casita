import { partnerUid } from '../../store/gameStore';
import { ITEMS, ALL_RECIPES as RECIPES, STATIONS, CRAFT, MINE, lockKey } from '../constants';
import { serverNow, fmtDuration } from '../time';
import { towerBoost, towerUse } from '../services';
import { canAfford, newId, stationPlaced, recipeStatus, craftDur, jobList, recipeOwned } from '../logic';
import { me } from '../runtime';
import { sfx } from '../audio';
import { t } from '../../i18n';
import { sendChat } from './chat';
import { commit, doAnim, fx, once, spend, st, statOp, taken, toast, xpOp } from './core';
import { loot } from './explore';
import { WORK_BY_ID, workOpen } from '../story/works';
import { CHAPTERS } from '../story/chapters';
import { knowsRecipe } from '../patterns';
import { pinDone } from '../../store/pinStore';

// =====================================================================
//  CRAFTEO
// =====================================================================
export const recipeLabel = (id) => { const r = RECIPES[id]; if (r.label) return r.label; const k = Object.keys(r.out)[0]; return ITEMS[k]?.label || id; };
export const recipeInfo = (id) => { const r = RECIPES[id]; const k = Object.keys(r.out)[0]; return { label: r.label || ITEMS[k]?.label || id, emoji: r.emoji || ITEMS[k]?.emoji || '🛠️', desc: r.desc || '' }; };

let flying = false; // con la torre, el trabajo aparece cuando contesta el servidor: hasta entonces no se empieza otro
export function startCraft(id, fromRequest = null) {
  const s = st(), r = RECIPES[id], now = serverNow();
  if (!r) return;
  if (flying) return toast(t("Un momento: se está apuntando el trabajo anterior"));
  if (!stationPlaced(s.decor, r.station)) return toast(t("Necesitas colocar «{0}» con Construir › Decorar", [STATIONS[r.station].label]));
  if (!recipeStatus(s.couple, r).ok) return toast(t("Receta aún bloqueada"));
  if (r.work && !workOpen(s.couple.story, WORK_BY_ID[r.work], CHAPTERS)) return toast(t("🔒 Esta obra se abre más adelante en la historia"));
  if (recipeOwned(s.couple, r)) return toast(t("Ya tienes esta prenda"));
  if (jobList(s.crafts).length >= CRAFT.slots) return toast(t("Ya hay {0} trabajos en marcha. Recoge alguno.", [CRAFT.slots]));
  if (!canAfford(s.couple.inventory, r.in)) return toast(t("Faltan materiales"));
  const key = newId('k'), ops = (c) => {
    const dur = craftDur(c, r, now), use = towerUse(c, now); // con la torre en marcha: menos tiempo, y se gasta una en la misma operación
    return [...spend(r.in), { op: 'set', col: 'crafts', id: key, data: { recipe: id, by: s.user.uid, start: now, dur, end: now + dur * 1000, state: 'work', assisted: false, ...(use.length ? { tower: true } : {}) } }, ...(fromRequest ? [{ op: 'del', col: 'crafts', id: fromRequest }] : []), ...use];
  };
  if (towerBoost(s.couple, now) && globalThis.navigator?.onLine !== false) { // las que quedan son de las dos personas: decide el servidor (sin conexión se apunta y se resta al volver)
    let dur = 0, left = null; flying = true;
    return once(null, (c, q) => { if (fromRequest && !q) return 'done'; if (!canAfford(c.inventory, r.in)) return 'mats'; const o = ops(c); dur = o.find((x) => x.op === 'set').data.dur; left = towerBoost(c, now)?.left ?? null; return o; },
      { ...taken(), mats: t("Faltan materiales") }, fromRequest ? { at: ['crafts', fromRequest] } : {}).then((ok) => { if (ok) started(id, r, dur, left); return ok; }).finally(() => { flying = false; });
  }
  const dur = craftDur(s.couple, r, now), left = towerBoost(s.couple, now)?.left ?? null; // antes de apuntarlo: al apuntar se gasta una
  commit(ops(s.couple));
  started(id, r, dur, left);
}
function started(id, r, dur, left = null) {
  pinDone('recipe', id);
  sfx('build'); doAnim('build', 1200);
  toast(left ? t("🕰️ Fabricando {0} ({1}), al compás de la torre. Le quedan {2}", [recipeLabel(id), fmtDuration(dur * 1000), left - 1]) : r.station === 'forge' ? t("🛠️ Fabricando {0} ({1}). En la fragua puedes terminarlo antes", [recipeLabel(id), fmtDuration(dur * 1000)]) : t("🛠️ Fabricando {0} ({1})", [recipeLabel(id), fmtDuration(dur * 1000)]));
}

/** La otra persona acelera un trabajo (−30 % del tiempo restante, una vez por trabajo) */
export async function assistCraft(jobId) {
  const s = st(), j = s.crafts[jobId], now = serverNow();
  if (!j || j.state !== 'work' || now >= j.end) return;
  if (j.by === s.user.uid) return toast(t("Este trabajo es tuyo: solo otra persona puede echarte una mano"));
  if (j.assisted) return toast(t("Ya le ayudaron con este trabajo"));
  // con lo que hay en el servidor: el gesto de la fragua también cambia la hora de terminar
  const ok = await once(`craft.help.${jobId}`, (_, q) => {
    const at = serverNow();
    if (!q || q.state !== 'work' || at >= q.end || q.assisted) return 'done';
    return [{ op: 'set', col: 'crafts', id: jobId, data: { assisted: true, end: at + (q.end - at) * (1 - CRAFT.assist) } }];
  }, {}, { at: ['crafts', jobId] });
  if (!ok) return;
  sfx('love'); doAnim('build', 1000);
  toast(t("🤝 ¡Ayuda enviada! El trabajo va más rápido"));
}

export async function collectCraft(jobId) {
  const s = st(), j0 = s.crafts[jobId], now = serverNow();
  if (!j0 || j0.state !== 'work' || now < j0.end) return;
  const r = RECIPES[j0.recipe], info = recipeInfo(j0.recipe);
  let msg;
  const ok = await once(`craft.${jobId}`, (_, j) => {
    if (!j || j.state !== 'work') return 'done';
    const ops = [{ op: 'del', col: 'crafts', id: jobId }, xpOp('craft', 4 + Math.round(r.dur / 40)), statOp('craft', 1)];
    if (r.work) ops.push({ op: 'patch', data: { [`works.${r.work}.makers.${j.by}`]: true } }); // quién hizo piezas (para «a cuatro manos»)
    msg = '';
    for (const [k, v] of Object.entries(r.out)) {
      if (k === 'unlock') { ops.push({ op: 'patch', data: { [`unlocks.${lockKey(v)}`]: true } }); msg = t("¡Nueva prenda en el Vestidor! 👗"); }
      else if (k === 'upgrade') { ops.push({ op: 'inc', field: `upgrades.${v}`, by: 1 }); msg = t("¡Mejora aplicada!"); }
      else { ops.push(...loot(k, v)); msg = `+${v} ${ITEMS[k].emoji}`; }
    }
    return ops;
  }, taken(), { at: ['crafts', jobId] });
  if (!ok) return;
  sfx('harvest');
  fx(`${info.emoji} ${msg}`, me.x, me.z);
  toast(t("🛠️ {0} listo: {1}", [info.label, msg]));
}

/** Apunta en el libro una receta que se acaba de dar con su forma en la mesa. Devuelve true si era nueva. */
export function discoverRecipe(id) {
  const s = st();
  if (!RECIPES[id] || RECIPES[id].work || knowsRecipe(s.couple, id)) return false;
  commit([{ op: 'patch', data: { [`recipes.${id}`]: true } }, xpOp('craft', 6)]);
  sfx('love');
  toast(t("📖 ¡Receta nueva en el libro: {0}!", [recipeLabel(id)]));
  return true;
}

/** Recoge solo los trabajos propios ya terminados (se llama cada segundo desde App). */
const collecting = new Set();
export function autoCollectCrafts() {
  const s = st(), now = serverNow();
  for (const j of jobList(s.crafts)) {
    if (!RECIPES[j.recipe] || j.by !== s.user.uid || now < j.end || collecting.has(j.id)) continue;
    collecting.add(j.id);
    setTimeout(() => collecting.delete(j.id), 8000);
    collectCraft(j.id);
  }
}

/** Pide a la otra persona que fabrique algo (aparece en la pizarra de la mesa y en el chat) */
export function requestCraft(id) {
  const s = st(), uid = s.user.uid, pu = partnerUid(s);
  if (!pu) return toast(t("Todavía no vive nadie más en la casita"));
  if (Object.values(s.crafts).filter((j) => j.state === 'request' && j.by === uid).length >= CRAFT.maxRequests) return toast(t("Ya tienes {0} peticiones abiertas", [CRAFT.maxRequests]));
  const info = recipeInfo(id);
  commit([{ op: 'set', col: 'crafts', id: newId('k'), data: { recipe: id, by: uid, state: 'request', at: serverNow() } }]);
  sendChat(t("🛠️ ¿Me fabricas {0} {1}, porfa? (Está en la pizarra de la mesa de trabajo)", [info.emoji, info.label]));
  toast(t("🙏 Petición enviada a {0}", [s.partner.name]));
}
export function cancelRequest(id) { commit([{ op: 'del', col: 'crafts', id }]); }

/** Efectos de las mejoras fabricadas */
export const boatSpeedMult = (couple) => 1 + 0.25 * (couple?.upgrades?.boat || 0);
export const mineSwings = (couple) => MINE.swings + 4 * (couple?.upgrades?.pick || 0);


