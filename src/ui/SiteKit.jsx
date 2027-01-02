// Piezas comunes de las ventanas de los rincones (SitePanel.jsx y SiteWild.jsx).
import { useEffect, useRef, useState } from 'react';
import { fmtDuration } from '../game/time';
import { t } from '../i18n';

export const Row = ({ emoji, title, children }) => (
  <div className="evcard"><div className="ev-head"><span className="npc">{emoji}</span><div><b>{title}</b><small>{children}</small></div></div></div>
);
export const Say = ({ children }) => <p className="say">{children}</p>;
/** «Hecho» y cuándo vuelve. */
export const Back = ({ ms, children }) => <p className="site-done" data-done="1">✅ {children} <small>{t("Vuelve en {0}.", [fmtDuration(ms)])}</small></p>;
/** Un parte manuscrito del Negociado: insinúa hasta terminar el Libro I; después se lee entero. */
export const Part = ({ open, hint, full }) => <div className="site-part"><b>{t("Parte manuscrito · Negociado de Estaciones")}</b><p>{open ? full : hint}</p></div>;

const HOLD = 2200;
/** Mantener pulsado para soltar hilo; si se suelta antes, la cometa baja. */
export function Hold({ onDone, children }) {
  const [p, setP] = useState(0), t0 = useRef(0), raf = useRef(0);
  const stop = () => { cancelAnimationFrame(raf.current); t0.current = 0; setP(0); };
  const start = () => {
    if (t0.current) return;
    t0.current = performance.now();
    const step = () => { const q = (performance.now() - t0.current) / HOLD; if (q >= 1) { stop(); onDone(); return; } setP(q); raf.current = requestAnimationFrame(step); };
    raf.current = requestAnimationFrame(step);
  };
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const key = (f) => (e) => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); e.stopPropagation(); f(); } };
  return (
    <button className="btn primary hold" onPointerDown={(e) => { try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* noop */ } start(); }} onPointerUp={stop} onPointerCancel={stop} onKeyDown={key(start)} onKeyUp={key(stop)} onBlur={stop} onContextMenu={(e) => e.preventDefault()}>
      <i style={{ width: `${p * 100}%` }} /><span>{children}</span>
    </button>
  );
}
