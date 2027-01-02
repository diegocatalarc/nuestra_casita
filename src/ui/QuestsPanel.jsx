import { useGame } from '../store/gameStore';
import { weeklyGoals, weekKey } from '../game/logic';
import { serverNow } from '../game/time';
import { claimGoal, goalProgress } from '../game/actions';
import Modal from './Modal';
import { goalPrize } from '../game/love';
import { t } from '../i18n';

/** Metas de la semana: tres, iguales para toda la casita. */
export default function QuestsPanel() {
  const s = useGame();
  const goals = weeklyGoals(serverNow());
  const wk = weekKey(serverNow());
  return (
    <Modal title={t("🎯 Metas de la semana")} wide>
    <div className="goals">
      <p className="sub">{t("Se renuevan cada lunes y cuenta lo que haga cualquiera de la casita.")}</p>
      {goals.map((g) => {
        const p = Math.min(goalProgress(s, g), g.target);
        const claimed = !!s.couple.goalsClaimed?.[wk]?.[g.id];
        return (
          <div key={g.id} className={`goal ${claimed ? 'done' : ''}`}>
            <div className="g-top"><b>{g.text}</b><span className="chip">+{goalPrize(g).text}</span></div>
            <div className="bar"><div style={{ width: `${(p / g.target) * 100}%`, background: claimed ? '#8fd16a' : '#f48aa8' }} /></div>
            <div className="g-bot"><small>{p}/{g.target}</small>
              {claimed ? <span className="chip">{t("✅ Reclamada")}</span> : <button className="btn primary" disabled={p < g.target} onClick={() => claimGoal(g)}>{t("Reclamar")}</button>}</div>
          </div>
        );
      })}
    </div>
    </Modal>
  );
}
