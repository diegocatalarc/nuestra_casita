// Escribir una sola vez entre los dos: decide con lo que hay AHORA en el servidor, no con lo que ve cada pantalla.
// Aparte de firebaseBackend.js para poder probar este mismo código contra el emulador (tests/rules).
import { doc, increment, runTransaction } from 'firebase/firestore';

/** Junta las ops `inc` y `patch` en un solo cambio del documento de la pareja. */
export function rootUpdate(ops, clean = (x) => x) {
  const root = {}, sums = {};
  for (const op of ops) {
    if (op.op === 'inc') sums[op.field] = (sums[op.field] || 0) + op.by;
    else if (op.op === 'patch') Object.assign(root, clean(op.data));
  }
  for (const [k, v] of Object.entries(sums)) root[k] = increment(v);
  return root;
}

/** `plan(pareja)` devuelve las ops (solo inc/patch) o un texto con el motivo para no escribir ('done', 'poor'); puede repetirse si alguien
 *  se cruza. @returns 'ok' o ese motivo. Necesita conexión. */
export function transact(fs, coupleId, plan, clean) {
  const ref = doc(fs, 'couples', coupleId);
  return runTransaction(fs, async (tx) => {
    const r = plan((await tx.get(ref)).data());
    if (typeof r === 'string') return r;
    tx.update(ref, rootUpdate(r, clean));
    return 'ok';
  });
}
