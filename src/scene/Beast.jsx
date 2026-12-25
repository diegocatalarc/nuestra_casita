// Animal con huesos (Blender): clona el modelo de su especie, funde unas animaciones con otras y gira la cabeza hacia quien mira.
// Dos mallas (cuerpo y contorno) por animal, en vez de las 15–40 piezas sueltas de antes.
import { useEffect, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { loadRig } from '../game/rigs';
import { me } from '../game/runtime';
import { P, geo, skinOutline, toonSkin } from './toon';

const FADE = 0.32, FAR = 26, WP = new THREE.Vector3(), Q = new THREE.Quaternion(), QP = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
/** Grosor del contorno: fino en los pequeños y en la lana, para que el trazo no se coma el dibujo. */
const LINE = { sheep: 0.035, chicken: 0.035, rabbit: 0.035, cow: 0.052, cat: 0.052, dog: 0.052, quokka: 0.052 };
const TINT = { chicken: '#fffaf0', rabbit: '#efe4d4', cat: '#eba65f', dog: '#c08a58', sheep: '#fdf7ec', cow: '#fdf6ec', donkey: '#a29890', horse: '#9a6440', kangaroo: '#c98f5e', koala: '#a9aebb', quokka: '#b5835a', wombat: '#9d7c62' };

function make({ scene, clips }, out) {
  const root = clone(scene), skins = [];
  root.traverse((o) => { if (o.isSkinnedMesh) skins.push(o); });
  for (const m of skins) {
    m.geometry.boundingSphere || m.geometry.computeBoundingSphere();
    // esfera fija y holgada: sin ella three recorre todos los vértices para calcularla en cada copia
    m.boundingSphere = m.geometry.boundingSphere.clone(); m.boundingSphere.radius *= 1.35;
    m.material = toonSkin(); m.castShadow = true; m.raycast = () => null;
    if (out > 0) { const o = new THREE.SkinnedMesh(m.geometry, skinOutline(out)); o.bind(m.skeleton, m.bindMatrix); o.boundingSphere = m.boundingSphere; o.raycast = () => null; m.parent.add(o); }
  }
  const mixer = new THREE.AnimationMixer(root), acts = {};
  for (const [n, c] of Object.entries(clips)) acts[n] = mixer.clipAction(c);
  return { root, mixer, acts, now: null, head: root.getObjectByName('head'), yaw: 0, acc: 0, skeletons: skins.map((m) => m.skeleton) };
}

/** getState() → {clip, speed?, phase? (0–1: fija el instante del ciclo), look? (giro de cabeza en radianes)}. `seed` desfasa el arranque. */
export default function Beast({ kind, getState, seed = 0, out = LINE[kind] || 0.07 }) {
  const [rig, setRig] = useState(null), rr = useRef(null);
  useEffect(() => {
    let on = true, it = null;
    loadRig(kind).then((r) => { if (!on || !r) return; it = make(r, out); rr.current = it; setRig(it); });
    return () => { on = false; rr.current = null; if (it) { it.mixer.stopAllAction(); it.mixer.uncacheRoot(it.root); it.skeletons.forEach((k) => k.dispose()); } };
  }, [kind, out]);
  useFrame((_, dt) => {
    const r = rr.current; if (!r) return;
    const s = getState(), a = r.acts[s.clip] || r.acts.idle;
    r.acc += Math.min(dt, 0.1);
    if (r.now === a) { // lejos no se ve: se anima a saltos o nada
      WP.setFromMatrixPosition(r.root.matrixWorld); const d = Math.hypot(WP.x - me.x, WP.z - me.z);
      if (d > FAR * 1.6 || (d > FAR && r.acc < 0.09)) return;
    }
    if (r.now !== a) {
      a.reset(); a.time = s.phase != null || s.clip === 'happy' ? 0 : (seed * 1.37) % a.getClip().duration; a.play();
      if (r.now) a.crossFadeFrom(r.now, FADE, false); r.now = a;
    }
    a.timeScale = s.phase != null ? 0 : s.speed || 1;
    if (s.phase != null) a.time = s.phase * a.getClip().duration;
    r.mixer.update(r.acc);
    r.yaw += ((s.look || 0) - r.yaw) * Math.min(1, r.acc * 5); r.acc = 0;
    if (r.head && Math.abs(r.yaw) > 0.01) { // gira en el eje vertical del animal, sea cual sea la orientación del hueso
      QP.identity(); for (let o = r.head.parent; o && o !== r.root; o = o.parent) QP.premultiply(o.quaternion);
      Q.setFromAxisAngle(UP, r.yaw).multiply(QP); r.head.quaternion.premultiply(Q.premultiply(QP.invert()));
    }
  });
  if (rig) return <primitive object={rig.root} />;
  const c = TINT[kind] || '#c9a27a'; // mientras carga (o si falla): una bolita de su color
  return <P g={geo('Sphere', 0.18, 12, 8)} color={c} p={[0, 0.2, 0]} s={[1, 0.95, 1.3]} />;
}
