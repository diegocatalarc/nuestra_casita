// Lecciones guiadas de la mesa y la fragua (Íñigo) y de la olla (Rosa); las del jardín, en ui/FieldLesson.jsx. Los pasos salen de lo que hay delante (game/lessons.js): no bloquean nada, se puede tocar otra cosa,
// saltarlas o irse a medias. La que se está dando, en store/lessonStore.js.
import { useEffect, useRef, useState } from 'react';
import { useGame } from '../store/gameStore';
import { useMesa } from '../store/mesaStore';
import { useFogon } from '../store/fogonStore';
import { endLesson, record, startLesson, useLesson, waiting } from '../store/lessonStore';
import { LESSONS, MESA_STEPS, SEAT, STOOL, WOOD, WOOD_NEED, lessonOf, mesaStep, squareFor, potStep, forgeStep, isTired } from '../game/lessons';
import { forgeJobs, zoneOf } from '../game/fogones';
import { ITEMS } from '../game/constants';
import { closeMesa, eatItem, openForge, openMesa, openPot } from '../game/actions';
import { landNow } from '../game/soil';
import { me } from '../game/runtime';
import { serverNow } from '../game/time';
import { castById } from '../game/story/characters';
import { useScene } from '../game/story/director';
import { itemHint } from '../game/hintNeeds';
import { sfx } from '../game/audio';
import { hintContext, runHint } from './hintActions';
import { dialogueNpc } from './DialogueModal';
import { useThumb } from './thumbs';
import { Thing } from './Thing';
import { t } from '../i18n';
import './lessons.css';

const G = useGame.getState;
const still = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** La mano que enseña el gesto. */
export function Hand({ down }) {
  const parts = <><rect x="21" y="3" width="15" height="42" rx="7.5" /><rect x="33" y="24" width="13" height="26" rx="6.5" /><rect x="43" y="27" width="12" height="25" rx="6" /><rect x="52" y="31" width="11" height="22" rx="5.5" /><rect x="21" y="34" width="42" height="34" rx="14" /><rect x="8" y="33" width="14" height="30" rx="7" transform="rotate(-32 15 48)" /></>;
  return (
    <svg className={`les-hand ${down ? 'down' : ''}`} viewBox="0 0 72 76" aria-hidden="true">
      <g fill="#5a3b26" stroke="#5a3b26" strokeWidth="6" strokeLinejoin="round">{parts}</g><g fill="#fffaf0">{parts}</g>
      <path d="M34.5 44v-12M44.5 45v-11M53.5 47v-9" stroke="#d9bd9a" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}
function Teacher({ who }) { const url = useThumb(`npc.${who}`); return <span className="les-face">{url ? <img src={url} alt="" draggable={false} /> : castById[who].emoji}</span>; }

/** Lo que dice quien enseña, con los pasos y la salida siempre a mano. `text` va entre comillas; `tip`, el gesto. */
export function Say({ id, text, tip, step, of, style, kind = '', onSkip, children }) {
  const who = LESSONS[id].who, name = who ? castById[who].name : t("Construir");
  return (
    <section className={`les-say ${kind}`} style={style} data-lesson={id} data-step={step} aria-label={t("Lección de {0}", [name])}>
      {who ? <Teacher who={who} /> : <span className="les-face">🔨</span>}
      <div className="les-tx"><b>{name}</b><p role="status">{text}</p>{tip && <small>{tip}</small>}{children && <div className="les-acts">{children}</div>}</div>
      <div className="les-side"><span className="les-dots" aria-hidden="true">{Array.from({ length: of }, (_, i) => <i key={i} className={i < step ? 'done' : i === step ? 'cur' : ''} />)}</span>{onSkip && <button className="les-skip" onClick={onSkip}>{t("Saltar")}</button>}</div>
    </section>
  );
}
/** Oscurece todo menos lo que toca. No captura toques: se puede hacer otra cosa. */
function Focus({ w, h, holes }) {
  const box = (r, i, o) => <rect key={i} x={r.x - 6} y={r.y - 6} width={r.w + 12} height={r.h + 12} rx="18" {...o} />;
  return (
    <svg className="les-focus" width={w} height={h} aria-hidden="true">
      <mask id="les-m"><rect width={w} height={h} fill="#fff" />{holes.map((r, i) => box(r, i, { fill: '#000' }))}</mask>
      <rect width={w} height={h} fill="#2b170a" opacity=".5" mask="url(#les-m)" />
      {holes.map((r, i) => box(r, i, { fill: 'none', stroke: '#ffd36b', strokeWidth: 4 }))}
    </svg>
  );
}
const mid = (r) => [r.x + r.w / 2, r.y + r.h / 2];
const around = (list) => { const x = Math.min(...list.map((r) => r.x)), y = Math.min(...list.map((r) => r.y)); return { x, y, w: Math.max(...list.map((r) => r.x + r.w)) - x, h: Math.max(...list.map((r) => r.y + r.h)) - y }; };

/** Botón 🎓 de cada oficio: repetir la lección cuando se quiera. */
export function LearnButton({ id, className, then }) {
  const on = useLesson((s) => s.id === id);
  return on ? null : <button className={`${className} learn`} onClick={() => { startLesson(id, { ask: true }); then?.(); }} aria-label={t("🎓 Repetir la lección")} title={t("🎓 Repetir la lección")}>🎓</button>;
}

// ---------- Mesa ----------
const myStools = (s) => Object.entries(s.crafts || {}).filter(([, j]) => j.state === 'work' && j.recipe === STOOL && j.by === s.user?.uid).map(([k]) => k);
const recorded = (s) => lessonOf(s.couple, s.user?.uid, 'mesa') === 'made';
/** El taburete ya está hecho (o puesto, o guardado): se acaba la lección. */
function finish() { if (recorded(G())) record('mesa', 'done'); endLesson('done'); }

/** Madera → cuatro casillas → Fabricar → esperar → al jardín. `f`: encuadre de la mesa (game/mesaView.js). */
export function MesaLesson({ f }) {
  const on = useLesson((s) => s.id === 'mesa'), madeNow = useLesson((s) => s.made), { cells, held, bag, sheet, jobs } = useMesa();
  const wood = useGame((s) => s.couple?.inventory?.[WOOD] || 0), seats = useGame((s) => s.couple?.inventory?.[SEAT] || 0), stools = useGame((s) => myStools(s).join()), kept = useGame(recorded);
  const carry = useRef(), before = useRef(''), msg = useNews(), slate = useSlate(f, madeNow);
  useEffect(() => { // al sentarse a la mesa, si toca; al levantarse a medias, se olvida y volverá a salir
    const m = useMesa.getState(), due = waiting(G(), 'mesa'), had = new Set(Object.keys(G().crafts || {}));
    if (!m.jobs && (!m.asked || useLesson.getState().next === 'mesa')) startLesson('mesa'); // si viene a por una receta (📌, 💡), se le deja hacerla
    const off = due && useGame.subscribe((s) => { // ya sabe: ha fabricado otra cosa por su cuenta
      const mine = Object.entries(s.crafts || {}).find(([k, j]) => !had.has(k) && j.state === 'work' && j.by === s.user?.uid); if (!mine || lessonOf(s.couple, s.user.uid, 'mesa')) return;
      had.add(mine[0]); if (mine[1].recipe === STOOL && useLesson.getState().id === 'mesa') return;
      if (useLesson.getState().id === 'mesa' && !useLesson.getState().made) endLesson('skip'); else if (!useLesson.getState().made) record('mesa', 'skip');
    });
    return () => { off && off(); const s = useLesson.getState(); if (s.id === 'mesa' && !s.made) { const wait = (G().couple?.inventory?.[WOOD] || 0) < WOOD_NEED; endLesson(); if (wait) useLesson.setState({ next: 'mesa' }); } };
  }, []);
  useEffect(() => { if (!on || useLesson.getState().made) return; before.current = myStools(G()).join(); useMesa.setState({ cells: Array(9).fill(null), held: null, hint: null, sheet: false, jobs: false, bag: 0, tab: 'basic', page: 0 }); }, [on]);
  useEffect(() => { // ha pulsado «Fabricar»: a partir de aquí ya no se le olvida, ni en otro aparato
    if (!on || madeNow || !stools.split(',').some((k) => k && !before.current.split(',').includes(k))) return;
    const { note } = useLesson.getState(); useLesson.setState({ made: true }); if (note) record('mesa', 'made');
  }, [on, madeNow, stools]);
  const step = mesaStep({ cells, held, wood, made: madeNow || (kept && !on), job: !!stools, seats });
  const square = squareFor(cells) || squareFor(Array(9).fill(null)), left = square.filter((i) => !cells[i]);
  useEffect(() => { if (on && bag && ['take', 'place'].includes(step)) useMesa.setState({ bag: 0 }); }, [on, bag, step]);
  const from = f.tray[0], [ax, ay] = mid(from), [bx, by] = mid(f.cells[left[0] ?? 0]), cx = (ax + bx) / 2, cy = Math.min(ay, by) - Math.abs(bx - ax) * 0.22;
  useEffect(() => {
    if (!on || step !== 'place') return undefined;
    const put = (e) => { const u = 1 - e, x = u * u * ax + 2 * u * e * cx + e * e * bx, y = u * u * ay + 2 * u * e * cy + e * e * by; if (carry.current) carry.current.style.transform = `translate(${x}px, ${y}px)`; };
    if (still()) { put(1); return undefined; } // con movimiento reducido, la mano espera en el sitio
    let raf; const loop = (now) => { const q = Math.min(1, (now % 1900) / 1300); put(q * q * (3 - 2 * q)); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf);
  }, [on, step, ax, ay, bx, by]);
  if (sheet || jobs || !(on || (kept && step === 'seat'))) return null;
  if (step === 'seat') return <SeatCard style={spot(f, step)} kind={kindOf(f)} />;

  const box = square.map((i) => f.cells[i]), four = around(box);
  const book = f.book ? around([f.pageL, f.pageR]) : null;
  const holes = { take: [from], place: [from, four], make: [four, f.fab], wait: [...slate, ...(book ? [book] : [])], wrong: f.cells.filter((_, i) => cells[i]), gather: [from] }[step];
  const talk = {
    take: [t("«Buenas. Tic… perdón, buenas. Hoy las manos las pone usted. Coja la madera.»"), t("Toca la madera de la bandeja.")],
    place: [t("«Cuatro maderas, en cuadrado. Aquí la forma manda: con la misma madera, otra forma da otra cosa.»"), t("Toca las casillas marcadas. Van {0} de 4.", [4 - left.length])],
    make: [t("«¿Lo ve? Un taburete. Todavía no ha gastado nada: la madera se usa al fabricar.»"), t("Pulsa «Fabricar».")],
    wait: [t("«Veinte segundos. Tic, tac… El trabajo sigue aunque se vaya: aquí se ve lo que falta.»"), t("Mientras tanto, toca otra receta del libro: se coloca sola.")],
    wrong: [t("«Eso también vale para otra receta. Para el taburete, en cuadrado.»"), t("Toca las piezas que sobran para quitarlas.")],
    gather: [t("«Para esto hacen falta cuatro maderas, y no le llegan. Los árboles no andan lejos; aquí le espero.»"), t("Madera: {0} de {1}.", [wood, WOOD_NEED])],
  }[step];
  const fetch = () => { const s = G(), h = itemHint(s, hintContext(), WOOD, WOOD_NEED - wood); closeMesa(); runHint(h); };
  return (<>
    <Focus w={f.w} h={f.h} holes={holes} />
    {step === 'place' && <svg className="les-focus" width={f.w} height={f.h} aria-hidden="true"><path d={`M${ax} ${ay}Q${cx} ${cy} ${bx} ${by}`} fill="none" stroke="#fff3cf" strokeWidth="5" strokeLinecap="round" strokeDasharray="1 14" /></svg>}
    {step === 'place' && <div className="les-carry" ref={carry} style={{ '--s': `${f.cells[0].w * 0.82}px` }}><Thing id={WOOD} /><Hand /></div>}
    {step === 'take' && <div className="les-tap" style={{ left: ax, top: ay }}><Hand /></div>}
    {step === 'make' && <div className="les-tap" style={{ left: f.fab.x + f.fab.w * 0.72, top: f.fab.y + f.fab.h * 0.6 }}><Hand /></div>}
    <Say id="mesa" text={talk[0]} tip={(step !== 'wait' && msg) || talk[1]} step={{ wrong: 1, gather: 0 }[step] ?? MESA_STEPS.indexOf(step)} of={MESA_STEPS.length} style={spot(f, step)} kind={kindOf(f)} onSkip={() => endLesson('skip')}>
      {step === 'gather' && <button className="btn primary" onClick={fetch}>{t("Ir a por madera")}</button>}
    </Say>
  </>);
}
const kindOf = (f) => (f.kind === 'wide' ? 'wide' : f.kind === 'short' ? 'short' : f.book ? 'tall big' : 'tall');
/** Sitio de la tarjeta: nunca sobre lo que hay que tocar. */
function spot(f, step) {
  if (f.kind === 'wide') { const w = Math.min(880, f.w - 28); return { left: (f.w - w) / 2, width: w, bottom: 8 + f.safe.b }; }
  if (f.kind === 'short') { const x0 = f.tray[1].x + f.tray[1].w + 8; return { left: x0, width: Math.min(620, f.w - f.safe.r - 8 - x0), top: f.safe.t + 59, height: f.cells[0].y - f.safe.t - 68 }; }
  const w = Math.min(f.w - 16, 720), base = { left: (f.w - w) / 2, width: w };
  if (step === 'wait' && f.book) return { ...base, top: f.status.y, height: f.panel.y + f.panel.h - f.status.y }; // el libro se usa: la tarjeta baja a la bandeja
  const top = f.book ? f.pagePrev.y - 4 : f.safe.t + 62; // tapa el libro entero: nada asoma por detrás
  return { ...base, top, height: f.cells[0].y - (f.book ? 16 : 10) - top };
}
/** Dónde han quedado los botones ⏳ y Recetas (depende de los textos de la barra). */
function useSlate(f, on) {
  const [r, set] = useState([]);
  useEffect(() => { set([...document.querySelectorAll('.mesa-pill.slate, .mesa-pill.recipes')].map((b) => { const e = b.getBoundingClientRect(); return { x: e.x, y: e.y, w: e.width, h: e.height }; })); }, [f, on]);
  return r;
}
/** El último aviso del juego, unos segundos (la tarjeta ocupa la línea de avisos de la mesa). */
function useNews() {
  const msg = useGame((s) => s.toastMsg), first = useRef(msg), [on, setOn] = useState(null);
  useEffect(() => { if (!msg || msg === first.current) return undefined; setOn(msg.text); const id = setTimeout(() => setOn(null), 3000); return () => clearTimeout(id); }, [msg]);
  return on;
}

/** Último paso: el taburete está en la mochila. Sale en la mesa o, si ya se ha ido, en el jardín. */
function SeatCard({ style, kind }) {
  const put = () => { sfx('pop'); closeMesa(); useLesson.setState({ placing: true }); G().setTool('decor', { decorSel: SEAT, decorRot: 0, decorVariant: 0, panel: null }); };
  return (
    <Say id="mesa" text={t("«Hecho. Un taburete guardado no sienta a nadie: póngalo donde quiera.»")} step={4} of={MESA_STEPS.length} style={style} kind={kind}>
      <button className="btn primary" data-act="put" onClick={put}>{t("Ponerlo en el jardín")}</button><button className="btn ghost" data-act="keep" onClick={finish}>{t("Guardarlo")}</button>
    </Say>
  );
}

// ---------- Olla ----------
/** La mano sobre el botón de la olla. */
export const PressHand = ({ down }) => <span className={`les-press ${down ? 'on' : ''}`}><Hand down={down} /></span>;
/** Mantener, soltar en lo amarillo, esperar el vapor y tocar. `ui`: lo que ya sabe la pantalla del gesto; `gauge`: el medidor. */
export function PotLesson({ f, ui, gauge }) {
  const z = zoneOf(ui.calm), an = (gauge.a + (gauge.b - gauge.a) * (z.lo + z.hi) / 2) * Math.PI / 180, x = gauge.x + Math.cos(an) * gauge.rx, y = gauge.y + Math.sin(an) * gauge.ry, k = potStep(ui);
  const [text, tip, n] = {
    start: [t("«¡Buenos días! Se lo digo también a la olla. Deja el dedo puesto y ella hace el resto.»"), t("Mantén pulsado el botón."), 0],
    stir: [t("«Así, sin prisa. Cuando la bolita llegue a lo amarillo, suelta.»"), t("Mantén el dedo hasta la franja amarilla."), 1],
    now: [t("«¡Ahora, suelta!»"), null, 1],
    steam: [t("«Manos quietas. Espera a que el vapor se ponga dorado.»"), t("Todavía no toques."), 2],
    gold: [t("«¡Dorado! Un toque.»"), null, 2],
    good: [t("«Qué manos. Esa estrella es tuya: al comerlo dará más energía.»"), null, 3],
    bad: [t("«Se ha pasado un poco, y no pasa nada: aún no se ha gastado nada. ¿Otra vez?»"), { over: t("Suelta antes, en lo amarillo."), early: t("Toca cuando el vapor sea dorado."), late: t("Toca en cuanto el vapor se ponga dorado.") }[ui.why], 3],
  }[k];
  const kind = f.narrow ? (f.w < 620 ? 'tall' : 'tall big') : 'column', style = f.narrow ? { left: 10, right: 10, top: 74, height: f.top - (f.w < 620 ? 28 : 0) } : f.low ? { left: 12, top: 72, width: f.left - 22 } : { left: 14, top: 76, width: f.left - 24 };
  return (<>
    {ui.phase === 'hold' && <div className="les-tag" style={f.w < 620 ? { right: 8, top: gauge.y - gauge.ry - 62 } : { left: Math.min(f.w - 140, x + 34), top: y - 26 }}>{t("Suelta aquí")}</div>}
    <Say id="olla" text={text} tip={tip} step={n} of={4} style={style} kind={kind + (f.low && !f.narrow ? ' low' : '')} onSkip={() => endLesson('skip')} />
  </>);
}
/** Fuelle, soltar en lo amarillo y cuatro golpes: el primero espera lo que haga falta (forgeGame con `patient`). `cut`: lo que se ha adelantado. */
export function ForgeLesson({ f, ui, cut }) {
  const k = forgeStep(ui), [text, tip, n] = {
    start: [t("«El hierro también tiene su hora. Mantenga el fuelle y deje que suba el calor.»"), t("Mantén pulsado el botón."), 0],
    stir: [t("«Así, sin prisa. Cuando se ponga naranja, suelte.»"), t("Mantén el dedo hasta la franja amarilla."), 0],
    now: [t("«¡Ahora, suelte!»"), null, 0],
    first: ui.soft ? [t("«Un poco antes de tiempo. No cuenta: espere a que el aro se cierre.»"), t("Toca cuando el aro blanco llegue al amarillo."), 1] : [t("«El primer golpe no tiene prisa: el aro se cierra y le espera.»"), t("Toca cuando el aro blanco llegue al amarillo."), 1],
    beat: [t("«Tic… tac. Los otros tres ya no esperan: siga el aro.»"), t("Aciertos: {0} de 4.", [ui.hits || 0]), 2],
    good: !cut ? ['…', null, 3] : [t("«Puntual. ¿Ve? La pieza terminará antes, y quedará igual de bien.»"), t("Estará lista un {0} % antes", [Math.round(cut * 100)]), 3],
    over: [t("«Demasiado calor. No se ha perdido nada: la pieza sigue en marcha. ¿Otra vez?»"), t("Suelta antes, en lo amarillo."), 3],
    miss: [t("«El martillo iba por su cuenta. La pieza sigue en marcha. ¿Otra vez?»"), t("Toca cuando el aro blanco llegue al amarillo."), 3],
  }[k];
  const kind = f.narrow ? (f.w < 620 ? 'tall' : 'tall big') : 'column', style = f.narrow ? { left: 10, right: 10, top: 74, height: f.top - (f.w < 620 ? 28 : 0) } : f.low ? { left: 12, top: 72, width: f.left - 22 } : { left: 14, top: 76, width: f.left - 24 };
  return <Say id="fragua" text={text} tip={tip} step={n} of={4} style={style} kind={kind + (f.low && !f.narrow ? ' low' : '')} onSkip={() => endLesson('skip')} />;
}
/** Recién servido: comerlo o guardarlo. `mine`: es la tortilla del capítulo 2 y Rosa la espera. */
export function PotEat({ dish, mine, close }) {
  return (
    <Say id="olla" text={mine ? t("«Esta me la llevas a la panadería, ¿eh?»") : t("«Y ahora, lo mejor: comérselo calentito.»")} step={3} of={4} kind="yard">
      {mine ? <button className="btn primary" onClick={close}>{t("Se la llevo")}</button> : <><button className="btn primary" data-act="eat" onClick={() => { eatItem(dish); close(); }}>{ITEMS[dish]?.emoji} {t("Comer ahora")}</button><button className="btn ghost" data-act="keep" onClick={close}>{t("Guardar")}</button></>}
    </Say>
  );
}

/** Nada delante: ni paneles, ni escenas, ni conversaciones. `busy`: vale estar con una herramienta o con la caña en la mano. */
export function clear(busy) {
  const s = G(), sc = useScene.getState();
  return !s.panel && !s.sleeping && !s.chatOpen && !s.photoMode && !s.play && !s.playAsk && !s.duo && !s.duoAsk && !s.newsOpen && !s.away && !s.giftFound && !s.ferry && !s.travelFrom && !s.viewMemory && (busy || (s.fishState === 'idle' && s.tool === 'interact'))
    && !useMesa.getState().open && !useFogon.getState().open && !sc.cur && !sc.queue.length && !dialogueNpc();
}
/** Fuera de la mesa: espera a que el taburete esté hecho, ofrece ponerlo y se entera de que ya está puesto. */
export function LessonHud() {
  const placing = useLesson((s) => s.placing), pending = useGame(recorded), made = useLesson((s) => s.made) || pending;
  const other = useLesson((s) => !!s.id && s.id !== 'mesa'), seats = useGame((s) => s.couple?.inventory?.[SEAT] || 0), busy = useGame((s) => myStools(s).length > 0), [free, setFree] = useState(false);
  useEffect(() => {
    if (!made) return undefined;
    let none = 0; const id = setInterval(() => {
      setFree(clear());
      const s = G(), gone = s.loaded?.crafts && !(s.couple?.inventory?.[SEAT] > 0) && !myStools(s).length;
      none = gone ? none + 1 : 0; if (none > 20 && !useLesson.getState().placing) finish(); // ya lo ha puesto o usado otra persona
    }, 400);
    return () => clearInterval(id);
  }, [made]);
  useEffect(() => {
    if (!placing) return undefined;
    const had = new Set(Object.keys(G().decor || {})); let over = false;
    return useGame.subscribe((s) => {
      if (over) return; // lo de abajo también cambia la partida
      if (Object.entries(s.decor || {}).some(([k, o]) => !had.has(k) && o.type === SEAT && o.by === s.user?.uid)) { over = true; useLesson.setState({ placing: false }); finish(); s.setTool('interact'); } else if (s.tool !== 'decor' || s.decorSel !== SEAT) { over = true; useLesson.setState({ placing: false }); }
    });
  }, [placing]);
  return made && !placing && !other && seats > 0 && !busy && free ? <SeatCard kind="yard" /> : null;
}

/** ⚙️ Ajustes → Lecciones. */
export function LessonList() {
  const has = (type) => (s) => Object.values(s.buildings || {}).some((b) => b.type === type), kitchen = useGame(has('kitchen')), crafts = useGame((s) => s.crafts), now = useGame((s) => s.now), forge = useGame((s) => Object.values(s.decor || {}).some((o) => o.type === 'st_forge'));
  const open = hintContext().unlocked, hot = forge && forgeJobs(crafts, Math.max(now, serverNow())).length > 0;
  const go = (id, run) => () => { G().set({ panel: null }); useLesson.setState({ next: id }); run(); };
  const land = () => { const s = G(), t0 = serverNow(), c = Object.entries(s.crops || {}).map(([key, o]) => ({ ...o, key })).filter((o) => o.type && isTired(o, t0) && Math.hypot(o.x - me.x, o.z - me.z) < 14)[0]; s.setTool('interact'); startLesson('tierra', { ask: true, data: c ? { key: c.key, crop: c.type, from: landNow(c, t0), since: t0 } : {} }); };
  const list = [
    ['mesa', t("🎓 La mesa de trabajo, con Íñigo"), true, () => openMesa()], ['olla', t("🎓 La olla, con Rosa"), kitchen, () => openPot()], ['fragua', t("🎓 La fragua, con Íñigo"), hot, () => openForge()],
    ['tierra', t("🎓 La tierra, con Celia"), true, land], ['semillas', t("🎓 Las semillas, con Celia"), true, () => { G().setTool('plant', { seedSel: 'save' }); startLesson('semillas', { ask: true }); }],
    ['pesca', t("🎓 Pescar, con Pablo"), open('fish'), () => { G().setTool('fish'); startLesson('pesca', { ask: true }); }], ['construir', t("🎓 Construir"), open('build'), () => G().set({ panel: 'build' })],
  ];
  return (
    <>
      <h3>{t("Lecciones")}</h3>
      <p className="sub">{t("Un vecino te enseña el oficio paso a paso, con tus manos. También están en el botón 🎓 de cada sitio.")}</p>
      <div className="row les-list">{list.map(([id, label, ok, run]) => <button key={id} className="btn ghost" data-learn={id} disabled={!ok} onClick={go(id, run)}>{label}</button>)}</div>
      {!kitchen && <p className="hint">{t("La de la olla espera a que haya Cocina.")}</p>}
      {!hot && <p className="hint">{t("La de la fragua espera a que haya una pieza haciéndose en ella.")}</p>}
    </>
  );
}
