// Animaciones de pareja: proponer, aceptar, colocarse y soltarse. Sin escrituras en la base salvo el premio al terminar.
import { useGame, partnerUid } from '../../store/gameStore';
import { DUO, DUO_RANGE, DUO_ASK_MS, duoFacing, duoSlot, parseDuo, duoRewardReady } from '../duo';
import { coupleLevel, duoLevel } from '../love';
import { me, others } from '../runtime';
import { blockedPoint } from '../movement';
import { serverNow } from '../time';
import { sfx } from '../audio';
import { t } from '../../i18n';
import { goAndDo } from './base';
import { commit, fx, heartOps, logActivity, st, statOp, toast } from './core';

const busy = (p) => !!(p.sled || p.soak || p.bench || p.anim === 'soak' || p.anim === 'bench' || p.anim?.startsWith?.('sled') || p.fish || p.boat || p.mount || p.sleeping || p.anim === 'sleep' || p.anim === 'fish' || p.anim === 'reel');
const partner = () => { const u = partnerUid(st()); const o = u && others[u]; return o?.online ? o : null; };
const dist = (o) => Math.hypot(o.x - me.x, o.z - me.z);
let answered = null; // última propuesta ya respondida (para no volver a mostrarla)

function put(d) {
  me.duo = d;
  useGame.setState({ duo: d ? { kind: d.kind, state: d.state, role: d.role } : null });
}
const setState = (state) => { me.duo.state = state; put(me.duo); };

/** Proponer una animación a la pareja. */
export function proposeDuo(kind) {
  const o = partner();
  if (!DUO[kind]) return false;
  if (coupleLevel(st().couple) < duoLevel(kind)) { toast(t("🔒 Este gesto se abre en el nivel de pareja {0}", [duoLevel(kind)])); return false; }
  if (!o) { toast(t("Tu pareja no está conectada")); return false; }
  if (busy(me)) { toast(t("Ahora no puedes: termina lo que estás haciendo")); return false; }
  if (busy(o)) { toast(t("Tu pareja está ocupada ahora mismo")); return false; }
  if (dist(o) > DUO_RANGE) { toast(t("Acércate un poco más a tu pareja")); return false; }
  const ask = parseDuo(o.duo);
  if (ask?.state === 'ask' && ask.kind === kind) return acceptDuo(); // ya te lo estaba proponiendo: es un sí
  endDuo();
  put({ kind, state: 'ask', role: 'a', id: Math.random().toString(36).slice(2, 10), at: performance.now() });
  sfx('pop');
  return true;
}

/** Abrazar (tecla H y menú Pareja): el abrazo es una animación de pareja; el premio llega al terminar. */
export const hug = () => proposeDuo('hug');

/** Aceptar la propuesta de la pareja: caminar hasta su lado y empezar. */
export function acceptDuo() {
  const o = partner(), ask = o && parseDuo(o.duo);
  if (ask?.state !== 'ask') return false;
  if (busy(me)) { toast(t("Ahora no puedes: termina lo que estás haciendo")); return false; }
  if (me.duo) endDuo();
  answered = ask.id;
  useGame.setState({ duoAsk: null });
  put({ kind: ask.kind, state: 'go', role: 'b', id: ask.id, at: performance.now(), tries: 0 });
  approach();
  return true;
}

function approach() {
  const d = me.duo, o = partner();
  if (!d || !o) return endDuo();
  const ok = goAndDo(o.x, o.z, () => {
    const p = partner();
    if (me.duo !== d || !p) return;
    if (dist(p) > 2.4 && d.tries++ < 4) return approach(); // se ha movido mientras llegabas
    d.t0 = performance.now(); d.snap = 0; d.w = 1;
    setState('on'); sfx('love');
  }, 1.7);
  if (!ok) endDuo();
}

/** «Ahora no»: se avisa con suavidad y la propuesta desaparece. */
export function declineDuo() {
  const o = partner(), ask = o && parseDuo(o.duo);
  useGame.setState({ duoAsk: null });
  if (!ask) return;
  answered = ask.id;
  if (!me.duo) put({ kind: ask.kind, state: 'no', role: 'b', id: ask.id, at: performance.now() });
}

/** Terminar (soltarse, cancelar o porque se acabó). */
export function endDuo() {
  const d = me.duo;
  if (!d) return;
  put(null);
  if (d.state === 'go') { me.path = []; me.pending = null; }
  if (d.state === 'on' && d.role === 'b' && blockedPoint(me.x, me.z)) { const o = partner(); if (o) { me.x = o.x; me.z = o.z; } }
}

function reward(kind) {
  const now = serverNow();
  if (!duoRewardReady(st().couple, kind, now)) return;
  if (kind === 'hug') {
    commit([{ op: 'patch', data: { lastHug: now } }, ...heartOps(3), statOp('hug', 1)]);
    logActivity('hug');
    toast(t("🤗 Abrazo: +3 💗"));
    return;
  }
  commit([{ op: 'patch', data: { [`duoDay.${kind}`]: Math.floor(now / 86400000) } }, ...heartOps(2)]);
  toast(t("{0} Un ratito juntos: +2 💗", [DUO[kind].emoji]));
}

const turnTo = (rot, k) => { let a = rot - me.rot; while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; me.rot += a * k; };

/**
 * Un paso por fotograma (lo llama scene/Players.jsx). `input` = se está pulsando una tecla de movimiento.
 * Devuelve true si la animación controla la posición y no hay que mover al personaje de la forma normal.
 */
export function updateDuo(dt, input) {
  const o = partner(), od = o ? parseDuo(o.duo) : null, now = performance.now();
  // propuesta entrante (para el aviso en pantalla)
  const inc = od?.state === 'ask' && od.id !== answered && !(me.duo?.state === 'on') ? od : null;
  if ((st().duoAsk?.id || null) !== (inc?.id || null)) { useGame.setState({ duoAsk: inc }); if (inc) sfx('pop'); }

  const d = me.duo;
  if (!d) return false;
  const conf = DUO[d.kind], same = od?.id === d.id ? od : null;
  if (d.state === 'no') { if (now - d.at > 1500) put(null); return false; }
  if (!o || busy(me) || busy(o)) { endDuo(); return false; }

  if (d.state === 'ask') {
    if (same?.state === 'no') { endDuo(); toast(t("Tu pareja prefiere dejarlo para luego 💗")); return false; }
    if (same?.state === 'go') { d.seen = true; if (!input) { me.path = []; me.pending = null; } }
    if (same?.state === 'on') {
      me.path = []; me.pending = null;
      if (conf.front) me.rot = duoFacing(d.kind, me, o, (x, z) => !blockedPoint(x, z));
      d.t0 = now; d.snap = 0; d.w = 1;
      d.cx = me.x + Math.sin(me.rot) * conf.sep / 2; d.cz = me.z + Math.cos(me.rot) * conf.sep / 2;
      setState('on'); sfx('love');
      return false;
    }
    // los dos han propuesto lo mismo a la vez: manda la propuesta de id menor
    if (od?.state === 'ask' && od.kind === d.kind && od.id < d.id) { acceptDuo(); return false; }
    if ((d.seen && !same) || (!d.seen && now - d.at > DUO_ASK_MS)) endDuo();
    return false;
  }

  if (d.state === 'go') {
    if (!same || input || now - d.at > 15000 || (!me.pending && !me.path.length)) endDuo();
    return false;
  }

  // en marcha
  if (!same || (d.role === 'a' && same.state !== 'on')) { endDuo(); return false; }
  if ((input || me.path.length) && !(d.kind === 'hands' && d.role === 'a')) { endDuo(); return false; }
  // manda el reloj de quien propuso (da el premio al acabar); quien acepta empezó un instante antes y espera a que suelte
  if (conf.ms && now - d.t0 > conf.ms + (d.role === 'b' ? 2500 : 0)) { if (d.role === 'a') reward(d.kind); endDuo(); return false; }
  if (d.kind === 'hands' && d.role === 'a' && !d.paid && now - d.t0 > 10000) { d.paid = true; reward('hands'); }
  if (conf.fx && now - (d.fxAt || 0) > 1100) { d.fxAt = now; fx(conf.fx, (me.x + o.x) / 2, (me.z + o.z) / 2); }
  d.snap = Math.min(1, d.snap + dt * 2.2);
  if (d.role === 'a') {
    if (d.kind === 'hands') return false; // quien lleva camina con normalidad
    if (d.kind === 'dance' || d.kind === 'spin') { me.rot += dt * (d.kind === 'spin' ? 2 * Math.min(1, Math.max(0, now - d.t0) / 1200) : 1.15); me.x = d.cx - Math.sin(me.rot) * conf.sep / 2; me.z = d.cz - Math.cos(me.rot) * conf.sep / 2; }
    me.moving = false;
    return true;
  }
  const p = followSlot(d, o, dt), k = d.snap >= 1 ? 1 : Math.min(1, dt * 12);
  me.x += (p.x - me.x) * k; me.z += (p.z - me.z) * k; turnTo(p.rot, k);
  me.moving = d.kind === 'hands' && /w_a$/.test(o.anim || '');
  return true;
}

/** Sitio de quien acompaña; si a su lado hay un árbol o un muro, pasa detrás con suavidad. */
export function followSlot(d, lead, dt) {
  const side = duoSlot(d.kind, lead, 1);
  const want = !DUO[d.kind].front && blockedPoint(side.x, side.z) ? 0 : 1;
  d.w += (want - d.w) * Math.min(1, dt * 6);
  return duoSlot(d.kind, lead, d.w);
}
