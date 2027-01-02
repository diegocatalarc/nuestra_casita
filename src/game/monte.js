// Muebles de montaña (materiales de la Sierra): cuentas sin React ni red. Modelos en tools/blender/monte.py, dibujo en scene/Monte.jsx.
export const TEA_ENERGY = 10;
/** El té del día es de cada persona: `tea.<uid>` = último día UTC, el mismo para todas las mesitas. */
export const teaDone = (couple, uid, day) => (couple?.tea?.[uid] || '') >= day;

/** Altura a la que va el cuerpo sentado para que descanse sobre el cojín (0,56). */
export const BENCH_Y = 0.5;
/** Punto (lx, lz) de un mueble girado, en coordenadas del mundo. */
const at = (o, lx, lz) => { const a = ((o.rot || 0) * Math.PI) / 2, s = Math.sin(a), c = Math.cos(a); return { x: o.x + lx * c + lz * s, z: o.z - lx * s + lz * c, rot: a }; };
/** Sitio de cada persona en el banco (0 o 1), mirando al frente. */
export const benchSeat = (o, side) => at(o, side ? 0.34 : -0.34, 0.06);
/** Delante del banco, donde se queda de pie quien se levanta. */
export const benchFront = (o, side) => at(o, side ? 0.34 : -0.34, 0.8);
/** Luz de la estufa: sale por la puerta. Apagada (`off` en su documento) no da ninguna. */
export const stoveLight = (o) => (o.off ? null : { ...at(o, 0, 0.75), y: 0.9, c: '#ff9a4c', base: 0.8, dayMul: 0.1, flick: true });
