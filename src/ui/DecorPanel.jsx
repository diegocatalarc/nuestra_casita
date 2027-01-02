import { useGame } from '../store/gameStore';
import { DECOR } from '../game/constants';
import Modal, { Cost } from './Modal';
import { canAfford } from '../game/logic';
import { isTouchDevice } from './TouchControls';
import { t } from '../i18n';

export default function DecorPanel() {
  const inv = useGame((s) => s.couple?.inventory);
  const coins = useGame((s) => s.couple?.coins || 0);
  return (
    <Modal title={t("🛋️ Decorar")} wide>
      <p className="sub">{t("Elige un objeto y colócalo.")} {isTouchDevice() ? t("Con los botones de abajo se gira, se cambia de color o se cancela.") : <><b>R</b> {t("rota,")} <b>C</b> {t("cambia el color,")} <b>Esc</b> {t("cancela.")}</>}</p>
      <div className="grid">
        {Object.entries(DECOR).filter(([id, d]) => !d.craft || (inv?.[id] || 0) > 0).map(([id, d]) => {
          const ok = canAfford(inv, d.cost) && (!d.coinCost || coins >= d.coinCost);
          return (
            <div key={id} className="item">
              <div className="emoji">{d.emoji}</div>
              <h3>{d.label}{d.craft ? <small> ×{inv?.[id]}</small> : null}</h3>
              {d.gift ? <small className="hint">{d.from || t("Regalo de la Sierra")}</small> : d.craft ? <small className="hint">{t("Hecho en la 🛠️ mesa de trabajo")}</small> : d.coinCost ? <small className={`hint ${ok ? '' : 'bad'}`}>🪙 {d.coinCost}</small> : <Cost cost={d.cost} inv={inv} />}
              <button className="btn primary" disabled={!ok}
                onClick={() => useGame.getState().setTool('decor', { decorSel: id, decorRot: 0, decorVariant: 0, panel: null })}>
                {ok ? t("Colocar") : d.coinCost && coins < d.coinCost ? t("Faltan monedas 🪙") : t("Faltan recursos")}
              </button>
            </div>
          );
        })}
      </div>
      <p className="hint">{t("🪙 Los objetos grandes (banco de dos, arco de flores, fuente…) se compran con monedas; al quitarlos se devuelve la mitad.")}</p>
      <p className="hint">{t("¿Más objetos? Se fabrican en la 🛠️ mesa de trabajo, junto a la casita. Las estaciones se colocan aquí.")}</p>
      <div className="row end">
        <button className="btn ghost" onClick={() => useGame.getState().setTool('decor', { panel: null })}>{t("✋ Mover o quitar objetos ya colocados")}</button>
      </div>
    </Modal>
  );
}
