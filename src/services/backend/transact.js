// Escribir una sola vez entre los dos: decide con lo que hay AHORA en el servidor, no con lo que ve cada pantalla.
// Aparte de firebaseBackend.js para poder probar este mismo código contra el emulador (tests/rules).
import { doc, increment, runTransaction, waitForPendingWrites } from 'firebase/firestore';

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

/** `plan(pareja, documento)` devuelve las ops o un texto con el motivo para no escribir ('done', 'poor'); puede repetirse si alguien
 *  se cruza. `at` = [colección, id] si además depende de un documento suelto (un trabajo, un regalo…); con una lista de pares, `plan` recibe
 *  la lista de documentos (cruzar dos plantas). @returns 'ok' o ese motivo. Necesita conexión. */
export async function transact(fs, coupleId, plan, clean = (x) => x, at = null) {
  const ref = doc(fs, 'couples', coupleId);
  // la transacción no ve lo que este aparato aún está enviando (p. ej. lo recién cosechado): se le da un momento para llegar
  await Promise.race([waitForPendingWrites(fs), new Promise((r) => { setTimeout(r, 4000); })]).catch(() => {});
  return runTransaction(fs, async (tx) => {
    const couple = (await tx.get(ref)).data(), many = Array.isArray(at?.[0]);
    const docs = await Promise.all((many ? at : at ? [at] : []).map(async (p) => { const d = await tx.get(doc(ref, ...p)); return d.exists() ? { id: p[1], ...d.data() } : null; }));
    const r = plan(couple, many ? docs : docs[0] || null);
    if (typeof r === 'string') return r;
    for (const o of r) {
      if (o.op === 'set') tx.set(doc(ref, o.col, o.id), clean(o.data), { merge: true });
      else if (o.op === 'del') tx.delete(doc(ref, o.col, o.id));
    }
    const root = rootUpdate(r, clean);
    if (Object.keys(root).length) tx.update(ref, root);
    return 'ok';
  });
}
