import { lazy, Suspense } from 'react';
import { useGame } from '../store/gameStore';
import { DISHES } from '../game/constants';
import { acceptPlay, declinePlay, endPlay } from '../game/actions';
import { t } from '../i18n';
import { ServicePlay, serviceAsk, serviceEmoji } from './ServiceUI';

const CookDuo = lazy(() => import('./CookDuo'));
const RowDuo = lazy(() => import('./MinigamesPanel').then((m) => ({ default: m.RowDuo })));

const what = (p, name) => (p.kind === 'serv' ? serviceAsk(p.arg, name) : p.kind === 'cook'
  ? `${DISHES[p.arg]?.emoji || '🍳'} ${t("{0} te invita a cocinar: {1}", [name, DISHES[p.arg]?.label || '…'])}`
  : `🚣 ${t("{0} te invita a remar juntos", [name])}`);

/** Invitaciones a actividades para dos y la ventana de la que esté en marcha. */
export default function Play() {
  const play = useGame((s) => s.play);
  const ask = useGame((s) => s.playAsk);
  const name = useGame((s) => s.partner.name);
  if (play?.state === 'on' && play.kind === 'serv') return <ServicePlay key={play.id} play={play} />;
  if (play?.state === 'on') return <Suspense fallback={null}>{play.kind === 'cook' ? (DISHES[play.arg] && <CookDuo key={play.id} play={play} />) : <RowDuo key={play.id} play={play} />}</Suspense>;
  if (ask) return (
    <div className="duobar ask play" role="alertdialog" aria-label={t("Con {0}", [name])}>
      <span>{what(ask, name)}</span>
      <div><button className="btn primary" onClick={acceptPlay}>{t("¡Vale!")}</button><button className="btn ghost" onClick={declinePlay}>{t("Ahora no")}</button></div>
    </div>
  );
  if (play?.state === 'ask') return <div className="duobar play"><span>{play.kind === 'serv' ? serviceEmoji(play.arg) : play.kind === 'cook' ? DISHES[play.arg]?.emoji : '🚣'} {t("Esperando a {0}…", [name])}</span><button className="btn ghost" onClick={endPlay}>{t("Cancelar")}</button></div>;
  return null;
}
