import { useEffect, useRef, useState } from 'react';
import { useGame } from '../store/gameStore';
import { closeCamera, faceCamera, savePhoto } from '../game/actions';
import { CAPTION_MAX, frameRect, photoBridge } from '../game/photo';
import { camTarget, clampZoom, MAX_OFF } from '../game/cameraControl';
import { EMOTES, playEmote } from '../game/emotes';
import { me } from '../game/runtime';
import { sfx } from '../game/audio';
import { DuoButtons } from './Duo';
import { emoteLabels } from './Emotes';
import { t } from '../i18n';

const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

/** Cámara de fotos: marco, poses, temporizador y vista previa. El resto del HUD se oculta (clase .photo). */
export default function PhotoMode() {
  const [size, setSize] = useState([window.innerWidth, window.innerHeight]);
  const [count, setCount] = useState(0);
  const [flash, setFlash] = useState(false);
  const [shot, setShot] = useState(null);
  const [caption, setCaption] = useState('');
  const alive = useRef(true), taking = useRef(false);

  useEffect(() => {
    alive.current = true;
    const onSize = () => setSize([window.innerWidth, window.innerHeight]);
    const onKey = (e) => { if (e.code === 'Escape') closeCamera(); };
    window.addEventListener('resize', onSize); window.addEventListener('keydown', onKey);
    document.body.classList.add('photo-mode');
    return () => { alive.current = false; window.removeEventListener('resize', onSize); window.removeEventListener('keydown', onKey); document.body.classList.remove('photo-mode'); closeCamera(); };
  }, []);

  const take = async (secs) => {
    if (taking.current) return;
    taking.current = true;
    try {
      for (let n = secs; n > 0; n--) { setCount(n); me.cam = n + 1; sfx('pop'); await wait(1000); if (!alive.current) return; }
      setCount(0);
      const url = await photoBridge.capture();
      if (!alive.current) return;
      setFlash(true); setTimeout(() => setFlash(false), 260);
      setCaption(''); setShot(url);
    } catch { useGame.getState().toast(t("No se pudo hacer la foto, prueba otra vez")); }
    finally { taking.current = false; me.cam = alive.current ? 1 : 0; setCount(0); }
  };

  const r = frameRect(size[0], size[1]);
  const zoom = (k) => { camTarget.zoom = clampZoom(camTarget.zoom * k); };
  const turn = (d) => { camTarget.off = Math.max(-MAX_OFF, Math.min(MAX_OFF, camTarget.off + d)); };
  if (shot) return (
    <div className="photo-ui photo-review">
      <figure className="polaroid"><img src={shot} alt={t("Vista previa de la foto")} />
        <input autoComplete="off" maxLength={CAPTION_MAX} placeholder={t("Escribe una frase (opcional)")} value={caption} onChange={(e) => setCaption(e.target.value)} />
      </figure>
      <div className="row">
        <button className="btn ghost" onClick={() => setShot(null)}>{t("↩️ Repetir")}</button>
        <button className="btn primary" onClick={() => { if (savePhoto(shot, caption)) closeCamera(); }}>{t("💾 Guardar en el álbum")}</button>
      </div>
    </div>
  );
  return (
    <div className="photo-ui">
      <div className="photo-frame" style={{ left: r.x, top: r.y, width: r.w, height: r.h }}>{count > 0 && <b>{count}</b>}</div>
      {flash && <div className="photo-flash" />}
      <div className="photo-top">
        <button className="btn ghost" onClick={closeCamera}>{t("✕ Salir")}</button>
        <span>
          <button onClick={() => turn(-0.18)} aria-label={t("Girar a la izquierda")}>↶</button><button onClick={() => turn(0.18)} aria-label={t("Girar a la derecha")}>↷</button>
          <button onClick={() => zoom(0.85)} aria-label={t("Alejar")}>−</button><button onClick={() => zoom(1.18)} aria-label={t("Acercar")}>+</button>
          <button onClick={faceCamera} aria-label={t("Mirar a la cámara")} title={t("Mirar a la cámara")}>👁️</button>
        </span>
      </div>
      <div className="photo-bottom">
        <div className="photo-poses">
          <div className="poses">{EMOTES.map((e) => <button key={e.id} onClick={() => playEmote(e.id, 6000)} aria-label={emoteLabels()[e.id]}>{e.emoji}</button>)}</div>
          <DuoButtons />
        </div>
        <div className="photo-shoot">
          <button className="btn ghost" disabled={count > 0} onClick={() => take(3)}>{t("⏱️ 3 s")}</button>
          <button className="shutter" disabled={count > 0} onClick={() => take(0)} aria-label={t("Hacer la foto")}>📷</button>
        </div>
      </div>
    </div>
  );
}
