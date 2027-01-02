import { useEffect } from 'react';
import { addAfterEffect, useThree } from '@react-three/fiber';
import { PHOTO_W, PHOTO_H, frameRect, photoBridge } from '../game/photo';

/**
 * Hace la foto: justo DESPUÉS de dibujar un fotograma (con o sin postproceso) copia el recorte del lienzo.
 * Ahí el búfer aún conserva la imagen, así que no hace falta `preserveDrawingBuffer` (que frenaría todo el juego).
 */
export default function PhotoCapture() {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    let job = null;
    const off = addAfterEffect(() => {
      if (!job) return;
      const { resolve, reject } = job; job = null;
      try {
        const src = gl.domElement, r = frameRect(src.clientWidth, src.clientHeight), kx = src.width / src.clientWidth, ky = src.height / src.clientHeight;
        const c = document.createElement('canvas'); c.width = PHOTO_W; c.height = PHOTO_H;
        const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
        g.drawImage(src, r.x * kx, r.y * ky, r.w * kx, r.h * ky, 0, 0, PHOTO_W, PHOTO_H);
        let url = c.toDataURL('image/jpeg', 0.82);
        if (url.length > 190000) url = c.toDataURL('image/jpeg', 0.66);
        resolve(url);
      } catch (e) { reject(e); }
    });
    photoBridge.capture = () => new Promise((resolve, reject) => {
      job = { resolve, reject };
      setTimeout(() => { if (job) { job = null; reject(new Error('timeout')); } }, 8000);
    });
    return () => { off(); photoBridge.capture = null; };
  }, [gl]);
  return null;
}
