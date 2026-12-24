import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useGame } from '../store/gameStore';
import { MINIGAMES, MINI, miniUrl } from '../game/minigames';
import { finishMinigame, miniPlays, miniBest } from '../game/actions';
import { dayUTC } from '../game/logic';
import { serverNow } from '../game/time';
import { lang, t } from '../i18n';
import Modal from './Modal';

// En pruebas (?debug&minitest) el minijuego se juega solo y dura 5 s.
const TEST = typeof location !== 'undefined' && /[?&]minitest/.test(location.search) ? '&auto=1&time=5' : '';

/** Ventana a pantalla completa con el minijuego de Godot. Escucha sus mensajes (postMessage, mismo origen). */
function MiniOverlay({ game, url, onClose }) {
  const frame = useRef();
  const [loaded, setLoaded] = useState(false);
  const [result, setResult] = useState(null);
  useEffect(() => {
    useGame.getState().set({ miniPlaying: true });
    return () => useGame.getState().set({ miniPlaying: false });
  }, []);
  useEffect(() => {
    const onMsg = (e) => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow) return;
      const d = e.data;
      if (!d || d.type !== 'nc-mini' || d.game !== game.id) return;
      if (d.event === 'ready') setLoaded(true);
      else if (d.event === 'done') setResult(finishMinigame(game.id, d.score));
      else if (d.event === 'close') onClose();
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [game.id, onClose]);
  return createPortal(
    <div className="mini-overlay">
      {!loaded && <div className="mini-loading">{game.emoji} {t("Cargando {0}…", [game.label])}<small>{t("La primera vez tarda un poco (motor Godot).")}</small></div>}
      <iframe ref={frame} title={game.label} src={url} allow="autoplay; fullscreen" />
      <button className="mini-close" onClick={onClose} aria-label={t("Cerrar")}>✕</button>
      {result && <div className="mini-result" data-score={result.score}>{t("Última partida: {0}", [result.score])} {[result.coins && `+${result.coins} 🪙`, result.carrots && `+${result.carrots} 🥕`, result.hearts && `+${result.hearts} 💗`, result.record && '🏆'].filter(Boolean).join(' ')}</div>}
    </div>,
    document.body,
  );
}

export default function MinigamesPanel() {
  const couple = useGame((s) => s.couple);
  const uid = useGame((s) => s.user.uid);
  useGame((s) => s.now);
  const [playing, setPlaying] = useState(null);
  const now = serverNow();
  const plays = miniPlays(couple, uid, now);
  const left = Math.max(0, MINI.rewardedPerDay - plays);
  const mount = couple.mounts?.horse ? 'horse' : 'donkey';
  return (
    <Modal title={t("🎮 Minijuegos")} wide>
      <p className="sub">{t("Minijuegos hechos con Godot. Cada día la pista cambia y es la misma para los dos: comparad vuestro récord.")}</p>
      <p className="hint">{left > 0 ? t("Partidas con premio hoy: {0} de {1}", [left, MINI.rewardedPerDay]) : t("Hoy ya cobraste los premios: puedes seguir jugando por el récord.")}</p>
      <div className="grid">
        {MINIGAMES.map((g) => {
          const best = miniBest(couple, g.id);
          return (
            <div className="item" key={g.id}>
              <div className="emoji">{g.emoji}</div>
              <h3>{g.label}</h3>
              <p>{g.desc}</p>
              <div className="costs"><span className="chip">🏆 {best ? t("Récord: {0} ({1})", [best.score, best.name || '—']) : t("Sin récord aún")}</span></div>
              <button className="btn primary" onClick={() => setPlaying({ game: g, url: miniUrl(g.id, { seed: couple.seed, day: dayUTC(now), lang, mount, best: best?.score, extra: TEST }) })}>{t("▶ Jugar")}</button>
            </div>
          );
        })}
      </div>
      {playing && (
        <MiniOverlay game={playing.game} url={playing.url} onClose={() => setPlaying(null)} /> /* la URL se fija al empezar: si cambiara (p. ej. el récord), el iframe se recargaría */
      )}
    </Modal>
  );
}
