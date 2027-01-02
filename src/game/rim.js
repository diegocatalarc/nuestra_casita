import { MAP } from './constants';
import { smooth } from './rng';

// El paisaje de fuera del mapa por el sur y el este (scene/Rim.jsx): cuándo hace falta y cuánta luz de más recibe esa orilla.
const SIN_PITCH = 0.613; // inclinación de la cámara (CameraRig)

/** Casillas que faltan desde el punto al que mira la cámara hasta el borde sur o este (negativo: ya fuera). */
export const toEdge = (x, z) => MAP - Math.max(x, z);
/** Radio del suelo que cabe en pantalla, en casillas. */
export const viewRadius = (w, h, zoom) => Math.hypot(w / 2 / zoom, h / 2 / zoom / SIN_PITCH);
/** ¿Hay que tener el paisaje a mano? Con margen de sobra: se descarga antes de que asome. */
export const needsRim = (x, z, w, h, zoom, margin = 25) => toEdge(x, z) < viewRadius(w, h, zoom) + margin;

/** Con el sol bajo, el cielo rosado de fuera del mapa ya no aclara la vista: junto a ese borde sube un poco la luz ambiente. 0 de día, de noche y lejos. */
export const edgeGlow = (x, z, hour) => {
  const near = 1 - smooth(8, 30, toEdge(x, z)); if (near <= 0) return 0;
  const dawn = smooth(5, 6.3, hour) * (1 - smooth(6.9, 8.5, hour)), dusk = smooth(17.8, 19, hour) * (1 - smooth(20, 21.3, hour));
  return near * (dawn * 1.2 + dusk * 0.45);
};
