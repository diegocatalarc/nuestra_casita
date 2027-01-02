import * as THREE from 'three';
import { Mesher, dir, onHead, onCyl } from './mesher';

/**
 * Peinados modelados con mechones. Cada peinado = { cap, tails: [{ g, p, k }] }:
 *  · cap: casquete + flequillo + mechones fijos, en una sola malla · tails: partes sueltas que se balancean al andar (p = de dónde cuelgan).
 *  · ties: gomas y lazos (posición relativa a la cabeza o a su cola).
 * `flat` = lleva un sombrero que tapa la coronilla: sin remolinos, moño y cola más bajos, y lo rebelde se aplasta.
 * La cabeza es un elipsoide de radio 0,34 centrado en el origen; +z es la cara.
 */
const R = 0.372;
const lerp = (a, b, t) => a + (b - a) * t;
// altura (grados) de la línea del pelo según lo lejos que se esté de la frente
const LINE = [[0, 30], [38, 27], [62, 12], [80, 6], [100, 4], [125, -26], [180, -40]];
const hairline = (az) => { const a = Math.abs(((az + 540) % 360) - 180); for (let i = 1; i < LINE.length; i++) if (a <= LINE[i][0]) { const [x0, y0] = LINE[i - 1], [x1, y1] = LINE[i]; return lerp(y0, y1, (a - x0) / (x1 - x0)); } return -40; };

const CROWN = dir(180, 66);
/** Casquete: sale de la coronilla y sigue la línea del pelo, con surcos de mechón y borde remetido. */
function cap(m, r = R) {
  const NU = 48, NV = 9, first = m.nor.length;
  m.grid(NU, NV, (u, w) => {
    const az = u * 360, t = Math.min(1, w * 1.125), end = dir(az, hairline(az)), a = CROWN.angleTo(end), s = Math.sin(a);
    const d = CROWN.clone().multiplyScalar(Math.sin((1 - t) * a) / s).addScaledVector(end, Math.sin(t * a) / s);
    const q = (w > 0.95 ? 0.335 : r + 0.006 * Math.cos(u * Math.PI * 24) * Math.sin(t * Math.PI));
    return d.multiplyScalar(q).toArray();
  }, { tone: (u, w) => (0.95 + 0.07 * Math.cos(u * Math.PI * 24)) * (0.96 + 0.2 * Math.exp(-(((w - 0.45) / 0.13) ** 2)) - (w > 0.85 ? 0.12 : 0)) });
  for (let i = 0; i < NU * 2; i++) { m.nor[first + i * 3] = CROWN.x; m.nor[first + i * 3 + 1] = CROWN.y; m.nor[first + i * 3 + 2] = CROWN.z; } // coronilla lisa
}
/** Mechón pegado al cráneo, de (az0, el0) a (az1, el1). flip: cuánto se despega la punta. */
const strand = (m, az0, el0, az1, el1, w, { r = 0.374, flip = 0, ...o } = {}) => m.lock([
  onHead(az0, el0, r - 0.02), onHead(lerp(az0, az1, 0.45), lerp(el0, el1, 0.42), r + 0.022), onHead(lerp(az0, az1, 0.85), lerp(el0, el1, 0.8), r + 0.012 + flip * 0.4), onHead(az1, el1, r - 0.006 + flip)], w, { th: w * 0.42, ...o });

/** Flequillo de lado, con volumen. */
function fringe(m, sweep = 1) {
  [[-60, 6, 0.062], [-38, 17, 0.075], [-15, 21, 0.08], [9, 22, 0.08], [32, 19, 0.075], [56, 7, 0.062]].forEach(([az, el, w]) => strand(m, az * 0.5 + 16 * sweep, 60, az - 5 * sweep, el, w, { flip: 0.012 }));
}
const sideburns = (m, end = -14) => [-1, 1].forEach((s) => { strand(m, s * 62, 34, s * 70, end, 0.05); strand(m, s * 104, 30, s * 112, end - 8, 0.06); });
const nape = (m, el = -48, flip = 0.02) => [126, 148, 170, 192, 214, 234].forEach((az, i) => strand(m, az, 8, az + (i % 2 ? 4 : -4), el + (i % 2) * 5, 0.07, { flip }));
const cowlick = (m) => { m.lock([onHead(185, 74, 0.35), onHead(175, 80, 0.44), onHead(120, 78, 0.5)], 0.035, { up: [0, 0.3, 0] }); m.lock([onHead(190, 70, 0.35), onHead(205, 74, 0.43), onHead(225, 66, 0.47)], 0.03, { up: [0, 0.3, 0] }); };
/** Relleno oscuro por detrás para que no haya huecos entre mechones. */
const fill = (m, p, s, tone = 0.72) => m.add(new THREE.SphereGeometry(1, 14, 10), { p, s, tone });

// melenas: el mechón arranca con el tono del casquete para que no se note el corte
const longTone = (t) => 1.0 + 0.2 * Math.exp(-(((t - 0.2) / 0.13) ** 2)) + 0.06 * t;
/** Haz de mechones que cuelga de un punto (coletas, colas). Coordenadas relativas a ese punto. */
function tail(m, path, spread, w, count = 6) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + 0.4, cx = Math.cos(a), cz = Math.sin(a), n = path.length - 1;
    m.lock(path.map(([x, y, z], j) => { const t = j / n, q = spread * Math.sin(Math.PI * Math.min(1, t * 0.78 + 0.12)); return [x + cx * q, y - (i % 2) * 0.03 * t, z + cz * q]; }), w, { up: [path[1][0], path[1][1], path[1][2]], prof: (t) => 0.5 + 0.5 * Math.sin(Math.min(1, t * 1.6 + 0.1) * Math.PI * 0.5) - Math.max(0, t - 0.55) ** 1.6 * 3.4 * 0.98 });
  }
  m.lock(path, w * 1.25, { up: [path[1][0], path[1][1], path[1][2] + 1], tone: () => 0.8 });
}

const STYLES = {
  // 0 corto · 5 rebelde (con gorro se aplasta y queda corto)
  0: (m, flat) => { cap(m); fringe(m); sideburns(m); nape(m); if (!flat) cowlick(m); return {}; },
  5: (m, flat) => {
    cap(m); sideburns(m, -10); nape(m, -44, 0.05);
    if (flat) { fringe(m); return {}; }
    [[-46, 14], [-24, 20], [0, 17], [22, 21], [44, 13]].forEach(([az, el], i) => strand(m, az * 0.6, 62, az + (i % 2 ? 6 : -6), el, 0.075, { flip: 0.03 }));
    // puntas hacia arriba y hacia atrás, en tres filas
    [[0, 56, 0.6], [-38, 50, 0.57], [38, 50, 0.57], [-20, 74, 0.62], [22, 76, 0.62], [-84, 42, 0.56], [84, 42, 0.56], [-120, 58, 0.6], [120, 58, 0.6], [180, 72, 0.62]].forEach(([az, el, r]) => {
      const e2 = el + (el > 60 ? 4 : 13), az2 = az + (az === 0 ? 10 : Math.sign(az) * 7);
      m.lock([onHead(az, el - 6, 0.33), onHead(az, el, 0.44), onHead(az2, e2, r)], 0.092, { th: 0.07, n: 5, prof: (t) => 1 - t ** 1.25 * 0.97 });
    });
    return {};
  },
  1: (m) => {
    cap(m); fringe(m);
    fill(m, [0, -0.08, -0.1], [0.35, 0.25, 0.27]);
    for (let az = 68; az <= 292; az += 16) { const j = (az / 16) % 2 < 1 ? 0 : 0.025; m.lock([onHead(az, 34, 0.36), onHead(az, 2, 0.405), onCyl(az, -0.19, 0.405), onCyl(az, -0.32 - j, 0.325)], 0.074, { th: 0.04, tone: longTone, prof: (t) => 0.85 + 0.15 * Math.sin(t * 3.1) - Math.max(0, t - 0.7) ** 1.5 * 4.6 }); }
    return {};
  },
  2: (m) => {
    cap(m); fringe(m);
    [-1, 1].forEach((s) => { m.lock([onHead(s * 62, 32, 0.36), onHead(s * 68, 0, 0.385), onCyl(s * 66, -0.24, 0.35), onCyl(s * 58, -0.44, 0.33)], 0.062, { th: 0.035 }); });
    const b = new Mesher(), P = [0, 0.05, -0.1], rel = (q) => [q[0] - P[0], q[1] - P[1], q[2] - P[2]];
    fill(b, rel([0, -0.2, -0.2]), [0.29, 0.33, 0.12]);
    for (let az = 98, i = 0; az <= 262; az += 14, i++) { const k = 1 - Math.abs(az - 180) / 82; b.lock([onHead(az, 24, 0.355), onHead(az, -8, 0.4), onCyl(az, -0.34, 0.37), onCyl(az + (i % 2 ? 5 : -5), -0.56 - 0.12 * k - (i % 2) * 0.035, 0.36)].map(rel), 0.076, { th: 0.042, tone: longTone }); }
    return { tails: [{ g: b.build(), p: P, k: 1 }] };
  },
  3: (m, flat) => {
    cap(m); fringe(m); sideburns(m, -20);
    [150, 172, 194, 214].forEach((az, i) => strand(m, az, 6, az + (i % 2 ? 5 : -5), -46, 0.03));
    // moño: bola envuelta por mechones en espiral
    const c = flat ? [0, -0.06, -0.42] : [0, 0.44, -0.1], up = flat ? [0, 0, -1] : [0, 1, 0];
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...up));
    const at = (a, y, r) => new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r).applyQuaternion(q).add(new THREE.Vector3(...c)).toArray();
    m.add(new THREE.SphereGeometry(0.125, 14, 10), { p: c, tone: 0.8 });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; m.lock([at(a, -0.1, 0.09), at(a + 0.6, -0.01, 0.142), at(a + 1.3, 0.08, 0.105), at(a + 2.1, 0.13, 0.02)], 0.06, { th: 0.03, up: c, n: 6 }); }
    m.lock([at(0.5, 0.1, 0.03), at(0.9, 0.18, 0.05), at(1.3, 0.2, 0.12)], 0.02, { up: c, n: 4 });
    return { ties: [{ kind: 'ring', p: at(0, -0.1, 0), r: flat ? [0.15, 0, 0] : [Math.PI / 2, 0, 0], s: 1 }] };
  },
  4: (m) => {
    cap(m); fringe(m); sideburns(m, -8);
    [-1, 1].forEach((s) => [40, 12, -14].forEach((el) => m.lock([onHead(s * 172, el + 10, 0.36), onHead(s * 140, el * 0.6, 0.392), onHead(s * 108, -4, 0.385)], 0.07, { th: 0.03, n: 5 })));
    const mk = (s) => { const b = new Mesher(); tail(b, [[0, 0.02, 0], [s * 0.1, 0.0, -0.02], [s * 0.15, -0.19, -0.01], [s * 0.1, -0.42, 0.03]], 0.055, 0.06, 6); return b.build(); };
    return { tails: [-1, 1].map((s) => ({ g: mk(s), p: [s * 0.36, -0.03, -0.1], k: 1.1, tie: true })) };
  },
  6: (m, flat) => {
    cap(m); fringe(m); sideburns(m);
    const p = flat ? [0, -0.02, -0.37] : [0, 0.3, -0.27];
    [100, 125, 150, 180, 210, 235, 260].forEach((az) => m.lock([onHead(az, flat ? 30 : -30, 0.35), onHead(lerp(az, 180, 0.4), flat ? 8 : 6, 0.392), [p[0], p[1], p[2] - 0.01]], 0.07, { th: 0.03, n: 5 }));
    const b = new Mesher(); tail(b, flat ? [[0, 0, 0], [0, 0.0, -0.1], [0, -0.22, -0.15], [0, -0.5, -0.06]] : [[0, 0, 0], [0, 0.08, -0.12], [0, -0.14, -0.27], [0, -0.42, -0.22], [0, -0.62, -0.12]], 0.07, 0.072, 7);
    return { tails: [{ g: b.build(), p, k: 1.2, tie: 'back' }] };
  },
  7: (m, flat) => {
    cap(m); fringe(m); sideburns(m);
    const p = flat ? [0, -0.14, -0.35] : [0, -0.08, -0.37];
    [96, 122, 150, 180, 210, 238, 264].forEach((az) => m.lock([onHead(az, 24, 0.355), onHead(lerp(az, 180, 0.35), 4, 0.392), [p[0], p[1], p[2]]], 0.07, { th: 0.03, n: 5 }));
    // trenza: gajos que se cruzan a izquierda y derecha
    const b = new Mesher(); const N = 9;
    for (let i = 0; i < N; i++) { const s = i % 2 ? 1 : -1, y = -0.02 - i * 0.055, k = 1 - i * 0.055, z = -0.03 - Math.sin((i / N) * 3) * 0.03; b.lock([[s * 0.075 * k, y + 0.055, z], [s * 0.07 * k, y, z - 0.035], [-s * 0.025 * k, y - 0.07, z - 0.02]], 0.058 * k, { th: 0.046 * k, up: [0, y, z + 0.2], n: 6 }); }
    [-0.03, 0, 0.03].forEach((x, i) => b.lock([[0, -0.5, -0.04], [x, -0.57, -0.05], [x * 1.7, -0.66 + Math.abs(x), -0.03 + (i % 2) * 0.01]], 0.03, { n: 4, up: [0, -0.55, 0.2] }));
    return { tails: [{ g: b.build(), p, k: 0.8, tieAt: [0, -0.5, -0.045] }] };
  },
  8: (m, flat) => {
    // afro: volumen con rizos (bultos repartidos en espiral sobre la bola)
    const c = new THREE.Vector3(0, flat ? 0.02 : 0.17, -0.12), r0 = flat ? 0.4 : 0.44, N = 90, pts = [];
    for (let i = 0; i < N; i++) { const y = 1 - (2 * (i + 0.5)) / N, a = i * 2.39996, q = Math.sqrt(1 - y * y); pts.push(new THREE.Vector3(Math.cos(a) * q, y, Math.sin(a) * q)); }
    const near = (d) => { let b = -1; for (const q of pts) b = Math.max(b, q.dot(d)); return Math.max(0, 1 - Math.acos(Math.min(1, b)) / 0.24); };
    m.grid(34, 21, (u, w) => {
      const d = new THREE.Vector3().setFromSphericalCoords(1, Math.max(0.001, w * Math.PI * 0.999), u * Math.PI * 2), q = r0 * (0.93 + 0.13 * Math.sqrt(near(d)));
      const o = d.multiplyScalar(q).add(c);
      // despeja la cara: por delante y por debajo de la frente, el volumen se mete dentro de la cabeza
      if (o.z > 0.02 && o.y < 0.17) o.lerp(new THREE.Vector3(o.x * 0.62, o.y, -0.05), Math.min(1, (0.17 - o.y) * 9) * Math.min(1, (o.z - 0.02) * 9));
      return o.toArray();
    }, { tone: (u, w) => { const d = new THREE.Vector3().setFromSphericalCoords(1, w * Math.PI, u * Math.PI * 2); return 0.74 + 0.42 * near(d); } });
    // rizos sueltos que rompen la línea recta de la frente y bajan por la sien
    [[-58, 20], [-40, 29], [-22, 32], [-4, 31], [14, 33], [32, 30], [50, 25], [66, 12], [-72, 6], [80, -4], [-86, -8]].forEach(([az, el], i) => m.add(new THREE.SphereGeometry(1, 9, 7), { p: onHead(az, el, flat ? 0.335 : 0.355), s: [0.062 + (i % 3) * 0.008, 0.055 + (i % 2) * 0.008, 0.045], r: [0, (az * Math.PI) / 180, 0], tone: 0.92 + (i % 3) * 0.09 }));
    return {};
  },
  9: (m) => {
    cap(m); fringe(m, -1);
    [-1, 1].forEach((s) => { m.lock([onHead(s * 60, 34, 0.36), onHead(s * 66, 2, 0.395), onCyl(s * 64, -0.22, 0.37), onCyl(s * 54, -0.46, 0.35)], 0.07, { th: 0.045, wave: 0.045, waves: 1.6, n: 9, k: 5 }); });
    const b = new Mesher(), P = [0, 0.05, -0.1], rel = (q) => [q[0] - P[0], q[1] - P[1], q[2] - P[2]];
    fill(b, rel([0, -0.17, -0.22]), [0.34, 0.33, 0.15]);
    for (let az = 92, i = 0; az <= 268; az += 16, i++) b.lock([onHead(az, 26, 0.355), onHead(az, -6, 0.42), onCyl(az, -0.3, 0.43), onCyl(az, -0.52 - (i % 2) * 0.05, 0.4)].map(rel), 0.088, { th: 0.055, tone: longTone, wave: i % 2 ? 0.05 : -0.05, waves: 1.7, n: 9, k: 5 });
    return { tails: [{ g: b.build(), p: P, k: 0.9 }] };
  },
};

/** Bajo un gorro o sombrero, el pelo de arriba se pega al cráneo para no atravesarlo. */
function tuck(m) {
  for (let i = 0; i < m.pos.length; i += 3) {
    const [x, y, z] = [m.pos[i], m.pos[i + 1], m.pos[i + 2]], d = Math.hypot(x, y, z);
    if (y < 0) continue;
    // se comprime (no se recorta): conserva el orden de las capas y los mechones no parpadean entre sí
    const h = Math.min(1, y / 0.13), k = d > 0.345 ? lerp(1, (0.345 + (d - 0.345) * 0.35) / d, h) : 1;
    m.pos[i] = x * k; m.pos[i + 1] = y * k; m.pos[i + 2] = z * k;
  }
}
const cache = new Map();
/** Peinado listo para dibujar (se modela una vez y se comparte entre personajes y colores). */
export function hairModel(style, flat) {
  const id = STYLES[style] ? style : 0, key = id + (flat ? 'f' : '');
  if (!cache.has(key)) { const m = new Mesher(), o = STYLES[id](m, flat); if (flat) tuck(m); cache.set(key, { tails: [], ties: [], ...o, cap: m.build() }); }
  return cache.get(key);
}
/** ¿El sombrero tapa la coronilla? Paja y gorro de lana, siempre; la corona, solo si el peinado tiene algo en la coronilla. */
export const hatFlattens = (hat, hair) => hat === 1 || hat === 6 || (hat === 7 && (hair === 0 || hair === 3 || hair === 5));
/** Los tonos muy oscuros se aclaran un poco: si no, los mechones y el brillo no se distinguen. */
export function hairTint(c) {
  const q = new THREE.Color(c), l = 0.2126 * q.r + 0.7152 * q.g + 0.0722 * q.b;
  return l < 0.05 ? '#' + q.lerp(new THREE.Color('#9a7a6c'), 0.13).getHexString() : c;
}
