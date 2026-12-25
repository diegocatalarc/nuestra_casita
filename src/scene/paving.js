/** Losas de los dos pueblos (casillas). Las dibujan Village.jsx y Discover.jsx, y Grass.jsx las deja sin hierba. */
const plaza = [];
for (let x = 41; x <= 47; x++) plaza.push([x, 17]);                       // calle de las dos puertas
for (const x of [41, 46]) plaza.push([x, 16]);
for (let z = 21; z <= 22; z++) plaza.push([43, z], [44, z]);              // calle principal hacia el camino
plaza.push([47, 22]);
for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) if (Math.hypot(dx, dz) <= 2.2) plaza.push([43 + dx, 19 + dz]);

const town = [];
for (let z = 17; z <= 22; z++) for (let x = 55; x <= 65; x++) if (Math.hypot(x - 60, (z - 19.5) * 1.15) < 5.6) town.push([x, z]);
for (const [x, z0, z1] of [[53, 20, 22], [54, 25, 25], [59, 25, 25], [70, 19, 22], [47, 22, 22]]) for (let z = z0; z <= z1; z++) town.push([x, z]);
for (let x = 51; x <= 78; x++) town.push([x, 22], [x, 25]);

export const PLAZA_TILES = plaza;
export const TOWN_TILES = town;
export const PAVED = new Set([...plaza, ...town].map(([x, z]) => `${x},${z}`));
