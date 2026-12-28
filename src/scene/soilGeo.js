// Cómo se ve la tierra según su nivel (game/soil.js): cansada, placas pálidas con grietas; rica, oscura con paja y hojitas. La buena no lleva nada.
// Colores por vértice, sin texturas: `TILE_GEO[nivel]` se instancia sobre la casilla (Land.jsx); `MOUND_GEO[nivel][estado]` es el montículo de cada mata (Crops.jsx).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../game/rng';

const col = new THREE.Color();
/** Malla de triángulos sueltos: `add(puntos, color, tono)` añade un polígono convexo en abanico, siempre mirando hacia arriba. */
function sheet() {
  const P = [], C = [];
  return {
    add(pts, color, k = 1) {
      col.set(color);
      for (let i = 1; i < pts.length - 1; i++) {
        const [a, b, c] = [pts[0], pts[i], pts[i + 1]], up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 0;
        for (const p of up ? [a, b, c] : [a, c, b]) { P.push(...p); C.push(col.r * k, col.g * k, col.b * k); }
      }
    },
    geo() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
      g.computeVertexNormals(); return g;
    },
  };
}
const paint = (g, color) => { col.set(color); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([col.r, col.g, col.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
const poly = (n, r, y, a0 = 0) => Array.from({ length: n }, (_, i) => { const a = a0 + (i / n) * Math.PI * 2; return [Math.sin(a) * r, y, Math.cos(a) * r]; });
const square = (h, y) => [[-h, y, -h], [h, y, -h], [h, y, h], [-h, y, h]];

/** Placas de barro seco: celdas de Voronói de `side`×`side` puntos movidos, recortadas al contorno y encogidas para que asome la grieta. */
function plates(s, edge, side, half, gap, y, color, seed) {
  const r = mulberry32(seed), step = (half * 2) / side, pts = [];
  for (let i = 0; i < side; i++) for (let j = 0; j < side; j++) pts.push([-half + (i + 0.5 + (r() - 0.5) * 0.75) * step, -half + (j + 0.5 + (r() - 0.5) * 0.75) * step]);
  for (const p of pts) {
    let cell = edge.map((q) => [q[0], q[2]]);
    for (const o of pts) {
      if (o === p) continue;
      const nx = o[0] - p[0], nz = o[1] - p[1], d = (o[0] ** 2 + o[1] ** 2 - p[0] ** 2 - p[1] ** 2) / 2 - (gap / 2) * Math.hypot(nx, nz), f = (q) => q[0] * nx + q[1] * nz - d, out = [];
      cell.forEach((a, i) => { const b = cell[(i + 1) % cell.length], fa = f(a), fb = f(b); if (fa <= 0) out.push(a); if (fa * fb < 0) { const t = fa / (fa - fb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } });
      cell = out;
    }
    if (cell.length < 3) continue;
    const tilt = [(r() - 0.5) * 0.12, (r() - 0.5) * 0.12], cx = p[0], cz = p[1];
    s.add(cell.map(([x, z]) => [x, y + (x - cx) * tilt[0] + (z - cz) * tilt[1], z]), color, 0.92 + r() * 0.16);
  }
}
/** Briznas de paja y hojitas tumbadas sobre la tierra. */
function litter(s, n, half, y, seed) {
  const r = mulberry32(seed);
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI, x = (r() * 2 - 1) * half, z = (r() * 2 - 1) * half, leaf = i % 3 === 2, l = leaf ? 0.075 : 0.08 + r() * 0.05, w = leaf ? 0.042 : 0.011, c = Math.cos(a), q = Math.sin(a), h = y + r() * 0.012;
    const at = (u, v, dy = 0) => [x + c * u - q * v, h + dy, z + q * u + c * v];
    if (leaf) { const g = ['#7fae4e', '#c98a3a', '#94b85a'][(i / 3 | 0) % 3]; s.add([at(-l, 0), at(0, w, 0.02), at(l, 0)], g); s.add([at(-l, 0), at(0, -w, 0.02), at(l, 0)], g, 0.8); }
    else s.add([at(-l, -w), at(l, -w, 0.012), at(l, w, 0.012), at(-l, w)], i % 2 ? '#e3c274' : '#cfa552');
  }
}

const CRACK = '#6a4932';
const tired = sheet(); tired.add(square(0.49, 0.056), CRACK); plates(tired, square(0.49, 0), 3, 0.49, 0.036, 0.085, '#ab8868', 11);
const rich = sheet(); rich.add(square(0.495, 0.056), '#301c11'); litter(rich, 8, 0.4, 0.125, 5);
export const TILE_GEO = { 0: tired.geo(), 2: rich.geo() };

// ---------- Montículo ----------
export const MOUND = mergeGeometries([
  new THREE.CylinderGeometry(0.4, 0.44, 0.08, 8).toNonIndexed().translate(0, 0.03, 0),
  ...[-0.2, 0, 0.2].map((x) => new THREE.BoxGeometry(0.07, 0.05, 0.62).toNonIndexed().translate(x, 0.07, 0)),
]);
function dryMound(color) {
  const s = sheet(); s.add(poly(8, 0.4, 0.072), CRACK, 0.85); plates(s, poly(8, 0.395, 0), 3, 0.38, 0.034, 0.09, color, 23);
  return mergeGeometries([paint(new THREE.CylinderGeometry(0.4, 0.44, 0.08, 8).toNonIndexed().translate(0, 0.03, 0), color), s.geo()]);
}
function richMound(color) {
  const s = sheet(); litter(s, 5, 0.3, 0.11, 31);
  return mergeGeometries([paint(MOUND.clone(), color), s.geo()]);
}
/** Por nivel y estado: seca (sin regar), regada o ya cosechada. */
export const MOUND_GEO = {
  0: { dry: dryMound('#bd9a77'), wet: dryMound('#8c6a4c'), done: dryMound('#b18e6c') },
  2: { dry: richMound('#4c2f1d'), wet: richMound('#2f1b10'), done: richMound('#402618') },
};
