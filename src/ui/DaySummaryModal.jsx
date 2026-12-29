import { useEffect, useRef, useState } from 'react';
import { useGame, partnerUid } from '../store/gameStore';
import { daySnapshot, summarizeDay } from '../game/daySummary';
import { serverNow } from '../game/time';
import { me } from '../game/runtime';
import { wake } from '../game/actions';
import Modal from './Modal';
import { t } from '../i18n';

const METRIC = {
  harvest: ['🌾', t("Cosechas")], fish: ['🐟', t("Peces")], gather: ['🪓', t("Recursos recogidos")], craft: ['🔨', t("Objetos fabricados")],
  build: ['🏡', t("Construcciones")], order: ['📋', t("Pedidos entregados")], sell: ['🏪', t("Ventas")], feed: ['🐔', t("Animales alimentados")],
  cook: ['🍳', t("Platos cocinados")], gift: ['🎁', t("Regalos")], hug: ['🤗', t("Abrazos")], talk: ['💬', t("Charlas con vecinos")], memory: ['📸', t("Recuerdos")],
};
const MOOD = [t("Un día tranquilo. Mañana más."), t("¡Buen día en la casita!"), t("¡Qué día tan completo!"), t("¡Un día redondo! El valle os lo agradece.")];

const keyOf = (s) => `nc_daysum_${s.coupleId}_${s.user?.uid}`;
const load = (s) => { try { return JSON.parse(localStorage.getItem(keyOf(s)) || 'null'); } catch { return null; } };
const save = (s, snap) => { try { localStorage.setItem(keyOf(s), JSON.stringify(snap)); } catch { /* sin almacenamiento */ } };

/**
 * Pantalla de fin de día: sale al dormir desde las 18:00 (antes es una siesta y el día sigue) o, si no se duerme, al llegar la medianoche del juego (cada 24 min reales).
 * Resume lo que se hizo en la casita ese día (contadores, monedas, renombre y momentos destacados).
 */
export default function DaySummaryModal() {
  const ready = useGame((s) => !!s.couple && !!s.coupleId && !!s.user?.uid);
  const day = useGame((s) => s.env.day);
  const sleeping = useGame((s) => s.sleeping);
  const busy = useGame((s) => !!s.panel || !!s.newsOpen || !!s.away);
  const [show, setShow] = useState(null); // { day, sleep, sum }
  const shown = useRef(0), lastDay = useRef(null);

  const open = (d, sleep) => {
    const s = useGame.getState();
    if (shown.current === d) return false;
    const snap = load(s);
    const now = serverNow();
    const sum = summarizeDay(snap, s.couple, s.activity, s.user.uid, now);
    shown.current = d;
    if (!snap || (sum.total === 0 && sum.hearts === 0)) { save(s, daySnapshot(s.couple, s.env.day, now)); return false; }
    setShow({ day: d, sleep, sum });
    return true;
  };

  // primera foto del día (o tras volver de otro día: lo anterior ya lo cuenta «mientras no estabais»)
  useEffect(() => {
    if (!ready) return;
    const s = useGame.getState();
    const snap = load(s);
    if (!snap || snap.day !== day) {
      // medianoche jugando (si ese día ya salió el resumen al dormir, solo se empieza la foto nueva)
      if (lastDay.current != null && day > lastDay.current && !sleeping && shown.current !== lastDay.current) open(lastDay.current, false);
      else save(s, daySnapshot(s.couple, day, serverNow()));
    }
    lastDay.current = day;
  }, [ready, day]);

  // al dormir de noche: resumen a los 2 s si sigue en la cama; hasta que se cierra no se despierta
  useEffect(() => {
    if (!ready || !sleeping || !me.dayEnd) return;
    const d = useGame.getState().env.day; // el día en que se acostó, aunque den las doce en la cama
    const id = setTimeout(() => { if (me.sleeping && !open(d, true)) me.dayEnd = false; }, 2000);
    return () => clearTimeout(id);
  }, [ready, sleeping]);

  if (!show || busy) return null;
  const s = useGame.getState();
  const close = () => { save(s, daySnapshot(s.couple, s.env.day, serverNow())); setShow(null); if (show.sleep) wake(); };
  const { sum } = show;
  const pu = partnerUid(s);
  const name = (uid) => (uid === s.user.uid ? t("Tú") : s.couple?.players?.[uid]?.name || t("La otra persona"));
  return (
    <Modal title={t("🌙 Fin del día {0}", [show.day])} onClose={close}>
      <div className="daysum">
        <div className="daysum-stars" aria-label={t("{0} de 3 estrellas", [sum.rating])}>{'⭐'.repeat(sum.rating)}{'☆'.repeat(3 - sum.rating)}</div>
        <p className="daysum-mood">{MOOD[sum.rating]}</p>
        <div className="daysum-totals">
          <span className="chip">🌟 +{sum.hearts}</span>
          <span className="chip">🪙 {sum.coins >= 0 ? '+' : ''}{sum.coins}</span>
          {pu && <span className="chip">👥 {t("Tú {0} · {1} {2}", [sum.mine, name(pu), sum.theirs])}</span>}
        </div>
        {sum.counts.length > 0 && (
          <ul className="daysum-grid">
            {sum.counts.map((c) => <li key={c.metric}><span>{METRIC[c.metric]?.[0] || '•'}</span><b>{c.n}</b> {METRIC[c.metric]?.[1] || c.metric}</li>)}
          </ul>
        )}
        {sum.highlights.length > 0 && (<>
          <h3>{t("Momentos del día")}</h3>
          <ul className="news-list">{sum.highlights.map((h, i) => <li key={i}>✨ {h.label} <span className="hint">· {name(h.by)}</span></li>)}</ul>
        </>)}
      </div>
      <button className="btn primary big" onClick={close}>{show.sleep ? t("Buenas noches 💤") : t("¡A por el día {0}!", [show.day + 1])}</button>
    </Modal>
  );
}
