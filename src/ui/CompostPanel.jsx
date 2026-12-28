import { useGame } from '../store/gameStore';
import { ITEMS } from '../game/constants';
import { COMPOST, COMPOSTABLE, compostState } from '../game/soil';
import { closeCompost, fillCompost } from '../game/actions';
import { fmtDuration } from '../game/time';
import { t } from '../i18n';
import Modal from './Modal';
import './compost.css';

/** Llenar el compostador. Removerlo y recogerlo se hace tocándolo en el jardín (actions/soil.js). */
export default function CompostPanel() {
  const couple = useGame((s) => s.couple), now = useGame((s) => s.now), inv = couple?.inventory || {};
  const q = compostState(couple, now), room = COMPOST.max - q.n, list = COMPOSTABLE.filter((k) => inv[k] > 0 || k === 'scraps');
  if (q.phase !== 'fill') return ( // lo acaba de tapar la otra persona
    <Modal title={t("🍂 Compostador")}><p className="sub">{q.phase === 'ready' ? t("El compost está listo: toca el compostador para recogerlo.") : t("Está tapado: faltan {0}. Tócalo de vez en cuando para removerlo.", [fmtDuration(q.left)])}</p></Modal>
  );
  return (
    <Modal title={t("🍂 Compostador")}>
      <p className="sub">{t("Echa restos o cosecha que sobre. Cada {0} cosas dan una ración de compost.", [COMPOST.per])}</p>
      <div className="compost-bin" role="img" aria-label={t("{0} de {1} huecos llenos", [q.n, COMPOST.max])}>
        {Array.from({ length: COMPOST.max }, (_, i) => <i key={i} className={`${i < q.n ? 'on' : ''} ${i % COMPOST.per === COMPOST.per - 1 && i < q.n ? 'mark' : ''}`} />)}
      </div>
      <p className="compost-out" aria-live="polite">{q.out ? t("Dará 🌿 ×{0} en {1}. Si lo remueves {2} veces, acaba antes y da uno más.", [q.out, fmtDuration(COMPOST.ms), COMPOST.turnsForBonus]) : t("Faltan {0} para poder taparlo.", [COMPOST.per - q.n])}</p>
      <div className="compost-items">
        {list.map((k) => (
          <button key={k} data-compost={k} disabled={!room || !(inv[k] > 0)} onClick={() => fillCompost(k)} aria-label={t("Echar {0}: quedan {1}", [ITEMS[k].label, inv[k] || 0])}>
            <span className="emoji">{ITEMS[k].emoji}</span><b>{inv[k] || 0}</b><small>{ITEMS[k].label}</small>
          </button>
        ))}
      </div>
      <div className="compost-go">
        <button className="btn" disabled={!room || !(inv.scraps > 0)} onClick={() => fillCompost('scraps', COMPOST.max)}>{t("Echar todos los restos")}</button>
        <button className="btn primary" disabled={!q.out} onClick={closeCompost}>{t("Tapar")}</button>
      </div>
    </Modal>
  );
}
