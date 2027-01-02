// Cuerpo con huesos (tools/blender/persona.py): tiñe y funde las prendas elegidas en UNA malla por conjunto.
import * as THREE from 'three';
import { loadRig } from '../game/rigs';
import { TORSO } from './bodyGeo';
import { BODY } from './personPose';

const GAIN = 1.25, REG = 10, CREAM = '#fbf6ee', H = BODY.hip, SH = BODY.shoulder;
const lum = (c) => new THREE.Color(c).getHSL({}, THREE.SRGBColorSpace).l;
let parts = null, base = null, wait = null, bones = null;

/** Pide el fichero una vez; se puede reintentar si falló. */
export const loadPerson = () => (wait ||= loadRig('persona').then((r) => { if (!r) { wait = null; return false; } setPerson(r.scene); return true; }));
export const personReady = () => !!parts;
/** Prepara las piezas a partir de la escena del GLB (los tests la pasan directamente). */
export function setPerson(scene) {
  const p = {}; let sk = null;
  scene.traverse((o) => { if (o.isSkinnedMesh) { p[o.name] = o.geometry; sk = o; } });
  bones = sk.skeleton.bones.map((b) => b.name); base = sk.skeleton; parts = p;
}
/** Esqueleto propio para un personaje: { root, bone: {nombre: Bone}, skeleton }. */
export function newSkeleton() {
  const map = new Map(), copy = base.bones.map((b) => { const c = new THREE.Bone(); c.name = b.name; c.position.copy(b.position); map.set(b, c); return c; });
  base.bones.forEach((b) => { const p = map.get(b.parent); if (p) p.add(map.get(b)); });
  return { root: copy[0], bone: Object.fromEntries(copy.map((c) => [c.name, c])), skeleton: new THREE.Skeleton(copy, base.boneInverses.map((m) => m.clone())) };
}

/** Qué piezas lleva cada combinación de ropa. */
export function outfit(ts, bs) {
  const l = ['cuello', 'manos', 'zapatos', 'top' + ts];
  if (ts === 0 || ts === 1) l.push('brazos');
  if (ts === 1) l.push('piernas', 'calzon', 'faldaL'); else if (bs === 1) l.push('piernas', 'calzon', 'faldaS'); else if (bs === 2) l.push('piernas', 'bot2'); else l.push('bot0');
  return l;
}

// --- Objetos de los vecinos (kitGeo.js), pensados para el torso antiguo: se ajustan al nuevo y se cuelgan de los huesos
const oldR = (prof, y) => { for (let i = 2; i < prof.length; i++) if (y <= prof[i][0]) { const a = prof[i - 1], b = prof[i]; return a[1] + (b[1] - a[1]) * ((y - a[0]) / (b[0] - a[0] || 1)); } return 0.09; };
const bands = new Map();
/** Radio del torso nuevo a cada altura, medido en la prenda. */
function newR(ts, y) {
  if (!bands.has(ts)) {
    const g = parts['top' + ts], p = g.attributes.position, j = g.attributes.skinIndex, a = new Float32Array(24);
    for (let i = 0; i < p.count; i++) { if (/^(arm|fore|hand)/.test(bones[j.getX(i)]) || Math.abs(p.getX(i)) > 0.18) continue; const k = Math.floor((p.getY(i) - H) / 0.016); if (k >= 0 && k < 24) a[k] = Math.max(a[k], Math.hypot(p.getX(i), p.getZ(i) / 0.86)); }
    for (let k = 1; k < 24; k++) if (!a[k]) a[k] = a[k - 1];
    bands.set(ts, a);
  }
  const f = Math.min(22.99, Math.max(0, (y - H) / 0.016)), k = Math.floor(f), a = bands.get(ts);
  return Math.min(0.185, 0.006 + a[k] + (a[k + 1] - a[k]) * (f - k));
}
const ix = (n) => bones.indexOf(n), st = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
const VV = new THREE.Vector3(), handM = (q) => base.boneInverses[ix('hand' + q)].clone().invert();
/** Coloca un vértice de un objeto antiguo: devuelve [x, y, z, [[hueso, peso]…]]. */
function refit(kind, ts, prof, x, y, z, wide) {
  if (kind === 'armL' || kind === 'armR') { // a la mano: se pasa al sitio del hueso en el modelo (brazos abiertos)
    const q = kind === 'armR' ? 'L' : 'R', k = 0.88; VV.set(x * k, (y + 0.268) * k - 0.045, z * k + 0.006).applyMatrix4(handM(q)); return [VV.x, VV.y, VV.z, [['hand' + q, 1]]]; }
  const r = Math.hypot(x, z / 0.86) || 1e-6;
  if (kind === 'skirt') {
    const v = Math.min(1, Math.max(0, (0.03 - y) / 0.22)), k = wide ? 0.74 + v * 0.22 : 0.62, w = v ** 1.3 * 0.62, l = Math.min(1, Math.max(0, 0.5 + (x * k) / 0.16));
    return [x * k, H + 0.075 + (y - 0.03) * 1.25, z * k, [['skirt', 1 - w], ['legL', w * l], ['legR', w * (1 - l)]]];
  }
  const Y = H + y * 0.93, off = r - oldR(prof, Math.max(-0.02, y)), k = (newR(ts, Y) + off * 0.9) / r, up = st(H + 0.13, H + 0.2, Y), mid = st(H + 0.05, H + 0.12, Y);
  return [x * k, Y, z * k, [['hips', 1 - mid], ['spine', mid * (1 - up)], ['chest', mid * up]].filter((q) => q[1] > 0.01)];
}

const cache = new Map(), MAX = 60;
/** o: {ts, bs, skin, top, bottom, shoe} · kit: objetos de un vecino (kitOf). */
export function personGeometry(o, kit, kitId) {
  const key = JSON.stringify([o, kitId || 0]);
  let g = cache.get(key);
  if (g) { cache.delete(key); cache.set(key, g); return g; }
  const list = outfit(o.ts, o.bs).map((n) => parts[n]), ks = kit ? ['body', 'skirt', 'armL', 'armR'].filter((k) => kit[k]) : [];
  const nv = list.reduce((s, q) => s + q.attributes.position.count, 0) + ks.reduce((s, k) => s + kit[k].attributes.position.count, 0), ni = list.reduce((s, q) => s + q.index.count, 0) + ks.reduce((s, k) => s + (kit[k].index?.count ?? kit[k].attributes.position.count), 0);
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  const tint = [null, o.skin, o.top, o.bottom, o.shoe, lum(o.shoe) > 0.72 ? '#d9b8a6' : CREAM, lum(o.top) > 0.8 ? '#8fb6cf' : CREAM].map((c) => (c ? new THREE.Color(c) : { r: 1, g: 1, b: 1 }));
  let v = 0, n = 0;
  for (const q of list) {
    const { position: P, normal: N, color: K, skinIndex: J, skinWeight: W } = q.attributes;
    for (let i = 0; i < P.count; i++) {
      const a = (v + i) * 3, b = (v + i) * 4, c = tint[Math.round(K.getW(i) * REG)] || tint[0];
      pos[a] = P.getX(i); pos[a + 1] = P.getY(i); pos[a + 2] = P.getZ(i); nor[a] = N.getX(i); nor[a + 1] = N.getY(i); nor[a + 2] = N.getZ(i);
      col[a] = K.getX(i) * GAIN * c.r; col[a + 1] = K.getY(i) * GAIN * c.g; col[a + 2] = K.getZ(i) * GAIN * c.b;
      for (let k = 0; k < 4; k++) { si[b + k] = J.getComponent(i, k); sw[b + k] = W.getComponent(i, k); }
    }
    for (let i = 0; i < q.index.count; i++) idx[n++] = q.index.getX(i) + v;
    v += P.count;
  }
  for (const k of ks) {
    const { position: P, normal: N, color: K } = kit[k].attributes, I = kit[k].index;
    for (let i = 0; i < P.count; i++) {
      const a = (v + i) * 3, b = (v + i) * 4, r = refit(k, o.ts, kit.prof || TORSO.slim, P.getX(i), P.getY(i), P.getZ(i), o.ts === 1 || o.bs === 1);
      VV.set(N.getX(i), N.getY(i), N.getZ(i)); if (k === 'armL' || k === 'armR') VV.transformDirection(handM(k === 'armR' ? 'L' : 'R'));
      pos[a] = r[0]; pos[a + 1] = r[1]; pos[a + 2] = r[2]; nor[a] = VV.x; nor[a + 1] = VV.y; nor[a + 2] = VV.z; col[a] = K.getX(i); col[a + 1] = K.getY(i); col[a + 2] = K.getZ(i);
      r[3].forEach(([m, w], j) => { si[b + j] = ix(m); sw[b + j] = w; });
    }
    const m = I ? I.count : P.count; for (let i = 0; i < m; i++) idx[n++] = (I ? I.getX(i) : i) + v;
    v += P.count;
  }
  g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.6, 0), 1.1); // fija y holgada: con huesos, calcularla en cada copia sale caro
  cache.set(key, g); if (cache.size > MAX) cache.delete(cache.keys().next().value); // la más antigua solo se suelta: puede seguir en pantalla
  return g;
}
export const cachedPeople = () => cache.size;
