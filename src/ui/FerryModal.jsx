import { useGame } from '../store/gameStore';
import { ZONES } from '../game/constants';
import { buyZone, sail, zoneOwned } from '../game/actions';
import { seasonAt, ISLE } from '../game/austral';
import { SEASONS } from '../game/constants';
import Modal from './Modal';
import { t } from '../i18n';

/** Billete del transbordador: cruzar a la Tierra Austral o volver al Valle. */
export default function FerryModal() {
  const open = useGame((s) => s.ferry);
  const there = useGame((s) => s.region === 'austral');
  const couple = useGame((s) => s.couple);
  const season = useGame((s) => s.env.season);
  if (!open || !couple) return null;
  const close = () => useGame.setState({ ferry: false });
  const own = zoneOwned(couple, 'austral'), z = ZONES.austral, rich = (couple.coins || 0) >= z.coins;
  const S = SEASONS[there ? season : seasonAt(season, ISLE.x0)];
  return (
    <Modal title={t("⛴️ Transbordador")} onClose={close}>
      <p className="sub">{there ? t("El Valle os espera al otro lado. Allí ahora es {0}.", [`${S.emoji} ${S.label}`]) : t("Al otro lado del mar está la Tierra Austral. Allí ahora es {0}: las estaciones van al revés.", [`${S.emoji} ${S.label}`])}</p>
      {own ? (
        <button className="btn primary big" onClick={sail}>{there ? t("⛴️ Volver al Valle") : t("⛴️ Zarpar hacia la isla")}</button>
      ) : (<>
        <p>{t("La línea todavía no funciona. Podéis ponerla en marcha vosotros, o esperar: el Libro II de la historia la abre gratis.")}</p>
        <button className="btn primary big" disabled={!rich} onClick={() => buyZone('austral')}>{t("Abrir la línea · 🪙 {0}", [z.coins])}</button>
      </>)}
      <p className="hint">{t("Billete de ida y vuelta, siempre gratis. Si vais a lomos de una montura, viene con vosotros.")}</p>
    </Modal>
  );
}
