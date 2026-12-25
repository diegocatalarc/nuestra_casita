import * as THREE from 'three';
import { Mesher } from './mesher';
import { hash2 } from './ground';

/**
 * Flores, arbustos y rocas modelados para dibujarse instanciados (Nature.jsx, Life.jsx).
 * Cada planta es UNA malla con tallo, hojas y flor. El atributo `aTint` dice cuánto se tiñe cada vértice con el color de la
 * instancia (1 pétalos, 0 tallo, hojas, musgo…): lo aplica `tintMaterial`. Así una mata entera es una sola llamada de dibujo.
 */
const PI = Math.PI, lerp = (a, b, t) => a + (b - a) * t;
const BALL = new THREE.IcosahedronGeometry(1, 0), BUD = new THREE.OctahedronGeometry(1, 0), STEM = new THREE.CylinderGeometry(0.7, 1, 1, 4, 1, true);
const GREEN = '#5f9a4a', LEAF = '#74b257';

/** Mesher que apunta además el teñido de cada pieza. */
class Plant extends Mesher {
  constructor() { super(); this.tint = []; }
  /** Todo lo añadido desde la última llamada se tiñe con k. */
  dye(k) { while (this.tint.length < this.pos.length / 3) this.tint.push(k); return this; }
  tri(a, b, c, color, tone = 1) { this.quad([a, b, c], color, tone); }
  /** Cara plana (3 o 4 puntos) con la normal hacia arriba o hacia fuera según el orden. */
  quad(P, color, tone = 1, n = null) {
    const base = this.pos.length / 3, C = new THREE.Color(color), [a, b, c] = P.map((p) => new THREE.Vector3(...p));
    const G = new THREE.Vector3().crossVectors(b.sub(a), c.sub(a)).normalize(), N = n ? new THREE.Vector3(...n).normalize() : G, rev = G.dot(N) < 0; // el orden de los vértices sigue a la normal: del revés, el material la invierte y el pétalo sale oscuro
    P.forEach((p, i) => { const k = Array.isArray(tone) ? tone[i] : tone; this.pos.push(...p); this.nor.push(N.x, N.y, N.z); this.col.push(C.r * k, C.g * k, C.b * k); });
    const f = (i, j, k) => (rev ? this.idx.push(base + i, base + k, base + j) : this.idx.push(base + i, base + j, base + k));
    f(0, 1, 2); if (P.length === 4) f(0, 2, 3);
  }
  done() { this.dye(1); const g = this.build(); g.setAttribute('aTint', new THREE.Float32BufferAttribute(this.tint, 1)); return g; }
}
const stem = (m, x, z, h, r = 0.014, lean = 0) => m.add(STEM, { p: [x + lean / 2, h / 2, z], r: [0, 0, -lean / h], s: [r, h, r], color: GREEN, tone: (a, b) => 0.75 + 0.35 * (b / h) });
/** Hoja en forma de lanza que nace en el suelo. */
const blade = (m, x, z, a, len, h, w = 0.028) => {
  const c = Math.cos(a), s = Math.sin(a), M = [x + c * len * 0.5, h * 0.72, z + s * len * 0.5], T = [x + c * len, h, z + s * len];
  m.quad([[x, 0.005, z], [M[0] - s * w, M[1], M[2] + c * w], T, [M[0] + s * w, M[1], M[2] - c * w]], LEAF, [0.75, 0.95, 1.12, 0.95], [0, 1, 0]);
};

/** Flores: pie en el suelo (y 0), unos 0.36 de alto. Los pétalos salen en blanco para teñirse. */
const FLOWERS = {
  tulip(m, x, z, h, a) {
    stem(m, x, z, h, 0.015); blade(m, x, z, a, 0.13, h * 0.62, 0.032); blade(m, x, z, a + 2.6, 0.11, h * 0.5, 0.028); m.dye(0);
    const y = h, R = 0.062, H = 0.115;
    for (let i = 0; i < 6; i++) { // seis pétalos que forman la copa: tres por fuera, tres asomando
      const b = a + (i / 6) * PI * 2, q = i % 2 ? 1.02 : 0.9, w = 0.62, top = H * (i % 2 ? 1 : 1.08), P = (d, r, yy) => [x + Math.cos(b + d) * r, y + yy, z + Math.sin(b + d) * r];
      m.quad([[x, y - 0.008, z], P(-w, R * q, H * 0.45), P(0, R * 0.78 * q, top), P(w, R * q, H * 0.45)], '#ffffff', [0.84, 0.95, 1.12, 0.95].map((t) => t * (i % 2 ? 1 : 0.95)), [Math.cos(b) * 0.45, 1, Math.sin(b) * 0.45]);
    }
    m.dye(1);
  },
  daisy(m, x, z, h, a) {
    stem(m, x, z, h, 0.012); blade(m, x, z, a + 1, 0.1, h * 0.35); blade(m, x, z, a + 3.6, 0.09, h * 0.3); m.dye(0);
    const N = 9, R = 0.088;
    for (let i = 0; i < N; i++) {
      const b = a + (i / N) * PI * 2, d = 0.27, P = (e, r, y) => [x + Math.cos(b + e) * r, h + y, z + Math.sin(b + e) * r];
      m.quad([[x, h, z], P(-d, R * 0.72, 0.014), P(0, R * (i % 2 ? 1 : 0.92), 0.002), P(d, R * 0.72, 0.014)], '#ffffff', [0.8, 0.98, 1.05, 0.98], [Math.cos(b) * 0.25, 1, Math.sin(b) * 0.25]);
    }
    m.dye(1); m.add(BALL, { p: [x, h + 0.014, z], s: [0.032, 0.022, 0.032], color: '#f6c232' }); m.dye(0);
  },
  lavender(m, x, z, h, a) {
    for (let k = 0; k < 3; k++) {
      const b = a + k * 2.1, ox = Math.cos(b) * 0.035, oz = Math.sin(b) * 0.035, H = h * (1.05 - k * 0.14);
      stem(m, x + ox, z + oz, H, 0.008, ox * 0.8); m.dye(0);
      for (let i = 0; i < 3; i++) { const t = i / 2, r = lerp(0.032, 0.016, t); m.add(BUD, { p: [x + ox * 1.8, H * 0.62 + t * H * 0.5, z + oz], r: [0, i * 1.1, 0], s: [r, r * 1.7, r], color: '#ffffff', tone: 0.82 + t * 0.3 }); }
      m.dye(1);
    }
    blade(m, x, z, a, 0.1, h * 0.4, 0.014); blade(m, x, z, a + 3, 0.1, h * 0.36, 0.014); m.dye(0);
  },
  poppy(m, x, z, h, a) {
    stem(m, x, z, h, 0.011, 0.02); blade(m, x, z, a + 2, 0.1, h * 0.4); m.dye(0);
    const cx = x + 0.02, R = 0.085;
    for (let i = 0; i < 4; i++) {
      const b = a + (i / 4) * PI * 2, d = 0.72, P = (e, r, y) => [cx + Math.cos(b + e) * r, h + y, z + Math.sin(b + e) * r], T = P(0, R * 0.95, 0.034);
      m.quad([[cx, h - 0.004, z], P(-d, R * 0.82, 0.042 + (i % 2) * 0.008), T, P(d, R * 0.82, 0.042 + (i % 2) * 0.008)], '#ffffff', [0.62, 0.98, 1.1, 0.98], [Math.cos(b) * -0.2, 1, Math.sin(b) * -0.2]);
    }
    m.dye(1); m.add(BALL, { p: [cx, h + 0.016, z], s: [0.02, 0.022, 0.02], color: '#5a4a3a' }); m.dye(0);
  },
};
export const FLOWER_KINDS = Object.keys(FLOWERS);
/** Colores naturales de cada especie (tiñen los pétalos). */
export const FLOWER_COLORS = {
  tulip: ['#f2607e', '#ffc84a', '#f79ac0', '#fff4ea', '#e8553f'], daisy: ['#ffffff', '#fff6da', '#ffd9e6', '#ffffff', '#fff1a8'],
  lavender: ['#a98be8', '#c2a2f2', '#8f86e0', '#b592ea', '#d0b4f6'], poppy: ['#f0563f', '#ff8f6a', '#f2607e', '#ffb03a', '#f4a0b8'],
};
/** Zonas de cada especie: manchas de campo suaves y deterministas (la misma flor crece junta, como en un prado). */
export function flowerKind(x, z) {
  const n = Math.sin(x * 0.12 + 1.3) + Math.sin(z * 0.135 - 0.7) + Math.sin((x + z) * 0.075 + 2.1) + Math.sin((x - z) * 0.095);
  return FLOWER_KINDS[((Math.floor((n + 4) * 1.35)) % 4 + 4) % 4];
}

const make = {
  /** Mata de 3 flores (nodo que se recoge). */
  clump: (kind) => { const m = new Plant(); for (let k = 0; k < 3; k++) { const a = k * 2.1 + 0.4; FLOWERS[kind](m, Math.cos(a) * 0.2, Math.sin(a) * 0.2, [0.34, 0.27, 0.3][k], a * 1.7); } return m.done(); },
  /** Una flor suelta. */
  single: (kind) => { const m = new Plant(); FLOWERS[kind](m, 0, 0, 0.27, 0.6); return m.done(); },
  /** Copa de hojas: bola con hojas en escama que asoman por el contorno. Radio 1. */
  leafy: (n = 46, size = 0.34, detail = 1) => {
    const m = new Plant();
    m.add(new THREE.IcosahedronGeometry(0.93, detail), { color: '#ffffff', tone: (x, y) => 0.8 + y * 0.12 });
    for (let i = 0; i < n; i++) {
      const y = 1 - (1.7 * (i + 0.5)) / n, a = i * 2.39996, q = Math.sqrt(Math.max(0, 1 - y * y)), k = hash2(i * 7, n);
      const N = new THREE.Vector3(Math.cos(a) * q, y, Math.sin(a) * q), T = new THREE.Vector3(0, 1, 0).addScaledVector(N, -y).normalize(), B = new THREE.Vector3().crossVectors(N, T);
      if (T.lengthSq() < 0.1) T.set(1, 0, 0);
      const s = size * (0.8 + k * 0.45), tw = (k - 0.5) * 1.3, D = T.clone().multiplyScalar(-Math.cos(tw)).addScaledVector(B, Math.sin(tw)), W = new THREE.Vector3().crossVectors(D, N);
      const at = (d, w, o) => N.clone().multiplyScalar(0.9 + o).addScaledVector(D, d).addScaledVector(W, w).toArray();
      const t = 0.92 + y * 0.12 + k * 0.16; // la hoja cuelga: nace pegada y la punta se separa
      m.quad([at(-s * 0.35, 0, -0.1), at(s * 0.22, s * 0.42, 0.035), at(s * 0.78, 0, 0.07), at(s * 0.22, -s * 0.42, 0.035)], '#ffffff', [t * 0.86, t, t * 1.14, t]);
    }
    return m.done();
  },
  /** Roca de cantos partidos con dos piedras al pie y musgo encima (el musgo no se tiñe). Radio aprox. 1, base en y 0. */
  rock: () => {
    const m = new Plant();
    const stone = (cx, cz, R, H, seed, detail = 0) => {
      const g = new THREE.IcosahedronGeometry(1, detail), P = g.attributes.position, v = new THREE.Vector3(), moss = [];
      for (let i = 0; i < P.count; i++) { // desplaza por posición (vértices repetidos se mueven igual) y aplana en facetas
        v.fromBufferAttribute(P, i); const k = hash2(Math.round(v.x * 9) + seed * 5, Math.round(v.y * 9) * 7 + Math.round(v.z * 9) * 13);
        const f = 0.84 + k * 0.3; P.setXYZ(i, v.x * f * R, Math.max(-0.05, (v.y * f * 0.86 + 0.42)) * H, v.z * f * R * 0.88);
      }
      g.computeVertexNormals(); const N = g.attributes.normal;
      for (let i = 0; i < P.count; i += 3) { const up = N.getY(i), y = (P.getY(i) + P.getY(i + 1) + P.getY(i + 2)) / 3; if (up > 0.62 && hash2(i + seed, 3) > 0.28 && y > H * 0.6) moss.push(i); }
      m.add(g, { p: [cx, 0, cz], color: '#ffffff', tone: (x, y) => 0.78 + 0.3 * Math.min(1, y / H) }); m.dye(1);
      for (const i of moss) { const A = [0, 1, 2].map((j) => [P.getX(i + j) * 1.02 + cx, P.getY(i + j) + 0.018, P.getZ(i + j) * 1.02 + cz]); m.quad(A, '#8a9c5c', [0.92, 1.06, 1]); }
      m.dye(0);
    };
    stone(0, 0, 0.82, 0.86, 1, 1); stone(0.78, 0.34, 0.36, 0.38, 2); stone(-0.62, 0.56, 0.27, 0.28, 3);
    for (let i = 0; i < 5; i++) blade(m, -0.3 + i * 0.22, 0.78 - Math.abs(i - 2) * 0.08, 1.2 + i * 0.25, 0.16, 0.34 + (i % 2) * 0.1, 0.05);
    m.dye(0);
    return m.done();
  },
  /** Canto rodado. */
  pebble: () => { const m = new Plant(), g = new THREE.IcosahedronGeometry(1, 0); m.add(g, { p: [0, 0.35, 0], s: [1, 0.72, 0.86], color: '#ffffff', tone: (x, y) => 0.8 + y * 0.22 }); return m.done(); },
  /** Junco: manojo de hojas largas y dos espadañas. Alto 1. */
  reed: () => {
    const m = new Plant();
    for (let i = 0; i < 6; i++) { const a = i * 1.05, h = 0.62 + hash2(i, 3) * 0.38, l = 0.1 + hash2(i, 7) * 0.16, c = Math.cos(a), s = Math.sin(a), w = 0.022; m.quad([[c * 0.03 - s * w, 0, s * 0.03 + c * w], [c * 0.03 + s * w, 0, s * 0.03 - c * w], [c * l * 0.5 + s * w, h * 0.7, s * l * 0.5 - c * w], [c * l * 0.5 - s * w, h * 0.7, s * l * 0.5 + c * w]], '#ffffff', [0.7, 0.7, 1, 1], [c, 0.6, s]); m.quad([[c * l * 0.5 - s * w, h * 0.7, s * l * 0.5 + c * w], [c * l * 0.5 + s * w, h * 0.7, s * l * 0.5 - c * w], [c * l, h * 0.94, s * l]], '#ffffff', 1.12, [c, 0.6, s]); }
    for (const [x, z, h] of [[0.04, 0.02, 1], [-0.05, -0.03, 0.82]]) { m.add(STEM, { p: [x, h / 2, z], s: [0.01, h, 0.01], color: '#ffffff' }); m.dye(1); m.add(new THREE.CylinderGeometry(1, 1, 1, 6), { p: [x, h * 0.88, z], s: [0.026, 0.17, 0.026], color: '#7a4e30' }); m.dye(0); }
    return m.done();
  },
  /** Hoja de nenúfar con su muesca y nervios. Radio 1. */
  lily: () => { const m = new Plant(), n = 14; for (let i = 0; i < n; i++) { const a = 0.22 + (i / n) * (PI * 2 - 0.44), b = 0.22 + ((i + 1) / n) * (PI * 2 - 0.44), P = (t) => [Math.cos(t), 0.6 + 0.5 * Math.abs(Math.sin(t * 3)), Math.sin(t)]; m.quad([[0.06, 0, 0], P(a), P(b)], '#ffffff', i % 2 ? 1.06 : 0.92, [0, 1, 0]); } return m.done(); },
  /** Flor de loto. Radio 1. */
  lotus: () => {
    const m = new Plant();
    for (const [n, r, y, t] of [[7, 1, 0.55, 0.92], [5, 0.62, 0.95, 1.08]]) for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2 + r, c = Math.cos(a), s = Math.sin(a), w = r * 0.36; m.quad([[0, 0.05, 0], [c * r * 0.6 - s * w, y * 0.6, s * r * 0.6 + c * w], [c * r, y * 1.1, s * r], [c * r * 0.6 + s * w, y * 0.6, s * r * 0.6 - c * w]], '#ffffff', [0.75 * t, t, 1.12 * t, t], [c * 0.4, 1, s * 0.4]); }
    m.dye(1); m.add(BALL, { p: [0, 0.4, 0], s: [0.24, 0.22, 0.24], color: '#f6c232' }); m.dye(0); return m.done();
  },
  /** Arcilla: montículo de terrones con grietas. */
  clay: () => {
    const m = new Plant();
    for (const [x, z, r, h, k] of [[0, 0, 0.62, 0.62, 1], [0.5, 0.26, 0.36, 0.36, 2], [-0.46, 0.32, 0.4, 0.42, 3], [0.1, -0.5, 0.38, 0.4, 4], [0.05, 0.6, 0.26, 0.24, 5]]) m.add(new THREE.DodecahedronGeometry(1, 0), { p: [x, h * 0.42, z], r: [k, k * 1.7, k * 0.6], s: [r, h * 0.72, r], color: '#ffffff', tone: (a, y) => (0.76 + 0.34 * Math.min(1, y / 0.7)) * (k % 2 ? 1.04 : 0.93) });
    return m.done();
  },
  /** Cristal: racimo de prismas apuntados. */
  crystal: () => {
    const m = new Plant();
    for (const [x, z, r, h, rx, rz] of [[0, 0, 0.3, 1.5, 0, 0], [0.32, 0.12, 0.2, 0.95, 0.1, -0.42], [-0.3, 0.16, 0.22, 1.05, 0.1, 0.4], [0.05, 0.34, 0.17, 0.75, 0.5, 0], [-0.05, -0.3, 0.18, 0.85, -0.4, 0.1]]) {
      const g = new THREE.CylinderGeometry(1, 0.82, 1, 6), t = new THREE.ConeGeometry(1, 1, 6), E = new THREE.Euler(rx, 0, rz), up = new THREE.Vector3(0, 1, 0).applyEuler(E);
      const c = up.clone().multiplyScalar(h * 0.36), e = up.clone().multiplyScalar(h * 0.86);
      m.add(g, { p: [x + c.x, c.y, z + c.z], r: [rx, 0, rz], s: [r, h * 0.72, r], color: '#ffffff', tone: (a, y) => 0.75 + 0.3 * (y / 1.5) }); m.add(t, { p: [x + e.x, e.y, z + e.z], r: [rx, 0, rz], s: [r, h * 0.28, r], color: '#ffffff', tone: 1.15 });
    }
    m.dye(1);
    for (const [x, z, s] of [[0.42, 0.42, 0.2], [-0.42, 0.4, 0.17], [0.3, -0.36, 0.18]]) m.add(new THREE.DodecahedronGeometry(1, 0), { p: [x, s * 0.3, z], s: [s, s * 0.7, s], color: '#8d8a96' });
    m.dye(0);
    return m.done();
  },
  /** Algodón: mata con tallos, hojas y copos partidos. */
  cotton: () => {
    const m = new Plant();
    for (let i = 0; i < 5; i++) {
      const a = i * 1.256 + 0.3, r = i === 4 ? 0.04 : 0.3, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.62 + hash2(i, 5) * 0.34 + (i === 4 ? 0.2 : 0);
      m.add(STEM, { p: [x * 0.7, h / 2, z * 0.7], r: [z * 0.5, 0, -x * 0.5], s: [0.03, h, 0.03], color: '#8a6a45' });
      blade(m, x * 0.6, z * 0.6, a + 0.5, 0.34, h * 0.55, 0.1); blade(m, x * 0.6, z * 0.6, a - 0.7, 0.3, h * 0.4, 0.09); m.dye(0);
      for (let k = 0; k < 3; k++) { const b = a + k * 2.1; m.add(BALL, { p: [x + Math.cos(b) * 0.075, h + 0.03 + k * 0.012, z + Math.sin(b) * 0.075], s: [0.115, 0.105, 0.115], r: [k, b, 0], color: '#ffffff', tone: 0.94 + k * 0.05 }); }
      m.dye(1);
      for (let k = 0; k < 3; k++) { const b = a + k * 2.1 + 1; m.tri([x, h - 0.09, z], [x + Math.cos(b + 0.5) * 0.15, h, z + Math.sin(b + 0.5) * 0.15], [x + Math.cos(b - 0.5) * 0.15, h, z + Math.sin(b - 0.5) * 0.15], '#9a7a4a'); }
      m.dye(0);
    }
    return m.done();
  },
};
const cache = new Map();
export function plant(kind, ...a) { const k = [kind, ...a].join('|'); if (!cache.has(k)) cache.set(k, make[kind](...a)); return cache.get(k); }

/** El color de la instancia solo tiñe los vértices con aTint 1 (encadena con viento y nieve). */
export function tintMaterial(mat) {
  mat.vertexColors = true;
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey;
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    sh.vertexShader = 'attribute float aTint;\nvarying float vTint;\n' + sh.vertexShader.replace('#include <color_vertex>', `#include <color_vertex>
  vTint = aTint;
#if defined(USE_INSTANCING_COLOR) && defined(USE_COLOR)
  vColor.xyz = color * mix(vec3(1.0), instanceColor.xyz, aTint);
#endif`);
    // lo que no se tiñe tampoco brilla (piedras al pie del cristal)
    sh.fragmentShader = 'varying float vTint;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance *= vTint;');
    // láminas de dos caras: la cara de atrás conserva la luz de la de delante (si no, los pétalos claros salen grises)
    if (mat.side === THREE.DoubleSide && !mat.flatShading) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal *= faceDirection;');
  };
  mat.customProgramCacheKey = () => key.call(mat) + '|tint' + (mat.side === THREE.DoubleSide && !mat.flatShading ? '2' : '');
  return mat;
}
