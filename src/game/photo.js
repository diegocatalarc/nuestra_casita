// Cámara de fotos: encuadre y límites (puro) y el puente con la escena, que es quien puede leer el lienzo 3D.
export const PHOTO_W = 720, PHOTO_H = 540; // 4:3
/** Las fotos viven dentro de la base de datos (no hay almacén de ficheros): tope para que entrar en la casita siga siendo rápido. */
export const ALBUM_MAX = { cloud: 60, demo: 20 }; // la demo cabe en ~5 MB de localStorage
export const CAPTION_MAX = 80;

/** Rectángulo 4:3 centrado que se fotografía, en píxeles CSS del lienzo (lo usan el marco en pantalla y el recorte). */
export function frameRect(w, h) {
  const top = 56, bottom = Math.min(190, h * 0.34);
  const fw = Math.round(Math.max(160, Math.min(w - 24, (h - top - bottom) * (PHOTO_W / PHOTO_H)))), fh = Math.round(fw * (PHOTO_H / PHOTO_W));
  return { x: Math.round((w - fw) / 2), y: Math.round(top + Math.max(0, (h - top - bottom - fh) / 2)), w: fw, h: fh };
}

export const isAlbumPhoto = (m) => m?.kind === 'photo' && m.cam === true;
/** Fotos del álbum, de la más nueva a la más antigua. */
export const albumPhotos = (memories) => Object.values(memories || {}).filter(isAlbumPhoto).sort((a, b) => (b.at || 0) - (a.at || 0));
/** Recuerdos que se ven en la sala: los de siempre, y del álbum solo las fotos enmarcadas. */
export const onShelf = (m) => !isAlbumPhoto(m) || m.hung === true;

/** La escena (scene/PhotoCapture.jsx) pone aquí la función que devuelve la foto como data URL. */
export const photoBridge = { capture: null };
