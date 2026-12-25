// Portada: al abrir el juego la cámara sobrevuela el valle y baja hasta la casita al atardecer; al entrar, sigue hasta tu personaje y la luz pasa
// a la hora real. Todo sale del reloj (no de los fotogramas), así que en un aparato lento dura lo mismo.
export const COVER_MS = 6500, ENTER_MS = 2600;
/** phase: 'off' jugando · 'cover' portada · 'enter' bajando al juego. `t0`: cuándo empezó la fase; `from`: segundos de portada al pulsar «Entrar». */
export const intro = { phase: 'off', t0: 0, from: 0 };

const ease = (t) => t * t * (3 - 2 * t), clamp01 = (t) => Math.min(1, Math.max(0, t)), mix = (a, b, t) => a + (b - a) * t;
const still = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
const WIDE = { x: 20, y: 5, z: 14, zoom: 0.6, pitch: 0.24, yaw: 0.75 }, HOME = { x: 18, y: 5.4, z: 19, zoom: 1, pitch: 0.13, yaw: 0.6 };

export function startCover(now = performance.now()) { intro.phase = 'cover'; intro.t0 = still() ? now - COVER_MS : now; }
/** Pulsar «Entrar». `far`: el personaje está lejos de la casita (la isla, la otra punta): se corta sin vuelo. Devuelve cuánto dura. */
export function leaveCover(far = false, now = performance.now()) {
  if (intro.phase !== 'cover') return 0;
  if (far || still()) { intro.phase = 'off'; return 0; }
  intro.from = now - intro.t0; intro.phase = 'enter'; intro.t0 = now; return ENTER_MS;
}
/** Cuánto manda la portada sobre la cámara y la luz: 1 portada, 0 juego. */
export function introMix(now = performance.now()) {
  if (intro.phase === 'off') return 0;
  if (intro.phase === 'cover') return 1;
  const t = (now - intro.t0) / ENTER_MS;
  if (t >= 1) { intro.phase = 'off'; return 0; }
  return 1 - ease(clamp01(t));
}
/** Encuadre de la portada para una pantalla de w×h: la casita cabe igual en un móvil de pie que en un monitor ancho. */
export function coverPose(w, h, now = performance.now()) {
  const ms = intro.phase === 'enter' ? intro.from + now - intro.t0 : now - intro.t0, k = ease(clamp01(ms / COVER_MS)), z = Math.min(h / 16, w / 12), o = {};
  for (const n in WIDE) o[n] = mix(WIDE[n], HOME[n], k);
  o.y += Math.max(0, h / z - 16) * 0.28; // en vertical sobra alto: se sube la vista para no enseñar el borde sur
  o.zoom *= z; o.yaw += Math.sin(ms / 9000) * 0.05 * k; // al llegar se mece despacio
  return o;
}
