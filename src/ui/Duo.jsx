import { useGame } from '../store/gameStore';
import { DUO, DUO_IDS } from '../game/duo';
import { acceptDuo, declineDuo, endDuo, proposeDuo } from '../game/actions';
import { t } from '../i18n';

export const duoLabels = () => ({ hands: t("De la mano"), hug: t("Abrazo de dos"), kiss: t("Beso de dos"), five: t("Chocar manos"), dance: t("Bailar juntos") });
const asks = (name) => ({
  hands: t("{0} quiere darte la mano", [name]), hug: t("{0} quiere darte un abrazo", [name]), kiss: t("{0} quiere darte un beso", [name]),
  five: t("{0} quiere chocar las manos contigo", [name]), dance: t("{0} te saca a bailar", [name]),
});

/** Botones para proponer una animación de pareja (dentro del menú 😊 y de la cámara). */
export function DuoButtons({ onPick }) {
  const online = useGame((s) => s.partner.online);
  const txt = duoLabels();
  return (
    <div className="duo-pick">
      <small>{online ? t("Con tu pareja") : t("Con tu pareja (cuando esté conectada)")}</small>
      <div>{DUO_IDS.map((k) => (
        <button key={k} disabled={!online} aria-label={txt[k]} onClick={() => { proposeDuo(k); onPick?.(); }}><span>{DUO[k].emoji}</span><small>{txt[k]}</small></button>
      ))}</div>
    </div>
  );
}

/** Aviso de propuesta, espera y botón para soltarse. */
export function DuoBar() {
  const ask = useGame((s) => s.duoAsk);
  const duo = useGame((s) => s.duo);
  const name = useGame((s) => s.partner.name);
  const partnerCam = useGame((s) => s.partner.online && s.partnerCam);
  const txt = duoLabels();
  if (ask) return (
    <div className="duobar ask" role="alertdialog" aria-label={t("Con tu pareja")}>
      <span>{DUO[ask.kind].emoji} {asks(name)[ask.kind]}</span>
      <div><button className="btn primary" onClick={acceptDuo}>{t("💗 Vale")}</button><button className="btn ghost" onClick={declineDuo}>{t("Ahora no")}</button></div>
    </div>
  );
  if (duo?.state === 'ask') return <div className="duobar"><span>{DUO[duo.kind].emoji} {t("Esperando a {0}…", [name])}</span><button className="btn ghost" onClick={endDuo}>{t("Cancelar")}</button></div>;
  if (duo?.state === 'on' && (duo.kind === 'hands' || duo.kind === 'dance')) return (
    <div className="duobar"><span>{DUO[duo.kind].emoji} {duo.kind === 'hands' && duo.role === 'b' ? t("Te lleva {0}", [name]) : txt[duo.kind]}</span><button className="btn ghost" onClick={endDuo}>{duo.kind === 'hands' ? t("Soltar") : t("Parar")}</button></div>
  );
  if (partnerCam) return <div className="duobar"><span>📷 {partnerCam > 1 ? t("¡Foto en {0}!", [partnerCam - 1]) : t("{0} tiene la cámara abierta: ¡posa!", [name])}</span></div>;
  return null;
}
