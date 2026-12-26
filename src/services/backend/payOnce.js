// Pago único entre los dos: cobra y marca a la vez, comprobando antes en el servidor que nadie lo haya pagado ya.
// Aparte de firebaseBackend.js para poder probar este mismo código contra el emulador (tests/rules).
import { doc, increment, runTransaction } from 'firebase/firestore';
import { onceStatus } from './once.js';

/** @returns 'ok' (cobrado ahora) | 'done' (ya estaba hecho) | 'poor' (no alcanza). Solo escribe si es 'ok'. Necesita conexión. */
export function payOnce(fs, coupleId, { key, cost, data }) {
  const root = doc(fs, 'couples', coupleId);
  return runTransaction(fs, async (tx) => {
    const r = onceStatus((await tx.get(root)).data(), key, cost);
    if (r !== 'ok') return r;
    tx.update(root, { ...data, ...Object.fromEntries(Object.entries(cost).map(([k, n]) => [`inventory.${k}`, increment(-n)])) });
    return r;
  });
}
