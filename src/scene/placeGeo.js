// Lugares especiales hechos en Blender (src/assets/places/lugares.glb, tools/blender/lugares.py). Los dibuja Places.jsx.
import { useEffect, useState } from 'react';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { loadParts } from './flora';

const urls = import.meta.glob('../assets/places/*.glb', { query: '?url', import: 'default' });
let parts = null, wait = null;
const load = () => (wait ||= urls['../assets/places/lugares.glb']().then(loadParts).then((p) => { parts = p; }).catch((e) => { console.warn('Lugares no disponibles', e); wait = null; }));

/** Pieza por nombre (`faro`, `faro.luz`…); null mientras carga. */
export const place = (name) => parts?.[name.replace('.', '')] || null;
let tree = null;
/** El árbol abuelo en cada estación: flores en primavera, hojas caídas en otoño, desnudo en invierno. */
export function grandpa(season) {
  if (!parts) return null;
  tree ||= [mergeGeometries([place('arbol'), place('arbol.pri')]), place('arbol'), mergeGeometries([place('arbol'), place('arbol.oto')]), place('arbol.inv')];
  return tree[season];
}
/** true cuando los modelos están cargados. */
export function usePlaces() {
  const [ok, set] = useState(!!parts);
  useEffect(() => { let on = true; if (!ok) load().then(() => on && set(!!parts)); return () => { on = false; }; }, [ok]);
  return ok;
}
