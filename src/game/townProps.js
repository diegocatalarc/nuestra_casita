// Adornos del pueblo que no cierran el paso ni reservan sitio: el huerto de Marta, árboles, tendal, secadero, caballete y gato. Puro (sin React).
// Cada uno se dibuja solo si no hay nada de la partida debajo; al quedar libre, vuelve.
import { DECOR } from './constants';
import { MESA_D, MESA_W } from './mesaSite';
import { WAS, keep, townOf } from './townLayout';

/** Centro de los árboles de los vecinos: [con la casa en su sitio de antes, en el de ahora]. */
export const TREES = { marta: [[49.2, 10.5], [45.4, 10.6]], pablo: [[39.8, 10.2], [40.2, 9.4]], pink: [[48.8, 17.6], [50.6, 18.5]] };
/** Lo que ocupa cada uno, [x0, z0, x1, z1]: con su casa en el sitio de antes y, si no va con ella casilla a casilla, en el de ahora. */
const SPOTS = {
  garden: ['marta', [40.25, 10.2, 44.15, 12.65]], barrel: ['marta', [44.42, 11.97, 44.88, 12.43]], laundry: ['marta', [39, 13.35, 39.4, 16.05]],
  rack: ['pablo', [43.6, 11.4, 45.6, 11.8], [44.3, 12.45, 44.7, 14.35]], easel: ['luna', [44.45, 19.8, 45.35, 20.6]], cat: ['luna', [46.2, 22.3, 46.8, 22.8]],
  ...Object.fromEntries(Object.entries(TREES).map(([id, l]) => [id, [id === 'pink' ? 'marta' : id, ...l.map(([x, z]) => [x - 0.5, z - 0.5, x + 0.5, z + 0.5])]])),
};
export const TOWN_PROPS = Object.keys(SPOTS);
/** Rectángulo de un adorno en esta partida. */
export function propRect(id, town) {
  const [g, was, now] = SPOTS[id]; if (town.old.has(g)) return was;
  if (now) return now;
  const [dx, dz] = WAS[g]; return [was[0] - dx, was[1] - dz, was[2] - dx, was[3] - dz];
}
/** ¿Hay algo de la partida en este rectángulo? Edificio, objeto, tierra arada, planta o mesa. */
export function mineIn(st, [x0, z0, x1, z1]) {
  const hit = (x, z, w, d) => x < x1 && x + w > x0 && z < z1 && z + d > z0, m = st.couple?.mesa;
  if (Object.values(st.buildings || {}).some((b) => hit(b.x, b.z, b.w, b.d)) || m && hit(m.x, m.z, MESA_W, MESA_D)) return true;
  for (let z = Math.floor(z0); z < z1; z++) for (let x = Math.floor(x0); x < x1; x++) { const k = `${x}_${z}`, c = st.crops?.[k]; if (st.soil?.[k] || c && !c.harvested) return true; }
  return Object.values(st.decor || {}).some((o) => { const q = DECOR[o.type]; if (!q) return false; const [w, d] = (o.rot || 0) % 2 ? [q.d, q.w] : [q.w, q.d]; return hit(o.x - w / 2, o.z - d / 2, w, d); });
}
const mine = (st) => [townOf(st), st.buildings, st.decor, st.soil, st.crops, st.couple?.mesa];
/** Los adornos que no se dibujan, como texto (selector). */
export const hiddenProps = keep(mine, (st) => TOWN_PROPS.filter((id) => mineIn(st, propRect(id, townOf(st)))).join());

/** Los manzanos, como texto: los de siempre que no pise un edificio y, con el Ayuntamiento en su sitio de ahora, otras dos filas detrás de él donde no haya nada de la partida ni un árbol, roca o flor. */
const OLD_TREES = [0, 1, 2, 3, 4, 5].flatMap((i) => [0, 1, 2].map((j) => [52.5 + i * 1.9, 8.5 + j * 2.2]));
export const NEW_TREES = [53, 55, 57, 59, 61, 63].flatMap((x) => [4.6, 6.8].map((z) => [x, z]));
const wild = (world, [x, z]) => { for (let j = Math.floor(z) - 1; j <= z + 1; j++) for (let i = Math.floor(x) - 1; i <= x + 1; i++) if (world?.byTile?.has(`${i}_${j}`) && Math.hypot(i + 0.5 - x, j + 0.5 - z) < 0.85) return true; return false; };
export const orchardKey = keep((st) => [...mine(st), st.world], (st) => {
  const town = townOf(st), inTown = ([x, z]) => town.prints.some((b) => x > b.x - 0.85 && x < b.x + b.w + 0.85 && z > b.z - 0.85 && z < b.z + b.d + 0.85);
  const fresh = town.old.has('hall') ? [] : NEW_TREES.filter(([x, z]) => !mineIn(st, [x - 0.5, z - 0.5, x + 0.5, z + 0.5]) && !wild(st.world, [x, z]));
  return [...OLD_TREES, ...fresh].filter((p) => !inTown(p)).map((p) => p.map((v) => v.toFixed(1)).join()).join(' ');
});
