import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useGame } from '../store/gameStore';
import { ITEMS } from '../game/constants';
import { MINIGAMES, MINI, miniUrl } from '../game/minigames';
import { endPlay, finishMinigame, miniPlays, miniBest, onPlayData, proposePlay, sendPlay } from '../game/actions';
import { dayUTC } from '../game/logic';
import { serverNow } from '../game/time';
import { lang, t } from '../i18n';
import { exportPerson } from '../scene/personExport';
import Modal from './Modal';

// En pruebas (?debug&minitest) el minijuego se juega solo y dura 5 s.
const TEST = typeof location !== 'undefined' && /[?&]minitest/.test(location.search) ? '&auto=1&time=5' : '';

/**
 * Ventana a pantalla completa con el minijuego de Godot. Escucha sus mensajes (postMessage, mismo origen).
 * who: { a: uid, b: uid } de quienes salen en el minijuego, con su ropa · live: partida de dos (reenvía los datos en vivo de la pareja) · guest: no cobra el premio (lo cobra quien invita).
 */
function MiniOverlay({ game, url, onClose, who, live = false, guest = false }) {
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
      if (d.event === 'ready') {
        const look = Object.fromEntries(Object.entries(who || {}).map(([k, id]) => [k, exportPerson(id)]).filter(([, p]) => p));
        frame.current.contentWindow.postMessage(JSON.stringify({ type: 'nc-look', d: look }), window.location.origin);
        setLoaded(true);
      }
      else if (d.event === 'done') setResult(guest ? { score: Math.floor(Number(d.score) || 0) } : finishMinigame(game.id, d.score));
      else if (d.event === 'net' && live && d.d && typeof d.d === 'object') sendPlay(d.d);
      else if (d.event === 'close') onClose();
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [game.id, onClose, live, guest, who]);
  useEffect(() => (live ? onPlayData((d) => frame.current?.contentWindow?.postMessage(JSON.stringify({ type: 'nc-net', d }), window.location.origin)) : undefined), [live]);
  return createPortal(
    <div className="mini-overlay">
      {!loaded && <div className="mini-loading">{game.emoji} {t("Cargando {0}…", [game.label])}<small>{t("La primera vez tarda un poco (motor Godot).")}</small></div>}
      <iframe ref={frame} title={game.label} src={url} allow="autoplay; fullscreen" />
      <button className="mini-close" onClick={onClose} aria-label={t("Cerrar")}>✕</button>
      {result && <div className="mini-result" data-score={result.score}>{t("Última partida: {0}", [result.score])} {[result.coins > 0 && `+${result.coins} 🪙`, result.items > 0 && `+${result.items} ${ITEMS[result.item].emoji}`, result.hearts > 0 && `+${result.hearts} 💗`, result.record && '🏆'].filter(Boolean).join(' ')}</div>}
    </div>,
    document.body,
  );
}

/** «Remar juntos»: la misma ventana en las dos pantallas; a = remo izquierdo (lleva la partida), b = remo derecho. */
export function RowDuo({ play }) {
  const game = MINIGAMES.find((g) => g.id === 'remo');
  const [url] = useState(() => { // fija al empezar: si cambiara, el iframe se recargaría
    const s = useGame.getState();
    return miniUrl('remo', { seed: s.couple.seed, day: play.arg, lang, mount: '', best: miniBest(s.couple, 'remo')?.score, extra: TEST ? '&auto=1&time=10' : '', more: { role: play.role, mate: s.partner.name } });
  });
  const [who] = useState(() => { const s = useGame.getState(), me = s.user.uid, mate = s.partner.uid; return play.role === 'a' ? { a: me, b: mate } : { a: mate, b: me }; });
  return <MiniOverlay game={game} url={url} onClose={endPlay} who={who} live guest={play.role === 'b'} />;
}

export default function MinigamesPanel() {
  const couple = useGame((s) => s.couple);
  const uid = useGame((s) => s.user.uid);
  useGame((s) => s.now);
  const [playing, setPlaying] = useState(null);
  const now = serverNow();
  const plays = miniPlays(couple, uid, now);
  const left = Math.max(0, MINI.rewardedPerDay - plays);
  const online = useGame((s) => s.partner.online);
  const duoLeft = Math.max(0, MINI.rewardedPerDay - miniPlays(couple, 'duo', now));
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
              {g.duo ? (<>
                <p className="hint">{duoLeft > 0 ? t("Con premio hoy: {0} de {1}, juntos", [duoLeft, MINI.rewardedPerDay]) : t("Hoy ya cobrasteis los premios: podéis seguir por el récord.")}</p>
                <button className="btn primary" disabled={!online} onClick={() => proposePlay(g.id, String(dayUTC(now)))}>{online ? t("💞 Invitar a tu pareja") : t("Hace falta que tu pareja esté conectada")}</button>
              </>) : <button className="btn primary" onClick={() => setPlaying({ game: g, who: { a: uid }, url: miniUrl(g.id, { seed: couple.seed, day: dayUTC(now), lang, mount, best: best?.score, extra: TEST }) })}>{t("▶ Jugar")}</button>}
            </div>
          );
        })}
      </div>
      {playing && (
        <MiniOverlay game={playing.game} url={playing.url} who={playing.who} onClose={() => setPlaying(null)} /> /* la URL se fija al empezar: si cambiara (p. ej. el récord), el iframe se recargaría */
      )}
    </Modal>
  );
}
