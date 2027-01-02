// Árboles, arbustos y rocas hechos en Blender (src/assets/nature/flora.glb, tools/blender/flora.py). Cada forma es UNA geometría con
// tronco, copa y detalles: se dibuja instanciada en Nature.jsx. `aTint` (1 hojas y piedra, 0 corteza, musgo, fruta) dice qué tiñe la instancia.
import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { toBuffer } from '../game/models';

const urls = import.meta.glob('../assets/nature/*.glb', { query: '?url', import: 'default' });
/** Árboles de copa y de pino; matas y rocas. El orden decide qué forma le toca a cada árbol: no lo cambies. */
export const BROAD = ['roble', 'olmo', 'alamo', 'frutal'], PINES = ['pino1', 'pino2', 'pino3'], BUSHES = ['mata1', 'mata2'], ROCKS = ['roca1', 'roca2'];
const HEAD = 0.7, EXTRA = ['pri', 'ver', 'oto', null]; // primavera, verano, otoño, invierno

/** El glb guarda color + teñido en un solo atributo: aquí se separa en `color` y `aTint`. k = escala del nodo (posiciones en 16 bits). */
function unpack(g, k = 1) {
  const o = new THREE.BufferGeometry(), c = g.attributes.color, n = c.count, col = new Float32Array(n * 3), tint = new Float32Array(n), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), P = g.attributes.position, N = g.attributes.normal;
  for (let i = 0; i < n; i++) {
    col.set([c.getX(i) / HEAD, c.getY(i) / HEAD, c.getZ(i) / HEAD], i * 3); tint[i] = c.getW(i);
    pos.set([P.getX(i) * k, P.getY(i) * k, P.getZ(i) * k], i * 3); nor.set([N.getX(i), N.getY(i), N.getZ(i)], i * 3);
  }
  o.setAttribute('position', new THREE.BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); o.setAttribute('color', new THREE.BufferAttribute(col, 3)); o.setAttribute('aTint', new THREE.BufferAttribute(tint, 1));
  o.setIndex(g.index.clone()); return o;
}

const clean = (n) => n.replaceAll('.', ''); // three quita los puntos de los nombres al cargar
/** Todas las mallas de un glb de tools/blender, por nombre (sin puntos). */
export const loadParts = async (url) => {
  const g = await new GLTFLoader().parseAsync(await toBuffer(url), ''), out = {};
  g.scene.traverse((o) => { if (o.isMesh) out[clean(o.userData.name || o.name)] = unpack(o.geometry, o.scale.x); });
  return out;
};
let parts = null, wait = null;
const load = () => (wait ||= urls['../assets/nature/flora.glb']().then(loadParts).then((p) => { parts = p; }).catch((e) => { console.warn('Árboles no disponibles, se usan formas de reserva', e); wait = null; }));

const ball = (() => { let g = null; return () => { if (!g) { g = new THREE.IcosahedronGeometry(0.5, 1).translate(0, 0.6, 0); const n = g.attributes.position.count; g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); g.setAttribute('aTint', new THREE.BufferAttribute(new Float32Array(n).fill(1), 1)); } return g; }; })();
const cache = new Map();
/** Geometría de una forma en una estación (0 primavera … 3 invierno). */
export function flora(name, season = 1) {
  if (!parts) return ball();
  const k = name + season;
  if (!cache.has(k)) {
    const base = (season === 3 && parts[clean(name + '.inv')]) || parts[name], more = EXTRA[season] && parts[clean(`${name}.${EXTRA[season]}`)];
    cache.set(k, more ? mergeGeometries([base, more]) : base || ball());
  }
  return cache.get(k);
}
/** true cuando los modelos están cargados (vuelve a dibujar al llegar). */
export function useFlora() {
  const [ok, set] = useState(!!parts);
  useEffect(() => { let on = true; if (!ok) load().then(() => on && set(!!parts)); return () => { on = false; }; }, [ok]);
  return ok;
}
