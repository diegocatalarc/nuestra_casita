import { useEffect, useMemo } from 'react';
import { useGame } from '../store/gameStore';
import { useMesa } from '../store/mesaStore';
import { assembleWork, closeMesa, recipeInfo } from '../game/actions';
import { ALL_RECIPES, DECOR, ITEMS, STATIONS } from '../game/constants';
import { stationPlaced } from '../game/logic';
import { workRenown } from '../game/love';
import { hintFor, knowsRecipe, unknownRecipes } from '../game/patterns';
import { WORKS, workStatus } from '../game/story/works';
import { CHAPTERS } from '../game/story/chapters';
import { castById } from '../game/story/characters';
import { BOOK_TABS, bookSections, bookSpreads, holdOrder, lineOf, nextWork, problemOf } from '../game/mesa';
import { fromText, stationLine } from '../game/pinned';
import { hintContext } from './hintActions';
import { t } from '../i18n';
import { RecipeThing, Thing, itemName, lackText } from './Thing';
import { usePin } from '../store/pinStore';
import { PinButton } from './Pinned';

const at = (r) => ({ left: r.x, top: r.y, width: r.w, height: r.h });
const TABS = { basic: ['🔨', t("Básicas"), t("Básicas")], works: ['📜', t("Obras"), t("Obras del Valle")], adv: ['🪚', t("Taller"), t("Recetas de cada estación")], find: ['❔', t("Descubrir"), t("Por descubrir")] };
const chapterNo = (w) => CHAPTERS.findIndex((c) => c.id === w.chapter) + 1;

/** Una receta conocida: al tocarla se coloca sola. */
function Row({ id, st, on, fill, need, sheet }) {
  const pinned = usePin((s) => s.pin?.kind === 'recipe' && s.pin.id === id);
  const inv = st.couple?.inventory, p = problemOf(st, id), lock = p && ['station', 'locked', 'closed'].includes(p.kind);
  const row = (
    <button className={`mesa-row ${on ? 'on' : ''} ${p && p.kind !== 'slots' ? 'lack' : ''}`} data-recipe={id} aria-pressed={on} onClick={() => fill(id)}>
      <RecipeThing id={id} />
      <span className="tx"><b>{pinned && !sheet ? '📌 ' : ''}{lock ? '🔒 ' : p?.kind === 'owned' ? '✅ ' : ''}{recipeInfo(id).label}{need ? <u>{Math.min(inv?.[need[0]] || 0, need[1])}/{need[1]}</u> : null}</b>
        <small>{Object.entries(ALL_RECIPES[id].in).map(([k, n]) => <i key={k} title={itemName(k)}>{ITEMS[k]?.emoji}{(inv?.[k] || 0) < n ? <em>{inv?.[k] || 0}/{n}</em> : n}</i>)}</small></span>
    </button>
  );
  return sheet && !['owned', 'closed'].includes(p?.kind) ? <div className="pin-wrap">{row}<PinButton kind="recipe" id={id} /></div> : row; // en el libro abierto, 📌 está en la línea de abajo al tocar la receta
}
/** Una por descubrir: qué casillas y con qué, sin decir dónde va cada cosa. */
function Riddle({ id, guess, on }) {
  const r = ALL_RECIPES[id], s = STATIONS[r.station], items = Object.keys(r.in);
  const tap = () => { // si no se lleva algo, se dice de dónde sale: la forma no se puede probar sin ello
    guess(id);
    const c = useGame.getState().couple, no = items.filter((k) => !(c?.inventory?.[k] > 0));
    if (no.length) useGame.getState().toast(t("Para probarla falta: {0}", [no.map((k) => { const from = fromText(k, c); return `${ITEMS[k]?.emoji || ''} ${itemName(k)}${from && no.length < 3 ? ` (${from})` : ''}`; }).join(' · ')]));
  };
  return (
    <button className={`mesa-row ${on ? 'on' : ''}`} data-riddle={id} aria-pressed={on} aria-label={t("Receta por descubrir con {0} ({1})", [items.map(itemName).join(', '), s.label])} onClick={tap}>
      <span className="sil" aria-hidden="true">{hintFor(id).map((x, i) => <i key={i} className={x ? 'full' : ''} />)}</span>
      <span className="tx"><b>{s.emoji} {s.label}</b><small>{items.map((k) => <i key={k} title={itemName(k)}>{ITEMS[k]?.emoji}</i>)}</small></span>
    </button>
  );
}
/** Una estación sin colocar, en una línea: su nombre, lo que cuesta y, al tocarla, qué falta o a colocarla. */
function StationLine({ id, st }) {
  const d = DECOR[STATIONS[id].decor], inv = st.couple?.inventory || {}, there = stationPlaced(st.decor, id);
  const tap = () => { const l = stationLine(st, hintContext(), id); useMesa.getState().set({ sheet: false }); if (l.ready) { closeMesa(); useGame.getState().set({ panel: 'decor' }); } useGame.getState().toast(l.lack ? t("Para {0} falta: {1}", [`${d.emoji} ${d.label}`, lackText(l.lack)]) : l.text); };
  return (
    <button className="mesa-row station" data-station={id} onClick={there ? undefined : tap}>
      <Thing id={STATIONS[id].decor} emoji={d.emoji} />
      <span className="tx"><b>{there ? '✅ ' : ''}{d.label}</b><small>{Object.entries(d.cost).map(([k, n]) => <i key={k} title={itemName(k)}>{ITEMS[k]?.emoji}{(inv[k] || 0) < n ? <em>{inv[k] || 0}/{n}</em> : n}</i>)}</small></span>
    </button>
  );
}
/** Media página con lo que pide la obra y el botón de montarla. */
function WorkEnd({ w, st, full }) {
  const s = workStatus(st.couple, w, CHAPTERS), inv = st.couple.inventory || {}, npc = castById?.[w.npc]?.name;
  return (
    <div className="mesa-work">
      {full ? <p>{w.blurb}</p> : <b>{w.emoji} {w.label}</b>}
      <small>{t("Capítulo {0}", [chapterNo(w)])}{npc ? ` · ${npc}` : ''}{s.together ? ` · ${t("👫 A cuatro manos")}` : ''}</small>
      <div>{Object.entries(w.need).map(([k, n]) => <span key={k} title={itemName(k)} className={(inv[k] || 0) >= n ? '' : 'lack'}>{ITEMS[k]?.emoji} {Math.min(inv[k] || 0, n)}/{n}</span>)}</div>
      <small>🪙 {w.reward.coins} · 🌟 {workRenown(w)}</small>
      <button className="mesa-build" disabled={!s.ready} onClick={() => assembleWork(w.id)}>{t("Montar la obra")}</button>
    </div>
  );
}
function WorksNote({ st }) {
  const next = nextWork(st.couple), done = WORKS.filter((w) => workStatus(st.couple, w, CHAPTERS).done);
  return <div className="mesa-note">{next && <p>{t("🔒 Próxima obra en el capítulo {0}: {1} {2}", [chapterNo(next), next.emoji, next.label])}</p>}{done.length > 0 && <p>{t("✅ Terminadas: {0}", [done.map((w) => `${w.emoji} ${w.label}`).join(' · ')])}</p>}{!next && !done.length && <p>{t("Aquí saldrán las obras de cada capítulo")}</p>}</div>;
}
const Empty = ({ tab, st }) => (tab === 'works' ? <WorksNote st={st} /> : <div className="mesa-note"><p>{t("🎉 ¡Están todas descubiertas!")}</p></div>);
const GROUP = { can: t("Con lo que llevas"), near: t("Falta poco"), more: t("Por reunir"), owned: t("Ya las tienes"), stations: t("Estaciones por colocar"), go: t("Por descubrir") };

/** Libro de recetas: dos páginas sobre la mesa o, en pantallas estrechas, una hoja con todo seguido. */
export default function MesaBook({ st, f, id, fill, guess, sheet }) {
  const { tab, page, hint, want, order, set } = useMesa();
  const tut = useGame((s) => s.tutorialHl === 'mesa');
  // Nada cambia de sitio mientras se está en la mesa (holdOrder); aquí, cuándo hay algo nuevo que añadir: al aprender, montar o colocar algo
  const key = [tab, unknownRecipes(st.couple).length, Object.keys(STATIONS).filter((s) => stationPlaced(st.decor, s)).join(), WORKS.map((w) => { const s = workStatus(st.couple, w, CHAPTERS); return `${+s.open}${+s.done}`; }).join()].join('|');
  const sections = useMemo(() => holdOrder(order[tab], bookSections(st, tab)), [key, order]);
  useEffect(() => { if (order[tab] !== sections) set({ order: { ...order, [tab]: sections } }); }, [sections]);
  const spreads = useMemo(() => bookSpreads(sections, sheet ? 999 : f.rows), [sections, sheet, f.rows]);
  const n = Math.min(page, Math.max(0, spreads.length - 1)), s = spreads[n];
  useEffect(() => { // vienen de una estación o de una receta: a su página
    if (!want) return;
    const at = (f) => spreads.findIndex((x) => x.ids.some(f)), i = at((r) => r === want), j = i >= 0 ? i : at((r) => !lineOf(r) && ALL_RECIPES[r].station === want);
    if (tab === 'adv' && j < 0 && unknownRecipes(st.couple).some((r) => ALL_RECIPES[r].station === want)) return set({ tab: 'find', page: 0 });
    set({ want: null, page: Math.max(0, j >= 0 ? j : at((r) => lineOf(r) === want)) });
  }, [want, spreads]);
  const row = (r, w) => {
    const line = lineOf(r);
    if (line === 'find') return <button key={r} className="mesa-row station" data-line="find" onClick={() => go('find')}><span className="thing emo" aria-hidden="true">❔</span><span className="tx"><b>{t("Descubrir más recetas")}</b><small>{t("Prueba formas en la mesa")}</small></span></button>;
    if (line) return <StationLine key={r} id={line} st={st} />;
    // una que se acaba de descubrir se queda en su hueco, ya con nombre
    return tab === 'find' && !knowsRecipe(st.couple, r) ? <Riddle key={r} id={r} guess={guess} on={hint?.id === r} /> : <Row key={r} id={r} st={st} on={id === r} fill={fill} need={w && partNeed(w, r)} sheet={sheet} />;
  };
  const go = (k) => set({ tab: k, page: 0 });
  const tabs = BOOK_TABS.map((k, i) => <button key={k} role="tab" data-tab={k} aria-selected={tab === k} aria-label={TABS[k][2]} className={`mesa-tab ${tab === k ? 'on' : ''}`} style={sheet ? undefined : at(f.tabs[i])} onClick={() => go(k)}><span>{TABS[k][0]}</span>{TABS[k][1]}</button>);
  const title = (x) => (x.work ? `${x.work.emoji} ${x.work.label}` : x.station ? `${STATIONS[x.station].emoji} ${STATIONS[x.station].label}` : GROUP[x.key] || TABS[tab][2]);
  const tip = (x) => (x.work ? t("Para montarla") : x.key === 'stations' ? t("Tócala y se dice qué falta") : x.station && !stationPlaced(st.decor, x.station) ? t("⚠️ Sin colocar") : tab === 'find' || x.key === 'go' ? t("Prueba la forma") : t("Toca una y se coloca"));

  if (sheet) return (
    <>
      <div className="mesa-tabs" role="tablist">{tabs}</div>
      {sections.map((x) => (
        <div key={x.key} className="mesa-sec">
          <h3>{title(x)} <small>{x.work ? '' : tip(x)}</small></h3>
          {x.ids.map((r) => row(r, x.work))}
          {x.work && <WorkEnd w={x.work} st={st} full />}
        </div>
      ))}
      {(!sections.length || tab === 'works') && <Empty tab={tab} st={st} />}
    </>
  );
  const css = { '--rows': f.rows, '--head': `${f.head}px` };
  return (
    <>
      <div role="tablist" className={tut ? 'mesa-hl' : ''}>{tabs}</div>
      <button className="mesa-arrow" style={at(f.pagePrev)} disabled={n <= 0} onClick={() => set({ page: n - 1 })} aria-label={t("Página anterior")}>◀</button>
      <button className="mesa-arrow" style={at(f.pageNext)} disabled={n >= spreads.length - 1} onClick={() => set({ page: n + 1 })} aria-label={t("Página siguiente")}>▶</button>
      <div className="mesa-page" style={{ ...at(f.pageL), ...css }}>{s ? <><h4>{s.work ? t("Piezas") : title(s.heads[0])}</h4>{s.work ? <Parts w={s.work} rows={f.rows} ids={s.left} row={row} /> : s.left.map((r) => row(r))}</> : <Empty tab={tab} st={st} />}</div>
      <div className="mesa-page" style={{ ...at(f.pageR), ...css }}>{s && <><h4 className={s.heads[1] && s.heads[1] !== s.heads[0] ? '' : 'r'}>{s.heads[1] && s.heads[1] !== s.heads[0] ? title(s.heads[1]) : tip(s.heads[0])}{spreads.length > 1 ? <small> · {n + 1}/{spreads.length}</small> : ''}</h4>{s.work ? <WorkEnd w={s.work} st={st} /> : s.right.map((r) => row(r))}</>}</div>
    </>
  );
}
const partNeed = (w, r) => { const k = Object.keys(ALL_RECIPES[r].out)[0]; return w.need[k] ? [k, w.need[k]] : null; };
/** Las piezas de una obra, todas en la página izquierda (si no caben, se desliza). */
const Parts = ({ w, rows, ids, row }) => <div className={`mesa-parts ${ids.length > rows ? 'scroll' : ''}`}>{ids.map((r) => row(r, w))}</div>;
