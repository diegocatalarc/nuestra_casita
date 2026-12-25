import * as THREE from 'three';

/**
 * Taller de geometría para personajes y objetos orgánicos: junta varias piezas en UNA malla con color de vértice.
 * El color de vértice es un multiplicador (sombra en la raíz, brillo, puntas); el color de verdad lo pone el material,
 * así la misma geometría sirve para todos los tonos de pelo o de ropa. Con `color` se puede hornear un color propio.
 */
const v = (a) => new THREE.Vector3(a[0], a[1], a[2]);
const DEG = Math.PI / 180;
/** Dirección unitaria: az 0 = delante (+z), 90 = +x; el = grados sobre el horizonte. */
export const dir = (az, el) => new THREE.Vector3(Math.sin(az * DEG) * Math.cos(el * DEG), Math.sin(el * DEG), Math.cos(az * DEG) * Math.cos(el * DEG));
/** Punto sobre la cabeza a radio r. */
export const onHead = (az, el, r) => dir(az, el).multiplyScalar(r).toArray();
/** Punto en cilindro: ángulo, altura y radio. */
export const onCyl = (az, y, r) => [Math.sin(az * DEG) * r, y, Math.cos(az * DEG) * r];

export class Mesher {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.idx = []; }

  /** Añade una geometría de three ya hecha. tone: número o (x, y, z) => número (posición local final). color: tinte propio. */
  add(g, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], tone = 1, color = null } = {}) {
    const m = new THREE.Matrix4().compose(v(p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), v(s));
    const nm = new THREE.Matrix3().getNormalMatrix(m), base = this.pos.length / 3, P = g.attributes.position, N = g.attributes.normal, a = new THREE.Vector3(), n = new THREE.Vector3();
    const c = color ? new THREE.Color(color) : { r: 1, g: 1, b: 1 };
    for (let i = 0; i < P.count; i++) {
      a.fromBufferAttribute(P, i).applyMatrix4(m); n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
      const k = typeof tone === 'function' ? tone(a.x, a.y, a.z) : tone;
      this.pos.push(a.x, a.y, a.z); this.nor.push(n.x, n.y, n.z); this.col.push(c.r * k, c.g * k, c.b * k);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.idx.push(base + g.index.getX(i));
    else for (let i = 0; i < P.count; i++) this.idx.push(base + i);
    return this;
  }

  /**
   * Mechón: tubo aplanado que sigue una curva y acaba en punta.
   * pts: puntos de control · w: medio ancho · th: medio grosor · up: centro desde el que «mira hacia fuera» la cara ancha
   * prof(t): perfil del ancho · wave: ondulación lateral · tone(t): sombreado a lo largo
   */
  lock(pts, w, { th = w * 0.55, up = [0, 0, 0], n = 6, k = 5, prof = lockProfile, wave = 0, waves = 2, tone = lockTone, color = null } = {}) {
    const curve = new THREE.CatmullRomCurve3(pts.map(v), false, 'centripetal'), U = v(up), base = this.pos.length / 3, c = color ? new THREE.Color(color) : { r: 1, g: 1, b: 1 };
    const g = { pos: [], idx: [] };
    for (let i = 0; i <= n; i++) {
      const t = i / n, P = curve.getPoint(t), T = curve.getTangent(t).normalize();
      const O = P.clone().sub(U); O.addScaledVector(T, -O.dot(T)).normalize();
      const B = new THREE.Vector3().crossVectors(T, O).normalize();
      if (wave) P.addScaledVector(B, Math.sin(t * Math.PI * 2 * waves) * wave * t);
      const q = prof(t);
      for (let j = 0; j < k; j++) {
        const a = (j / k) * Math.PI * 2, x = Math.cos(a) * w * q, y = Math.sin(a) * th * q;
        g.pos.push(P.x + B.x * x + O.x * y, P.y + B.y * x + O.y * y, P.z + B.z * x + O.z * y);
        const f = tone(t) * (1 + 0.05 * Math.sin(a)); this.col.push(c.r * f, c.g * f, c.b * f);
      }
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) {
      const a = i * k + j, b = i * k + ((j + 1) % k), d = a + k, e = b + k;
      g.idx.push(a, d, b, b, d, e);
    }
    this.raw(g, base);
    return this;
  }

  /** Superficie de rejilla f(u, v) → [x, y, z]; cierra en u si wrap. */
  grid(nu, nv, f, { tone = null, wrap = true, color = null, flip = false } = {}) {
    const base = this.pos.length / 3, g = { pos: [], idx: [] }, cu = wrap ? nu : nu + 1, c = color ? new THREE.Color(color) : { r: 1, g: 1, b: 1 };
    for (let j = 0; j <= nv; j++) for (let i = 0; i < cu; i++) {
      const q = f(i / nu, j / nv), k = tone ? tone(i / nu, j / nv) : 1;
      g.pos.push(...q); this.col.push(c.r * k, c.g * k, c.b * k);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = j * cu + i, b = j * cu + ((i + 1) % cu), d = a + cu, e = b + cu;
      if (flip) g.idx.push(a, b, d, b, e, d); else g.idx.push(a, d, b, b, d, e);
    }
    this.raw(g, base);
    return this;
  }

  raw(g, base) {
    const t = new THREE.BufferGeometry();
    t.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3)); t.setIndex(g.idx); t.computeVertexNormals();
    this.pos.push(...g.pos); this.nor.push(...t.attributes.normal.array); for (const i of g.idx) this.idx.push(base + i);
    t.dispose();
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx); g.computeBoundingSphere();
    return g;
  }
}
/** Ancho de un mechón: nace algo estrecho, engorda y termina en punta. */
export const lockProfile = (t) => (t < 0.3 ? 0.72 + 0.28 * (t / 0.3) : Math.sqrt(Math.max(0, 1 - ((t - 0.3) / 0.7) ** 2.2)) * 0.97 + 0.03);
/** Tono: raíz en sombra, banda de brillo y punta algo más clara. */
export const lockTone = (t) => 0.86 + 0.32 * Math.exp(-(((t - 0.36) / 0.16) ** 2)) + 0.12 * t;
