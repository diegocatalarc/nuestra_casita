// «¿Qué hago ahora?»: el botón 💡 pegado al objetivo, su tarjeta (de una a tres cosas que se pueden hacer ya) y la ayuda que sale sola,
// un globo pequeño cuando se nota un atasco. Qué se dice lo decide game/hints.js; aquí solo cuándo, dónde y cómo se ve.
import { useEffect, useMemo } from 'react';
import { useGame } from '../store/gameStore';
import { useMesa } from '../store/mesaStore';
import { useFogon } from '../store/fogonStore';
import { firstTime, hintMode, loadHintMemory, saveHintMemory, useHints } from '../store/hintStore';
import { RULES, cardHints, countFail, failHint, hintsFor, mayOffer, offered, pickOffer, skipped, used } from '../game/hints';
import { townOf } from '../game/townLayout';
import { guidePos, objectiveFor, useScene } from '../game/story/director';
import { dayUTC } from '../game/logic';
import { serverNow } from '../game/time';
import { isTyping } from '../game/input';
import { me, npcPos } from '../game/runtime';
import { hintContext, runHint } from './hintActions';
import { dialogueNpc } from './DialogueModal';
import { Ico } from './Ico';
import { t } from '../i18n';
import './hints.css';

const G = useGame.getState;
const today = () => dayUTC(serverNow());

const PANEL_LABEL = {
  orders: () => t("Ver pedidos"), story: () => t("Abrir el diario"), market: () => t("Ir al Mercado"), build: () => t("Construir"), animals: () => t("Ver animales"), food: () => t("Comer o cocinar"),
  memories: () => t("Abrir Recuerdos"), project: () => t("Ver el proyecto"), today: () => t("Ver Hoy"), fishing: () => t("Pescar"), decor: () => t("Decorar"), land: () => t("Ver terrenos"),
};
const LABEL = { build: () => t("Construir"), mesa: () => t("Ir a la mesa"), pot: () => t("Ir a la olla"), plant: () => t("Plantar"), hand: () => t("Usar la mano"), sleep: () => t("Dormir") };
export const hintLabel = (a) => (a.type === 'panel' ? PANEL_LABEL[a.panel]?.() || t("Abrir") : LABEL[a.type]?.() || t("Llévame"));

/** Con esto delante no se ofrece nada: paneles, escenas, minijuegos, gestos, fotos, chat, sueño, pesca, conversación, tutorial, novedades… */
const COVER = '.overlay, .modal, .mini-overlay, .cookduo, .story-scene, .install-prompt, .tutorial, .les-say, .menu-pop, .loading-screen, .duobar, [role="menu"]';
export function hintsBusy() {
  const s = G(), sc = useScene.getState();
  return !s.couple?.players?.[s.user?.uid]?.avatar || !s.world || !!s.panel || s.sleeping || s.chatOpen || s.photoMode || !!s.play || !!s.playAsk || !!s.duo || !!s.duoAsk || s.fishState !== 'idle' || s.boating > 0
    || s.newsOpen || !!s.giftFound || !!s.away || !!s.viewMemory || !!s.travelFrom || !!s.ferry || s.tool === 'build' || s.tool === 'decor' || s.tool === 'fish'
    || useMesa.getState().open || !!useFogon.getState().open || !!sc.cur || sc.queue.length > 0 || !!dialogueNpc() || !!(me.climb || me.sled || me.soak || me.bench || me.duo || me.play || me.sleeping || me.dayEnd)
    || document.hidden || isTyping() || !!document.querySelector(COVER);
}

/** Vigila el atasco: cada segundo mira si se ha hecho algo útil; si no, y hay calma, ofrece UNA pista. */
function useHelper() {
  useEffect(() => {
    const w = { idle: 0, act: me.actUntil, fx: null, panel: null, found: null, best: Infinity, goal: null, stay: 0, fail: {}, due: null, last: performance.now() };
    if (typeof window !== 'undefined' && window.__nc) window.__nc.hints = { watch: w, rules: RULES, busy: hintsBusy, useHints, context: hintContext, list: () => hintsFor(G(), hintContext()) }; // solo con ?debug (pruebas)
    const stop = useGame.subscribe((s, p) => {
      if (s.toastMsg !== p.toastMsg && s.toastMsg && hintMode() === 'auto') { const f = countFail(w.fail, s.toastMsg.text, performance.now()); if (f) w.due = { f, at: performance.now() }; }
    });
    const useful = () => { // sembrar, recoger, fabricar, abrir algo, ir de camino o acercarse al objetivo
      const s = G(), obj = objectiveFor(s), id = obj && `${obj.chapter.id}.${obj.step?.id}`, p = obj && guidePos(obj, npcPos, s.world, me.x, me.z, townOf(s)), found = Object.keys(s.couple?.discovered || {}).length;
      let yes = me.actUntil !== w.act || s.fx[s.fx.length - 1] !== w.fx || s.panel !== w.panel || found !== w.found || me.path.length > 0 || !!me.pending;
      if (id !== w.goal) { w.goal = id; w.best = Infinity; yes = true; }
      if (p?.x != null) { const d = Math.hypot(p.x - me.x, p.z - me.z); if (d < w.best - 3) { w.best = d; yes = true; } }
      Object.assign(w, { act: me.actUntil, fx: s.fx[s.fx.length - 1], panel: s.panel, found });
      return yes;
    };
    const tick = () => {
      const now = performance.now(), dt = Math.min(2500, now - w.last); w.last = now;
      const ui = useHints.getState(), s = G();
      if (hintsBusy()) { w.idle = 0; if (ui.bubble || ui.open) useHints.setState({ bubble: null, open: false }); return; }
      const did = useful();
      if (w.due && now - w.due.at > 12000) w.due = null;
      if (w.due && ui.bubble && !ui.bubble.id.startsWith('fail.')) { // lo que acaba de fallar tres veces importa más que el globo que ya estaba
        if (s.toastMsg && Date.now() - s.toastMsg.id < 3800) return;
        const m = loadHintMemory(s, today()), h = failHint(w.due.f, s, hintContext()); w.due = null;
        if (h && !m.shown.includes(h.id)) { saveHintMemory(s, offered(m, h.id, serverNow())); w.idle = 0; w.stay = 0; useHints.setState({ bubble: h }); return; }
      }
      if (ui.bubble) { w.idle = 0; w.stay += dt; if (did && w.stay > 6000 && me.actUntil > now - 1500) useHints.setState({ bubble: null }); else if (w.stay > RULES.stay) dismiss(); return; }
      if (did || ui.open) w.idle = 0; else w.idle += dt;
      if (hintMode() !== 'auto') { w.due = null; return; }
      if (!w.due && w.idle < RULES.idle) return;
      const m = loadHintMemory(s, today()), at = serverNow();
      if (!mayOffer(m, at)) { w.due = null; return; }
      if (s.toastMsg && at - s.toastMsg.id < 3800 && Date.now() - s.toastMsg.id < 3800) return; // el aviso del juego primero
      const ctx = hintContext(), h = (w.due && [failHint(w.due.f, s, ctx)].find((x) => x && !m.shown.includes(x.id))) || (w.due ? null : pickOffer(hintsFor(s, ctx), m));
      w.due = null; w.idle = 0; w.stay = 0;
      if (!h) return;
      saveHintMemory(s, offered(m, h.id, at));
      useHints.setState({ bubble: h });
    };
    const id = setInterval(tick, 1000);
    return () => { clearInterval(id); stop(); useHints.setState({ bubble: null, open: false }); };
  }, []);
}
/** Cerrar el globo sin usarlo (con la ✕ o dejándolo pasar): tres seguidos y no vuelve a salir hasta pulsar 💡. */
export function dismiss() { const s = G(); saveHintMemory(s, skipped(loadHintMemory(s, today()))); useHints.setState({ bubble: null }); }
function take(h) { const s = G(); saveHintMemory(s, used(loadHintMemory(s, today()))); runHint(h); }

export function HintButton({ label }) {
  const open = useHints((s) => s.open);
  const toggle = () => { const s = G(); if (!open) saveHintMemory(s, used(loadHintMemory(s, today()))); useHints.setState({ open: !open, bubble: null }); };
  return <button className={`hint-btn ${open ? 'on' : ''}`} onClick={toggle} aria-expanded={open} aria-label={t("¿Qué hago ahora?")} title={t("¿Qué hago ahora?")}><Ico id="pista" />{label && <span>{t("¿Qué hago ahora?")}</span>}</button>;
}

function Card() {
  // se recalcula al abrir y cada pocos segundos, no en cada cambio de la partida
  const beat = useGame((s) => Math.floor(s.now / 4000));
  const list = useMemo(() => cardHints(hintsFor(G(), hintContext())), [beat]);
  const close = () => useHints.setState({ open: false });
  useEffect(() => {
    const key = (e) => { if (e.code === 'Escape') close(); };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, []);
  return (<>
    <div className="hint-catch" onClick={close} />
    <div className="hint-card" role="dialog" aria-label={t("¿Qué hago ahora?")}>
      <div className="hint-head"><b>{t("¿Qué hago ahora?")}</b><button className="hint-x" onClick={close} aria-label={t("Cerrar")}>✕</button></div>
      <div className="hint-list">{list.map((h, i) => (
        <div key={h.id} className={`hint-row ${i ? '' : 'first'}`} data-hint={h.id}>
          <span className="hint-emo">{h.emoji}</span>
          <div><b>{h.title}</b><p>{h.how}</p>{h.action && <button className={`btn ${i ? 'ghost' : 'primary'} hint-go`} onClick={() => take(h)}>{hintLabel(h.action)}</button>}</div>
        </div>
      ))}
      {!list.length && <p className="hint-none">{t("Nada pendiente: pasea y disfruta del Valle.")}</p>}</div>
    </div>
  </>);
}

function Bubble({ h }) {
  return (
    <div className={`hint-bubble ${h.kind === 'story' ? 'story' : ''}`} role="status" data-hint={h.id}>
      <button className="hint-x" onClick={dismiss} aria-label={t("Cerrar")}>✕</button>
      <b>{h.emoji} {h.title}</b><p>{h.how}</p>
      {h.action && <button className="btn primary hint-go" onClick={() => take(h)}>{hintLabel(h.action)}</button>}
    </div>
  );
}

/** Va dentro del bloque del objetivo: se abre justo debajo. */
export default function Hints() {
  const open = useHints((s) => s.open), bubble = useHints((s) => s.bubble), any = open || !!bubble;
  useHelper();
  useEffect(() => { document.documentElement.toggleAttribute('data-hint', any); return () => document.documentElement.removeAttribute('data-hint'); }, [any]); // el aviso de arriba se aparta
  return open ? <Card /> : bubble ? <Bubble h={bubble} /> : null;
}

/** Una línea la primera vez que se usa algo que no se explica solo. */
export function FirstTime({ id, children }) {
  const first = useMemo(() => firstTime(G(), id, today()), [id]);
  return first ? <p className="hint-first">💡 {children}</p> : null;
}
