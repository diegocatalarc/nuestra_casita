import * as THREE from 'three';
import { Mesher } from './mesher';
import { hash2, vnoise, sm } from './ground';
import { box, leaf, lerp, PI, ROUND, BALL } from './shapeKit';

/**
 * Formas de la Tierra Austral (Austral.jsx): eucaliptos, matas, fauna, refugio, chiringuito, roca y transbordador.
 * Cada una es UNA malla con sus colores horneados; se modela la primera vez que se pide.
 */
const SPH = new THREE.SphereGeometry(1, 12, 9), CYL = new THREE.CylinderGeometry(1, 1, 1, 10), CONE = new THREE.ConeGeometry(1, 1, 8);
const ell = (m, p, s, color, o = {}) => m.add(SPH, { p, s, color, ...o });
const post = (m, a, b, r, color, tone = 1) => {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), D = B.clone().sub(A), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.clone().normalize()));
  m.add(CYL, { p: A.add(B).multiplyScalar(0.5).toArray(), r: [e.x, e.y, e.z], s: [r, D.length(), r], color, tone });
};
const tube = (t0, t1) => (t) => lerp(t0, t1, t);
/** Pelaje: vientre más claro y lomo más oscuro. */
const fur = (y0, y1, a = 1.16, b = 0.92) => (x, y) => lerp(a, b, Math.min(1, Math.max(0, (y - y0) / (y1 - y0))));
/** Chapa ondulada inclinada: de (x0,y0,z0) a (x1,y1,z1) en z, con ondas a lo ancho. */
const tin = (m, x0, x1, y0, z0, y1, z1, color, n = 26) => {
  const f = (k) => (u, v) => { const x = lerp(x0, x1, u), w = Math.sin(u * n * PI) * 0.018; return [x, lerp(y0, y1, v) + w + k, lerp(z0, z1, v)]; };
  const tone = (u, v) => 0.92 + 0.1 * Math.sin(u * n * PI) + (hash2(Math.floor(u * 9), Math.floor(v * 3)) - 0.5) * 0.1;
  m.grid(n * 2, 3, f(0.03), { wrap: false, color, tone, flip: true }); m.grid(n * 2, 3, f(0), { wrap: false, color, tone: 0 || (() => 0.6) });
};

const make = {
  /** Eucalipto: tronco claro y liso que se retuerce, corteza a tiras y copas sueltas de hoja colgante. */
  gum: (seed = 1) => {
    const m = new Mesher(), h = (i) => hash2(i, seed * 31), bark = '#efe3d3';
    const top = [(h(1) - 0.5) * 0.5, 1.5 + h(2) * 0.3, (h(3) - 0.5) * 0.5];
    const btone = (t) => (Math.sin(t * 17 + seed * 2) > 0.55 ? 0.78 : 1) * (0.86 + 0.18 * t);
    m.lock([[0, -0.05, 0], [(h(4) - 0.5) * 0.22, 0.5, (h(5) - 0.5) * 0.2], [top[0] * 0.5, 1.05, top[2] * 0.5], top], 0.13, { th: 0.13, up: [5, 0.7, 0], n: 7, k: 7, prof: tube(1.15, 0.6), tone: btone, color: bark });
    const N = 4;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * PI * 2 + h(6) * 3 + (h(10 + i) - 0.5) * 0.7, R = i === 0 ? 0.12 : 0.55 + h(20 + i) * 0.3, y = i === 0 ? 2.45 + h(7) * 0.2 : 1.75 + h(30 + i) * 0.55;
      const e = [top[0] + Math.cos(a) * R, y, top[2] + Math.sin(a) * R], from = i === 0 ? top : [top[0] * 0.62, 1.12 + h(40 + i) * 0.3, top[2] * 0.62];
      m.lock([from, [lerp(from[0], e[0], 0.55), lerp(from[1], e[1], 0.45), lerp(from[2], e[2], 0.55)], e], 0.06, { th: 0.06, up: [0, -3, 0], n: 4, k: 5, prof: tube(1, 0.4), tone: () => 0.95, color: bark });
      const s = 0.4 + h(50 + i) * 0.14, g = ['#8fa97e', '#9db58a', '#86a27c', '#a7bb8c'][(i + seed) % 4];
      m.add(ROUND, { p: e, s: [s, s * 0.55, s], r: [0, a, 0], color: g, tone: (x, yy) => 0.72 + 0.42 * Math.min(1, Math.max(0, (yy - e[1] + s * 0.5) / s)) });
      for (let k = 0; k < 13; k++) { // hojas largas que cuelgan
        const b = k * 2.4 + i, q = Math.sqrt(hash2(k, i + seed * 7)), up = hash2(k + 9, i + seed), L = 0.13 + hash2(k, seed) * 0.06;
        leaf(m, [e[0] + Math.cos(b) * s * (0.65 + q * 0.5), e[1] + (up - 0.62) * s * 0.75, e[2] + Math.sin(b) * s * (0.65 + q * 0.5)], [0.35 * Math.sin(b), -b, 1.1 + up * 0.5], L, g, 0.9 + up * 0.35);
      }
    }
    for (let i = 0; i < 3; i++) { const a = h(60 + i) * 6.28, y = 0.25 + i * 0.32; m.lock([[Math.cos(a) * 0.13, y + 0.3, Math.sin(a) * 0.13], [Math.cos(a) * 0.19, y + 0.1, Math.sin(a) * 0.19], [Math.cos(a + 0.4) * 0.22, y - 0.08, Math.sin(a + 0.4) * 0.22]], 0.03, { th: 0.008, n: 4, k: 4, color: '#b58a63', tone: () => 1 }); }
    return m;
  },
  stump: () => { const m = new Mesher(); m.add(CYL, { p: [0, 0.14, 0], s: [0.15, 0.3, 0.15], color: '#e2d3bf' }); m.add(CYL, { p: [0, 0.295, 0], s: [0.12, 0.012, 0.12], color: '#d9a878' }); return m; },
  /** Acacia dorada (wattle): mata de hoja fina cubierta de bolitas amarillas. */
  wattle: (seed = 1) => {
    const m = new Mesher();
    for (let i = 0; i < 5; i++) {
      const a = i * 1.256 + seed, R = i ? 0.2 : 0, p = [Math.cos(a) * R, 0.2 + hash2(i, seed) * 0.18 + (i ? 0 : 0.14), Math.sin(a) * R];
      post(m, [p[0] * 0.3, 0, p[2] * 0.3], p, 0.014, '#8a6a48'); m.add(BALL, { p, s: [0.17, 0.13, 0.17], color: '#7d9c62', tone: (x, y) => 0.75 + y * 0.7 });
      for (let k = 0; k < 15; k++) { const b = k * 2.4 + i, u = 1 - (k / 15) * 1.35, q = Math.sqrt(Math.max(0, 1 - u * u)), s = 0.042 + hash2(k, i) * 0.024; m.add(BALL, { p: [p[0] + Math.cos(b) * q * 0.18, p[1] + u * 0.14, p[2] + Math.sin(b) * q * 0.18], s: [s, s, s], color: k % 3 ? '#ffcf33' : '#ffe06a' }); }
    }
    return m;
  },
  /** Roca del desierto: lajas rojas apiladas. */
  redrock: (seed = 1) => {
    const m = new Mesher();
    for (const [x, z, R, H, k] of [[0, 0, 0.4, 0.42, 1], [0.32, 0.18, 0.2, 0.2, 2], [-0.28, 0.24, 0.16, 0.16, 3]]) {
      const g = new THREE.IcosahedronGeometry(1, 1), P = g.attributes.position;
      for (let i = 0; i < P.count; i++) { const f = 0.84 + 0.3 * hash2(Math.round(P.getX(i) * 9) + k * 5 + seed, Math.round(P.getY(i) * 9) * 7 + Math.round(P.getZ(i) * 9) * 13); P.setXYZ(i, P.getX(i) * f, P.getY(i) * f, P.getZ(i) * f); }
      g.computeVertexNormals();
      m.add(g, { p: [x, H * 0.4, z], s: [R, H * 0.62, R * 0.9], color: '#c4633d', tone: (a, y) => 0.8 + 0.35 * (y / H) + 0.09 * Math.sin(y * 42) });
    }
    return m;
  },
  /** Ópalo: piedra parda partida con vetas de colores. */
  opal: () => {
    const m = new Mesher(), C = ['#4fd6d2', '#7f8cf5', '#f58ac4', '#6fe0a0', '#ffd36a'];
    m.add(ROUND, { p: [0, 0.12, 0], s: [0.3, 0.2, 0.26], color: '#8a5a44', tone: (x, y) => 0.8 + y });
    for (let i = 0; i < 9; i++) { const a = i * 0.7, r = 0.06 + (i % 3) * 0.06; m.add(new THREE.OctahedronGeometry(1, 0), { p: [Math.cos(a) * r, 0.25 + (i % 2) * 0.05, Math.sin(a) * r], r: [i, a, 0.4], s: [0.07, 0.11, 0.06], color: C[i % 5], tone: 1.1 }); }
    return m;
  },
  /** Montoncito de conchas y arcilla de la playa. */
  shells: () => {
    const m = new Mesher();
    m.add(ROUND, { p: [0, 0.03, 0], s: [0.3, 0.09, 0.26], color: '#e0a77f' });
    for (let i = 0; i < 6; i++) { const a = i * 1.05, r = 0.1 + (i % 2) * 0.09; m.add(CONE, { p: [Math.cos(a) * r, 0.13, Math.sin(a) * r], r: [1.2, a, 0.3], s: [0.06, 0.1, 0.03], color: ['#fff2e2', '#f7b8a6', '#ffd9b0'][i % 3] }); }
    return m;
  },
  /** Mata de hierba seca (se tiñe). */
  tussock: (n = 11, seed = 1) => {
    const m = new Mesher();
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + seed, l = 0.1 + hash2(i, seed) * 0.13, H = 0.13 + hash2(i, seed + 4) * 0.12, c = Math.cos(a), s = Math.sin(a), w = 0.024;
      m.grid(1, 2, (u, v) => { const q = v === 1 ? 0 : (u - 0.5) * 2 * w * (1 - v * 0.3), t = v; return [c * (0.02 + l * t * t) - s * q, H * (v < 0.6 ? v * 1.15 : 0.62 + (v - 0.5) * 0.76), s * (0.02 + l * t * t) + c * q]; }, { wrap: false, tone: (u, v) => 0.92 + 0.24 * v });
    }
    for (let i = 0; i < m.nor.length; i += 3) { m.nor[i] *= 0.2; m.nor[i + 1] = 1; m.nor[i + 2] *= 0.2; }
    return m;
  },
  /** Árbol de hierba (Xanthorrhoea): tronco negro, melena de hojas finas y una lanza en flor. */
  grasstree: () => {
    const m = new Mesher();
    m.add(CYL, { p: [0, 0.32, 0], s: [0.14, 0.64, 0.14], color: '#4d3b34', tone: (x, y) => 0.8 + 0.25 * Math.sin(y * 60) });
    for (let i = 0; i < 46; i++) { const a = i * 2.4, u = i / 46, up = lerp(0.62, -0.25, u), R = lerp(0.18, 0.5, Math.sqrt(u)); m.lock([[0, 0.66, 0], [Math.cos(a) * R * 0.6, 0.7 + up * 0.62, Math.sin(a) * R * 0.6], [Math.cos(a) * R * 1.15, 0.62 + up * 0.5 - 0.1, Math.sin(a) * R * 1.15]], 0.014, { th: 0.006, n: 3, k: 3, color: u > 0.8 ? '#a99b5e' : '#7f9b52', tone: (t) => 0.7 + 0.5 * t }); }
    post(m, [0.03, 0.7, 0], [0.09, 1.85, 0.03], 0.018, '#8a6a48'); m.add(CYL, { p: [0.075, 1.62, 0.02], r: [0, 0, -0.05], s: [0.038, 0.6, 0.038], color: '#efe2bd' });
    return m;
  },
  /** Palmera inclinada. */
  palm: () => {
    const m = new Mesher();
    m.lock([[0, -0.05, 0], [0.16, 0.8, 0.05], [0.5, 1.6, 0.1], [0.92, 2.25, 0.12]], 0.11, { th: 0.11, up: [6, 1, 0], n: 9, k: 7, prof: tube(1.1, 0.62), tone: (t) => 0.85 + 0.16 * Math.sin(t * 44), color: '#c2a17c' });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * PI * 2 + 0.2, L = 0.95 + (i % 3) * 0.12, d = [Math.cos(a), Math.sin(a)], P = (t, y) => [0.92 + d[0] * L * t, 2.25 + y, 0.12 + d[1] * L * t], up = i % 2 ? 0.3 : 0.16;
      m.lock([P(0, 0), P(0.35, up), P(0.75, up * 0.3), P(1.05, -0.45)], 0.16, { th: 0.02, up: [0.92, 0.6, 0.12], n: 7, k: 4, prof: (t) => Math.sin(Math.min(1, t * 1.05 + 0.08) * PI) * 0.95 + 0.05, color: i % 2 ? '#6fae57' : '#5f9d4c', tone: (t) => 0.75 + 0.45 * t });
    }
    for (let i = 0; i < 3; i++) ell(m, [0.92 + Math.cos(i * 2.1) * 0.13, 2.14, 0.12 + Math.sin(i * 2.1) * 0.13], [0.09, 0.1, 0.09], '#8a5e3c');
    return m;
  },

  // ---------- Fauna (miran a +z, pies en y 0) ----------
  kangaroo: () => {
    const m = new Mesher(), c = '#c08a5c', b = '#efd9b8', d = '#8a5e40';
    ell(m, [0, 0.56, -0.08], [0.2, 0.27, 0.24], c, { r: [0.35, 0, 0], tone: fur(0.35, 0.8) });
    ell(m, [0, 0.78, 0.07], [0.145, 0.24, 0.15], c, { r: [0.3, 0, 0], tone: fur(0.55, 1) });
    ell(m, [0, 0.58, 0.085], [0.13, 0.22, 0.09], b, { r: [0.2, 0, 0] });
    ell(m, [0, 0.55, 0.15], [0.1, 0.035, 0.05], '#e0c096', { r: [0.3, 0, 0] }); // borde de la bolsa
    m.lock([[0, 0.88, 0.1], [0, 1.02, 0.15], [0, 1.12, 0.16]], 0.085, { th: 0.09, n: 4, k: 8, prof: tube(1.1, 0.85), color: c, tone: () => 1 });
    ell(m, [0, 1.17, 0.19], [0.095, 0.095, 0.12], c); ell(m, [0, 1.135, 0.3], [0.058, 0.055, 0.09], '#d8ab7e'); ell(m, [0, 1.155, 0.385], [0.03, 0.022, 0.02], '#3a2a26');
    for (const s of [-1, 1]) {
      m.lock([[s * 0.05, 1.23, 0.15], [s * 0.1, 1.36, 0.13], [s * 0.12, 1.45, 0.12]], 0.05, { th: 0.022, up: [0, 1.2, 0.5], n: 5, k: 5, color: c }); m.lock([[s * 0.055, 1.25, 0.17], [s * 0.1, 1.35, 0.15], [s * 0.118, 1.42, 0.135]], 0.028, { th: 0.012, up: [0, 1.2, 0.5], n: 4, k: 4, color: '#f2b9a6' });
      ell(m, [s * 0.075, 1.2, 0.25], [0.02, 0.026, 0.018], '#2a1f24'); ell(m, [s * 0.08, 1.208, 0.262], [0.007, 0.007, 0.007], '#ffffff');
      m.lock([[s * 0.12, 0.86, 0.12], [s * 0.15, 0.72, 0.22], [s * 0.1, 0.68, 0.3]], 0.035, { th: 0.035, n: 5, k: 6, prof: tube(1.1, 0.7), color: c, tone: () => 0.98 }); ell(m, [s * 0.1, 0.68, 0.31], [0.035, 0.03, 0.04], d);
    }
    m.lock([[0, 0.45, -0.26], [0, 0.22, -0.5], [0, 0.07, -0.8], [0, 0.06, -1.05]], 0.1, { th: 0.1, up: [0, 3, 0], n: 9, k: 7, prof: tube(1.1, 0.3), color: c, tone: (t) => 1 - t * 0.2 });
    return m;
  },
  kangarooLegs: () => { // origen en la cadera (0, 0.5, -0.1)
    const m = new Mesher(), c = '#b8825a';
    for (const s of [-1, 1]) { ell(m, [s * 0.17, -0.1, 0.02], [0.1, 0.2, 0.16], c, { r: [-0.4, 0, 0], tone: fur(-0.3, 0.1, 0.95, 1.05) }); m.lock([[s * 0.17, -0.24, 0.1], [s * 0.17, -0.34, -0.06], [s * 0.17, -0.45, -0.08]], 0.05, { th: 0.055, n: 5, k: 6, prof: tube(1.1, 0.8), color: c, tone: () => 0.95 }); ell(m, [s * 0.17, -0.465, 0.09], [0.05, 0.035, 0.2], '#8a5e40'); }
    return m;
  },
  koala: () => { // abrazado a un tronco que queda detrás (−z)
    const m = new Mesher(), c = '#a9adb8', w = '#f1eee8';
    ell(m, [0, 0, 0], [0.24, 0.27, 0.2], c, { tone: fur(-0.25, 0.2, 0.88, 1.06) }); ell(m, [0, -0.03, 0.09], [0.15, 0.19, 0.13], w);
    ell(m, [0, 0.31, 0.05], [0.2, 0.175, 0.17], c);
    for (const s of [-1, 1]) {
      ell(m, [s * 0.2, 0.42, 0.0], [0.1, 0.1, 0.055], c); ell(m, [s * 0.2, 0.42, 0.04], [0.065, 0.065, 0.03], '#f6dcd6');
      for (let i = 0; i < 7; i++) { const a = i * 0.9; leaf(m, [s * 0.2 + Math.cos(a) * 0.095, 0.42 + Math.sin(a) * 0.095, 0.01], [0, 0, a - PI / 2], 0.04, '#e4e4ea'); }
      m.lock([[s * 0.17, 0.12, 0.02], [s * 0.27, 0.13, -0.12], [s * 0.17, 0.17, -0.27]], 0.065, { th: 0.065, n: 5, k: 7, prof: tube(1, 0.8), color: c, tone: () => 0.94 });
      m.lock([[s * 0.15, -0.17, 0.03], [s * 0.27, -0.16, -0.05], [s * 0.18, -0.2, -0.26]], 0.08, { th: 0.08, n: 5, k: 7, prof: tube(1, 0.7), color: c, tone: () => 0.9 });
      m.lock([[s * 0.055, 0.345, 0.215], [s * 0.085, 0.335, 0.21], [s * 0.112, 0.345, 0.193]], 0.009, { th: 0.008, n: 4, k: 4, color: '#2a1f24', tone: () => 1 }); // ojos cerrados
    }
    ell(m, [0, 0.295, 0.215], [0.045, 0.068, 0.035], '#33292e'); m.lock([[-0.03, 0.215, 0.205], [0, 0.205, 0.21], [0.03, 0.215, 0.205]], 0.007, { th: 0.006, n: 4, k: 4, color: '#5a4650', tone: () => 1 });
    return m;
  },
  quokka: () => {
    const m = new Mesher(), c = '#a87a54';
    ell(m, [0, 0.2, -0.05], [0.16, 0.18, 0.2], c, { tone: fur(0.05, 0.35) }); ell(m, [0, 0.17, 0.06], [0.11, 0.13, 0.1], '#e6cda6');
    ell(m, [0, 0.4, 0.1], [0.125, 0.115, 0.13], c); ell(m, [0, 0.37, 0.19], [0.085, 0.065, 0.07], '#d3a87c'); ell(m, [0, 0.405, 0.255], [0.028, 0.02, 0.018], '#33272a');
    for (const s of [-1, 1]) {
      ell(m, [s * 0.09, 0.51, 0.06], [0.05, 0.055, 0.025], c); ell(m, [s * 0.09, 0.51, 0.08], [0.032, 0.036, 0.014], '#eeb6a6');
      ell(m, [s * 0.068, 0.435, 0.2], [0.02, 0.024, 0.016], '#2a1f24'); ell(m, [s * 0.072, 0.443, 0.212], [0.007, 0.007, 0.006], '#ffffff');
      ell(m, [s * 0.085, 0.36, 0.215], [0.022, 0.016, 0.012], '#f2a690');
      ell(m, [s * 0.09, 0.2, 0.13], [0.03, 0.055, 0.035], c, { r: [-0.6, 0, 0] }); ell(m, [s * 0.1, 0.03, 0.04], [0.045, 0.03, 0.1], '#8a5e40');
    }
    m.lock([[-0.05, 0.36, 0.248], [-0.025, 0.338, 0.258], [0, 0.334, 0.26], [0.025, 0.338, 0.258], [0.05, 0.36, 0.248]], 0.008, { th: 0.007, n: 8, k: 4, color: '#4a3036', tone: () => 1, prof: () => 1 }); // la sonrisa
    m.lock([[0, 0.1, -0.22], [0, 0.04, -0.36], [0, 0.05, -0.48]], 0.03, { th: 0.03, up: [0, 2, 0], n: 5, k: 5, prof: tube(1, 0.4), color: c, tone: () => 0.85 });
    return m;
  },
  wombat: () => {
    const m = new Mesher(), c = '#94755c';
    ell(m, [0, 0.27, -0.06], [0.21, 0.2, 0.34], c, { tone: fur(0.1, 0.42, 0.85, 1.05) }); ell(m, [0, 0.29, 0.26], [0.155, 0.145, 0.17], c); ell(m, [0, 0.25, 0.39], [0.085, 0.07, 0.07], '#b3937a'); ell(m, [0, 0.275, 0.455], [0.045, 0.032, 0.022], '#3a2a2c');
    for (const s of [-1, 1]) {
      ell(m, [s * 0.1, 0.42, 0.22], [0.045, 0.05, 0.025], c, { tone: 0.9 }); ell(m, [s * 0.09, 0.33, 0.375], [0.018, 0.02, 0.015], '#2a1f24'); ell(m, [s * 0.093, 0.337, 0.387], [0.006, 0.006, 0.006], '#ffffff');
      for (const z of [-0.26, 0.14]) ell(m, [s * 0.13, 0.07, z], [0.065, 0.09, 0.075], '#7d614c');
    }
    return m;
  },

  // ---------- Construcciones ----------
  /** Refugio de Matilda: casa de tablas con porche, techo de chapa, depósito de agua y caja nido. Huella 5×3 centrada. */
  refuge: () => {
    const m = new Mesher(), wall = '#e9dcc0', trim = '#4f7d6e';
    box(m, [0, 0.12, -0.05], [4.7, 0.24, 2.7], '#8a6248'); // tarima
    for (let i = 0; i < 9; i++) box(m, [0, 0.36 + i * 0.17, -0.55], [3.6, 0.155, 1.5], wall, { tone: 0.94 + (i % 2) * 0.06 });
    for (const x of [-1.8, 1.8]) for (const z of [-1.3, 0.2]) box(m, [x, 1.05, z], [0.1, 1.6, 0.1], trim);
    box(m, [0.2, 0.92, 0.215], [0.62, 1.3, 0.05], trim); box(m, [0.2, 0.92, 0.245], [0.5, 1.18, 0.02], '#c96f4a'); ell(m, [0.38, 0.9, 0.27], [0.03, 0.03, 0.03], '#f2c94c');
    for (const x of [-1.05, 1.25]) { box(m, [x, 1.15, 0.215], [0.72, 0.62, 0.05], trim); box(m, [x, 1.15, 0.245], [0.6, 0.5, 0.02], '#bfe2ea'); box(m, [x, 1.15, 0.26], [0.03, 0.5, 0.02], trim); box(m, [x, 0.8, 0.29], [0.76, 0.06, 0.14], trim); }
    tin(m, -2.1, 2.1, 1.86, 0.35, 2.55, -0.55, '#b9c2c4'); tin(m, -2.1, 2.1, 2.55, -0.55, 1.86, -1.45, '#a9b3b6');
    tin(m, -2.35, 2.35, 1.5, 1.32, 1.82, 0.22, '#c96f4a'); // porche
    for (const s of [-1, 1]) m.grid(1, 1, (u, v) => [s * 1.8, 1.8 + (1 - v) * 0.7 * 1, -0.55 + (u - 0.5) * 1.7 * v], { wrap: false, color: wall, flip: s > 0 });
    for (const x of [-2.2, -0.75, 0.95, 2.2]) post(m, [x, 0.2, 1.2], [x, 1.52, 1.2], 0.045, '#8a6248');
    for (const x of [-1.45, 1.6]) { box(m, [x, 0.62, 1.2], [1.2, 0.06, 0.05], '#a87a54'); for (let i = -2; i <= 2; i++) box(m, [x + i * 0.24, 0.42, 1.2], [0.05, 0.4, 0.04], '#a87a54'); }
    box(m, [0.1, 0.06, 1.42], [1.0, 0.12, 0.3], '#a87a54'); // escalón
    m.lock([[-2.1, 1.1, 0.75], [-1.5, 0.72, 0.75], [-0.85, 1.1, 0.75]], 0.24, { th: 0.02, up: [-1.5, 3, 0.75], n: 12, k: 6, prof: (t) => Math.sin(t * PI) * 0.85 + 0.12, color: '#e58a5a', tone: (t) => (Math.floor(t * 14) % 2 ? 1.12 : 0.95) }); // hamaca
    m.add(CYL, { p: [2.05, 0.95, -0.75], s: [0.42, 1.45, 0.42], color: '#9fb0b4', tone: (x, y) => 0.9 + 0.12 * Math.sin(y * 34) }); m.add(CONE, { p: [2.05, 1.76, -0.75], s: [0.46, 0.18, 0.46], color: '#7f9296' }); // depósito
    box(m, [-1.05, 0.33, 0.85], [0.42, 0.2, 0.3], '#c9a070'); for (let i = 0; i < 3; i++) { m.add(CYL, { p: [-1.18 + i * 0.13, 0.5, 0.85], s: [0.035, 0.16, 0.035], color: '#fffaf0' }); ell(m, [-1.18 + i * 0.13, 0.61, 0.85], [0.024, 0.036, 0.024], '#f2a690'); } // biberones
    box(m, [1.55, 1.38, 1.24], [1.1, 0.3, 0.05], '#fff6e0'); for (let i = 0; i < 3; i++) ell(m, [1.22 + i * 0.32, 1.38, 1.27], [0.07, 0.07, 0.015], ['#c08a5c', '#a9adb8', '#94755c'][i]); // cartel con caras
    return m;
  },
  /** Chiringuito de Wes: barra abierta, techo de palma, tablas y banderines. Huella 3×3 centrada. */
  hut: () => {
    const m = new Mesher(), wood = '#c99a62';
    box(m, [0, 0.07, 0], [2.9, 0.14, 2.9], '#b98254');
    for (const x of [-1.25, 1.25]) for (const z of [-1.2, 1.1]) post(m, [x, 0.1, z], [x * 0.96, 2.05, z * 0.96], 0.075, '#a87a4c');
    for (let i = 0; i < 9; i++) box(m, [0, 0.3 + i * 0.2, -1.18], [2.5, 0.18, 0.07], ['#6fc3c9', '#8bd3d2', '#7accd0'][i % 3]);
    for (let i = 0; i < 12; i++) box(m, [-1.15 + i * 0.21, 0.5, 0.95], [0.19, 0.78, 0.07], ['#f7e6c4', '#ff8f6a', '#6fc3c9'][i % 3]); box(m, [0, 0.93, 0.95], [2.75, 0.08, 0.5], wood);
    const roof = (R, y0, y1, c) => { for (let i = 0; i < 46; i++) { const a = (i / 46) * PI * 2, k = hash2(i, R * 10), q = Math.pow(Math.pow(Math.abs(Math.cos(a)), 4) + Math.pow(Math.abs(Math.sin(a)), 4), -0.25) * R, d = [Math.cos(a) * q, Math.sin(a) * q]; m.lock([[d[0] * 0.05, y1, d[1] * 0.05], [d[0] * 0.55, lerp(y1, y0, 0.45), d[1] * 0.55], [d[0] * (1 + k * 0.06), y0 - k * 0.1, d[1] * (1 + k * 0.06)]], 0.17, { th: 0.03, up: [0, 0, 0], n: 4, k: 4, prof: (t) => 0.35 + t * 0.75, color: c[i % 3], tone: (t) => 1.05 - 0.2 * Math.abs(t - 0.5) }); } };
    roof(1.75, 1.86, 2.75, ['#d9b76c', '#c9a55a', '#e4c680']); roof(1.05, 2.42, 3.0, ['#e4c680', '#d9b76c', '#cfae62']);
    // tablas de surf apoyadas
    [['#ff8f6a', '#fff6e0', 1.62, 0.35, 0.1], ['#6fc3c9', '#ffffff', 1.66, -0.15, 0.16], ['#ffd15c', '#e0524a', 1.6, -0.62, 0.05]].forEach(([c, s, x, z, r]) => { ell(m, [x, 0.92, z], [0.06, 0.9, 0.2], c, { r: [0, 0, 0.16 + r * 0.3] }); ell(m, [x + 0.012, 0.92, z], [0.057, 0.86, 0.05], s, { r: [0, 0, 0.16 + r * 0.3] }); });
    // parrilla con humo y brochetas
    box(m, [-0.75, 1.03, 0.92], [0.62, 0.14, 0.34], '#4a4a52'); for (let i = 0; i < 4; i++) { post(m, [-0.98 + i * 0.15, 1.13, 0.78], [-0.98 + i * 0.15, 1.13, 1.1], 0.012, '#d9c08a'); ell(m, [-0.98 + i * 0.15, 1.14, 0.94], [0.035, 0.03, 0.09], ['#c96f4a', '#e8a23c', '#7bbf5a'][i % 3]); }
    for (let i = 0; i < 3; i++) { m.add(CYL, { p: [0.35 + i * 0.27, 1.05, 0.95], s: [0.05, 0.16, 0.05], color: ['#ffd15c', '#ff8f6a', '#a8e0c0'][i] }); post(m, [0.36 + i * 0.27, 1.1, 0.95], [0.4 + i * 0.27, 1.24, 0.93], 0.008, '#ffffff'); }
    for (let i = 0; i < 9; i++) { const t = i / 8, x = -1.2 + t * 2.4, y = 1.86 - Math.sin(t * PI) * 0.2; m.add(CONE, { p: [x, y - 0.09, 1.12], r: [PI, 0, 0], s: [0.075, 0.17, 0.012], color: ['#ff8f6a', '#ffd15c', '#6fc3c9'][i % 3] }); }
    for (const x of [-0.5, 0.45]) { m.add(CYL, { p: [x, 0.46, 1.6], s: [0.19, 0.06, 0.19], color: wood }); for (let k = 0; k < 3; k++) { const a = k * 2.1; post(m, [x + Math.cos(a) * 0.15, 0, 1.6 + Math.sin(a) * 0.15], [x + Math.cos(a) * 0.08, 0.45, 1.6 + Math.sin(a) * 0.08], 0.022, '#a87a4c'); } }
    return m;
  },
  /** La gran roca: meseta roja con surcos verticales y estratos. Huella 7×4 centrada, unos 3 de alto. Se tiñe con la hora. */
  monolith: () => {
    const m = new Mesher(), NU = 72, NV = 14;
    m.grid(NU, NV, (u, v) => {
      const a = u * PI * 2, c = Math.cos(a), s = Math.sin(a), sq = Math.pow(Math.pow(Math.abs(c), 3) + Math.pow(Math.abs(s), 3), -1 / 3);
      const wall = v < 0.62 ? v / 0.62 : 1, inn = v < 0.62 ? 1 - 0.16 * wall ** 2 : (1 - 0.16) * Math.cos(((v - 0.62) / 0.38) * PI / 2);
      const groove = 1 - 0.1 * Math.abs(Math.sin(a * 11 + vnoise(u * 9, 2) * 3)) * Math.sin(Math.min(1, v * 1.3) * PI) - 0.05 * vnoise(c * 3 + 7, s * 3 + v * 4);
      const y = v < 0.62 ? 2.45 * Math.pow(wall, 0.85) : 2.45 + 0.45 * Math.sin(((v - 0.62) / 0.38) * PI / 2);
      return [c * sq * 3.45 * inn * groove, y * (0.9 + 0.14 * vnoise(c * 1.6 + 3, s * 1.6)), s * sq * 1.95 * inn * groove];
    }, { tone: (u, v) => (0.84 + 0.2 * v + 0.09 * Math.sin(v * 34 + Math.sin(u * 12) * 1.2)) * (0.86 + 0.26 * vnoise(u * 70, v * 2.5)) });
    return m;
  },
  boulders: () => { const m = new Mesher(); for (const [x, z, r] of [[-3.5, 1.7, 0.34], [-3.1, 2.15, 0.2], [2.7, 2.2, 0.3], [3.6, 1.4, 0.42], [3.2, -1.9, 0.3], [-0.6, 2.25, 0.18]]) m.add(ROUND, { p: [x, r * 0.35, z], r: [x, z, 0], s: [r, r * 0.72, r * 0.9], tone: (a, y) => 0.85 + y * 0.5 }); return m; },
  /** Bomba de agua de viento (el rotor va aparte). */
  pump: () => {
    const m = new Mesher(), c = '#a9b3b6';
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) post(m, [a * 0.42, 0, b * 0.42], [a * 0.08, 3.2, b * 0.08], 0.028, c);
    for (let i = 0; i < 4; i++) { const y = 0.4 + i * 0.7, q = lerp(0.42, 0.08, y / 3.2); for (const [a, b, d, e] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) { post(m, [a * q, y, b * q], [d * q, y, e * q], 0.014, c); const q2 = lerp(0.42, 0.08, (y + 0.7) / 3.2); post(m, [a * q, y, b * q], [d * q2, y + 0.7, e * q2], 0.01, c, 0.9); } }
    box(m, [0, 3.25, -0.02], [0.14, 0.14, 0.3], '#7f8a8e'); post(m, [0, 3.25, -0.1], [0, 3.25, -0.75], 0.016, c); box(m, [0, 3.27, -0.9], [0.02, 0.34, 0.44], '#c96f4a');
    m.add(CYL, { p: [0.95, 0.2, 0.2], s: [0.5, 0.4, 0.5], color: '#9fb0b4', tone: (x, y) => 0.9 + 0.14 * Math.sin(y * 50) }); m.add(CYL, { p: [0.95, 0.385, 0.2], s: [0.45, 0.04, 0.45], color: '#5fb8cf' });
    return m;
  },
  rotor: () => { const m = new Mesher(); for (let i = 0; i < 16; i++) { const a = (i / 16) * PI * 2; m.grid(1, 1, (u, v) => { const r = lerp(0.16, 0.62, v), w = (u - 0.5) * lerp(0.07, 0.2, v); return [Math.cos(a) * r - Math.sin(a) * w, Math.sin(a) * r + Math.cos(a) * w, (u - 0.5) * 0.08]; }, { wrap: false, color: '#dfe6e8', tone: () => (i % 4 ? 1 : 0.8) }); } m.add(new THREE.TorusGeometry(0.5, 0.012, 4, 24), { color: '#8a979b' }); ell(m, [0, 0, 0], [0.07, 0.07, 0.05], '#7f8a8e'); return m; },
  /** Mirador de las estrellas: tarima, banco para dos y telescopio. */
  stars: () => {
    const m = new Mesher();
    m.add(new THREE.CylinderGeometry(1.35, 1.4, 0.12, 20), { p: [0, 0.03, 0], color: '#b98254' }); for (let i = -6; i <= 6; i++) { const w = 1.33 * Math.sqrt(1 - (i / 6.6) ** 2); box(m, [i * 0.2, 0.095, 0], [0.18, 0.02, w * 2], '#d9ad78', { tone: 0.92 + (i & 1) * 0.1 }); }
    box(m, [-0.45, 0.45, -0.55], [1.15, 0.07, 0.4], '#a87a54'); box(m, [-0.45, 0.78, -0.76], [1.15, 0.3, 0.06], '#a87a54', { r: [-0.18, 0, 0] }); for (const x of [-0.95, 0.05]) box(m, [x, 0.26, -0.55], [0.08, 0.36, 0.36], '#8a6248');
    m.lock([[-0.98, 0.5, -0.4], [-0.6, 0.53, -0.5], [-0.3, 0.5, -0.35], [-0.15, 0.36, -0.3]], 0.15, { th: 0.02, up: [0, -2, 0], n: 8, k: 5, prof: () => 1, color: '#e58a8a', tone: (t) => (Math.floor(t * 9) % 2 ? 1.15 : 0.95) }); // manta
    for (let k = 0; k < 3; k++) { const a = k * 2.1 + 0.4; post(m, [0.75 + Math.cos(a) * 0.32, 0.1, 0.35 + Math.sin(a) * 0.32], [0.75, 0.95, 0.35], 0.022, '#6b4630'); }
    post(m, [0.55, 0.86, 0.15], [1.08, 1.32, 0.68], 0.075, '#4f6d8f'); post(m, [1.02, 1.27, 0.62], [1.2, 1.42, 0.8], 0.095, '#e3b23c'); post(m, [0.47, 0.79, 0.07], [0.56, 0.87, 0.16], 0.045, '#e3b23c');
    m.add(CYL, { p: [-1.05, 0.2, 0.45], s: [0.08, 0.2, 0.08], color: '#6b4630' }); // farolillo (la luz va aparte)
    return m;
  },
  /** Señal amarilla con canguro (y su sombrero pintado). */
  sign: () => {
    const m = new Mesher(), k = '#2f2a2c', at = (x, y, sx, sy, r = 0) => m.add(SPH, { p: [x, 1.35 + y, 0.045], r: [0, 0, r], s: [sx, sy, 0.012], color: k });
    post(m, [0, 0, 0], [0, 1.4, 0], 0.045, '#9aa3a6'); box(m, [0, 1.35, 0], [0.86, 0.86, 0.04], '#2f2a2c', { r: [0, 0, PI / 4] }); box(m, [0, 1.35, 0.012], [0.79, 0.79, 0.04], '#ffcf33', { r: [0, 0, PI / 4] });
    at(-0.03, 0.02, 0.1, 0.17, 0.5); at(0.09, 0.17, 0.05, 0.1, -0.2); at(0.15, 0.27, 0.07, 0.045, -0.15); at(0.1, 0.33, 0.018, 0.06, 0.25); at(-0.09, -0.15, 0.13, 0.04, 0.5); at(-0.24, -0.04, 0.17, 0.028, 0.35); at(0.14, 0.05, 0.075, 0.02, -0.4);
    m.add(SPH, { p: [0.17, 1.68, 0.05], s: [0.13, 0.016, 0.012], color: '#e0524a' }); m.add(SPH, { p: [0.17, 1.71, 0.05], s: [0.07, 0.05, 0.012], color: '#e0524a' });
    return m;
  },
  /** Embarcadero: tablas hacia +x (el agua), 4 de largo, con bolardos y farol. Origen en la orilla. */
  dock: () => {
    const m = new Mesher();
    for (let i = 0; i < 17; i++) box(m, [-0.3 + i * 0.26, 0.05, 0], [0.24, 0.07, 1.7], '#c49a6a', { tone: 0.9 + hash2(i, 5) * 0.22, r: [0, (hash2(i, 8) - 0.5) * 0.03, 0] });
    for (const z of [-0.7, 0.7]) { box(m, [1.8, -0.03, z], [4.4, 0.1, 0.12], '#8a6248'); for (const x of [0.4, 2, 3.7]) { m.add(CYL, { p: [x, 0.05, z * 1.18], s: [0.09, 1.1, 0.09], color: '#7a5640' }); m.add(CYL, { p: [x, 0.62, z * 1.18], s: [0.1, 0.05, 0.1], color: '#f2ede2' }); } }
    for (const [a, b] of [[0.4, 2], [2, 3.7]]) m.lock([[a, 0.52, -0.826], [(a + b) / 2, 0.34, -0.826], [b, 0.52, -0.826]], 0.022, { th: 0.022, n: 10, k: 5, prof: () => 1, tone: () => 1, color: '#e8d8b0' });
    post(m, [-0.1, 0, 1.15], [-0.1, 1.5, 1.15], 0.05, '#6b4630'); box(m, [0.18, 1.32, 1.15], [0.9, 0.34, 0.05], '#4f8fb0'); box(m, [0.18, 1.32, 1.18], [0.82, 0.26, 0.02], '#fff6e0'); m.add(CONE, { p: [0.42, 1.32, 1.2], r: [0, 0, -PI / 2], s: [0.08, 0.14, 0.01], color: '#e0524a' }); box(m, [0.18, 1.32, 1.2], [0.36, 0.05, 0.012], '#e0524a');
    box(m, [0.15, 0.24, -1.15], [0.5, 0.36, 0.4], '#b98254'); // baúl de equipajes
    return m;
  },
  /** Transbordador «Los Dos»: casco azul y blanco, cabina, chimenea roja y barandilla. Mira a +x, eslora 5. */
  ferry: () => {
    const m = new Mesher();
    const hull = (y0, y1, k0, k1, c, tone = 1) => m.grid(28, 1, (u, v) => { const a = u * PI * 2, x = Math.cos(a), z = Math.sin(a), k = lerp(k0, k1, v), q = x > 0 ? 1 - 0.75 * x ** 3 : 1 - 0.18 * Math.abs(x) ** 6; return [x * 2.5 * k + (x > 0 ? v * 0.16 : 0), lerp(y0, y1, v) + (x > 0 ? x * x * 0.2 * v : 0), Math.sign(z) * Math.pow(Math.abs(z), 0.55) * 1.05 * q * k]; }, { flip: true, color: c, tone: () => tone });
    hull(-0.45, 0.12, 0.84, 0.97, '#3f7ea6'); hull(0.12, 0.2, 0.98, 0.985, '#e0524a'); hull(0.2, 0.5, 0.97, 1, '#fdf8ec');
    m.grid(28, 1, (u, v) => { const a = u * PI * 2, x = Math.cos(a), z = Math.sin(a), q = x > 0 ? 1 - 0.75 * x ** 3 : 1 - 0.18 * Math.abs(x) ** 6; return [x * 2.45 * v, 0.42 + (x > 0 ? x * x * 0.18 * v : 0), Math.sign(z) * Math.pow(Math.abs(z), 0.55) * 1.0 * q * v]; }, { flip: true, color: '#d9ad78' });
    box(m, [-0.45, 0.82, 0], [2.2, 0.78, 1.25], '#fdf8ec'); box(m, [-0.45, 1.24, 0], [2.45, 0.08, 1.5], '#3f7ea6'); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { box(m, [-1.2 + i * 0.5, 0.88, s * 0.63], [0.34, 0.32, 0.03], '#3f7ea6'); box(m, [-1.2 + i * 0.5, 0.88, s * 0.645], [0.28, 0.26, 0.03], '#bfe2ea'); }
    box(m, [0.25, 1.58, 0], [0.75, 0.62, 0.95], '#fdf8ec'); box(m, [0.63, 1.64, 0], [0.03, 0.3, 0.75], '#bfe2ea'); for (const s of [-1, 1]) box(m, [0.25, 1.64, s * 0.48], [0.5, 0.3, 0.03], '#bfe2ea'); box(m, [0.25, 1.92, 0], [0.95, 0.07, 1.12], '#e0524a');
    m.add(CYL, { p: [-0.85, 1.62, 0], s: [0.2, 0.72, 0.2], color: '#e0524a' }); m.add(CYL, { p: [-0.85, 1.94, 0], s: [0.215, 0.12, 0.215], color: '#33363c' }); m.add(CYL, { p: [-0.85, 1.74, 0], s: [0.206, 0.12, 0.206], color: '#fdf8ec' });
    for (const s of [-1, 1]) { m.add(new THREE.TorusGeometry(0.15, 0.045, 8, 18), { p: [0.75, 0.84, s * 0.66], color: '#ff8f6a' }); for (let i = 0; i < 5; i++) post(m, [0.95 + i * 0.28, 0.45, s * (0.88 - i * i * 0.045)], [0.95 + i * 0.28, 0.82, s * (0.88 - i * i * 0.045)], 0.014, '#fdf8ec'); }
    post(m, [0.05, 1.92, 0], [0.05, 2.75, 0], 0.016, '#8a6248'); m.lock([[0.05, 2.62, 0], [-0.25, 2.66, 0.04], [-0.55, 2.58, -0.04]], 0.12, { th: 0.01, up: [0, 2.6, 3], n: 6, k: 4, prof: (t) => 1 - t * 0.7, color: '#ffd15c', tone: () => 1 });
    return m;
  },
  /** La maleta del Libro II: cerrada en el muelle; abierta y con flores junto a la puerta de casa. Mira a +z. */
  suitcase: (open = 0) => {
    const m = new Mesher(), c = '#b5653f', d = '#7a4128', g = '#e3b23c';
    const shell = (y, z, r) => { box(m, [0, y, z], [0.86, 0.16, 0.56], c, { r }); };
    if (!open) {
      box(m, [0, 0.33, 0], [0.86, 0.62, 0.24], c); box(m, [0, 0.33, 0], [0.875, 0.635, 0.03], d);
      for (const x of [-0.27, 0.27]) { box(m, [x, 0.33, 0], [0.07, 0.64, 0.262], d); box(m, [x, 0.5, 0.135], [0.09, 0.07, 0.02], g); }
      m.lock([[-0.11, 0.65, 0], [-0.09, 0.73, 0], [0.09, 0.73, 0], [0.11, 0.65, 0]], 0.02, { th: 0.02, n: 8, k: 5, prof: () => 1, color: d });
      for (const [x, k, r] of [[-0.02, '#fff6e0', 0.25], [0.1, '#a8d8e0', -0.2]]) { box(m, [x, 0.5, 0.15], [0.13, 0.21, 0.012], k, { r: [0, 0, r] }); box(m, [x, 0.48, 0.158], [0.08, 0.02, 0.006], '#6b4630', { r: [0, 0, r] }); }
    } else {
      shell(0.08, 0.05); box(m, [0, 0.165, 0.05], [0.78, 0.03, 0.48], '#5b3d2c'); box(m, [0, 0.42, -0.3], [0.86, 0.56, 0.12], c, { r: [-0.28, 0, 0] }); box(m, [0, 0.42, -0.232], [0.78, 0.48, 0.012], '#f3d9b8', { r: [-0.28, 0, 0] });
      box(m, [0.18, 0.5, -0.2], [0.24, 0.13, 0.012], '#fff6e0', { r: [-0.28, 0, 0.08] }); // el billete de ida y vuelta, prendido en la tapa
      for (let i = 0; i < 11; i++) { const x = -0.33 + (i % 6) * 0.13 + (i > 5 ? 0.06 : 0), z = i > 5 ? 0.17 : -0.05, h = 0.2 + hash2(i, 3) * 0.18; post(m, [x, 0.16, z], [x + 0.02, 0.17 + h, z + 0.02], 0.01, '#5f9d4c'); leaf(m, [x, 0.2 + h * 0.4, z], [0, i, 0.5], 0.09, '#79b562'); for (let k = 0; k < 5; k++) { const a = k * 1.257; ell(m, [x + 0.02 + Math.cos(a) * 0.036, 0.18 + h, z + 0.02 + Math.sin(a) * 0.036], [0.03, 0.02, 0.03], ['#ffcf33', '#f58aa8', '#fff6e0', '#a98af0'][i % 4]); } ell(m, [x + 0.02, 0.195 + h, z + 0.02], [0.022, 0.016, 0.022], '#8a5e3c'); }
    }
    return m;
  },
  /** Coral: ramas y abanicos bajo el agua somera (se tiñe). */
  coral: (seed = 1) => { const m = new Mesher(); for (let i = 0; i < 7; i++) { const a = i * 0.9 + seed, r = 0.12 + hash2(i, seed) * 0.12; m.lock([[0, 0, 0], [Math.cos(a) * r, 0.09, Math.sin(a) * r], [Math.cos(a + 0.3) * r * 1.7, 0.16, Math.sin(a + 0.3) * r * 1.7]], 0.045, { th: 0.045, n: 3, k: 5, prof: tube(1, 0.7), tone: (t) => 0.8 + 0.4 * t }); } return m; },
};
const cache = new Map();
/** Malla de la forma pedida (se modela una vez). */
export function austral(kind, ...a) { const k = [kind, ...a].join('|'); if (!cache.has(k)) cache.set(k, make[kind](...a).build()); return cache.get(k); }
export const AUSTRAL_KINDS = Object.keys(make);
export { sm };
