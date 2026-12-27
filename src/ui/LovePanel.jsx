// Renombre del Valle: el nivel de la casita, lo que abre cada nivel y cómo se gana (no se gasta).
import { useGame } from '../store/gameStore';
import { FESTIVAL_TIERS } from '../game/constants';
import { LOVE_LEVELS, RENOWN, loveProgress } from '../game/love';
import { replayScene } from '../game/story/director';
import Modal from './Modal';
import { t } from '../i18n';

export default function LovePanel() {
  const total = useGame((s) => s.couple?.heartsTotal || 0);
  const pr = loveProgress(total);
  const replay = (id) => { useGame.getState().set({ panel: null }); replayScene(id); };
  return (
    <Modal title={t("🌟 Renombre del Valle")}>
      <h3>{t("Nivel {0} · {1}", [pr.level, pr.name])}</h3>
      <div className="vbar wide"><div><i style={{ width: `${Math.round(pr.p * 100)}%`, background: '#e8b23c' }} /></div></div>
      <p className="hint">{pr.need ? t("🌟 {0} de {1} para el siguiente nivel", [pr.have, pr.need]) : t("🌟 {0} · habéis llegado al último nivel", [pr.have])}</p>
      <p className="sub">{t("Es lo que el pueblo aprecia a vuestra casita: cuenta lo de todos, no se gasta y nunca baja. Se gana así:")}</p>
      <p className="hint">{t("📋 Pedido +{0} · los 4 del día +{1} · pedido grande +{2} · 🏗️ proyecto del pueblo +{3} · 📜 obras y capítulos, según cada uno · 🎪 festival, hasta +{4}", [RENOWN.order, RENOWN.ordersDay, RENOWN.week, RENOWN.project, FESTIVAL_TIERS.reduce((a, x) => a + x.hearts, 0)])}</p>
      <div className="love-levels">
        {LOVE_LEVELS.map((l, i) => {
          const open = pr.level > i;
          return (
            <div key={l.at} className={`love-level ${open ? 'open' : ''}`}>
              <b>{open ? '🌟' : '🔒'} {i + 1}</b>
              <span><b>{l.name}</b><small>{l.gift}</small></span>
              {open && l.scene ? <button className="btn ghost" onClick={() => replay(l.scene)}>{t("Ver escena")}</button> : !open && <small>{l.at} 🌟</small>}
            </div>
          );
        })}
      </div>
    </Modal>
  );
}
