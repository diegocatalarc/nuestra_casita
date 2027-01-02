// Animales con huesos hechos en Blender (src/assets/animals/*.glb, ver docs/blender.md).
// Cada especie es un fichero aparte que solo se pide cuando aparece un animal suyo.
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { toBuffer } from './models';

const urls = import.meta.glob('../assets/animals/*.glb', { query: '?url', import: 'default' });
const cache = new Map();

/** → {scene, clips: {idle: AnimationClip…}} (compartido: clónalo con SkeletonUtils) o null si no se pudo cargar. */
export function loadRig(kind) {
  if (!cache.has(kind)) {
    const get = urls[`../assets/animals/${kind}.glb`];
    cache.set(kind, (get ? get().then(toBuffer).then((b) => new GLTFLoader().parseAsync(b, '')).then((g) => ({ scene: g.scene, clips: Object.fromEntries(g.animations.map((a) => [a.name, a])) })) : Promise.reject(new Error('sin fichero')))
      .catch((e) => { console.warn('Animal no disponible:', kind, e); cache.delete(kind); return null; }));
  }
  return cache.get(kind);
}
