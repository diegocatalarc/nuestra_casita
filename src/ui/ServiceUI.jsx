// Escuela, molino y torre de cerca: la tarjeta (qué pide, qué da y cuándo vuelve), el gesto y el final. Reglas en game/services.js; dibujo en scene/Services.jsx.
// No se gasta nada hasta terminar. «Sin gesto» da el premio principal entero, y de un gesto fallido siempre se puede repetir.
import { useEffect, useRef, useState } from 'react';
import { useGame } from '../store/gameStore';
import { calmRun, fogonRun, useFogon } from '../store/fogonStore';
import { askService, closeFogon, donePlay, endPlay, keepDrawing, leaveService, onPlayData, openService, sendPlay, serviceMate, useService as serve } from '../game/actions';
import { ANIMALS, CROPS, ITEMS } from '../game/constants';
import { KNACK, knack, knows, project } from '../game/fogones';
import { MILL, SCHOOL, SERVICES, TOWER, beamGoal, beamStart, chainGame, fieldGame, millCost, millPick, millStock, payCount, readArg, schoolPick, serviceFrame, serviceState, sharedLanes, starCrops, towerPick, unproject, vaneGame } from '../game/services';
import { growHint, itemHint } from '../game/hintNeeds';
import { animalStats, dayUTC } from '../game/logic';
import { fmtDuration, serverNow } from '../game/time';
import { sfx } from '../game/audio';
import { t } from '../i18n';
import { hintContext, runHint } from './hintActions';
import { lolaDrawing } from './lolaDrawing';
import './fogon.css';
import './service.css';

const still = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const G = () => useGame.getState(), name = (k) => `${ITEMS[k]?.emoji || ''} ${ITEMS[k]?.label || k}`, list = (a) => a.length < 2 ? a.join('') : t("{0} y {1}", [a.slice(0, -1).join(', '), a[a.length - 1]]);
const TITLE = { school: () => t("Los surcos de la escuela"), mill: () => t("La molienda"), tower: () => t("Las pesas de la torre") };
const WHO = { school: 'Celia', mill: 'Tomás', tower: 'Íñigo' };
const HELLO = {
  school: () => t("«Tres surcos, tres cosechas ⭐ y mucha paciencia. Biel ya ha preguntado por qué. Lola, si las puede dibujar.»"),
  mill: () => t("«Los restos también se muelen. Aquí no se tira nada… y los animales no preguntan la fecha.»"),
  tower: () => t("«Sin cuerda, tic, el tiempo solo espera. Deme usted algo para las pesas y verá cómo cunde la tarde.»"),
};
const BYE = {
  school: () => t("«Ya está sembrado. Ahora toca lo difícil: no levantar la tierra para mirar. Lo digo por Biel.»"),
  mill: () => t("«Hala, todos servidos. No me lo agradezcas… bueno, un poco sí.»"),
  tower: () => t("«¿Lo oye? Tac… tac… No corre más el reloj: es usted quien llega antes.»"),
};
const GIVES = { school: () => t("{0} 🌿 compost", [SCHOOL.compost]), mill: () => t("comida para todos los animales"), tower: () => t("las {0} fabricaciones siguientes, en la mitad de tiempo", [TOWER.jobs]) };
const MORE = { school: () => t("+{0} de compost", [SCHOOL.extra]), mill: () => t("+{0} de cariño con cada animal", [MILL.bond]), tower: () => t("la primera, en un tercio del tiempo") };
const EVERY = { school: () => t("una vez por semana"), mill: () => t("una vez al día"), tower: () => t("una vez por semana") };
const DO = { school: () => t("Trazar los surcos"), mill: () => t("Girar la viga"), tower: () => t("Tirar de la cadena") };
const WHY = { done: () => t("🤝 Ya está hecho: se te han adelantado. No se ha gastado nada."), poor: () => t("Ya no queda lo que hacía falta: puede que alguien de la casita lo acabe de gastar."), pick: () => t("Han cambiado las cuentas: vuelve a elegir."), empty: () => t("Aún no hay animales en la casita."), fail: () => t("No se ha podido guardar. No se ha gastado nada: prueba otra vez.") };

const Dots = ({ n, of }) => <span className="fogon-dots" aria-hidden="true">{Array.from({ length: of }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</span>;
const Big = ({ x, y, s = 48, children }) => <text x={x} y={y} textAnchor="middle" fontSize={s} fontWeight="900" fill="#fff" stroke="#6b3416" strokeWidth={s * 0.2} paintOrder="stroke" strokeLinejoin="round">{children}</text>;
const Mem = ({ n }) => <small className="fogon-mem">{n >= KNACK ? t("🧠 De memoria") : t("🧠 {0} de {1}", [n, KNACK])}</small>;
function Toast() {
  const msg = useGame((s) => s.toastMsg), first = useRef(msg), [on, setOn] = useState(null);
  useEffect(() => { if (!msg || msg === first.current) return undefined; setOn(msg.text); const id = setTimeout(() => setOn(null), 3200); return () => clearTimeout(id); }, [msg]);
  return on ? <p className="fogon-toast" role="status">{on}</p> : null;
}

export default function ServiceUI() {
  const open = useFogon((s) => s.open);
  return SERVICES[open] ? <Service key={open} id={open} /> : null;
}
/** Aceptada la invitación, a cada persona se le abre el sitio con lo que se va a pagar. Lo monta ui/Play.jsx. */
export function ServicePlay({ play }) {
  useEffect(() => { const q = readArg(play.arg); if (!q) return endPlay(); calmRun(); openService(q.id, { item: { pay: q.pay, role: play.role } }); return undefined; }, []);
  return null;
}
export const serviceAsk = (arg, who) => { const q = readArg(arg); return q ? `${SERVICES[q.id].emoji} ${{ school: t("{0} te invita a trazar los surcos de la escuela", [who]), mill: t("{0} te invita a girar la viga del molino", [who]), tower: t("{0} te invita a dar cuerda a la torre", [who]) }[q.id]}` : t("{0} te invita", [who]); };
export const serviceEmoji = (arg) => SERVICES[readArg(arg)?.id]?.emoji || '🤝';

function Service({ id }) {
  const item = useFogon((s) => s.item), frame = useFogon((s) => s.frame), [turn, setTurn] = useState(0), [end, setEnd] = useState(null), card = !item || !!end;
  useEffect(() => {
    const fit = () => useFogon.getState().set({ frame: serviceFrame(id, window.innerWidth, window.innerHeight, card) });
    fit(); window.addEventListener('resize', fit); return () => window.removeEventListener('resize', fit);
  }, [id, card]);
  useEffect(() => { if (item) setEnd(null); }, [item]);
  useEffect(() => {
    document.documentElement.dataset.fogon = '1'; document.body.style.cursor = '';
    const key = (e) => { if (e.code === 'Escape') { e.preventDefault(); closeFogon(); } e.stopPropagation(); }; // aquí las flechas son del gesto: no echan a andar
    window.addEventListener('keydown', key, true);
    return () => { delete document.documentElement.dataset.fogon; window.removeEventListener('keydown', key, true); leaveService(); const p = G().play; if (p?.kind === 'serv') endPlay(); };
  }, []);
  /** Cobra y enseña el final. Devuelve lo que ha pasado. */
  const pay = async ({ after, ...o }) => { if (!o.good) calmRun(); const out = {}, r = await serve(id, o, out); setEnd({ ok: r === true, why: r, good: !!(o.good || o.memory), duo: !!o.duo, n: out.n, crops: out.crops, ...after?.(r, out) }); return r; };
  return (
    <div className={`fogon serv ${id}`} role="dialog" aria-modal="true" aria-label={TITLE[id]()}>
      <button className="fogon-pill exit" onClick={closeFogon}>← {t("Volver")}</button>
      {frame && (end ? <End id={id} end={end} side={frame.side} back={() => { calmRun(); useFogon.getState().set({ item: null }); setEnd(null); }} /> : item ? <Gesture key={`${turn}${item.role || ''}`} id={id} item={item} f={frame} pay={pay} show={setEnd} again={() => { calmRun(); setTurn((n) => n + 1); }} /> : <Card id={id} pay={pay} side={frame.side} />)}
      <Toast />
    </div>
  );
}

// ---------- La tarjeta ----------
/** Lo que falta para poder usarlo hoy: { text, hint } o null. */
export function serviceLack(id, s, ctx) {
  const c = s.couple, inv = c.inventory || {};
  if (id === 'school') {
    const have = starCrops(c); if (have.length >= SCHOOL.crops) return null;
    const next = Object.keys(CROPS).filter((k) => !have.includes(k) && !CROPS[k].shade && !CROPS[k].rare && Object.values(s.crops || {}).some((q) => q.type === k && !q.harvested))[0];
    return { text: t("Hacen falta tres cosechas ⭐ de cultivos distintos: hay {0}. Salen más a menudo regando las plantas mientras crecen y cambiando de cultivo.", [have.length]), hint: growHint(s, ctx, next || null) };
  }
  if (id === 'mill') {
    const n = Object.values(s.animals || {}).filter((a) => ANIMALS[a.type]).length;
    if (!n) return { text: t("En la casita aún no hay animales. Cuando llegue el primero, aquí se muele su comida."), hint: ctx.unlocked('animals') ? { how: t("Se eligen en Valle › Animales."), action: { type: 'panel', panel: 'animals' } } : null };
    const all = millStock(c).reduce((a, [, k]) => a + k, 0), need = millCost(n);
    return all >= need ? null : { text: t("Hacen falta {1} cosas entre restos 🍂 y cosecha (animales en casa: {0}): hay {2}.", [n, need, all]), hint: growHint(s, ctx, null) };
  }
  if (towerPick(c)) return null;
  const hints = ['slate', 'larch', 'crystal'].map((k) => itemHint(s, ctx, k, TOWER.cost[k] - (inv[k] || 0))), hint = hints.find((h) => h?.action && !h.wait) || hints.find(Boolean);
  return { text: t("Falta algo para las pesas: {0}.", [Object.entries(TOWER.cost).map(([k, n]) => `${name(k)} ${inv[k] || 0}/${n}`).join(' · ')]), hint };
}

function Card({ id, pay, side }) {
  const s = useGame(), c = s.couple, uid = s.user.uid, q = serviceState(c, id, s.now), [busy, setBusy] = useState(false), herd = Object.values(s.animals || {}).filter((a) => ANIMALS[a.type]), n = herd.length;
  const [sel, setSel] = useState(() => (id === 'school' ? schoolPick(c) : id === 'mill' ? millPick(c, n) : towerPick(c)));
  const lack = !q.done && serviceLack(id, s, hintContext()), known = knows(c, uid, id), mate = !q.done && serviceMate(id), asking = s.play?.kind === 'serv' && s.play.state === 'ask';
  const need = id === 'mill' ? millCost(n) : SCHOOL.crops, ok = !lack && (id === 'school' ? sel.length === need && sel.every((k) => starCrops(c).includes(k)) : id === 'mill' ? payCount(sel) === need : sel && (c.inventory?.[sel] || 0) >= TOWER.cost[sel]);
  const uninvite = () => { if (G().play?.kind === 'serv') endPlay(); }, alone = () => { uninvite(); calmRun(); useFogon.getState().set({ item: { pay: sel } }); }; // empezar a solas retira la invitación
  const go = async (o) => { if (busy || !ok) return; setBusy(true); uninvite(); await pay({ pay: sel, ...o }); setBusy(false); };
  if (q.done) return (
    <section className={`fogon-sheet serv-card ${side ? 'side' : ''}`}>
      <h2>{SERVICES[id].emoji} {TITLE[id]()}</h2>
      <p>{id === 'school' ? t("Esta semana crecen aquí: {0}.", [list(c.services.school.crops.map((k) => CROPS[k]?.label || k))]) : id === 'mill' ? t("Hoy ya se ha molido. Animales servidos: {0}.", [c.services.mill.n]) : q.left ? t("La torre está en marcha. Fabricaciones en la mitad de tiempo que quedan: {0}.", [q.left]) : t("Las pesas han llegado abajo: ya se han gastado las {0} fabricaciones.", [TOWER.jobs])}</p>
      <p className="serv-back">⏳ {t("Vuelve en {0}", [fmtDuration(q.back)])}</p>
      <button className="fogon-main hot" autoFocus onClick={closeFogon}>{t("Listo")}</button>
    </section>
  );
  const stock = id === 'mill' ? millStock(c) : [], left = id === 'mill' ? need - payCount(sel) : 0, hungry = id === 'mill' ? herd.filter((a) => animalStats(a, s.now).hunger > 0.05).length : 0;
  return (
    <section className={`fogon-sheet serv-card ${side ? 'side' : ''}`}>
      <h2>{SERVICES[id].emoji} {TITLE[id]()} {!lack && <Mem n={knack(c, uid, id)} />}</h2>
      <p className="serv-says">{HELLO[id]()}</p>
      <p className="serv-deal"><b>{t("Da")}</b> {GIVES[id]()} · {EVERY[id]()}. <span>✨ {t("Con el gesto")}: {MORE[id]()}.</span></p>
      {lack ? <>
        <p className="serv-lack">{lack.text}{lack.hint?.how ? ` ${lack.hint.how}` : ''}</p>
        <div className="fogon-acts">{lack.hint?.action && <button className="fogon-main hot" autoFocus data-act="llevame" onClick={() => { const h = lack.hint; closeFogon(); runHint(h); }}>{h2label(lack.hint.action)}</button>}<button className="fogon-skip" onClick={closeFogon}>{t("Volver")}</button></div>
      </> : <>
        <p className="serv-ask"><b>{t("Pide")}</b> {id === 'school' ? t("3 cosechas ⭐ distintas ({0} de 3)", [sel.length]) : id === 'mill' ? (left ? t("{0} cosas que moler: faltan {1}", [need, left]) : t("{0} cosas que moler (animales en casa: {1})", [need, n])) : t("una de estas")}{id === 'mill' && !hungry && <small> {t("Ahora mismo no hay hambre: puede esperar.")}</small>}</p>
        <div className="fogon-list" role="group" aria-label={t("Qué se entrega")}>
          {id === 'school' && starCrops(c).map((k) => <button key={k} data-pay={k} className={sel.includes(k) ? 'on' : ''} aria-pressed={sel.includes(k)} onClick={() => { sfx('tick'); setSel(sel.includes(k) ? sel.filter((x) => x !== k) : [...sel, k].slice(-SCHOOL.crops)); }}><span>{ITEMS[k].emoji}</span><b>{ITEMS[k].label}</b><small>⭐ {c.premium[k]}</small></button>)}
          {id === 'tower' && Object.entries(TOWER.cost).map(([k, m]) => { const have = c.inventory?.[k] || 0; return <button key={k} data-pay={k} disabled={have < m} className={sel === k ? 'on' : ''} aria-pressed={sel === k} onClick={() => { sfx('tick'); setSel(k); }}><span>{ITEMS[k].emoji}</span><b>{ITEMS[k].label}</b><small>{have}/{m}</small></button>; })}
          {id === 'mill' && stock.map(([k, have]) => { const star = k.endsWith('*'), it = ITEMS[k.replace('*', '')], m = sel[k] || 0, add = (d) => { sfx('tick'); setSel({ ...sel, [k]: m + d }); }; return <div key={k} className={`serv-step ${m ? 'on' : ''}`} data-pay={k} role="group" aria-label={it.label}><span>{it.emoji}{star && '⭐'}</span><b>{it.label}</b><small>{t("hay {0}", [have])}</small><div><button disabled={!m} aria-label={t("Quitar {0}", [it.label])} onClick={() => add(-1)}>−</button><i>{m}</i><button disabled={m >= have || !left} aria-label={t("Añadir {0}", [it.label])} onClick={() => add(1)}>+</button></div></div>; })}
        </div>
        <div className="fogon-acts">
          {known ? <button className="fogon-main hot" data-act="memoria" autoFocus disabled={busy || !ok} onClick={() => go({ memory: true })}>{t("De memoria ✨")}</button> : <button className="fogon-main hot" data-act="gesto" autoFocus disabled={!ok} onClick={() => { alone(); }}>{DO[id]()} ✨</button>}
          <button className="fogon-skip" data-act="sin" disabled={busy || !ok} onClick={() => go({})}>{t("Sin gesto")}</button>
          {known && <button className="fogon-skip" data-act="gesto" disabled={!ok} onClick={() => { alone(); }}>{DO[id]()}</button>}
          {mate && !asking && <button className="fogon-skip" data-act="juntos" disabled={!ok} onClick={() => askService(id, sel)}>🤝 {t("Con {0}", [s.partner.name])}</button>}
        </div>
      </>}
    </section>
  );
}
const h2label = (a) => (a.type === 'panel' ? t("Abrir") : t("Llévame"));

function End({ id, end, back, side }) {
  const win = end.ok || (end.why === 'done' && end.duo), { good } = end;
  const text = id === 'school' ? t("+{0} 🌿 compost. Esta semana crecerá aquí lo entregado: {1}.", [end.n, list((end.crops || []).map((k) => CROPS[k]?.label || k))])
    : id === 'mill' ? (good ? t("Animales servidos: {0}. A todos les ha gustado: +{1} de cariño.", [end.n, MILL.bond]) : t("Animales servidos: {0}.", [end.n]))
      : good ? t("Las {0} fabricaciones siguientes, en la mitad de tiempo, y la primera en un tercio. Vale hasta el lunes.", [TOWER.jobs]) : t("Las {0} fabricaciones siguientes, en la mitad de tiempo. Vale hasta el lunes.", [TOWER.jobs]);
  return (
    <section className={`fogon-sheet serv-card end ${side ? 'side' : ''}`}>
      {win ? <><h2>{good ? '✨' : SERVICES[id].emoji} {{ school: t("¡Sembrado!"), mill: t("¡A comer!"), tower: t("¡En marcha!") }[id]}</h2><p className="fogon-done" role="status">{text}</p><p className="serv-says">{BYE[id]()}</p>{end.drawn && <p>🖍️ {t("Lola os ha dibujado: está en el 📷 álbum.")}</p>}</> : <p className="fogon-done" role="status">{(WHY[end.why] || WHY.fail)()}</p>}
      <div className="fogon-acts"><button className="fogon-main hot" autoFocus onClick={win || end.why === 'done' ? closeFogon : back}>{win ? t("Listo") : t("Vale")}</button></div>
    </section>
  );
}

// ---------- El gesto ----------
const DUO = { school: 4, mill: 1, tower: 3 };
function Gesture({ id, item, f, pay, show, again }) {
  const s0 = G(), role0 = item.role || null, [role, setRole] = useState(role0), R = useRef(role0);
  const make = () => {
    const calm = still(), day = dayUTC(serverNow()), seed = s0.couple.seed || 1;
    return id === 'school' ? fieldGame({ calm, ...(role0 ? { lanes: sharedLanes(role0), need: 0 } : {}) }) : id === 'mill' ? vaneGame({ calm, start: beamStart(seed, day), goal: beamGoal(seed, day), duo: !!role0 }) : chainGame({ calm, role: role0 });
  };
  const game = useRef(null); game.current ||= make();
  const [ui, setUi] = useState({ phase: 'play', dots: 0 }), F = useRef(f), paid = useRef(false), sent = useRef({}), latch = useRef(0), seen = useRef(0), held = useRef(null), heard = useRef(null), hand = useRef(), ghost = useRef(), alive = useRef(true); F.current = f;
  const play = useGame((s) => (s.play?.kind === 'serv' ? s.play : null)), mateName = s0.partner?.name || '';

  // Entre dos: lo mío sale en `sendPlay` y lo suyo llega aquí
  useEffect(() => {
    if (!role0) return undefined;
    return onPlayData((d) => {
      const g = game.current; heard.current = d;
      if (id === 'school' && Array.isArray(d.l)) fogonRun.mate = { lanes: sharedLanes(role0 === 'a' ? 'b' : 'a').map((l, i) => ({ ...l, p: Math.max(0, Math.min(1, +d.l[i]?.[0] || 0)), dir: +d.l[i]?.[1] || 1, ok: d.l[i]?.[2] ?? null })) };
      if (id === 'mill' && Number.isFinite(d.o)) g.other = d.o;
      if (id === 'tower' && role0 === 'b') Object.assign(g, { v: +d.v || 0, set: !!d.s, n: Math.min(3, +d.n || 0), dots: Math.min(3, +d.n || 0), ...(d.n >= 3 ? { phase: 'end', good: true } : {}) });
      if (id === 'tower' && role0 === 'a' && d.k > seen.current) { seen.current = d.k; if (R.current) { const n = g.n; g.latch(); if (g.n > n) sfx('chop'); } }
      if (d.r && role0 === 'b' && !paid.current) { paid.current = true; donePlay(); finish(d.r === 'ok' ? true : d.r, d); }
    });
  }, []);
  /** El final de quien no ha cobrado. */
  const finish = (r, d) => { if (alive.current) show({ ok: r === true, why: r, good: true, duo: true, n: d.c, crops: item.pay, drawn: !!d.w }); };
  useEffect(() => { alive.current = true; return () => { alive.current = false; fogonRun.mate = null; }; }, []);
  // se ha ido a mitad: lo que quedaba pasa a quien sigue, con el vecino
  useEffect(() => {
    if (!role0 || (play && play.state === 'on') || !R.current || paid.current) return;
    const g = game.current; R.current = null; setRole(null);
    if (id === 'school') { g.adopt((fogonRun.mate?.lanes || sharedLanes(role0 === 'a' ? 'b' : 'a')).map((l) => ({ ...l, p: l.ok === null ? 0 : 1 }))); fogonRun.mate = null; }
    if (id === 'mill') g.duo = false;
    if (id === 'tower') { g.role = null; g.set = false; }
    G().toast(t("{0} ha tenido que irse: sigue con {1}. No se pierde nada.", [mateName, WHO[id]]));
  }, [play]);

  useEffect(() => {
    fogonRun.game = game.current; if (location.search.includes('debug')) window.__fogon = game.current;
    let raf = 0, last = performance.now(), key = '', n = 0, aligned = false;
    const loop = (now) => {
      const g = game.current, dt = Math.min(50, now - last), h = F.current; last = now; g.step(dt);
      if (g.dots > n) sfx(id === 'tower' ? 'chop' : 'harvest', 0.7); n = g.dots;
      const al = id === 'mill' && g.aligned(); if (al && !aligned) sfx('tick', 1.5); aligned = al;
      if (R.current) { // lo que viaja: lo mínimo
        const d = id === 'school' ? { l: g.lanes.map((l) => [+l.p.toFixed(2), l.dir, l.ok]) } : id === 'mill' ? { o: +g.own.toFixed(3) } : R.current === 'a' ? { v: +g.v.toFixed(2), s: g.set ? 1 : 0, n: g.n } : { k: latch.current };
        Object.assign(sent.current, d); sendPlay(sent.current);
      }
      const mine = g.phase === 'end', all = mine && (!R.current || id !== 'school' || (fogonRun.mate?.lanes || []).every((l) => l.ok !== null) && !!fogonRun.mate);
      // el trazo de la mano y la guía, que cambian por fotograma
      if (hand.current) {
        const p = id === 'school' ? g.tip() : id === 'mill' ? [Math.sin(g.angle()) * 0.67, Math.cos(g.angle()) * 0.67] : null;
        const [x, y] = id === 'tower' ? project(h, [0.16, 1.24 - g.v * 0.52 - 0.49, 0.08]) : p ? project(h, [p[0], id === 'school' ? 0.2 : 0.88, p[1]]) : [-99, -99]; hand.current.setAttribute('transform', `translate(${x} ${y})`);
      }
      const k = [g.phase, g.dots, g.down, g.last, g.calm, al, g.set, g.cur?.()?.z, g.cur?.()?.dir, all, g.tries, g.miss, g.v > 0.02].join();
      if (k !== key) { key = k; setUi({ phase: g.phase, dots: g.dots, down: g.down, last: g.last, al, set: g.set, all, good: g.good, why: g.why, lane: g.cur?.() || null, tries: g.tries || 0, miss: g.miss || 0, mid: g.v > 0.02 }); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop); return () => { cancelAnimationFrame(raf); };
  }, []);

  // Un dedo, el ratón o el teclado, en cualquier parte que no sea un botón
  const start = () => { const g = game.current; if (id === 'tower' && R.current === 'b') { if (g.set) { latch.current++; sfx('chop'); } else sfx('pop', 0.4); return false; } return true; };
  useEffect(() => {
    const other = (e) => e.target?.closest?.('button') && !e.target.closest('.serv-grip'), local = (e, y) => unproject(F.current, e.clientX, e.clientY, y), ang = (e) => { const [x, z] = local(e, 0.88); return Math.atan2(x, z); }, drop = () => Math.max(90, F.current.u * 0.3);
    const down = (e) => { if (e.button || other(e) || held.current != null || game.current.phase === 'end' || !start()) return; const g = game.current; held.current = e.pointerId; if (id === 'school') g.press(...local(e, 0.18)); else if (id === 'mill') g.press(ang(e)); else { g.press(); held.y = e.clientY; } };
    const move = (e) => { if (held.current !== e.pointerId) return; const g = game.current; if (id === 'school') { const p = local(e, 0.18); if (!g.down) g.press(...p); g.move(...p); } else if (id === 'mill') g.move(ang(e)); else g.move((e.clientY - held.y) / drop()); };
    const up = (e) => { if (held.current !== e.pointerId) return; held.current = null; if (e.type === 'pointercancel') game.current.cancel(); else game.current.release(); };
    const key = (e) => {
      const g = game.current, ok = ['Space', 'Enter'].includes(e.code); if (g.phase === 'end' || (ok && other(e))) return;
      if (id === 'school' && (ok || e.code === 'ArrowRight' || e.code === 'ArrowLeft')) { e.preventDefault(); g.key(); if (g.cur()) sfx('tick', 0.5); } else if (id === 'mill' && ['ArrowRight', 'ArrowLeft'].includes(e.code)) { e.preventDefault(); g.key(e.code === 'ArrowRight' ? 1 : -1); } else if (id === 'mill' && ok) { e.preventDefault(); if (!e.repeat) g.release(); } else if (id === 'tower' && R.current === 'b' && ok) { e.preventDefault(); if (!e.repeat) start(); } else if (id === 'tower' && e.code === 'ArrowDown') { e.preventDefault(); g.key(); } else if (id === 'tower' && (ok || e.code === 'ArrowUp')) { e.preventDefault(); if (!e.repeat) g.release(); }
    };
    const lost = () => { held.current = null; game.current.cancel(); }, hide = () => { if (document.hidden) lost(); }, ev = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up], ['blur', lost]];
    ev.forEach(([k, fn]) => window.addEventListener(k, fn)); window.addEventListener('keydown', key, true); document.addEventListener('visibilitychange', hide);
    return () => { ev.forEach(([k, fn]) => window.removeEventListener(k, fn)); window.removeEventListener('keydown', key, true); document.removeEventListener('visibilitychange', hide); };
  }, []);

  // Terminado: cobra una sola persona, una sola vez
  useEffect(() => {
    if (!ui.all || paid.current || (R.current === 'b')) return;
    if (!role0 && !ui.good) { sfx('pop'); return; }
    paid.current = true; sfx('love'); const duo = !!role0;
    setTimeout(() => pay({ pay: item.pay, good: true, duo, after: duo ? (r, out) => {
      const drawn = r === true && id === 'school' && keepDrawing(lolaDrawing(out.crops, Object.values(G().couple.players || {}).map((p) => p.name).slice(0, 2), out.week));
      if (R.current) { Object.assign(sent.current, { r: r === true ? 'ok' : r, c: out.n || 0, w: drawn ? 1 : 0 }); sendPlay(sent.current); donePlay(); } // en el mismo objeto: el bucle puede volver a mandarlo antes de desmontarse
      return { drawn };
    } : null }), still() ? 0 : 700);
  }, [ui.all, ui.good, role]);

  const plain = () => { if (paid.current) return; paid.current = true; pay({ pay: item.pay }); };
  const end = ui.phase === 'end', bad = end && !ui.good && !role0, b = id === 'tower' && role === 'b', size = Math.max(24, Math.min(50, f.u * 0.15)), a = f.u, P = (x, y, z) => project(f, [x, y, z]);
  const label = id === 'school' ? (ui.all ? t("¡Sembrado!") : end ? t("Falta la parte de {0}", [mateName]) : ui.down ? t("Despacio, por la raya…") : ui.dots ? t("El siguiente") : t("Arrastra desde el círculo"))
    : id === 'mill' ? (end ? t("¡Al viento!") : ui.al ? (role ? t("¡Ahí, sin moverla!") : ui.down ? t("¡Suelta ahora!") : t("Empuja la viga en redondo")) : ui.last === 'miss' ? t("Aún no: sigue la manga") : role ? t("Empujad hasta la manga") : t("Empuja la viga en redondo"))
      : b ? (ui.set ? t("¡Encaja el trinquete!") : t("Espera al clic…")) : end ? t("¡En marcha!") : ui.set ? (role ? t("Aguanta: falta el trinquete") : t("¡Clic! Suelta")) : ui.down ? t("Baja hasta el clic") : ui.last === 'early' ? t("Ha resbalado: hasta abajo") : ui.last === 'fast' ? t("Ha saltado: más suave") : ui.dots ? t("¡Otro tirón!") : t("Tira de la bola roja");
  const keys = { school: t("Teclado: flecha → o espacio, semilla a semilla."), mill: t("Teclado: flechas ← → y Enter para soltar."), tower: t("Teclado: flecha ↓ hasta el clic y Enter para soltar.") }[id];
  const tip = { off: id === 'school' ? t("Los surcos se han torcido. Sigue la raya clara, sin prisa.") : t("Suelta cuando la viga quede en línea con la manga a rayas."), fast: id === 'school' ? t("Muy deprisa: las semillas caen a montones. Cuenta hasta uno en cada surco.") : t("Un tirón muy brusco hace saltar el trinquete. Baja la bola despacio."), early: t("Se ha soltado antes del clic. Baja la bola hasta abajo del todo.") }[ui.why];
  const goal = id === 'mill' ? game.current.angle() + game.current.gap() : 0, [hx, hy] = P(Math.sin(goal) * 0.67, 0.88, Math.cos(goal) * 0.67), rim = Array.from({ length: 49 }, (_, i) => P(Math.sin(i * PI24) * 0.67, 0.88, Math.cos(i * PI24) * 0.67).map((v) => v.toFixed(1)).join()).join(' ');
  return (
    <>
      <svg className="fogon-draw" width={f.w} height={f.h} aria-hidden="true">
        {id === 'school' && ui.lane && (() => { const l = ui.lane, [x0, y0] = P(l.x0, 0.2, l.z), [x1] = P(l.x1, 0.2, l.z); return <><line x1={x0} y1={y0} x2={x1} y2={y0} stroke="#5a3b26" strokeWidth={a * 0.13} strokeLinecap="round" opacity=".35" /><line x1={x0} y1={y0} x2={x1} y2={y0} stroke="#fff7ea" strokeWidth={a * 0.03} strokeDasharray={`${a * 0.06} ${a * 0.05}`} strokeLinecap="round" /></>; })()}
        {id === 'mill' && !end && <><polyline points={rim} fill="none" stroke="#fff7ea" strokeWidth="5" strokeDasharray="4 13" strokeLinecap="round" opacity=".85" /><circle ref={ghost} cx={hx} cy={hy} r={a * (0.15)} fill={ui.al ? '#ffc83d' : 'none'} fillOpacity=".55" stroke="#5a3b26" strokeWidth="9" /><circle cx={hx} cy={hy} r={a * 0.15} fill="none" stroke="#ffc83d" strokeWidth="5" /></>}
        {id === 'tower' && !end && !b && !ui.down && !ui.mid && (() => { const [x, y] = P(0.16, 0.5, 0.08); return <g className="serv-nudge"><path d={`M${x} ${y} v${a * 0.24} m${-a * 0.07} ${-a * 0.07} l${a * 0.07} ${a * 0.07} l${a * 0.07} ${-a * 0.07}`} fill="none" stroke="#5a3b26" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" /><path d={`M${x} ${y} v${a * 0.24} m${-a * 0.07} ${-a * 0.07} l${a * 0.07} ${a * 0.07} l${a * 0.07} ${-a * 0.07}`} fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /></g>; })()}
        {!end && <g ref={hand}><circle r={Math.max(17, a * 0.1)} fill="#fff" fillOpacity={ui.down ? 0.55 : 0.22} stroke="#5a3b26" strokeWidth="6" /><circle r={Math.max(17, a * 0.1)} fill="none" stroke="#fff" strokeWidth="3" /></g>}
        {(ui.set || (ui.all && (ui.good || role0))) && <Big x={f.cx} y={f.cy - f.h * 0.2} s={size}>{ui.set && !end ? t("¡Clic!") : { school: t("¡Qué rectos!"), mill: t("¡Al viento!"), tower: t("¡Tic, tac!") }[id]}</Big>}
        {bad && <Big x={f.cx} y={f.cy - f.h * 0.2} s={size * 0.85}>{t("Casi")}</Big>}
      </svg>
      <div className="fogon-pill name">{role ? `🤝 ${mateName}` : WHO[id]}<Dots n={id === 'mill' ? (end && ui.good ? 1 : 0) : ui.dots} of={role0 && id === 'school' ? 2 : DUO[id] === 4 ? 3 : DUO[id]} /></div>
      <div className="fogon-foot">
        {bad ? <><p className="fogon-say" role="status">{tip} <small>{t("Aún no se ha gastado nada.")}</small></p><button className="fogon-again" autoFocus onClick={again}>{t("Repetir")}</button><button className="fogon-main plain" onClick={plain}>{t("Dejarlo así")}</button></>
          : <><div className={`serv-grip ${ui.al || ui.set ? 'hot' : ''}`}>{b ? <button className={`fogon-main ${ui.set ? 'hot' : ''}`} onClick={(e) => e.preventDefault()}>{label}</button> : <p role="status">{label}<small>{keys}</small></p>}</div>
            {!end && !role && <button className="fogon-skip" onClick={plain}>{t("Sin gesto")}</button>}</>}
      </div>
    </>
  );
}
const PI24 = Math.PI / 24;
