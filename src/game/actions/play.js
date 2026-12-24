// Actividades para dos en directo: invitar, aceptar, intercambiar datos y salir. Viajan por la presencia (sin escrituras en la base).
import { useGame, partnerUid } from '../../store/gameStore';
import { PLAY_ASK_MS, parsePlay } from '../play';
import { me, others } from '../runtime';
import { sfx } from '../audio';
import { t } from '../../i18n';
import { endDuo } from './duo';
import { st, toast } from './core';

const partner = () => { const u = partnerUid(st()), o = u && others[u]; return o?.online ? o : null; };
let answered = null, listener = null, lastRaw = null;

function put(p) {
  me.play = p; lastRaw = null;
  useGame.setState({ play: p ? { id: p.id, kind: p.kind, state: p.state, role: p.role, arg: p.arg } : null });
}
/** Lo que manda la pareja llega aquí ({…datos}). Un solo oyente: la ventana de la actividad abierta. */
export function onPlayData(cb) { listener = cb; lastRaw = null; return () => { if (listener === cb) listener = null; }; }
/** Publica mis datos en vivo (sustituyen a los anteriores; salen en la siguiente presencia, cada 100 ms). */
export function sendPlay(d) { if (me.play) me.play.d = d; }
/** La actividad ha terminado bien: si la pareja cierra, no se cierra la mía. */
export function donePlay() { if (me.play) me.play.done = true; }

export function proposePlay(kind, arg = null) {
  const o = partner();
  if (!o) { toast(t("Tu pareja no está conectada")); return false; }
  if (me.sleeping) { toast(t("Ahora no puedes: termina lo que estás haciendo")); return false; }
  if (o.anim === 'sleep' || parsePlay(o.play)?.state === 'on') { toast(t("Tu pareja está ocupada ahora mismo")); return false; }
  const ask = parsePlay(o.play);
  if (ask?.state === 'ask' && ask.kind === kind && ask.arg === arg) return acceptPlay(); // ya te lo proponía: es un sí
  put({ kind, arg, state: 'ask', role: 'a', id: Math.random().toString(36).slice(2, 10), at: performance.now() });
  st().set({ panel: null });
  sfx('pop');
  return true;
}

export function acceptPlay() {
  const o = partner(), ask = o && parsePlay(o.play);
  if (ask?.state !== 'ask') return false;
  if (me.sleeping) { toast(t("Ahora no puedes: termina lo que estás haciendo")); return false; }
  endDuo();
  answered = ask.id;
  st().set({ playAsk: null, panel: null });
  put({ kind: ask.kind, arg: ask.arg, state: 'on', role: 'b', id: ask.id, at: performance.now() });
  sfx('love');
  return true;
}

export function declinePlay() {
  const ask = parsePlay(partner()?.play);
  useGame.setState({ playAsk: null });
  if (!ask) return;
  answered = ask.id;
  if (!me.play) put({ kind: ask.kind, arg: ask.arg, state: 'no', role: 'b', id: ask.id, at: performance.now() });
}

export function endPlay() { if (me.play) put(null); }

/** Se llama con cada mensaje de presencia y cada 100 ms (scene/Players.jsx): no depende de que el mundo se esté dibujando. */
export function updatePlay() {
  const o = partner(), od = o ? parsePlay(o.play) : null, p = me.play, now = performance.now();
  const inc = od?.state === 'ask' && od.id !== answered && p?.state !== 'on' ? od : null;
  if ((st().playAsk?.id || null) !== (inc?.id || null)) { useGame.setState({ playAsk: inc }); if (inc) sfx('pop'); }
  if (!p) return;
  const same = od?.id === p.id ? od : null;
  if (p.state === 'no') { if (now - p.at > 1500) put(null); return; }
  if (p.state === 'ask') {
    if (same?.state === 'no') { put(null); toast(t("Tu pareja prefiere dejarlo para luego 💗")); }
    else if (same?.state === 'on') { endDuo(); p.state = 'on'; put(p); st().set({ panel: null }); sfx('love'); }
    else if (od?.state === 'ask' && od.kind === p.kind && od.arg === p.arg && od.id < p.id) acceptPlay(); // los dos a la vez: manda la id menor
    else if (!o || now - p.at > PLAY_ASK_MS) { put(null); toast(t("No ha habido respuesta: probad más tarde")); }
    return;
  }
  if (!same) {
    if (!p.done) { put(null); toast(t("{0} ha salido de la partida", [st().partner.name])); }
    return;
  }
  if (listener && o.play !== lastRaw) { lastRaw = o.play; if (same.d) listener(same.d); }
}
