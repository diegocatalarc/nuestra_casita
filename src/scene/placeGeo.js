// Lugares y edificios hechos en Blender (src/assets/places/*.glb, tools/blender/). Los dibujan Places.jsx, Facades.jsx y Buildings.jsx.
import { useEffect, useState } from 'react';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { loadParts } from './flora';

const urls = import.meta.glob('../assets/places/*.glb', { query: '?url', import: 'default' });
const files = {}, wait = {}; // fichero → piezas
/** Terreno de la Laguna Espejo: sus vértices van al centímetro; al deshacer la compresión se ajustan de nuevo para que no haya rendijas entre trozos. */
const snap = (p) => { for (const k in p) if (/^[tc]\d+x\d+$/.test(k)) { const a = p[k].attributes.position.array; for (let i = 0; i < a.length; i++) a[i] = Math.round(a[i] * 100) / 100; } return p; };
const load = (f) => (wait[f] ||= urls[`../assets/places/${f}.glb`]().then(loadParts).then((p) => { files[f] = f === 'sierra2' ? snap(p) : p; }).catch((e) => { console.warn(f, 'no disponible', e); wait[f] = null; }));

/** Pieza por nombre (`faro`, `faro.luz`…); null mientras carga. */
export const place = (name, file = 'lugares') => files[file]?.[name.replaceAll('.', '')] || null;
const joined = new Map();
/** Varias piezas del mismo material en una sola geometría: una llamada de dibujo. */
export function placeAll(names, file) {
  const k = file + names.join();
  if (!joined.has(k)) { const l = names.map((n) => place(n, file)).filter(Boolean); if (!l.length) return null; joined.set(k, l.length > 1 ? mergeGeometries(l) : l[0]); }
  return joined.get(k);
}
/** El árbol abuelo en cada estación: flores en primavera, hojas caídas en otoño, desnudo en invierno. */
export const grandpa = (season) => placeAll([['arbol', 'arbol.pri'], ['arbol'], ['arbol', 'arbol.oto'], ['arbol.inv']][season], 'lugares');
/** true cuando los modelos de ese fichero están cargados (con null no hay nada que cargar). */
export function usePlaces(file = 'lugares') {
  const [, redraw] = useState(0); // `file` puede pasar de null a un fichero (la primera variedad plantada)
  useEffect(() => { let on = true; if (file && !files[file]) load(file).then(() => on && files[file] && redraw((n) => n + 1)); return () => { on = false; }; }, [file]);
  return !file || !!files[file];
}
