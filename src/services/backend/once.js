/** Estado de un pago único sobre el documento de la pareja: 'done' si la marca ya está, 'poor' si faltan materiales o monedas, 'ok' si se puede cobrar. */
export function onceStatus(couple, key, cost, coins = 0) {
  if (key.split('.').reduce((a, k) => a?.[k], couple)) return 'done';
  if ((couple?.coins || 0) < coins) return 'poor';
  return Object.entries(cost).every(([k, n]) => (couple?.inventory?.[k] || 0) >= n) ? 'ok' : 'poor';
}
