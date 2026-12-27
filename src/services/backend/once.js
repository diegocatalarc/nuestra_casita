/** Estado de un pago único sobre el documento de la pareja: 'done' si la marca ya está, 'poor' si faltan materiales o monedas, 'ok' si se puede cobrar.
 *  Con `level` (mejoras por niveles), hecho es haber llegado ya a ese nivel. */
export function onceStatus(couple, key, cost, coins = 0, level = 0) {
  const v = key.split('.').reduce((a, k) => a?.[k], couple);
  if (level ? (v || 0) >= level : v) return 'done';
  if ((couple?.coins || 0) < coins) return 'poor';
  return Object.entries(cost).every(([k, n]) => (couple?.inventory?.[k] || 0) >= n) ? 'ok' : 'poor';
}

/** Plan de `transact` para pagar algo una sola vez: cobra y pone la marca (que va en `data`). */
export const payPlan = ({ key, cost = {}, coins = 0, level = 0, data }) => (couple) => {
  const r = onceStatus(couple, key, cost, coins, level);
  if (r !== 'ok') return r;
  return [...Object.entries(cost).map(([k, n]) => ({ op: 'inc', field: `inventory.${k}`, by: -n })), ...(coins ? [{ op: 'inc', field: 'coins', by: -coins }] : []), { op: 'patch', data }];
};
