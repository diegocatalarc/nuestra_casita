// Dónde están los servicios del pueblo. Aparte de services.js para que townLayout.js lo pueda usar sin cargar las reglas. Cada uno se mueve con su edificio.
/** Centro y giro de cada pieza, con el edificio en su sitio de ahora. */
export const TABLE = [77.35, 20.35, 0.1], GARDEN = [72.6, 20.9, 0], SHED = [73.35, 31, -0.35], TROUGH = [71.5, 31.75, Math.PI / 4], BENCH = [65.02, 17.05, 0], FRAME = [66.45, 17.1, 0];
/** `group`: el edificio con el que va · `at`: origen de la vista de cerca · `go`: a dónde se va andando · `host`: dónde espera quien atiende · `dist`: cámara más lejos, para no cortar los tejados de al lado · `block`: casillas que ocupa · `bare`: rectángulos sin hierba. */
export const SPOT = {
  school: { group: 'school', at: GARDEN, go: [75.5, 22.4], host: [72.95, 19.4], block: ['71_20', '72_20', '73_20', '74_20', '71_21', '72_21', '73_21', '74_21', '76_20', '77_20'], bare: [[70.5, 19.8, 74.6, 22], [75.9, 19.8, 78.7, 21]] },
  mill: { group: 'windmill', at: SHED, go: [71.5, 29.6], host: [73.25, 29.4], dist: 4.5, block: ['72_30', '73_30', '74_30', '72_31', '73_31', '74_31', '71_31'], bare: [[72.5, 29.9, 74.4, 32.1], [71, 31.2, 72.5, 32.3]] },
  tower: { group: 'clock', at: FRAME, go: [66.3, 18.6], host: [67.7, 18.3], dist: 5, block: ['64_16', '65_16', '66_16', '64_17', '65_17', '66_17'], bare: [[64, 16.5, 67, 17.7]] },
};
