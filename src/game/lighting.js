import * as THREE from 'three';
import { clamp, smooth } from './rng';

// hora, cenit, horizonte, sol, intensidad sol, ambiente (sombras), intensidad ambiente
// Paleta «hora dorada» (estilo Stardew): sol dorado, sombras ligeramente violetas/azuladas al amanecer y atardecer,
// mediodía cálido (no frío) y noche azul-violeta pero legible.
const KEYS = [
  [0, '#18204c', '#34438a', '#a9baff', 0.62, '#6f7cba', 1.08],
  [5, '#262f64', '#6062a0', '#aab6ff', 0.52, '#6c76b6', 0.84],
  [6.5, '#9aa6d6', '#ffc3a0', '#ffb468', 1.0, '#d9a6c2', 0.62],
  [8.5, '#7fc0ea', '#d8ecef', '#ffe3b0', 1.7, '#e6dff0', 0.92],
  [12, '#6fbbea', '#cfe8ee', '#fff0cc', 2.0, '#f0e6e2', 1.0],
  [16.5, '#79b9e6', '#e4e6e0', '#ffe0a6', 1.9, '#f3e3df', 0.96],
  [18.5, '#8a8cc8', '#ffb98a', '#ffbe82', 1.55, '#b9b0e2', 1.35],
  [20, '#4c3f86', '#c98ab4', '#d6b0ee', 0.85, '#9c96d6', 1.0],
  [21.5, '#202a60', '#424c96', '#a0b2ff', 0.62, '#6f7cba', 1.08],
  [24, '#18204c', '#34438a', '#a9baff', 0.62, '#6f7cba', 1.08],
].map(([h, zen, hor, sun, sunI, amb, ambI]) => ({
  h, zen: new THREE.Color(zen), hor: new THREE.Color(hor), sun: new THREE.Color(sun), sunI, amb: new THREE.Color(amb), ambI,
}));

export const isWet = (w) => w === 'rain' || w === 'storm';
export const flash = { v: 0, next: 0 };
const GREY = new THREE.Color('#8d99a6');
const SNOWC = new THREE.Color('#d9e0e6');
const WHITE = new THREE.Color('#ffffff');
const CLOUDDARK = new THREE.Color('#9aa3b4');
// Tinte del sol por estación (se multiplica): primavera fresca, verano dorado, otoño ámbar, invierno claro y algo frío
const SEASON_SUN = [new THREE.Color('#fffaf2'), new THREE.Color('#fff2d8'), new THREE.Color('#fff1de'), new THREE.Color('#f0f4ff')];
// Luz ambiente en invierno: la nieve la rebota (sube) y la enfría; sin esto el blanco se veía gris parduzco
const WINTER_AMB = new THREE.Color('#d3e2ff');

// Objeto compartido y reutilizado (sin asignaciones por frame)
export const L = {
  sky: new THREE.Color(), zenith: new THREE.Color(), horizon: new THREE.Color(), cloudCol: new THREE.Color(), sun: new THREE.Color(), amb: new THREE.Color(),
  sunI: 1, ambI: 0.7, night: 0, hour: 12, weather: 'clear', season: 0,
  dir: new THREE.Vector3(), cloud: 0.4,
};
const sunPos = new THREE.Vector3();
const moonPos = new THREE.Vector3(-18, 34, -12);

export function updateLighting(env) {
  const h = env.hour;
  let i = 0;
  while (i < KEYS.length - 2 && h >= KEYS[i + 1].h) i++;
  const a = KEYS[i], b = KEYS[i + 1];
  const t = clamp((h - a.h) / (b.h - a.h), 0, 1);
  L.zenith.copy(a.zen).lerp(b.zen, t);
  L.horizon.copy(a.hor).lerp(b.hor, t);
  L.sun.copy(a.sun).lerp(b.sun, t);
  L.amb.copy(a.amb).lerp(b.amb, t);
  L.sunI = a.sunI + (b.sunI - a.sunI) * t;
  L.ambI = a.ambI + (b.ambI - a.ambI) * t;

  const night = h < 5 ? 1 : h < 6.5 ? 1 - (h - 5) / 1.5 : h < 19.5 ? 0 : h < 21.5 ? (h - 19.5) / 2 : 1;
  L.sun.multiply(SEASON_SUN[env.season] || WHITE);
  L.night = clamp(night, 0, 1);
  if (env.season === 3) { L.amb.lerp(WINTER_AMB, 0.6 * (1 - L.night)); L.ambI *= 1.22; }
  L.hour = h; L.weather = env.weather; L.season = env.season;

  // Posición del sol (arco 06–18) mezclada con la luna
  const ang = clamp((h - 6) / 12, 0, 1) * Math.PI;
  sunPos.set(-Math.cos(ang) * 40, Math.sin(ang) * 34 + 20, 14);
  L.dir.copy(sunPos).lerp(moonPos, smooth(0, 1, L.night)).normalize();

  // Clima: el cielo se apaga hacia un gris cálido y las nubes se espesan
  let cloud = 0.3;
  const dayK = 1 - L.night * 0.85; // de noche el gris no sube tanto
  L.cloudCol.copy(WHITE).lerp(L.sun, 0.35).lerp(L.horizon, 0.25 * L.night + 0.15);
  if (env.weather === 'rain' || env.weather === 'storm') {
    const st = env.weather === 'storm';
    const g = (st ? 0.78 : 0.6) * dayK, m = st ? 0.7 : 0.88;
    L.zenith.lerp(GREY, g).multiplyScalar(m); L.horizon.lerp(GREY, g * 0.9).multiplyScalar(st ? 0.78 : 0.95);
    L.amb.lerp(GREY, 0.4); L.sunI *= st ? 0.5 : 0.55; L.ambI *= 1.25;
    L.cloudCol.lerp(CLOUDDARK, (st ? 0.85 : 0.55) * dayK + 0.1).multiplyScalar(st ? 0.6 : 0.75);
    cloud = 1;
  } else if (env.weather === 'snow') {
    L.zenith.lerp(SNOWC, 0.45 * dayK); L.horizon.lerp(SNOWC, 0.5 * dayK); L.amb.lerp(SNOWC, 0.3); L.sunI *= 0.8;
    L.cloudCol.lerp(SNOWC, 0.5 * dayK);
    cloud = 0.8;
  }
  L.cloudCol.multiplyScalar(1 - 0.78 * L.night);
  L.sky.copy(L.zenith).lerp(L.horizon, 0.55); // color medio: fondo de la escena y base de otros elementos
  L.cloud = cloud;
  return L;
}

const DUSK = { zenith: new THREE.Color('#5d63a8'), horizon: new THREE.Color('#ffb070'), cloudCol: new THREE.Color('#ffc7a0'), sun: new THREE.Color('#ffa257'), amb: new THREE.Color('#c9a3c4') };
const DUSK_DIR = new THREE.Vector3(0.8, 0.42, 0.5).normalize();
/** Lleva la luz ya calculada hacia un atardecer despejado (0 nada … 1 del todo): la portada (game/intro.js). La estación no cambia. */
export function duskMix(k) {
  for (const n in DUSK) L[n].lerp(DUSK[n], k);
  L.sky.copy(L.zenith).lerp(L.horizon, 0.55);
  L.sunI += (2.7 - L.sunI) * k; L.ambI += (0.95 - L.ambI) * k; L.night += (0.29 - L.night) * k; L.hour += (18.4 - L.hour) * k; L.cloud += (0.3 - L.cloud) * k;
  L.dir.lerp(DUSK_DIR, k).normalize();
  if (k > 0.35) L.weather = 'clear';
}

// Colores por estación
export const SEASON_COLORS = {
  grass: ['#98cf72', '#86c35a', '#aeb050', '#f4f9ff'],
  leaves: [['#f4b0c6', '#8ad46a', '#f9c4d4'], ['#5cb04e', '#4fa447', '#72be55'], ['#e5832f', '#cf5236', '#f0b53c'], ['#7d9c8a', '#8aa596', '#739182']],
  pine: ['#4f9a68', '#3f8a5c', '#d7e6e0', '#dbe8ee'],
};
