import * as THREE from 'three';

/** Piezas y colores comunes de las formas modeladas (shapes.js, propShapes.js). */
export const C = { wood: '#8a5e3c', dark: '#6b4630', stone: '#bdb2a2', cream: '#fff4e6', leaf: '#6aa85a', dry: '#9a8a52' };
export const BOX = new THREE.BoxGeometry(1, 1, 1), OCTA = new THREE.OctahedronGeometry(1, 0), BALL = new THREE.IcosahedronGeometry(1, 0), ROUND = new THREE.IcosahedronGeometry(1, 1);
/** Hoja: tetraedro tumbado que de frente es un rombo. Cuatro caras (la mitad que un octaedro) y sigue cerrada por todos lados. */
export const LEAF = (() => {
  const V = [[0, 1, -0.6], [0, -1, -0.6], [1, 0, 0.6], [-1, 0, 0.6]], F = [[0, 3, 2], [1, 2, 3], [0, 2, 1], [0, 1, 3]], g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(F.flatMap((f) => f.flatMap((i) => V[i])), 3)); g.computeVertexNormals(); return g;
})();
/** Caras de una caja que se ven cuando va pegada a otra cosa por detrás (−z) y por debajo: ladrillos, lamas, piedras. Ocho triángulos en vez de doce. */
const only = (g, keep) => { const o = g.clone(), src = g.index ? [...g.index.array] : Array.from({ length: g.attributes.position.count }, (_, i) => i), out = []; for (let i = 0; i < src.length; i += 3) if (keep(g.attributes.normal, src[i])) out.push(src[i], src[i + 1], src[i + 2]); o.setIndex(out); return o; };
export const BRICK = only(BOX, (n, i) => n.getZ(i) > -0.5 && n.getY(i) > -0.5);
/** Media hoja (solo la cara de delante, +z): para las que van pegadas a una pared. */
export const HALF_LEAF = only(OCTA, (n, i) => n.getZ(i) > 0);
export const PI = Math.PI, lerp = (a, b, t) => a + (b - a) * t;
export const FLOWERS = ['#f48aa8', '#ffe27a', '#ffffff', '#c9a6f0'];
export const box = (m, p, s, color, o = {}) => m.add(BOX, { p, s, color, ...o });
/** Hoja: rombo aplastado orientado hacia fuera. */
export const leaf = (m, p, r, s, color, tone = 1) => m.add(LEAF, { p, r, s: [s, s * 1.25, s * 0.35], color, tone });
/** Florecita de cinco pétalos mirando hacia arriba. */
export function flower(m, p, r, color) {
  for (let i = 0; i < 5; i++) { const a = (i / 5) * PI * 2; m.add(LEAF, { p: [p[0] + Math.cos(a) * r * 0.62, p[1], p[2] + Math.sin(a) * r * 0.62], s: [r * 0.66, r * 0.34, r * 0.5], r: [0, -a, 0], color, tone: 0.95 }); }
  m.add(LEAF, { p: [p[0], p[1] + r * 0.16, p[2]], s: [r * 0.42, r * 0.34, r * 0.42], color: color === '#ffe27a' ? '#e8923a' : '#ffd23a' });
}
