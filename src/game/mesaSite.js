// Sitio de la mesa de trabajo en el mundo. Lógica pura: no toca generateWorld ni las semillas.
// Se elige una vez por casita (actions/mesa.js → ensureMesa) y se guarda en couple.mesa = {x, z}: así las dos personas ven la misma y no salta de sitio
// al construir o derribar. Ocupa W×D casillas desde (x, z), con el frente hacia +z, y se reserva la fila de delante para ponerse a trabajar.
import { DECOR, HOUSE, NODE_DEFS, TILE, WAYSTONES } from './constants';
import { idx, inBounds } from './worldGen';
import { waystoneSpot } from './travel';
import { touchesDesk, touchesTown } from './townLayout';
import { touchesService } from './services'; // en los dos sentidos: solo se usa dentro de funciones

export const MESA_W = 3, MESA_D = 2;
/** Preferidos, por orden: al lado de la casita, y si no, alrededor. Después se busca en anillos. */
export const MESA_SITES = [[21, 17], [21, 14], [24, 16], [24, 13], [20, 11], [24, 10], [9, 17], [9, 14], [14, 12]];
/** Adornos fijos de Props.jsx (buzón, poste, tablón, espantapájaros, farolas, toneles). */
export const FIXED = [[19.9, 21.4], [22.3, 22.3], [24.4, 21], [22.9, 25.1], [14.2, 22.35], [20.2, 22.35], [26.2, 22.35], [10.8, 22.2], [11.5, 22.9], [10.7, 23.7], [23, 31.2], [23.7, 31.9]];
const LAND = [TILE.GRASS, TILE.MEADOW];

/** ¿Tocan la mesa (margen `m`) un rectángulo o un punto? */
const over = (s, x0, z0, x1, z1, m = 0) => x0 < s.x + MESA_W + m && x1 > s.x - m && z0 < s.z + MESA_D + m && z1 > s.z - m;
export const mesaAt = (couple, x, z, m = 0) => !!couple?.mesa && over(couple.mesa, x, z, x, z, m);
export const touchesMesa = (couple, x, z, w, d) => !!couple?.mesa && over(couple.mesa, x, z, x + w, z + d);
/** Con la fila de delante: un edificio ahí dejaría la mesa sin sitio para usarla. */
export const blocksMesa = (couple, x, z, w, d) => !!couple?.mesa && x < couple.mesa.x + MESA_W && x + w > couple.mesa.x && z < couple.mesa.z + MESA_D + 1 && z + d > couple.mesa.z;
/** Centro del modelo y punto donde se pone quien trabaja. */
export const mesaCenter = (s) => ({ x: s.x + 1.5, z: s.z + 0.85 });
export const mesaFront = (s) => ({ x: s.x + 1.5, z: s.z + 2.5 });
/** Farol del tejadillo (LightPool y Halos). */
export const mesaLight = (s) => ({ x: s.x, y: 1.22, z: s.z + 0.25, c: '#ffcf8a', base: 0.8, dayMul: 0 });

const sizeOf = (o) => { const d = DECOR[o.type]; return !d || d.flat ? null : (o.rot || 0) % 2 ? [d.d, d.w] : [d.w, d.d]; };
/** ¿Hay un edificio o un objeto encima? (lo único que obliga a mover una mesa ya puesta) */
export function mesaCovered(st, s) {
  return Object.values(st.buildings || {}).some((b) => over(s, b.x, b.z, b.x + b.w, b.z + b.d))
    || Object.values(st.decor || {}).some((o) => { const q = sizeOf(o); return q && over(s, o.x - q[0] / 2, o.z - q[1] / 2, o.x + q[0] / 2, o.z + q[1] / 2, -0.1); });
}
/** ¿Cabe aquí? Libre de edificios, objetos, agua, senda, puerta, huerto, plantas y recursos del terreno; el frente también se puede pisar. */
export function mesaFits(world, st, s) {
  if (mesaCovered(st, s)) return false;
  for (let z = s.z; z <= s.z + MESA_D; z++) for (let x = s.x; x < s.x + MESA_W; x++) {
    if (!inBounds(x, z, 2)) return false;
    const front = z === s.z + MESA_D, k = `${x}_${z}`, tl = world.tiles[idx(x, z)], n = world.byTile.get(k), c = st.crops?.[k];
    if (!LAND.includes(tl) && !(front && tl === TILE.PATH)) return false;
    if (n && (NODE_DEFS[n.type].blocks || (!front && n.type !== 'flower'))) return false; // las flores no se dibujan debajo
    if (st.soil?.[k] || (c && !c.harvested) || touchesTown(x, z, 1, 1, st) || touchesDesk(x, z, 1, 1, st) || touchesService(x, z, 1, 1, st)) return false;
    if (Object.values(st.buildings || {}).some((b) => x < b.x + b.w && x + 1 > b.x && z < b.z + b.d && z + 1 > b.z)) return false;
  }
  const h = waystoneSpot(world, WAYSTONES[0]);
  return ![...FIXED, ...(h ? [[h.x, h.z]] : [])].some(([x, z]) => x > s.x - 1 && x < s.x + MESA_W + 1 && z > s.z - 0.5 && z < s.z + MESA_D + 1.2);
}
/** El primer sitio libre. Solo depende de la partida: igual en los dos dispositivos. */
export function pickMesa(world, st) {
  const ok = (x, z) => mesaFits(world, st, { x, z });
  for (const [x, z] of MESA_SITES) if (ok(x, z)) return { x, z };
  const cx = HOUSE.x + 1, cz = HOUSE.z + 1;
  for (let r = 4; r < 24; r++) for (let z = cz - r; z <= cz + r; z++) for (let x = cx - r; x <= cx + r; x++) if (Math.max(Math.abs(x - cx), Math.abs(z - cz)) === r && ok(x, z)) return { x, z };
  return { x: MESA_SITES[0][0], z: MESA_SITES[0][1] }; // con todo ocupado: mejor encima de algo que sin mesa
}
/** De una lista de sitios [x, z, radio], el primero que no estorba a la mesa ni pisa un edificio (visitante y puesto del festival). */
export function clearSpot(list, couple, buildings) {
  const s = couple?.mesa;
  const free = ([x, z, r]) => !(s && x + r > s.x - 0.3 && x - r < s.x + MESA_W + 0.3 && z + r > s.z - 0.3 && z - r < s.z + MESA_D + 2.2) && !Object.values(buildings || {}).some((b) => x + r > b.x && x - r < b.x + b.w && z + r > b.z && z - r < b.z + b.d);
  return list.find(free) || list[0];
}
