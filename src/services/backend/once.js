/** Estado de un pago único sobre el documento de la pareja: 'done' si la marca ya está, 'poor' si falta material, 'ok' si se puede cobrar. */
export function onceStatus(couple, key, cost) {
  if (key.split('.').reduce((a, k) => a?.[k], couple)) return 'done';
  return Object.entries(cost).every(([k, n]) => (couple?.inventory?.[k] || 0) >= n) ? 'ok' : 'poor';
}
