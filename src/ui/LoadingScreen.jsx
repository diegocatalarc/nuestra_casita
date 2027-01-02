// Pantalla de carga sobre el juego: se queda hasta que los modelos están cargados, el mundo listo y la imagen va fluida;
// entonces se retira la imagen, se ve el valle de verdad (portada, game/intro.js) y pide pulsar «Entrar» (que además activa el sonido, que el
// navegador no deja sin un toque).
import { useEffect, useRef, useState } from 'react';
import { useProgress } from '@react-three/drei';
import { useBoot, boot, bootStatus, SMOOTH_FRAMES, enterGame } from '../game/boot';
import { ctx } from '../game/movement';
import { startAudio } from '../game/audio';
import { intro, startCover, leaveCover } from '../game/intro';
import { me } from '../game/runtime';
import { HOUSE } from '../game/constants';
import { t } from '../i18n';
import CoverArt from './CoverArt';

export default function LoadingScreen() {
  const entered = useBoot((s) => s.entered);
  const { active, total, progress } = useProgress();
  const [tick, setTick] = useState(0);
  const [t0] = useState(() => Date.now());
  const leaving = useRef(false);
  const latched = useRef(null); // cuando ya se pudo entrar, el botón se queda (nada de «listo → cargando → listo»)
  useEffect(() => { if (entered) return; const id = setInterval(() => setTick((n) => n + 1), 250); return () => clearInterval(id); }, [entered]);
  const ready = !!latched.current;
  useEffect(() => { // portada en vivo: fuera la interfaz hasta que la cámara llegue al personaje (styles.css → body.cover)
    if (!ready || entered) return undefined;
    startCover(); document.body.classList.add('cover');
    return () => { if (!leaving.current) { document.body.classList.remove('cover'); intro.phase = 'off'; } };
  }, [ready, entered]);
  if (entered) return null;
  void tick;
  const assetsDone = boot.frames > 5 && !active && (total === 0 || progress >= 100);
  const live = bootStatus({ assetsDone, worldReady: ctx.ready, prewarmed: boot.prewarmed, smooth: boot.smoothRun >= SMOOTH_FRAMES, elapsed: Date.now() - t0 });
  if (live.ready && !latched.current) latched.current = live;
  const st = latched.current || live;
  const labels = [t("Cargando modelos y texturas"), t("Preparando el mundo"), t("Afinando la fluidez")];
  const go = () => {
    startAudio(); leaving.current = true;
    const ms = leaveCover(Math.hypot(me.x - HOUSE.x, me.z - HOUSE.z) > 60), b = document.body.classList;
    b.add('cover-out'); setTimeout(() => b.remove('cover', 'cover-out'), ms);
    enterGame();
  };
  return (
    <div className={`loading-screen${st.ready ? ' live' : ''}`} role="dialog" aria-label={t("Cargando")}>
      <CoverArt />
      <h1 className="cover-title">{t("Nuestra Casita")}</h1>
      <div className="cover-foot">
        {!st.ready ? (
          <>
            <p>{t("Preparando el valle… un momento, que enseguida va todo fluido.")}</p>
            <div className="ls-bar"><i style={{ width: `${Math.max(8, st.pct)}%` }} /></div>
            <ul>{labels.map((l, i) => <li key={l} className={st.steps[i] ? 'ok' : ''}>{st.steps[i] ? '✅' : '⏳'} {l}</li>)}</ul>
          </>
        ) : (
          <>
            {st.slow && <p>{t("Listo. Si notas tirones, prueba a cerrar otras pestañas del navegador.")}</p>}
            <button className="btn primary big" onClick={go}>{t("▶ Entrar al valle")}</button>
          </>
        )}
      </div>
    </div>
  );
}
