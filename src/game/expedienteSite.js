// Dónde está la mesa del expediente. Aparte de expediente.js para que logic.js lo pueda usar sin cargar la historia.
/** Sitio de la mesa (centro de la huella y giro). Debe coincidir con AT en tools/blender/expediente.py. */
export const SPOT = { x: 56.98, z: 17.5, rot: 0.38 };
/** Dónde se para quien va a mirarlo, y a qué distancia ya se alcanza. */
export const FRONT = { x: 57.5, z: 18.9, reach: 1.5 };
/** Casillas que ocupa (movement.js) y rectángulo sin hierba (fogones.js). */
export const TILES = [[56, 17], [57, 17], [56, 18], [57, 16]];
export const onSpot = (x, z) => TILES.some(([a, b]) => a === Math.floor(x) && b === Math.floor(z));
/** ¿Un rectángulo tapa la mesa, el tablón o el sitio desde el que se usan? Ahí no se construye, no se decora ni se ara. */
export const touchesDesk = (x, z, w, d) => [...TILES, [Math.floor(FRONT.x), Math.floor(FRONT.z)]].some(([a, b]) => x < a + 1 && x + w > a && z < b + 1 && z + d > b);
export const BARE = [55.5, 16.4, 58.2, 18.6];
