// Cámara y álbum de fotos. Las fotos son recuerdos (`memories`, kind 'photo') con `cam: true`: no hay colección nueva.
import { useGame, partnerUid } from '../../store/gameStore';
import { ALBUM_MAX, CAPTION_MAX, albumPhotos } from '../photo';
import { duoRewardReady } from '../duo';
import { camTarget, recenter, zoomLimit, ZOOM_MAX } from '../cameraControl';
import { cam, me, others } from '../runtime';
import { serverNow } from '../time';
import { t } from '../../i18n';
import { addMemory } from './base';
import { commit, heartOps, once, st, toast } from './core';

let zoomBefore = null;
export const albumLimit = () => ALBUM_MAX[st().mode] || ALBUM_MAX.demo;

/** Abre la cámara: acerca la vista y vuelve al personaje hacia el objetivo. */
export function openCamera() {
  const s = st();
  if (s.photoMode) return;
  if (s.sleeping) return toast(t("Despierta primero para hacer fotos"));
  if (albumPhotos(s.memories).length >= albumLimit()) { toast(t("El álbum está lleno ({0} fotos): quitad alguna para hacer sitio", [albumLimit()])); return s.set({ panel: 'album' }); }
  s.setTool('interact', { panel: null });
  s.set({ photoMode: true, hover: null });
  me.cam = 1;
  zoomBefore = camTarget.zoom;
  zoomLimit.max = 190; camTarget.zoom = 120; camTarget.photo = true; recenter();
  faceCamera();
}
export function closeCamera() {
  if (!st().photoMode) return;
  me.cam = 0;
  zoomLimit.max = ZOOM_MAX; camTarget.zoom = zoomBefore || 50; camTarget.photo = false; recenter();
  useGame.setState({ photoMode: false });
}
export function faceCamera() { if (!me.moving && !(me.duo?.state === 'on') && !me.boat && !me.mount) me.rot = cam.yaw; }

/** Guarda la foto en el álbum. Devuelve false si no cabe. */
export function savePhoto(image, caption) {
  const s = st();
  if (albumPhotos(s.memories).length >= albumLimit()) { toast(t("El álbum está lleno ({0} fotos): quitad alguna para hacer sitio", [albumLimit()])); return false; }
  const u = partnerUid(s), o = u && others[u], both = !!(o?.online && Math.hypot(o.x - me.x, o.z - me.z) < 5);
  const now = serverNow();
  addMemory({ kind: 'photo', cam: true, title: caption.trim().slice(0, CAPTION_MAX), text: '', image, both, day: s.env.day, season: s.env.season });
  if (both && duoRewardReady(s.couple, 'photo', now)) {
    once('duoDay.photo', (c) => (duoRewardReady(c, 'photo', now) ? [{ op: 'patch', data: { 'duoDay.photo': Math.floor(now / 86400000) } }, ...heartOps(2)] : 'done'), {}, { keep: true })
      .then((ok) => toast(ok ? t("📷 Primera foto juntos de hoy: +2 💗") : t("📷 Foto guardada en el álbum")));
  } else toast(t("📷 Foto guardada en el álbum"));
  return true;
}
export const captionPhoto = (id, caption) => commit([{ op: 'set', col: 'memories', id, data: { title: caption.trim().slice(0, CAPTION_MAX) } }]);
/** Enmarcar la foto en la Sala de recuerdos (o quitarla de allí; sigue en el álbum). */
export const hangPhoto = (id, hung) => commit([{ op: 'set', col: 'memories', id, data: { hung } }]);
