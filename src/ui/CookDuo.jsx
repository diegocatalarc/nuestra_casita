import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useGame } from '../store/gameStore';
import { DISHES } from '../game/constants';
import { BEAT, STAR_ENERGY, cookChart, cookScorer, cookStars } from '../game/cookDuo';
import { cook, donePlay, endPlay, onPlayData, sendPlay } from '../game/actions';
import { serverNow } from '../game/time';
import { sfx } from '../game/audio';
import { t } from '../i18n';

const LEAD = 6000; // ms para leer las instrucciones antes del primer tiempo
const AHEAD = 2600; // ms de partitura que se ven venir
const AUTO = typeof location !== 'undefined' && /[?&]minitest/.test(location.search); // pruebas: toca solo

/** Dibuja un carril: las notas vienen de la derecha y se tocan al llegar al círculo. */
function lane(g, w, y, h, notes, now, { color, emoji, scorer, main }) {
  const hit = w * 0.2, px = (w - hit) / AHEAD, r = h * (main ? 0.34 : 0.27);
  g.fillStyle = main ? '#fff7ef' : '#fbead9'; g.beginPath(); g.roundRect(0, y, w, h, h * 0.3); g.fill();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${Math.round(r * 1.15)}px sans-serif`;
  const hold = scorer?.holding() ?? -1;
  notes.forEach((n, i) => {
    let x = hit + (n.t - now) * px; const end = hit + (n.t + n.dur - now) * px;
    if (end < -r * 2 || x > w + r) return;
    const q = scorer?.state(i);
    if (q !== null && q !== undefined && !n.dur && q > 0) return; // cortada: desaparece
    if (!scorer && !n.dur && x < hit) return;
    if (i === hold) x = hit;
    g.globalAlpha = q === 0 ? 0.25 : (n.dur && end < hit ? 0.35 : 1);
    if (n.dur) { g.strokeStyle = i === hold ? '#ffb43b' : color; g.lineCap = 'round'; g.lineWidth = r * 1.1; g.beginPath(); g.moveTo(x, y + h / 2); g.lineTo(Math.max(x, end), y + h / 2); g.stroke(); }
    g.fillStyle = color; g.beginPath(); g.arc(x, y + h / 2, r, 0, 7); g.fill();
    g.fillStyle = '#000'; g.fillText(emoji, x, y + h / 2 + 1);
    g.globalAlpha = 1;
  });
  const beat = 1 - (((now % BEAT) + BEAT) % BEAT) / BEAT;
  g.strokeStyle = '#b0506e'; g.lineWidth = main ? 5 : 3; g.beginPath(); g.arc(hit, y + h / 2, r * (1.12 + (now > -LEAD ? beat * 0.12 : 0)), 0, 7); g.stroke();
}

/** Cocinar a dúo: uno corta (toques) y el otro remueve (mantener), al compás. Quien invita ('a') gasta los ingredientes y guarda el plato. */
export default function CookDuo({ play }) {
  const dish = DISHES[play.arg], cutter = play.role === 'a';
  const name = useGame((s) => s.partner.name);
  const chart = useMemo(() => cookChart(play.id), [play.id]);
  const canvas = useRef(), bowl = useRef(), input = useRef({});
  const [t0, setT0] = useState(null);
  const [left, setLeft] = useState(null);
  const [say, setSay] = useState(null);
  const [mate, setMate] = useState(0);
  const [result, setResult] = useState(null);
  const net = useRef({ q: 0, f: null });

  useEffect(() => { // el mundo de detrás deja de dibujarse: el compás necesita fotogramas estables
    useGame.getState().set({ miniPlaying: true });
    return () => useGame.getState().set({ miniPlaying: false });
  }, []);

  // reloj común: quien invita fija la hora de inicio
  useEffect(() => {
    if (cutter) { const at = serverNow() + LEAD; sendPlay({ t0: at }); setT0(at); }
    return onPlayData((d) => {
      if (!cutter && Number.isFinite(d.t0)) setT0(d.t0);
      if (Number.isFinite(d.q)) { net.current.q = d.q; setMate(d.q); }
      if (Number.isFinite(d.f)) net.current.f = d.f;
    });
  }, [cutter]);

  useEffect(() => {
    if (!t0) return undefined;
    const mine = cutter ? chart.cut : chart.stir, theirs = cutter ? chart.stir : chart.cut;
    const sc = cookScorer(mine);
    let raf = 0, beat = -999, sent = 0, over = false, sayAt = 0, shown = null;
    const now = () => serverNow() - t0;
    const show = (r) => { if (!r) return; sayAt = performance.now(); setSay(r); };
    const press = () => {
      if (over || now() < -400) return;
      const r = sc.press(now());
      if (cutter) sfx('chop'); else if (sc.holding() >= 0) sfx('water', 0.5);
      bowl.current?.classList.remove('hit'); void bowl.current?.offsetWidth; bowl.current?.classList.add('hit');
      show(r);
    };
    const release = () => { if (!over) show(sc.release(now())); };
    input.current = { press, release };
    const onKey = (e) => { if (e.repeat || !['Space', 'Enter'].includes(e.code)) return; e.preventDefault(); if (e.type === 'keydown') press(); else release(); };
    window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKey);

    const finish = () => {
      const f = sc.quality(true), endAt = performance.now();
      const at = { t0, q: f, f }; sendPlay(at);
      over = true;
      const wait = async () => { // se espera la nota final de la pareja (si no llega, vale la última que mandó)
        if (net.current.f === null && performance.now() - endAt < 5000) { raf = requestAnimationFrame(wait); return; }
        const other = net.current.f ?? net.current.q, stars = cookStars(f, other);
        donePlay();
        const got = cutter ? await cook(play.arg, stars) : 1, ok = got > 0; // la cosecha ⭐ puede subirlo más
        sfx(stars > 1 ? 'love' : 'harvest');
        setResult({ stars, f, other, ok, got: Math.max(stars, got) });
      };
      raf = requestAnimationFrame(wait);
    };
    const loop = () => {
      const n = now(), b = Math.floor(n / BEAT), c = canvas.current;
      if (b !== beat) { beat = b; if (n < chart.len) sfx('tick', b % 4 === 0 ? 1.6 : 1); }
      const l = n < 0 ? Math.ceil(-n / 1000) : 0; if (l !== shown) { shown = l; setLeft(l); }
      if (AUTO) for (const m of mine) { if (!m.done && n >= m.t) { m.done = true; press(); } }
      show(sc.tick(n));
      if (sayAt && performance.now() - sayAt > 500) { sayAt = 0; setSay(null); }
      if (performance.now() - sent > 300) { sent = performance.now(); sendPlay({ ...(cutter ? { t0 } : {}), q: sc.quality() }); }
      if (c) {
        const k = Math.min(2, window.devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight;
        if (c.width !== Math.round(w * k) || c.height !== Math.round(h * k)) { c.width = Math.round(w * k); c.height = Math.round(h * k); }
        const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h);
        const cut = { color: '#a8d08d', emoji: '🔪' }, stir = { color: '#f4a6bd', emoji: '🥄' };
        lane(g, w, 4, h * 0.32, theirs, n, cutter ? stir : cut);
        lane(g, w, h * 0.4, h * 0.58, mine, n, { ...(cutter ? cut : stir), scorer: sc, main: true });
      }
      if (n > chart.len + 300) { finish(); return; }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey); };
  }, [t0, cutter, chart, play.arg]);

  const words = { perfect: t("¡Perfecto!"), good: t("¡Bien!"), miss: t("¡Uy!") };
  return createPortal(
    <div className="cookduo" data-role={play.role}>
      <button className="mini-close" onClick={endPlay} aria-label={t("Cerrar")}>✕</button>
      <h2>{dish.emoji} {dish.label}</h2>
      {!result ? (<>
        <p>{cutter ? t("Tú cortas: toca justo cuando cada 🔪 llegue al círculo.") : t("Tú remueves: mantén pulsado mientras la barra 🥄 pasa por el círculo.")}</p>
        <div className="cook-bowl" ref={bowl}><span>{cutter ? '🔪' : '🥄'}</span>{dish.emoji}<b data-say={say || ''}>{say ? words[say] : left ? left : ''}</b></div>
        <small className="cook-mate">{mate > 0 ? t("{0} lleva un {1} %", [name, Math.round(mate * 100)]) : "\u00a0"}</small>
        <canvas ref={canvas} />
        <button className="cook-btn" onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); input.current.press?.(); }} onPointerUp={() => input.current.release?.()} onPointerCancel={() => input.current.release?.()} onContextMenu={(e) => e.preventDefault()}>
          {cutter ? t("🔪 ¡Corta!") : t("🥄 Mantén para remover")}
        </button>
      </>) : (
        <div className="cook-end" data-stars={result.stars}>
          <div className="cook-stars">{[1, 2, 3].map((i) => <span key={i} className={i <= result.stars ? 'on' : ''}>⭐</span>)}</div>
          <h3>{result.stars === 3 ? t("¡Os ha salido exquisito!") : result.stars === 2 ? t("¡Os ha salido muy rico!") : t("Está bueno. ¡A la próxima, más al compás!")}</h3>
          <p>{cutter ? t("Tú {0} % · {1} {2} %", [Math.round(result.f * 100), name, Math.round(result.other * 100)]) : t("{1} {2} % · Tú {0} %", [Math.round(result.f * 100), name, Math.round(result.other * 100)])}</p>
          {result.got > result.stars && <p>{t("Con vuestra cosecha ⭐ sube a {0}", ['⭐'.repeat(result.got)])}</p>}
          {result.ok ? <p>{result.got > 1 ? t("Al comerlo da +{0} ⚡ extra. Está en la mochila.", [STAR_ENERGY[result.got]]) : t("El plato está en la mochila.")}</p> : <p>{t("Faltaban ingredientes: no se ha gastado nada.")}</p>}
          <button className="btn primary big" onClick={endPlay}>{t("¡A la mesa!")}</button>
        </div>
      )}
    </div>, document.body);
}
