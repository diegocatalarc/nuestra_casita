// Copia de un personaje para los minijuegos de Godot: su malla con huesos tal como va vestido (pelo, cara, sombrero…), en base64.
// La lee godot/persona.gd. Colores en lineal, guardados a 0,7 (como los modelos de tools/blender/minis.py).
import * as THREE from 'three';

const vec = (c) => new THREE.Vector3(c.r, c.g, c.b);
const HEAD = 0.7, live = new Map();
/** Avatar.jsx apunta aquí a los personajes en pantalla: id → { bone, skeleton, body, smile }. */
export const setPerson3D = (id, p) => (p ? live.set(id, p) : live.delete(id));

const b64 = (a) => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };

/** null si ese personaje no está en pantalla (el minijuego sigue sin él). */
export function exportPerson(id) {
  const p = live.get(id);
  if (!p?.body.geometry?.attributes.position) return null;
  p.smile?.();
  const bones = p.skeleton.bones, at = new Map(bones.map((b, i) => [b, i]));
  const pos = [], nor = [], col = [], bi = [], bw = [], idx = [], v = new THREE.Vector3(), nm = new THREE.Matrix3(), skinC = vec(new THREE.Color(p.skin));
  const add = (g, m, bone, tint, alpha) => {
    const base = pos.length / 3, { position: P, normal: N, color: K, skinIndex: J, skinWeight: W } = g.attributes; nm.getNormalMatrix(m);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z);
      const c = [0, 1, 2].map((k) => { const x = (K ? K.getComponent(i, k) : 1) * tint.getComponent(k); return (x * alpha + skinC.getComponent(k) * (1 - alpha)) * HEAD; }); col.push(...c, 0);
      if (bone < 0) for (let k = 0; k < 4; k++) { bi.push(J.getComponent(i, k)); bw.push(W.getComponent(i, k)); } else { bi.push(bone, 0, 0, 0); bw.push(1, 0, 0, 0); }
    }
    const n = g.index ? g.index.count : P.count, flip = m.determinant() < 0; // Godot dibuja las caras en el sentido contrario a three
    for (let i = 0; i < n; i += 3) { const q = [0, 1, 2].map((k) => base + (g.index ? g.index.getX(i + k) : i + k)); idx.push(q[0], ...(flip ? [q[1], q[2]] : [q[2], q[1]])); }
  };

  add(p.body.geometry, new THREE.Matrix4(), -1, new THREE.Vector3(1, 1, 1), 1);
  const walk = (o, m, bone) => {
    if (!o.visible) return;
    const q = at.has(o) ? at.get(o) : bone; let w = m;
    if (at.has(o)) w = p.skeleton.boneInverses[q].clone().invert(); else { o.updateMatrix(); w = m.clone().multiply(o.matrix); }
    if (o.isMesh && !o.isSkinnedMesh && o.material.side !== THREE.BackSide && o.material.visible) add(o.geometry, w, q, vec(o.material.color), o.material.transparent ? o.material.opacity : 1);
    o.children.forEach((c) => walk(c, w, q));
  };
  walk(bones[0], new THREE.Matrix4(), 0);
  return {
    bones: bones.map((b) => [b.name, at.has(b.parent) ? at.get(b.parent) : -1, b === bones[0] ? 0 : b.position.x, b === bones[0] ? p.hipY : b.position.y, b === bones[0] ? 0 : b.position.z]),
    ibm: b64(new Float32Array(p.skeleton.boneInverses.flatMap((m) => m.elements))),
    pos: b64(new Float32Array(pos)), nor: b64(new Float32Array(nor)), col: b64(new Float32Array(col)), bi: b64(new Int32Array(bi)), bw: b64(new Float32Array(bw)), idx: b64(new Int32Array(idx)),
  };
}
