import { useEffect, useMemo, useRef, useState } from 'react';
import { useGame, partnerUid } from '../store/gameStore';
import { mesaRun, useMesa } from '../store/mesaStore';
import { closeMesa, discoverRecipe, recipeInfo, requestCraft, startCraft } from '../game/actions';
import { ALL_RECIPES, CRAFT, DECOR, ITEMS } from '../game/constants';
import { craftDur, jobList } from '../game/logic';
import { fmtDuration } from '../game/time';
import { hintFor, knowsRecipe } from '../game/patterns';
import { bagItems, canPut, ghostsOf, gridFor, leftOf, matchGrid, moveCell, pageOf, pagesOf, PER_BAG, problemOf, putAt, unitsOf } from '../game/mesa';
import { mesaFrame } from '../game/mesaView';
import { place } from '../scene/placeGeo';
import { sfx } from '../game/audio';
import { t } from '../i18n';
import { Thing, RecipeThing, itemName, outText } from './Thing';
import { problemText } from './mesaText';
import MesaBook from './MesaBook';
import MesaJobs from './MesaJobs';
import { LearnButton, MesaLesson } from './Lesson';
import { useLesson } from '../store/lessonStore';
import { PinButton } from './Pinned';
import './mesa.css';

const at = (r) => ({ left: r.x, top: r.y, width: r.w, height: r.h });
const inside = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
const MOVE = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
const STEP = { ArrowUp: -3, ArrowDown: 3, ArrowLeft: -1, ArrowRight: 1 };
const say = (m) => useGame.getState().toast(m); // en la mesa, los avisos salen en la línea de abajo

/** Interfaz de la mesa de trabajo. Los sitios salen de game/mesaView.js; las piezas y el resultado los dibuja scene/Mesa.jsx. */
export default function MesaUI() {
  const open = useMesa((s) => s.open);
  return open ? <Mesa /> : null;
}

function useLayout() {
  const probe = useRef(), frame = useMesa((s) => s.frame);
  useEffect(() => {
    const fit = () => {
      const c = getComputedStyle(probe.current), n = (k) => parseFloat(c[k]) || 0;
      useMesa.getState().set({ frame: mesaFrame(window.innerWidth, window.innerHeight, { top: n('paddingTop'), right: n('paddingRight'), bottom: n('paddingBottom'), left: n('paddingLeft') }) });
    };
    fit(); window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);
  return [probe, frame];
}

function Mesa() {
  const root = useRef(), fly = useRef(), [probe, f] = useLayout();
  const { cells, held, bag, sheet, jobs, hint, set, clear } = useMesa();
  const couple = useGame((s) => s.couple), decor = useGame((s) => s.decor), crafts = useGame((s) => s.crafts), uid = useGame((s) => s.user.uid);
  const pu = useGame(partnerUid), inv = couple?.inventory;
  const st = useMemo(() => ({ couple, decor, crafts }), [couple, decor, crafts]);
  const id = matchGrid(cells), problem = id && problemOf(st, id), units = unitsOf(cells, id), left = leftOf(inv, cells, id), ghosts = ghostsOf(inv, cells, id);
  const list = bagItems(inv, cells), pages = pagesOf(list, PER_BAG), page = Math.min(bag, pages - 1);
  const [dragging, setDragging] = useState(null), [hits, setHits] = useState(0), press = useRef(null), lesson = useLesson((s) => s.id === 'mesa');

  // Una forma desconocida que resulta ser buena: al libro
  useEffect(() => { if (id && !knowsRecipe(couple, id)) discoverRecipe(id); if (id && hint) set({ hint: null }); }, [id]);
  useEffect(() => { if (bag !== page) set({ bag: page }); }, [bag, page]);
  useEffect(() => {
    document.documentElement.dataset.mesa = '1'; document.body.style.cursor = ''; root.current?.focus({ preventScroll: true });
    return () => { delete document.documentElement.dataset.mesa; };
  }, []);
  // Teclado: las flechas mueven por las casillas si una tiene el foco; si no, echar a andar cierra la mesa. Lo demás no llega al juego.
  useEffect(() => {
    const key = (e) => {
      const m = useMesa.getState(), cell = e.target?.dataset?.cell, layer = m.sheet || m.jobs;
      if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); if (layer) m.set({ sheet: false, jobs: false }); else if (m.held) m.set({ held: null }); else closeMesa(); return; }
      if (cell != null && STEP[e.code]) {
        e.preventDefault(); e.stopPropagation();
        const i = +cell, n = i + STEP[e.code]; if (n >= 0 && n < 9 && !(Math.abs(STEP[e.code]) === 1 && Math.floor(n / 3) !== Math.floor(i / 3))) root.current.querySelector(`[data-cell="${n}"]`)?.focus();
        return;
      }
      if (!MOVE.has(e.code) || layer) e.stopPropagation();
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, []);

  if (!f) return <div className="mesa-ui" ref={root} tabIndex={-1}><i className="mesa-safe" ref={probe} /></div>;

  const none = (k) => say(t("No queda más: {0}", [`${ITEMS[k]?.emoji || ''} ${itemName(k)}`]));
  const drop = (i, k) => { if (!canPut(inv, cells, k, i)) return none(k); sfx('tick'); set({ cells: putAt(cells, i, k) }); };
  const tapCell = (i) => {
    if (cells[i]) { sfx('pop', 0.5); return set({ cells: putAt(cells, i, null) }); }
    if (!held) return say(t("Elige antes un material de la bandeja"));
    drop(i, held);
  };
  const tapBag = (k) => { if (held === k) return set({ held: null }); if (!left(k)) return none(k); sfx('tick', 0.6); set({ held: k }); };
  const fill = (rid) => { sfx('tick'); set({ cells: gridFor(rid), held: null, hint: null, sheet: false }); };
  const guess = (rid) => { sfx('tick', 0.6); set({ hint: { id: rid, on: hintFor(rid) }, cells: Array(9).fill(null), held: null, sheet: false }); };
  const make = () => {
    if (!id) return say(cells.some(Boolean) ? t("Con esta forma no sale nada") : t("Pon materiales en las casillas o elige una receta del libro"));
    if (problem) return say(problemText(problem));
    if (performance.now() - mesaRun.hit < 450) return; // un toque doble no gasta dos veces
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    mesaRun.hit = calm ? performance.now() - 449 : performance.now(); if (!calm) setHits((n) => n + 1);
    startCraft(id);
  };

  // Arrastrar con dedo o ratón: de la bandeja a una casilla, de una casilla a otra, o fuera para quitarla
  const down = (k, from) => (e) => { if (e.button || !k) return; press.current = { k, from, x: e.clientX, y: e.clientY, on: false, el: e.currentTarget, id: e.pointerId }; };
  const move = (e) => {
    const p = press.current; if (!p || e.pointerId !== p.id) return;
    if (!p.on) {
      if (Math.hypot(e.clientX - p.x, e.clientY - p.y) < 8) return;
      if (p.from == null && !left(p.k)) { press.current = null; return none(p.k); }
      p.on = true; root.current.setPointerCapture?.(p.id); setDragging({ k: p.k, from: p.from });
    }
    p.lx = e.clientX; p.ly = e.clientY;
    if (fly.current) fly.current.style.transform = `translate(${p.lx}px, ${p.ly}px)`;
  };
  const upTo = (e) => {
    const p = press.current; press.current = null; if (!p?.on) return;
    setDragging(null); root.current.dataset.dragged = '1'; setTimeout(() => { if (root.current) delete root.current.dataset.dragged; }, 60); // el clic que sigue a un arrastre no cuenta
    if (e.type === 'pointercancel') return;
    const i = f.cells.findIndex((r) => inside(r, e.clientX, e.clientY));
    if (p.from == null) { if (i >= 0) drop(i, p.k); } else if (i < 0) { sfx('pop', 0.5); set({ cells: putAt(cells, p.from, null) }); } else if (i !== p.from) { sfx('tick'); set({ cells: moveCell(cells, p.from, i) }); }
  };
  const noClick = (e) => { if (root.current.dataset.dragged) { e.stopPropagation(); e.preventDefault(); } };

  const tall = f.kind === 'tall', wide = f.kind === 'wide', info = id && recipeInfo(id);
  const shown = hint && !id ? t("Llena las casillas marcadas con: {0}", [Object.keys(ALL_RECIPES[hint.id].in).map((k) => `${ITEMS[k]?.emoji || ''} ${itemName(k)}`).join(' · ')])
    : problem ? problemText(problem) : id ? t("¡Todo listo! Pulsa «Fabricar»")
      : held ? t("{0} en la mano: toca una casilla", [`${ITEMS[held]?.emoji || ''} ${itemName(held)}`])
        : cells.some(Boolean) ? t("Con esta forma todavía no sale nada") : t("Toca un material y luego una casilla, o elige una receta del libro.");
  const canAsk = pu && id && !ALL_RECIPES[id].work && (!problem || problem.kind === 'lack' || problem.kind === 'slots');
  const asks = Object.values(crafts).filter((j) => j.state === 'request' && j.by !== uid).length, busy = jobList(crafts).length;
  const book = { st, f, id, fill, guess };
  return (
    <div className={`mesa-ui ${f.kind} ${dragging ? 'drag' : ''}`} ref={root} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t("Mesa de trabajo")} onPointerMove={move} onPointerUp={upTo} onPointerCancel={upTo} onClickCapture={noClick}>
      <i className="mesa-safe" ref={probe} />
      <div className="mesa-bar" style={{ top: f.safe.t + (wide || f.book ? 18 : 8), left: f.safe.l + (f.book ? 18 : 8), right: f.safe.r + (f.book ? 18 : 8) }}>
        <button className="mesa-pill exit" onClick={closeMesa} aria-label={t("Volver al jardín")}>←{f.book && <span>{t("Volver al jardín")}</span>}</button>
        <span className="mesa-gap" />
        <LearnButton id="mesa" className="mesa-pill" />
        {!f.book && <button className="mesa-pill recipes" onClick={() => set({ sheet: true })}>📖 {t("Recetas")}</button>}
        <button className={`mesa-pill slate ${asks ? 'ask' : ''}`} onClick={() => set({ jobs: true })} aria-label={t("Pizarra: {0} de {1} trabajos en marcha, {2} peticiones", [busy, CRAFT.slots, asks])}>⏳ {busy}/{CRAFT.slots}{asks ? ` · 🙏 ${asks}` : ''}</button>
        <button className="mesa-pill clear" onClick={clear} disabled={!cells.some(Boolean) && !hint} aria-label={t("Vaciar la mesa")}>{f.book ? t("Vaciar la mesa") : t("Vaciar")}</button>
      </div>

      {tall && <div className="mesa-panel" style={at(f.panel)} />}
      {pages > 1 && <>
        <button className="mesa-arrow" style={at(f.trayPrev)} disabled={!page} onClick={() => set({ bag: page - 1 })} aria-label={t("Materiales anteriores")}>◀</button>
        {f.trayPage && <span className="mesa-num" style={at(f.trayPage)}>{page + 1}/{pages}</span>}
        <button className="mesa-arrow" style={at(f.trayNext)} disabled={page >= pages - 1} onClick={() => set({ bag: page + 1 })} aria-label={t("Más materiales")}>▶</button>
      </>}
      {pageOf(list, page, PER_BAG).map((k, i) => (
        <button key={k} data-mat={k} className={`mesa-mat ${held === k ? 'on' : ''} ${left(k) ? '' : 'none'}`} style={at(f.tray[i])} aria-pressed={held === k} aria-label={t("{0}: quedan {1}", [itemName(k), left(k)])} onPointerDown={down(k, null)} onClick={() => tapBag(k)}>
          {(tall || !place('pz.' + k, 'mesa')) && <Thing id={k} />}
          <span>{itemName(k)}</span><b>{left(k)}</b>
        </button>
      ))}

      {f.cells.map((r, i) => (
        <button key={i} data-cell={i} className={`mesa-cell ${cells[i] ? 'full' : ''} ${ghosts[i] ? 'ghost' : ''} ${hint?.on[i] && !cells[i] ? 'hint' : ''} ${held && !cells[i] ? 'can' : ''} ${dragging?.from === i ? 'gone' : ''}`} style={at(r)} aria-label={t("Casilla {0}: {1}", [i + 1, cells[i] ? itemName(cells[i]) : t("vacía")])} onPointerDown={down(cells[i], i)} onClick={() => tapCell(i)}>
          {cells[i] && !place('pz.' + cells[i], 'mesa') && <Thing id={cells[i]} />}
          {cells[i] && units[i] > 1 && <b>×{units[i]}</b>}
        </button>
      ))}
      {hits > 0 && <div key={hits} className="mesa-hammer" style={{ left: f.cells[4].x + f.cells[4].w / 2, top: f.cells[4].y + f.cells[4].h / 2 }} aria-hidden="true">🔨</div>}

      {id && (tall || !hasDecor(id)) && <div className="mesa-out" style={at(f.out)}><RecipeThing id={id} /></div>}
      <div className="mesa-label" style={at(f.name)}>{id ? <><b>{info.label}</b><i>{outText(id)}</i></> : tall ? <small>{t("Aquí saldrá lo que hagas")}</small> : null}</div>
      <button className={`mesa-fab ${id && !problem ? 'go' : ''}`} style={at(f.fab)} aria-disabled={!id || !!problem} onClick={make}><b>{t("Fabricar")}</b>{id && <small>⏱️ {fmtDuration(craftDur(couple, ALL_RECIPES[id]) * 1000)}</small>}</button>

      {f.book ? <MesaBook {...book} /> : f.bookTap && <button className="mesa-booktap" style={at(f.bookTap)} onClick={() => set({ sheet: true })}><span>📖 {t("Abrir el libro")}</span></button>}
      <MesaLesson f={f} />
      {!lesson && <Status r={f.status} text={shown} bad={!!problem} ask={canAsk ? () => requestCraft(id) : null} pin={id && !['owned', 'closed'].includes(problem?.kind) ? id : null} />}
      {dragging && <div className="mesa-fly" ref={(el) => { fly.current = el; if (el && press.current) el.style.transform = `translate(${press.current.lx}px, ${press.current.ly}px)`; }} style={{ '--s': `${Math.max(64, f.cells[0].w)}px` }}><Thing id={dragging.k} /></div>}

      {sheet && !f.book && <Sheet title={t("📖 Libro de recetas")} close={() => set({ sheet: false })}><MesaBook {...book} sheet /></Sheet>}
      {jobs && <Sheet title={t("⏳ Pizarra de trabajos")} close={() => set({ jobs: false })} slate><MesaJobs st={st} /></Sheet>}
    </div>
  );
}
const hasDecor = (id) => !!DECOR[Object.keys(ALL_RECIPES[id].out)[0]];

function Status({ r, text, bad, ask, pin }) {
  const msg = useGame((s) => s.toastMsg), [on, setOn] = useState(null), first = useRef(msg);
  useEffect(() => {
    if (!msg || msg === first.current) return undefined;
    setOn(msg.text); const id = setTimeout(() => setOn(null), 3200); return () => clearTimeout(id);
  }, [msg]);
  return <div className={`mesa-status ${on ? 'news' : bad ? 'bad' : ''}`} style={at(r)}><p role="status" aria-live="polite">{on || text}</p>{ask && !on && <button onClick={ask}>🙏 {t("Pedírselo")}</button>}{pin && !on && <PinButton kind="recipe" id={pin} />}</div>;
}

function Sheet({ title, close, slate, children }) {
  const x = useRef(); useEffect(() => { x.current?.focus({ preventScroll: true }); }, []);
  return (
    <div className="mesa-veil" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <section className={`mesa-sheet ${slate ? 'slate' : ''}`} role="dialog" aria-label={title}>
        <header><h2>{title}</h2><button ref={x} onClick={close} aria-label={t("Cerrar")}>✕</button></header>
        <div className="mesa-scroll">{children}</div>
      </section>
    </div>
  );
}
