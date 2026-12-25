import * as THREE from 'three';
import { hash2 } from './ground';

/**
 * Tejado de tejas a cuatro aguas, en UNA sola geometría (una llamada de dibujo): hiladas de tejas solapadas, con canto,
 * tono propio en cada teja, sombra donde la tapa la de encima y cumbreras en las cuatro limatesas.
 * hw, hd: medio ancho y medio fondo del alero · rh: altura. El color base lo pone el material (vertexColors lo multiplica).
 */
const cache = new Map();
export function tiledRoof(hw, hd, rh) {
  const k = [hw, hd, rh].map((v) => v.toFixed(3)).join('|');
  if (!cache.has(k)) cache.set(k, build(hw, hd, rh));
  return cache.get(k);
}

const TILE_W = 0.42, LIP = 0.065; // ancho de teja y grosor del canto (unidades de mundo)
const rise = (t) => t * 0.82 + t * t * 0.18; // faldón apenas curvado: más tendido en el alero

function build(hw, hd, rh) {
  const pos = [], col = [];
  const quad = (a, b, c, d, ca, cb) => { // a-b abajo, d-c arriba
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (const f of [ca, ca, cb, ca, cb, cb]) col.push(...f);
  };
  const tone = (f, warm) => [f * (1 + warm), f, f * (1 - warm)];
  const rows = Math.max(5, Math.round(Math.hypot(Math.max(hw, hd), rh) / 0.36));
  // cuatro faldones: u recorre el alero (-1..1), (nx, nz) mira hacia fuera
  const faces = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  faces.forEach(([nx, nz], f) => {
    const half = nx ? hd : hw;
    const at = (u, t, up) => { // punto del faldón: u en -1..1 a lo largo, t altura 0..1
      const s = 1 - t, a = u * s;
      return nx ? [nx * hw * s, rise(t) * rh + up, -nx * a * hd] : [nz * a * hw, rise(t) * rh + up, nz * hd * s];
    };
    for (let r = 0; r < rows; r++) {
      const t0 = r / rows, t1 = (r + 1) / rows, n = Math.max(1, Math.round((half * 2 * (1 - t0)) / TILE_W)), off = r % 2 ? 0.5 : 0;
      for (let i = 0; i <= n; i++) {
        const u0 = Math.max(-1, ((i - off) / n) * 2 - 1), u1 = Math.min(1, ((i + 1 - off) / n) * 2 - 1);
        if (u1 - u0 < 1e-3) continue;
        const h = hash2(i * 7 + f * 131, r * 13 + 5), v = 0.9 + h * 0.2 + (h > 0.9 ? 0.1 : 0) - (h < 0.08 ? 0.12 : 0), w = (hash2(r * 17 + f, i * 5) - 0.5) * 0.12;
        const A = at(u0, t0, LIP), B = at(u1, t0, LIP), C = at(u1, t1, 0), D = at(u0, t1, 0);
        quad(A, B, C, D, tone(v * 1.06, w), tone(v * 0.8, w));                         // teja, más oscura donde la tapa la de arriba
        quad(at(u0, t0, -0.012), at(u1, t0, -0.012), B, A, tone(v * 0.55, w), tone(v * 0.68, w)); // canto
      }
    }
  });
  // cumbreras: una teja alargada sobre cada limatesa (sección triangular)
  const W = 0.1, HIP = 7;
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const L = Math.hypot(hw, hd), px = (-sz * hd) / L * W, pz = (sx * hw) / L * W;
    for (let r = 0; r < HIP; r++) {
      const t0 = r / HIP, t1 = (r + 1) / HIP, v = 0.98 + hash2(r, sx * 3 + sz) * 0.16;
      const P = (t, o, up) => [sx * hw * (1 - t) + px * o, rise(t) * rh + up, sz * hd * (1 - t) + pz * o];
      const lo = tone(v, 0.02), hi = tone(v * 0.84, 0.02), dk = tone(v * 0.78, 0);
      quad(P(t0, -1, 0.05), P(t0, 0, 0.15), P(t1, 0, 0.1), P(t1, -1, 0), lo, hi);
      quad(P(t0, 0, 0.15), P(t0, 1, 0.05), P(t1, 1, 0), P(t1, 0, 0.1), lo, hi);
      pos.push(...P(t0, -1, 0.02), ...P(t0, 1, 0.02), ...P(t0, 0, 0.15)); col.push(...dk, ...dk, ...dk);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals(); // sin índices: normales planas
  return g;
}
