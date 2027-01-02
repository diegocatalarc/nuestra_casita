// Acciones de la historia del Valle (motor de misiones). Escribe solo con commit(); los campos viven en couple.story.
import { townOf, withTown } from '../townLayout';
import { CHAPTERS } from '../story/chapters';
import { currentChapter, chapterStatus, canClaim, stepMark, hasStory, storyOf } from '../story/engine';
import { totalsSnapshot, presenceWho, placeOf, stepGot, HOST_SPOT, WARM_EMOTES, WARM_DUOS, DUO_HUG, ACTION_TYPES } from '../story/conditions';
import { castById, ISLE_CAST } from '../story/characters';
import { AVATAR_LOCKS, ZONES, lockKey } from '../constants';
import { valleyDock } from '../austral';
import { me, others, npcPos, company } from '../runtime';
import { serverNow } from '../time';
import { sfx } from '../audio';
import { plot } from '../story/plot';
import { t } from '../../i18n';
import { st, commit, coinOp, gain, heartOps, once, taken, toast, logActivity } from './core';

// Operaciones en vuelo: la nube tarda en devolver el snapshot y un doble clic (o dos ticks) no debe pagar/marcar dos veces.
const inflight = new Map(); // clave → instante de caducidad
const busy = (key, ms = 6000) => {
  const now = Date.now();
  if ((inflight.get(key) || 0) > now) return true;
  inflight.set(key, now + ms);
  return false;
};

/** Solo para tests: olvida las operaciones en vuelo. */
export const resetStoryInflight = () => { inflight.clear(); alone = null; company.host = company.back = null; };

const markOp = (chapterId, stepId, uid, extra = {}) => ({ op: 'patch', data: { [`story.steps.${chapterId}.${stepId}`]: { done: true, at: serverNow(), by: uid, ...extra } } });
/** Apunta una parte de un paso (un vecino con quien se ha hablado, un gesto) sin darlo por hecho: lo cierra el tick. */
const gotOp = (chapterId, stepId, key) => ({ op: 'patch', data: { [`story.steps.${chapterId}.${stepId}.got.${key}`]: true } });
const chaptersNow = () => CHAPTERS;

/** Inicializa couple.story con la base de contadores (lo que ya se hizo antes no cuenta). Idempotente. */
export function startStory() {
  const s = st();
  if (!s.couple || !s.coupleId || !s.user || hasStory(s)) return;
  if (busy('start', 15000)) return;
  commit([{ op: 'patch', data: { story: { chapter: 1, steps: {}, base: totalsSnapshot(s.couple), claimed: {}, pieces: 0, flags: {} } } }]);
}

/** Marca un paso de acción (deliver / talk / together / dusk) como hecho. payload: { npc? } para talk. */
export function completeStep(stepId, payload = {}) {
  const s = st();
  if (!hasStory(s)) return false;
  const ch = currentChapter(s, chaptersNow());
  if (!ch) return false;
  const step = ch.steps.find((x) => x.id === stepId);
  if (!step || stepMark(storyOf(s), ch.id, stepId)) return false;
  const cond = step.cond || {};
  if (!ACTION_TYPES.includes(cond.type)) return false;
  if (cond.type === 'talk' && payload.npc !== cond.npc) return false;
  if (busy(`step:${ch.id}.${stepId}`)) return false;
  const ops = [markOp(ch.id, stepId, s.user.uid)], told = () => { sfx('love'); toast(t("📜 Paso cumplido: {0}", [step.text || ''])); };
  if (cond.type === 'deliver') {
    const n = cond.n || 1;
    if ((s.couple.inventory?.[cond.item] || 0) < n) { inflight.delete(`step:${ch.id}.${stepId}`); toast(t("Todavía falta algo para poder entregarlo")); return false; }
    ops.push(gain(cond.item, -n));
    once(`step.${stepId}`, (c) => (stepMark(storyOf({ ...s, couple: c }), ch.id, stepId) ? 'done' : (c.inventory?.[cond.item] || 0) < n ? 'poor' : ops), { done: t("🤝 Ya está entregado: alguien de la casita ha llegado antes."), poor: t("Todavía falta algo para poder entregarlo") })
      .then((ok) => { if (ok) told(); else inflight.delete(`step:${ch.id}.${stepId}`); });
    return true;
  }
  commit(ops);
  told();
  return true;
}

/** Atajo para el diálogo: la persona ha hablado con un vecino → marca el paso 'talk' del capítulo actual si lo hay. */
export function storyTalk(npc) {
  const s = st();
  const ch = hasStory(s) && currentChapter(s, chaptersNow());
  const ask = ch && ch.steps.find((x) => x.cond?.type === 'talks' && x.cond.npcs.includes(npc));
  if (ask && !stepMark(storyOf(s), ch.id, ask.id) && !stepGot(s.couple, { chapterId: ch.id, stepId: ask.id })[npc]) {
    if (busy(`got:${ch.id}.${ask.id}.${npc}`)) return false;
    commit([gotOp(ch.id, ask.id, npc)]);
    sfx('love');
    return true;
  }
  const step = ch && ch.steps.find((x) => x.cond?.type === 'talk' && x.cond.npc === npc);
  return step ? completeStep(step.id, { npc }) : false;
}

/** Entrega recompensa del capítulo y avanza. Idempotente (ni doble clic ni dos veces). */
export function claimStoryChapter(chapterId) {
  const s = st();
  const ch = currentChapter(s, chaptersNow());
  if (!ch || ch.id !== chapterId || !canClaim(s, ch, chaptersNow())) return false;
  if (busy(`claim:${chapterId}`, 10000)) return false;
  const rw = ch.reward || {};
  once(`claim.${chapterId}`, (c) => {
    const v = { ...s, couple: c };
    if (currentChapter(v, chaptersNow())?.id !== chapterId || !canClaim(v, ch, chaptersNow())) return 'done';
    const ops = [], data = {};
    if (rw.coins) ops.push(coinOp(rw.coins));
    if (rw.hearts) ops.push(...heartOps(rw.hearts));
    for (const [item, n] of Object.entries(rw.items || {})) ops.push(gain(item, n));
    for (const u of [].concat(rw.unlock || [])) {
      data[`story.flags.${u}`] = true;
      if (AVATAR_LOCKS[u]) data[`unlocks.${lockKey(u)}`] = true; // prenda/decoración de catálogo
    }
    if (rw.piece) ops.push({ op: 'inc', field: 'story.pieces', by: rw.piece });
    if (rw.zone) { if (c.zones?.[rw.zone]) ops.push(coinOp(ZONES[rw.zone].coins)); else data[`zones.${rw.zone}`] = true; } // ya comprado: se devuelve
    Object.assign(data, {
      [`story.claimed.${ch.id}`]: true,
      'story.chapter': (storyOf(v).chapter || 1) + 1,
      'story.base': totalsSnapshot(c), // el siguiente capítulo cuenta desde ahora
    });
    return [...ops, { op: 'patch', data }];
  }, taken()).then((ok) => {
    if (!ok) return inflight.delete(`claim:${chapterId}`);
    logActivity('story', ch.title || '');
    sfx('love');
    toast(t("📖 ¡Capítulo completado! {0}", [ch.title || '']));
  });
  return true;
}

/** Las demás personas conectadas ahora mismo (aunque aún no se sepa dónde están). */
function peopleOnline(s) {
  const list = Object.entries(others).filter(([u, o]) => u !== s.user.uid && o?.online).map(([, o]) => o);
  return list.length || !s.partner?.online ? list : [{}];
}
/** Observación de presencia con lo que hay en el runtime (no React). */
const observe = (s) => ({ others: peopleOnline(s), me: { x: me.x, z: me.z }, hour: s.env?.hour ?? 0, chatOpen: !!s.chatOpen, dock: valleyDock(s.world), town: townOf(s) });

// En solitario hay que estar un momento en el sitio: da tiempo a ver llegar al vecino y a saber si hay alguien más conectado (al entrar tarda un poco).
const ALONE_MS = 4000;
let alone = null; // { key, at }
const HOST_SEEN = 14; // casillas alrededor del sitio desde las que se ve esperar al vecino

/** Coloca al vecino que acompaña en el sitio del paso (los de la isla ya están en el suyo). */
function placeHost(cond, obs) {
  const npc = cond?.host, p = placeOf(cond, obs.dock, obs.town);
  if (company.host?.until > Date.now()) return; // acaba de cumplirse el paso: se queda un rato
  if (!npc || !p || obs.others.length || ISLE_CAST.some((c) => c.id === npc) || Math.hypot(obs.me.x - p.x, obs.me.z - p.z) > p.r + HOST_SEEN) { company.host = null; return; }
  const spot = cond.type === 'dusk' ? 'dusk' : cond.what, key = `${spot}|${obs.town.key}`; // si un edificio cambia de sitio, quien espera también
  if (company.host?.key !== key) company.host = { key, npc, ...((spot === 'clock' ? withTown(obs.town, 'clock', HOST_SPOT.clock) : HOST_SPOT[spot]) || { x: p.x - 1.6, z: p.z - 0.6 }) };
}

/** Gesto de cariño hecho ahora cerca de alguien → { key, npc, id } o null. */
function warmGesture(people) {
  if (me.duo?.state === 'on' && WARM_DUOS.includes(me.duo.kind)) return { key: me.duo.kind === 'hug' ? DUO_HUG : `d_${me.duo.kind}` };
  const id = String(me.act || '').replace(/^emo_/, '');
  if (!me.act?.startsWith('emo_') || !WARM_EMOTES.includes(id) || performance.now() - me.actUntil > 1500) return null;
  const close = (p) => p && !p.hidden && Math.hypot(p.x - me.x, p.z - me.z) <= 4;
  if (people.some(close)) return { key: `p_${id}` };
  const npc = Object.keys(npcPos).filter((k) => close(npcPos[k])).sort((a, b) => Math.hypot(npcPos[a].x - me.x, npcPos[a].z - me.z) - Math.hypot(npcPos[b].x - me.x, npcPos[b].z - me.z))[0];
  return npc ? { key: `${npc}_${id}`, npc, id } : null;
}

/** Cada segundo (App.jsx): arranca la historia y marca los pasos automáticos y de presencia ya cumplidos. */
export function tickStory() {
  const s = st();
  plot.chapter = hasStory(s) && currentChapter(s, chaptersNow()) ? storyOf(s).chapter || 1 : null; // clima de trama del capítulo activo
  if (!s.couple || !s.coupleId || !s.user || !chaptersNow().length) return;
  if (!hasStory(s)) return startStory();
  const ch = currentChapter(s, chaptersNow());
  if (!ch) { company.host = null; return; }
  const status = chapterStatus(s, ch), pending = status.steps.filter((r) => !r.done);
  const obs = observe(s);
  // En solitario los pasos de presencia van los últimos: si no, abrir la maleta «en casa» se cumpliría sin querer nada más empezar.
  const last = pending.length === 1 ? pending[0].step : null;
  placeHost(last?.cond, obs);
  let solo = null;
  const ops = [];
  for (const row of status.steps) {
    if (row.marked) continue;
    const cond = row.step.cond || {}, key = `step:${ch.id}.${row.step.id}`, got = stepGot(s.couple, { chapterId: ch.id, stepId: row.step.id });
    const extra = Object.keys(got).length ? { got } : {};
    if (!row.done) {
      if (cond.type === 'gesture') {
        const g = warmGesture(obs.others);
        if (g && !got[g.key] && !busy(`got:${ch.id}.${g.key}`)) {
          commit([gotOp(ch.id, row.step.id, g.key)]);
          if (g.npc) { company.back = { npc: g.npc, anim: `emo_${g.id}`, until: performance.now() + 2600 }; toast(t("{0} {1} te devuelve el gesto", [castById[g.npc]?.emoji || '💛', castById[g.npc]?.name || ''])); }
        }
      }
      const who = presenceWho(cond, obs);
      if (!who) continue;
      if (who === 'duo') extra.duo = true;
      else {
        if (row.step !== last) continue;
        solo = key;
        if (alone?.key !== key) alone = { key, at: Date.now() };
        if (Date.now() - alone.at < ALONE_MS) continue;
        extra.solo = cond.host || true;
      }
    }
    if (busy(key)) continue;
    if (extra.solo && company.host) company.host.until = Date.now() + 30000;
    ops.push(markOp(ch.id, row.step.id, s.user.uid, extra));
  }
  if (!solo) alone = null;
  if (ops.length) commit(ops);
}
