import { useMemo, useRef, useState } from 'react';
import { createPortal, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { DECOR } from '../game/constants';
import { thumbQueue, useThumbs } from '../ui/thumbs';
import { DecorModel } from './Decor';
import { SNOW_U } from './snow';
import { VARIETIES } from '../game/varieties';
import { place, placeAll, usePlaces } from './placeGeo';

const PX = 160, WAIT = 180;
export const PIECE = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: THREE.DoubleSide });
const b1 = new THREE.Box3(), inv = new THREE.Matrix4(), m4 = new THREE.Matrix4();
/** Caja de lo que se ve dentro de `g`, en sus propias coordenadas. */
export function boxOf(g, out) {
  out.makeEmpty(); g.updateWorldMatrix(true, true); inv.copy(g.matrixWorld).invert();
  g.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes.position) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    out.union(b1.copy(o.geometry.boundingBox).applyMatrix4(m4.multiplyMatrices(inv, o.matrixWorld)));
  });
  return out;
}
/** Una variedad del huerto (`vr.<id>`), madura. Su fichero se pide aquí, solo cuando hace falta un retrato. */
function Variety({ id }) {
  const geo = usePlaces('semillas') && placeAll([`${id}3`, `${id}3.luz`], 'semillas');
  return geo ? <mesh geometry={geo} material={PIECE} /> : null;
}
const variety = (id) => (id.startsWith('vr.') && VARIETIES[id.slice(3)] ? id.slice(3) : null);
const hasModel = (id) => !!DECOR[id] || !!variety(id) || !!place('pz.' + id, 'mesa');
const ItemModel = ({ id }) => (DECOR[id] ? <DecorModel type={id} /> : variety(id) ? <Variety id={variety(id)} /> : <mesh geometry={place('pz.' + id, 'mesa')} material={PIECE} />);

/** Dibuja, de uno en uno, los retratos que pide la interfaz. Sin nada pendiente no hace nada. */
export default function ThumbBaker() {
  const { gl } = useThree();
  const ok = usePlaces('mesa');
  const [id, setId] = useState(null);
  const g = useRef(), box = useMemo(() => new THREE.Box3(), []), last = useRef({ n: 0, k: '', same: 0 });
  const S = useMemo(() => {
    const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60);
    const sun = new THREE.DirectionalLight('#fff1d6', 2.6); sun.position.set(-3, 5, 5);
    scene.add(new THREE.HemisphereLight('#fff8ea', '#e0b48c', 2.4), sun);
    return { scene, cam };
  }, []);
  useFrame(() => {
    if (!ok) return;
    if (!id) {
      const next = thumbQueue.shift(); if (!next) return;
      last.current = { n: 0, k: '', same: 0 };
      if (hasModel(next)) setId(next); else useThumbs.setState((s) => ({ url: { ...s.url, [next]: null } }));
      return;
    }
    if (!g.current) return;
    boxOf(g.current, box);
    const k = box.isEmpty() ? '' : [...box.min, ...box.max].map((v) => v.toFixed(1)).join(), L = last.current;
    L.same = k && k === L.k ? L.same + 1 : 0; L.k = k; L.n++;
    if (L.same < 3 && L.n < WAIT) return; // hasta que el modelo está cargado y quieto
    let url = null;
    if (k) try { url = shoot(gl, S, box); } catch (e) { console.warn('sin retrato', id, e); }
    useThumbs.setState((s) => ({ url: { ...s.url, [id]: url } }));
    setId(null);
  });
  return id ? createPortal(<group ref={g} key={id}><ItemModel id={id} /></group>, S.scene) : null;
}

const c = new THREE.Vector3(), v = new THREE.Vector3(), r = new THREE.Vector3(), u = new THREE.Vector3(), d = new THREE.Vector3();
let target = null, canvas = null;
function shoot(gl, { scene, cam }, box) {
  target ||= new THREE.WebGLRenderTarget(PX, PX, { samples: 4 });
  box.getCenter(c);
  cam.position.copy(c).add(v.set(-0.42, 0.62, 1).normalize().multiplyScalar(25)); cam.lookAt(c); cam.updateMatrixWorld();
  cam.matrixWorld.extractBasis(r, u, d);
  let w = 0;
  for (let i = 0; i < 8; i++) { v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(c); w = Math.max(w, Math.abs(v.dot(r)), Math.abs(v.dot(u))); }
  cam.left = cam.bottom = -w * 1.04; cam.right = cam.top = w * 1.04; cam.updateProjectionMatrix();
  const old = gl.getRenderTarget(), a = gl.getClearAlpha(), cc = gl.getClearColor(new THREE.Color()), sh = gl.shadowMap.autoUpdate, snow = SNOW_U.uSnow.value;
  const px = new Uint8Array(PX * PX * 4);
  try {
    SNOW_U.uSnow.value = 0; gl.shadowMap.autoUpdate = false;
    gl.setRenderTarget(target); gl.setClearColor('#000000', 0); gl.clear(); gl.render(scene, cam);
    gl.readRenderTargetPixels(target, 0, 0, PX, PX, px);
  } finally { gl.setRenderTarget(old); gl.setClearColor(cc, a); gl.shadowMap.autoUpdate = sh; SNOW_U.uSnow.value = snow; }
  canvas ||= Object.assign(document.createElement('canvas'), { width: PX, height: PX });
  const x = canvas.getContext('2d'), im = x.createImageData(PX, PX);
  let seen = 0;
  for (let j = 0; j < PX; j++) for (let i = 0; i < PX; i++) { // de lineal y del revés, a imagen normal
    const p = ((PX - 1 - j) * PX + i) * 4, q = (j * PX + i) * 4, al = px[p + 3];
    if (!al) continue; seen++;
    for (let k = 0; k < 3; k++) { const l = Math.min(1, px[p + k] / al); im.data[q + k] = 255 * (l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055); }
    im.data[q + 3] = al;
  }
  if (!seen) return null;
  x.putImageData(im, 0, 0);
  return canvas.toDataURL('image/png');
}
