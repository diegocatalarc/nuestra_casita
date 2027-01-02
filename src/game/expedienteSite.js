// Dónde está la mesa del expediente. Aparte de expediente.js para que logic.js lo pueda usar sin cargar la historia.
/** Sitio de la mesa (centro de la huella y giro). Va con el Ayuntamiento (townLayout.js): todo lo de aquí es con él en su sitio de ahora. Debe coincidir con AT en tools/blender/expediente.py. */
export const SPOT = { x: 54.98, z: 14.5, rot: 0.38 };
/** Dónde se para quien va a mirarlo, y a qué distancia ya se alcanza. */
export const FRONT = { x: 55.5, z: 15.9, reach: 1.5 };
/** Casillas que ocupa (movement.js) y rectángulo sin hierba (fogones.js). */
export const TILES = [[54, 14], [55, 14], [54, 15], [55, 13]];
export const BARE = [53.5, 13.4, 56.2, 15.6];
