// Seguir una receta (📌): el botón de cada receta, plato y edificio, y la tarjeta que se queda en pantalla con lo que hay, lo que falta y a dónde ir.
// En pantallas anchas va en la columna de la izquierda, debajo del código y los avisos; en las estrechas, colgada del objetivo y plegada en una línea.
import { useEffect, useSyncExternalStore } from 'react';
import { useGame } from '../store/gameStore';
import { follow, unfollow, usePin } from '../store/pinStore';
import { makerText, pinInfo, pinLine, pinView, samePin } from '../game/pinned';
import { hintContext, runHint } from './hintActions';
import { Thing, itemName } from './Thing';
import { t } from '../i18n';
import './pinned.css';

const media = (q) => { const m = window.matchMedia(q), sub = (f) => { m.addEventListener('change', f); return () => m.removeEventListener('change', f); }; return () => useSyncExternalStore(sub, () => m.matches); };
const useNarrow = media('(max-width: 900px)'); // la misma medida a la que el objetivo pasa a la izquierda (hints.css)
const useRoomy = media('(min-width: 701px) and (min-height: 701px)'); // cabe desplegada sin pisar nada

/** 📌 Seguir / Siguiendo. En los menús cierra el panel, para que se vea la tarjeta; en la mesa se sigue trabajando. */
export function PinButton({ kind, id }) {
  const on = usePin((s) => samePin(s.pin, kind, id)), label = pinInfo({ kind, id }).label;
  const tap = (e) => {
    e.stopPropagation();
    if (on) return unfollow();
    follow(kind, id);
    if (kind === 'recipe') useGame.getState().toast(t("📌 Siguiendo: {0}. Lo que falta se ve al volver al jardín.", [label]));
    else useGame.getState().set({ panel: null });
  };
  return <button className={`pin-btn ${on ? 'on' : ''}`} data-pin={id} aria-pressed={on} aria-label={on ? t("Dejar de seguir: {0}", [label]) : t("Seguir: {0}", [label])} onClick={tap}>📌 <span>{on ? t("Siguiendo") : t("Seguir")}</span></button>;
}

/** Hace las cuentas (al cambiar la partida y cada pocos segundos, nunca por fotograma) y las deja en pinStore para la tarjeta y las marcas. */
export function PinWatch() {
  const pin = usePin((s) => s.pin);
  useEffect(() => { if (window.__nc) window.__nc.pin = { follow, unfollow, usePin }; }, []); // solo con ?debug (pruebas)
  return pin ? <Watch pin={pin} /> : null;
}
function Watch({ pin }) {
  const couple = useGame((s) => s.couple), crafts = useGame((s) => s.crafts), buildings = useGame((s) => s.buildings), decor = useGame((s) => s.decor), region = useGame((s) => s.region);
  const world = useGame((s) => s.world), best = useGame((s) => s.cookBest), beat = useGame((s) => Math.floor(s.now / 3000));
  useEffect(() => {
    const view = pinView(useGame.getState(), hintContext(), pin);
    if (JSON.stringify(view) !== JSON.stringify(usePin.getState().view)) usePin.setState({ view });
  }, [pin, couple, crafts, buildings, decor, region, world, best, beat]);
  // si lo construye otra persona de la casita, tampoco hay que seguir reuniendo
  useEffect(() => {
    if (pin.kind !== 'build' || !Object.values(buildings).some((b) => b.type === pin.id && b.builtAt > pin.at)) return;
    const q = pinInfo(pin); unfollow(); useGame.getState().toast(t("{0} {1}: ya está en pie", [q.emoji, q.label]));
  }, [pin, buildings]);
  return null;
}

const GO = { mesa: () => t("A la mesa"), pot: () => t("A la olla"), build: () => t("Construir"), plant: () => t("Plantar") };
const goLabel = (a) => (a.type === 'panel' ? { market: t("Ir al Mercado"), build: t("Construir"), animals: t("Ver animales"), orders: t("Ver pedidos"), decor: t("Decorar"), land: t("Ver terrenos"), fishing: t("Pescar") }[a.panel] || t("Abrir") : GO[a.type]?.() || t("Llévame"));

/** `under`: la que cuelga del objetivo (pantallas estrechas). Solo una de las dos se dibuja. */
export default function Pinned({ under = false }) {
  const narrow = useNarrow(), view = usePin((s) => s.view);
  return view && narrow === under ? <Card v={view} under={under} /> : null;
}
function Card({ v, under }) {
  const roomy = useRoomy(), open = usePin((s) => s.open), busy = useGame((s) => s.tool !== 'interact'), wide = (open ?? roomy) && !(busy && !roomy);
  const fold = (o) => usePin.setState({ open: o }), line = pinLine(v), a = v.next?.action;
  if (!wide) return (
    <button className={`pin-line ${under ? 'under' : ''} ${v.full ? 'full' : ''}`} aria-expanded={false} aria-label={t("Ver lo que falta para {0}", [v.label])} onClick={() => fold(true)}>
      📌 <b>{v.label}</b> {line ? <span>· {line.emoji} {line.have}/{line.need}</span> : <span>· ✅</span>}<i aria-hidden="true">▾</i>
    </button>
  );
  return (
    <section className={`pin-card ${under ? 'under' : ''} ${v.full ? 'full' : ''}`} aria-label={t("Siguiendo: {0}", [v.label])}>
      <header><span className="pin-thing"><Thing id={v.thing} emoji={v.emoji} /></span><b>{v.label}</b>
        <button aria-label={t("Plegar")} aria-expanded onClick={() => fold(false)}>▴</button><button className="pin-x" aria-label={t("Dejar de seguir")} onClick={unfollow}>✕</button></header>
      <div className="pin-rows">{v.rows.map((r) => <Need key={r.k} r={r} />)}</div>
      <div className="pin-now">
        <div>{v.also && <p className="pin-also">{v.also}</p>}{v.next && <p>{v.next.how}</p>}</div>
        {a && <button className="btn primary pin-go" onClick={() => { if (!roomy) fold(false); runHint(v.next); }}>{goLabel(a)}</button>}
      </div>
    </section>
  );
}
function Need({ r }) {
  const ok = r.have >= r.need;
  return (
    <div className={`pin-need ${ok ? 'ok' : ''}`} data-need={r.k}>
      <Thing id={r.k} />
      <span><b>{itemName(r.k)}{r.star > 0 && <u> ⭐{r.star}</u>}</b>
        {!ok && <i className="pin-bar"><i style={{ width: `${(r.have / r.need) * 100}%` }} /></i>}
        {r.maker && <small>{makerText(r.maker)}</small>}{!r.left && !ok && <small>{t("⏳ haciéndose en la mesa")}</small>}{r.spend > 0 && <small>{t("Se gastarían {0} ⭐", [r.spend])}</small>}</span>
      <em key={r.have}>{ok ? '✓' : `${r.have}/${r.need}`}</em>
    </div>
  );
}
