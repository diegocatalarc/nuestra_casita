// Losas de los dos pueblos (casillas), según dónde esté cada edificio (game/townLayout.js). Las dibujan Village.jsx y Discover.jsx, y Grass.jsx las deja sin hierba.
import { useMemo } from 'react';
import { useGame } from '../store/gameStore';
import { GROUPS, TOWN_NOW, keep, layoutOf, townOf } from '../game/townLayout';
import { PATHS, TOWN_PATHS } from '../game/townPaths';

const plaza = [];
for (let x = 41; x <= 47; x++) plaza.push([x, 17]);                       // calle de las dos puertas
for (let z = 21; z <= 22; z++) plaza.push([43, z], [44, z]);              // calle principal hacia el camino
for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) if (Math.hypot(dx, dz) <= 2.2) plaza.push([43 + dx, 19 + dz]);

const town = [];
for (let z = 17; z <= 22; z++) for (let x = 55; x <= 65; x++) if (Math.hypot(x - 60, (z - 19.5) * 1.15) < 5.6) town.push([x, z]);
for (let z = 20; z <= 22; z++) town.push([53, z]);
for (let x = 51; x <= 78; x++) town.push([x, 22], [x, 25]);

const made = new Map(), K = ([x, z]) => `${x},${z}`;
function build(key) {
  const [stay, shut] = key.split('|'), now = layoutOf(stay ? stay.split(',') : []), no = new Set(shut ? shut.split(' ') : []);
  for (const p of now.prints) for (let j = 0; j < p.d; j++) for (let i = 0; i < p.w; i++) no.add(`${p.x + i},${p.z + j}`);
  const walk = GROUPS.flatMap((g) => PATHS[g][now.old.has(g) ? 'was' : 'now']), seen = new Set();
  const only = (l) => l.filter((q) => !no.has(K(q)) && !seen.has(K(q)) && seen.add(K(q)));
  const PLAZA_TILES = only(plaza), TOWN_TILES = only([...town, ...walk]);
  return { PLAZA_TILES, TOWN_TILES, PAVED: seen };
}
const paving = (key) => { if (!made.has(key)) made.set(key, build(key)); return made.get(key); };
/** Qué losas hay, como texto: los edificios que siguen en su sitio de antes y las casillas de camino donde alguien ya tiene tierra arada o un edificio. */
export const pavingKey = keep((st) => [townOf(st), st.soil, st.buildings], (st) => {
  const shut = TOWN_PATHS.filter(([x, z]) => st.soil?.[`${x}_${z}`] || Object.values(st.buildings || {}).some((b) => x >= b.x && x < b.x + b.w && z >= b.z && z < b.z + b.d));
  return `${townOf(st).key}|${shut.map(K).join(' ')}`;
});
export function usePaving() { const key = useGame(pavingKey); return useMemo(() => paving(key), [key]); }
export const { PLAZA_TILES, TOWN_TILES, PAVED } = paving(`${TOWN_NOW.key}|`);
