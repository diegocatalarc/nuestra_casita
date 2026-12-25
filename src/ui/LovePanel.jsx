// Vuestro vínculo: el nivel de pareja, lo que abre cada nivel y cómo se gana cariño (los corazones no se gastan).
import { useGame } from '../store/gameStore';
import { LOVE_LEVELS, loveProgress } from '../game/love';
import { replayScene } from '../game/story/director';
import Modal from './Modal';
import { t } from '../i18n';

export default function LovePanel() {
  const total = useGame((s) => s.couple?.heartsTotal || 0);
  const pr = loveProgress(total);
  const replay = (id) => { useGame.getState().set({ panel: null }); replayScene(id); };
  return (
    <Modal title={t("💞 Vuestro vínculo")}>
      <h3>{t("Nivel {0} · {1}", [pr.level, pr.name])}</h3>
      <div className="vbar wide"><div><i style={{ width: `${Math.round(pr.p * 100)}%`, background: '#e8788f' }} /></div></div>
      <p className="hint">{pr.need ? t("💗 {0} de {1} para el siguiente nivel", [pr.have, pr.need]) : t("💗 {0} · habéis llegado al último nivel", [pr.have])}</p>
      <p className="sub">{t("Los corazones no se gastan. Se ganan con cosas de los dos: abrazaros, bailar, cenar, cocinar o dormir juntos, citas, fotos de pareja, cartas, regalos y misiones.")}</p>
      <div className="love-levels">
        {LOVE_LEVELS.map((l, i) => {
          const open = pr.level > i;
          return (
            <div key={l.at} className={`love-level ${open ? 'open' : ''}`}>
              <b>{open ? '💗' : '🔒'} {i + 1}</b>
              <span><b>{l.name}</b><small>{l.gift}</small></span>
              {open && l.scene ? <button className="btn ghost" onClick={() => replay(l.scene)}>{t("Ver escena")}</button> : !open && <small>{l.at} 💗</small>}
            </div>
          );
        })}
      </div>
    </Modal>
  );
}
