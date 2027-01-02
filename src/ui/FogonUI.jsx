import { useEffect, useRef, useState } from 'react';
import { useGame } from '../store/gameStore';
import { calmRun, fogonRun, useFogon } from '../store/fogonStore';
import { closeFogon, cook, forgeJob, temperJob, openMesa, recipeInfo } from '../game/actions';
import { DISHES, ITEMS } from '../game/constants';
import { SALT } from '../game/nooks';
import { cookPlan, hasCrop, STAR_ENERGY } from '../game/cookDuo';
import { canAfford, vitals } from '../game/logic';
import { FORGE_CUT, FORGE_GOOD, KNACK, fogonFrame, forgeGame, forgeJobs, knack, knows, potGame, project, zoneOf } from '../game/fogones';
import { fmtDuration, serverNow } from '../game/time';
import { sfx } from '../game/audio';
import { t } from '../i18n';
import { RecipeThing } from './Thing';
import { ForgeLesson, LearnButton, PotEat, PotLesson, PressHand } from './Lesson';
import { endLesson, record, startLesson, useLesson } from '../store/lessonStore';
import { forStory } from '../game/lessons';
import './fogon.css';

const MOVE = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
const still = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const pct = (x) => Math.round(x * 100);

/** Olla y fragua de cerca. Las reglas están en game/fogones.js y el dibujo en scene/Fogones.jsx; aquí, el arco, el aro y los botones. */
export default function FogonUI() {
  const open = useFogon((s) => s.open);
  return open === 'olla' || open === 'fragua' ? <Fogon key={open} kind={open} /> : null; // los servicios del pueblo, en ServiceUI.jsx
}

function Fogon({ kind }) {
  const item = useFogon((s) => s.item), frame = useFogon((s) => s.frame), root = useRef(), [side, setSide] = useState(0), [done, setDone] = useState(null), [turn, setTurn] = useState(0);
  const pot = kind === 'olla', lesson = useLesson((s) => s.id === kind), [ate, setAte] = useState(null); // ate: el plato que acaba de salir en la lección
  useEffect(() => {
    const fit = () => useFogon.getState().set({ frame: fogonFrame(kind, window.innerWidth, window.innerHeight, side, lesson && !!item) });
    fit(); window.addEventListener('resize', fit); return () => window.removeEventListener('resize', fit);
  }, [kind, side, lesson && !!item]);
  useEffect(() => { if (item) startLesson(kind); }, [item]);
  useEffect(() => () => { const s = useLesson.getState(); if (s.id === kind) endLesson(); else if (s.next === kind) useLesson.setState({ next: null }); }, []); // a medias: volverá a salir
  useEffect(() => {
    document.documentElement.dataset.fogon = '1'; document.body.style.cursor = '';
    const key = (e) => { // echar a andar cierra (CameraRig); lo demás no llega al juego
      if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); closeFogon(); return; }
      if (!MOVE.has(e.code)) e.stopPropagation();
    };
    window.addEventListener('keydown', key, true);
    return () => { delete document.documentElement.dataset.fogon; window.removeEventListener('keydown', key, true); };
  }, []);
  const back = (msg) => { calmRun(); setSide(0); setDone(msg || null); if (kind === 'fragua' && !forgeJobs(useGame.getState().crafts, serverNow()).length) closeFogon(); else useFogon.getState().set({ item: null }); };
  /** Servido: se acaba la lección, y si le cabe, se ofrece comerlo. La tortilla del capítulo 2 es para Rosa. */
  const served = (dish, how) => {
    if (!lesson) return;
    const s = useGame.getState(), mine = forStory(s.couple, dish), v = vitals(s.couple.players?.[s.user.uid], serverNow());
    endLesson(how); if (how === 'done' && (mine || v.full < 70)) setAte({ dish, mine });
  };
  const again = () => { calmRun(); setSide(0); setTurn((n) => n + 1); }; // un gesto nuevo desde cero: del fallido no se ha escrito nada
  return (
    <div className={`fogon ${kind}`} ref={root} role="dialog" aria-modal="true" aria-label={kind === 'olla' ? t("Olla") : t("Fragua")}>
      <button className="fogon-pill exit" onClick={closeFogon}>← {t("Volver")}</button>
      {item && <LearnButton id={kind} className="fogon-pill" then={again} />}
      {frame && (item ? <Play key={`${item.id || item}.${turn}`} kind={kind} item={item} f={frame} again={again} toAnvil={() => setSide(1)} back={back} lesson={lesson} served={served} /> : pot ? (ate ? <PotEat {...ate} close={() => setAte(null)} /> : <PickDish done={done} />) : <PickJob done={done} />)}
      <Toast />
    </div>
  );
}

/** Los avisos del juego, que aquí quedan tapados. */
function Toast() {
  const msg = useGame((s) => s.toastMsg), first = useRef(msg), [on, setOn] = useState(null);
  useEffect(() => { if (!msg || msg === first.current) return undefined; setOn(msg.text); const id = setTimeout(() => setOn(null), 2800); return () => clearTimeout(id); }, [msg]);
  return on ? <p className="fogon-toast" role="status">{on}</p> : null;
}

const Dots = ({ n, of }) => <span className="fogon-dots" aria-hidden="true">{Array.from({ length: of }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</span>;
const Star = ({ x, y, s, on }) => <path transform={`translate(${x} ${y}) scale(${s})`} d="M0-10 3-3.5 10-3 4.6 1.8 6.3 9 0 5.2-6.3 9-4.6 1.8-10-3-3-3.5Z" fill={on ? '#ffc83d' : '#fff7ea'} stroke="#5a3b26" strokeWidth="1.6" strokeLinejoin="round" />;
const Big = ({ x, y, s = 54, children }) => <text x={x} y={y} textAnchor="middle" fontSize={s} fontWeight="900" fill="#fff" stroke="#6b3416" strokeWidth={s * 0.2} paintOrder="stroke" strokeLinejoin="round">{children}</text>;
const spot = (g, q) => { const an = (g.a + (g.b - g.a) * q) * Math.PI / 180; return [g.x + Math.cos(an) * g.rx, g.y + Math.sin(an) * g.ry]; };
const arc = (g, q0, q1) => { const [x0, y0] = spot(g, q0), [x1, y1] = spot(g, q1); return `M${x0} ${y0}A${g.rx} ${g.ry} 0 0 1 ${x1} ${y1}`; };

/** El gesto. El juego corre con tiempo acotado por fotograma: si el aparato se atasca, no se pierde por eso. */
function Play({ kind, item, f, toAnvil, back, again, lesson, served }) {
  const pot = kind === 'olla', recipe = pot ? item : item.recipe, name = pot ? DISHES[item].label : recipeInfo(recipe).label;
  const game = useRef(null); game.current ||= pot ? potGame({ calm: still(), wait: 1300 + Math.random() * 1200 }) : forgeGame({ calm: still(), patient: lesson });
  const [ui, setUi] = useState({ phase: 'hold', dots: 0 }), [res, setRes] = useState(null), busy = useRef(false), main = useRef();
  const fill = useRef(), knob = useRef(), ring = useRef(), ringBg = useRef(), F = useRef(f); F.current = f;
  const couple = useGame((s) => s.couple), best = useGame((s) => s.cookBest);
  const G = (h) => { const u = h.u, [x, y] = project(h, pot ? [0, 1, 0] : [-0.53, 0.62, -0.42]); return pot ? { x, y, rx: 0.81 * u, ry: 0.7 * u, a: 188, b: 352 } : { x, y, rx: 0.62 * u, ry: 0.52 * u, a: 195, b: 345 }; };
  const gauge = G(f), [ax, ay] = project(f, [0.56, 0.84, 0.17]), w = Math.max(18, Math.min(40, f.u * 0.12));

  useEffect(() => {
    calmRun(); if (location.search.includes('debug')) window.__fogon = game.current;
    let raf = 0, last = performance.now(), key = '', beat = 0;
    const loop = (now) => {
      const g = game.current, dt = Math.min(50, now - last), h = F.current; last = now;
      const was = g.last; g.step(dt); if (g.last === 'miss' && was !== 'miss') sfx('pop', 0.5);
      const z = zoneOf(g.calm), zone = g.v >= z.lo && g.v <= z.hi, gold = pot && g.gold();
      Object.assign(fogonRun, { v: g.v, down: g.down, gold: gold || (pot && g.phase === 'end' && g.good), anvil: !pot && (g.phase === 'strike' || (g.phase === 'end' && g.why !== 'over')) });
      if (g.down && now - beat > 420) { beat = now; sfx(pot ? 'water' : 'reel', 0.35); }
      if (fill.current) { const a = G(h), [x, y] = spot(a, g.v); fill.current.setAttribute('d', arc(a, 0, Math.max(0.001, g.v))); knob.current.setAttribute('transform', `translate(${x} ${y})`); }
      if (ring.current) { const r = Math.max(0.5, g.ring()), rx = 0.22 * h.u * r; for (const e of [ring.current, ringBg.current]) { e.setAttribute('rx', rx); e.setAttribute('ry', rx * 0.85); } }
      const k = [g.phase, g.dots, g.down, zone, gold, g.n, g.last, g.calm, g.soft].join();
      if (k !== key) { key = k; if (gold) sfx('tick', 1.6); setUi({ phase: g.phase, dots: g.dots, down: g.down, zone, gold, n: g.n, last: g.last, calm: g.calm, good: g.good, why: g.why, hits: g.hits, soft: g.soft }); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop); main.current?.focus({ preventScroll: true });
    return () => cancelAnimationFrame(raf);
  }, []);

  // un dedo, el ratón o el teclado: pulsar y soltar, en cualquier parte que no sea otro botón
  useEffect(() => {
    let how = null;
    const press = () => { const g = game.current; if (g.phase === 'end') return; const hits = g.hits; g.press(); if (!pot && g.phase === 'strike' && g.done) { fogonRun.hit = performance.now(); if (g.hits > hits) { fogonRun.sparks = performance.now() + 60; sfx('chop'); } } };
    const other = (e) => e.target?.closest?.('button') && !e.target.closest('.fogon-main');
    const down = (e) => { if (e.button || other(e) || how) return; how = e.pointerId; press(); };
    const up = (e) => { if (how !== e.pointerId) return; how = null; if (e.type === 'pointercancel') game.current.cancel(); else game.current.release(); };
    const kd = (e) => { if (!['Space', 'Enter'].includes(e.code) || other(e) || game.current.phase === 'end') return; e.preventDefault(); if (e.repeat || how) return; how = 'key'; game.current.setCalm(); press(); };
    const ku = (e) => { if (!['Space', 'Enter'].includes(e.code) || how !== 'key') return; e.preventDefault(); how = null; game.current.release(); };
    const lost = () => { how = null; game.current.cancel(); };
    const hide = () => { if (document.hidden) lost(); };
    window.addEventListener('pointerdown', down); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up); window.addEventListener('keydown', kd, true); window.addEventListener('keyup', ku, true); window.addEventListener('blur', lost); document.addEventListener('visibilitychange', hide);
    return () => { window.removeEventListener('pointerdown', down); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); window.removeEventListener('keydown', kd, true); window.removeEventListener('keyup', ku, true); window.removeEventListener('blur', lost); document.removeEventListener('visibilitychange', hide); };
  }, [pot]);

  useEffect(() => { if (lesson) game.current.setCalm(); game.current.setPatient?.(lesson); }, [lesson]); // la primera vez, con la franja ancha y más tiempo
  useEffect(() => { if (ui.phase === 'strike') toAnvil(); }, [ui.phase]);
  useEffect(() => {
    if (ui.phase !== 'end') return;
    sfx(ui.good ? 'love' : 'pop');
    if (!pot) { if (ui.good) { forgeJob(item.id, { hits: ui.hits }).then(setRes); if (lesson && useLesson.getState().note) record('fragua', 'done'); } else setRes('miss'); }
  }, [ui.phase]);

  const serve = async (hand) => { // gasta los ingredientes ahora, no antes; un segundo toque no cocina otro
    if (busy.current) return; busy.current = true;
    const got = await cook(item, 1, hand); sfx(got > 1 ? 'love' : 'harvest'); if (got) served(item, game.current.phase === 'end' ? 'done' : 'skip');
    back(got ? `${DISHES[item].emoji} ${name}${got > 1 ? ` ${'⭐'.repeat(got)}` : ''} · ${t("en la mochila")}` : null);
  };
  const say = lesson && !(!pot && ui.good && typeof res === 'string'); // bien golpeada, pero ya estaba lista, ya estaba forjada o no se pudo: lo cuenta el texto de siempre
  const end = ui.phase === 'end', stars = pot ? cookPlan(couple, DISHES[item].need, ui.good ? 2 : 1, best).stars : 0, z = zoneOf(ui.calm);
  const label = ui.phase === 'hold' ? (ui.down && ui.zone ? (pot ? t("¡Suelta ahora!") : t("¡Suelta: ya está naranja!")) : pot ? t("Mantén para remover") : t("Mantén el fuelle"))
    : ui.phase === 'steam' ? (ui.gold ? t("¡Toca ahora!") : t("Espera a que el vapor se dore"))
      : ui.last === 'hit' && ui.n < 3 ? (ui.n === 2 ? t("¡Uno más!") : t("¡Otro!")) : t("Toca al cerrarse el aro");
  const hot = (ui.down && ui.zone) || ui.gold || ui.last === 'hit';
  const bad = { over: pot ? t("Ha rebosado un poco") : t("Demasiado calor"), early: t("El vapor aún no era dorado"), late: t("El vapor dorado ya se fue"), miss: t("Casi") }[ui.why];
  const tip = { over: t("Suelta antes, en lo amarillo."), early: t("Toca cuando el vapor sea dorado."), late: t("Toca en cuanto el vapor se ponga dorado."), miss: t("Toca cuando el aro blanco llegue al amarillo.") }[ui.why];
  const retry = end && !ui.good && (pot || res === 'miss'); // la olla gasta al servir y una pieza mal golpeada sigue sin forjar: repetir sale gratis
  const size = Math.max(26, Math.min(54, f.u * 0.16)), [tx, ty] = pot ? project(f, [0, 0.95, 0.05]) : ui.phase === 'hold' ? [gauge.x, gauge.y + f.u * 0.42] : [ax, ay - f.u * 0.32];
  return (
    <>
      <svg className="fogon-draw" width={f.w} height={f.h} aria-hidden="true">
        {ui.phase === 'hold' && <>
          <path d={arc(gauge, 0, 1)} className="fg-line" stroke="#5a3b26" strokeWidth={w} /><path d={arc(gauge, 0, 1)} className="fg-line" stroke="#fff7ea" strokeWidth={w * 0.8} />
          <path d={arc(gauge, Math.max(0.93, z.hi + 0.02), 1)} className="fg-line" stroke="#e5806f" strokeWidth={w * 0.55} /><path d={arc(gauge, z.lo, z.hi)} className="fg-line" style={{ strokeLinecap: 'butt' }} stroke="#ffc83d" strokeWidth={w * 0.75} />
          <path ref={fill} className="fg-line" stroke={pot ? '#f08a3c' : '#e2571f'} strokeWidth={w * 0.4} />
          <g ref={knob}><circle r={w * 0.52} fill="#fff" stroke="#5a3b26" strokeWidth={w * 0.12} /><circle r={w * 0.25} fill={pot ? '#f08a3c' : '#e2571f'} /></g>
          {ui.down && ui.zone && <Big x={tx} y={ty} s={size}>{t("¡En su punto!")}</Big>}
        </>}
        {ui.phase === 'strike' && <>
          {!ui.last && <><ellipse ref={ringBg} cx={ax} cy={ay} fill="none" stroke="#5a3b26" strokeWidth={w * 0.42} /><ellipse ref={ring} cx={ax} cy={ay} fill="none" stroke="#fff" strokeWidth={w * 0.23} /></>}
          <ellipse cx={ax} cy={ay} rx={0.22 * f.u} ry={0.187 * f.u} fill="none" stroke="#5a3b26" strokeWidth={w * 0.48} /><ellipse cx={ax} cy={ay} rx={0.22 * f.u} ry={0.187 * f.u} fill="none" stroke={ui.last === 'miss' ? '#e8d9c2' : '#ffc83d'} strokeWidth={w * 0.3} />
          {ui.last && <Big x={tx} y={ty} s={size}>{ui.last === 'hit' ? t("¡Justo!") : t("¡Casi!")}</Big>}
        </>}
        {end && pot && <>{[1, 2, 3].slice(0, Math.max(1, stars)).map((i, k, l) => <Star key={i} x={f.cx + (k - (l.length - 1) / 2) * size * 1.4} y={ty - size * 2} s={size / 17} on={stars > 1} />)}<Big x={f.cx} y={ty - size * 0.3} s={ui.good ? size : size * 0.7}>{ui.good ? t("¡Qué rico!") : bad}</Big></>}
        {end && !pot && <Big x={f.w / 2} y={f.h * 0.42} s={ui.good ? size : size * 0.8}>{ui.good ? t("¡Bien forjado!") : bad}</Big>}
      </svg>
      <div className="fogon-pill name">{name}<Dots n={ui.dots} of={pot || ui.phase === 'hold' ? 2 : 4} /></div>
      {say && (pot ? <PotLesson f={f} ui={ui} gauge={gauge} /> : <ForgeLesson f={f} ui={ui} cut={typeof res === 'number' ? res : 0} />)}
      <div className={`fogon-foot${lesson && pot && ui.phase === 'steam' ? ' up' : ''}`} style={f.left ? { left: 2 * f.cx - f.w } : undefined}>
        {!end ? <>
          <button key="juega" ref={main} className={`fogon-main ${hot ? 'hot' : ''} ${ui.down ? 'down' : ''}`} onContextMenu={(e) => e.preventDefault()}><span role="status">{label}</span>{lesson && (ui.phase === 'hold' || ui.gold) && <PressHand down={ui.down} />}</button>
          {ui.phase === 'hold' && <button className="fogon-skip" onClick={() => { if (pot) { serve(null); return; } if (lesson) endLesson('skip'); back(); }}>{pot ? t("Cocinar sin gesto") : t("Sin gesto: que termine a su hora")}</button>}
        </> : <>
          {!say && <p className="fogon-say" role="status">{retry ? <>{tip} <small>{pot ? t("Aún no se ha gastado nada.") : t("La pieza sigue en marcha, a su hora de siempre.")}</small></> : pot ? (stars > 1 ? t("Al comerlo da +{0} ⚡ extra", [STAR_ENERGY[stars]]) : '')
            : typeof res === 'number' ? t("Estará lista un {0} % antes", [pct(res)]) : res === 'late' ? t("La pieza ya estaba lista") : res === 'twice' ? t("Esta pieza ya estaba forjada") : res ? t("Estará lista a la hora de siempre") : '…'}</p>}
          {retry && <button className="fogon-again" autoFocus onClick={again}>{t("Repetir")}</button>}
          <button key="fin" className={`fogon-main ${retry ? 'plain' : 'hot'}`} autoFocus={!retry} disabled={!pot && !res} onClick={() => { if (pot) { serve(ui.good ? 'good' : null); return; } if (lesson) endLesson(ui.good ? 'done' : 'skip'); back(typeof res === 'number' ? `⚒️ ${name} · ${t("Estará lista un {0} % antes", [pct(res)])}` : null); }}>{pot ? (retry ? t("Servir así") : t("Servir")) : retry ? t("Dejarlo así") : t("Listo")}</button>
        </>}
      </div>
    </>
  );
}

const Mem = ({ n }) => <small className="fogon-mem">{n >= KNACK ? t("🧠 De memoria") : t("🧠 {0} de {1}", [n, KNACK])}</small>;

function PickDish({ done }) {
  const couple = useGame((s) => s.couple), uid = useGame((s) => s.user.uid), best = useGame((s) => s.cookBest), pinch = useGame((s) => s.cookSalt), inv = couple.inventory || {};
  const ids = Object.keys(DISHES).filter((k) => canAfford(inv, DISHES[k].need)), [sel, setSel] = useState(null), id = ids.includes(sel) ? sel : ids[0], [busy, setBusy] = useState(false), [msg, setMsg] = useState(done);
  const asked = useLesson((s) => s.next === 'olla');
  const go = async (hand) => { if (busy) return; setBusy(true); const got = await cook(id, 1, hand); setBusy(false); if (got) { sfx(got > 1 ? 'love' : 'harvest'); setMsg(`${DISHES[id].emoji} ${DISHES[id].label}${got > 1 ? ` ${'⭐'.repeat(got)}` : ''} · ${t("en la mochila")}`); } };
  if (!ids.length) return <section className="fogon-sheet">{msg && <p className="fogon-done">{msg}</p>}<p>{t("No hay ingredientes para ningún plato.")}</p><button className="fogon-main hot" autoFocus onClick={() => { closeFogon(); useGame.getState().set({ panel: 'food', foodTab: 'cook' }); }}>{t("Ver las recetas")}</button></section>;
  const d = DISHES[id], known = knows(couple, uid, id) && !asked, stars = cookPlan(couple, d.need, 2, best).stars, plain = cookPlan(couple, d.need, 1, best).stars;
  return (
    <section className="fogon-sheet">
      {msg && <p className="fogon-done" role="status">{msg}</p>}
      <div className="fogon-list" role="group" aria-label={t("¿Qué cocinas?")}>{ids.map((k) => <button key={k} data-dish={k} className={k === id ? 'on' : ''} aria-pressed={k === id} onClick={() => { sfx('tick'); setSel(k); setMsg(null); }}><span>{DISHES[k].emoji}</span><b>{DISHES[k].label}</b><Mem n={knack(couple, uid, k)} /></button>)}</div>
      <p className="fogon-need">{Object.entries(d.need).map(([k, n]) => `${n} ${ITEMS[k].emoji} ${ITEMS[k].label}`).join(' · ')}
        {hasCrop(d.need) && Object.keys(d.need).some((k) => couple.premium?.[k] > 0) && <label><input type="checkbox" checked={best} onChange={(e) => useGame.setState({ cookBest: e.target.checked })} /> {t("Usar cosecha ⭐")}</label>}
        {inv.salt > 0 && <label><input type="checkbox" checked={pinch} onChange={(e) => useGame.setState({ cookSalt: e.target.checked })} /> {t("Sal 🧂 +{0} ⚡", [SALT.energy])}</label>}
      </p>
      <div className="fogon-acts">
        {known ? <button className="fogon-main hot" data-act="memoria" autoFocus disabled={busy} onClick={() => go('memory')}>{t("De memoria {0}", ['⭐'.repeat(stars)])}</button> : <button className="fogon-main" data-act="gesto" autoFocus onClick={() => useFogon.getState().set({ item: id })}>{t("Remover la olla {0}", ['⭐'.repeat(stars)])}</button>}
        <button className="fogon-skip" data-act="sin" disabled={busy} onClick={() => go(null)}>{plain > 1 ? t("Cocinar sin gesto {0}", ['⭐'.repeat(plain)]) : t("Cocinar sin gesto")}</button>
        {!asked && <button className="fogon-skip" data-act="leccion" onClick={() => { useLesson.setState({ next: 'olla' }); useFogon.getState().set({ item: id }); }}>{t("🎓 Que me enseñe Rosa")}</button>}
        {known && <button className="fogon-skip" data-act="gesto" onClick={() => useFogon.getState().set({ item: id })}>{t("Remover igualmente")}</button>}
      </div>
    </section>
  );
}

function PickJob({ done }) {
  const crafts = useGame((s) => s.crafts), now = useGame((s) => s.now), couple = useGame((s) => s.couple), uid = useGame((s) => s.user.uid), jobs = forgeJobs(crafts, Math.max(now, serverNow())), [busy, setBusy] = useState(false), [msg, setMsg] = useState(done);
  const asked = useLesson((s) => s.next === 'fragua');
  const memo = async (j) => { if (busy) return; setBusy(true); const r = await forgeJob(j.id, { memory: true }); setBusy(false); if (typeof r === 'number') { sfx('love'); fogonRun.hit = performance.now(); setMsg(`⚒️ ${recipeInfo(j.recipe).label} · ${t("Estará lista un {0} % antes", [pct(r)])}`); } else if (r === 'late') setMsg(t("La pieza ya estaba lista")); };
  const temper = async (j) => { if (busy) return; setBusy(true); const r = await temperJob(j.id); setBusy(false); if (r === true) { sfx('love'); fogonRun.hit = performance.now(); setMsg(t("🔷 {0}: ya está. Mineral azul que queda: {1}", [recipeInfo(j.recipe).label, useGame.getState().couple?.inventory?.azurite || 0])); } else if (r === 'late') setMsg(t("La pieza ya estaba lista")); };
  return (
    <section className="fogon-sheet">
      {msg && <p className="fogon-done" role="status">{msg}</p>}
      {jobs.length ? <p>{t("Fuelle y cuatro golpes: la pieza se termina entre un {0} y un {1} % antes. Si no, acaba a su hora.", [pct(FORGE_CUT[2]), pct(FORGE_CUT[4])])}</p> : <p>{t("Ahora mismo no hay ninguna pieza en la fragua.")}</p>}
      <div className="fogon-jobs">{jobs.map((j) => { const known = knows(couple, uid, j.recipe) && !asked; return (
        <div key={j.id} data-job={j.id}><RecipeThing id={j.recipe} /><span><b>{recipeInfo(j.recipe).label}</b><small>⏳ {fmtDuration(Math.max(0, j.end - now))}</small><Mem n={knack(couple, uid, j.recipe)} /></span>
          {known && <button className="go hot" data-act="memoria" disabled={busy} onClick={() => memo(j)}>{t("De memoria: −{0} %", [pct(FORGE_CUT[FORGE_GOOD])])}</button>}
          {couple?.inventory?.azurite > 0 && <button data-act="templar" disabled={busy} onClick={() => temper(j)}>{t("🔷 Templar: ya está")}</button>}
          <button className={known ? '' : 'go'} data-act="gesto" onClick={() => useFogon.getState().set({ item: { id: j.id, recipe: j.recipe } })}>{t("Forjar")}</button></div>
      ); })}</div>
      <div className="fogon-acts">{jobs.length > 0 && !asked && <button className="fogon-skip" data-act="leccion" onClick={() => { useLesson.setState({ next: 'fragua' }); useFogon.getState().set({ item: { id: jobs[0].id, recipe: jobs[0].recipe } }); }}>{t("🎓 Que me enseñe Íñigo")}</button>}<button className="fogon-skip" onClick={() => { closeFogon(); openMesa({ station: 'forge' }); }}>{t("🛠️ Fabricar otra cosa")}</button><button className="fogon-skip" onClick={closeFogon}>{t("Sin gesto: que termine a su hora")}</button></div>
    </section>
  );
}
