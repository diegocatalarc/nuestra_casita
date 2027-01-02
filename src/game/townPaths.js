// Los caminos de losas del pueblo (casillas). Solo son aspecto: no cambian el terreno. scene/paving.js los junta según dónde esté cada edificio.
const line = (...pts) => {
  const out = [];
  for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [c, d] = pts[i], n = Math.max(Math.abs(c - a), Math.abs(d - b)); for (let k = i > 1 ? 1 : 0; k <= n; k++) out.push([a + Math.sign(c - a) * k, b + Math.sign(d - b) * k]); }
  return out;
};
/** El camino a la puerta de cada uno: `now`, en su sitio de ahora; `was`, en el de antes. */
export const PATHS = {
  marta: { now: line([49, 13], [49, 17], [47, 17]), was: [[41, 16]] },
  pablo: { now: line([41, 15], [41, 16]), was: [[46, 16]] },
  luna: { now: line([43, 31], [46, 31], [46, 25]), was: [[47, 22]] },
  hall: { now: [...line([57, 13], [57, 16]), ...line([58, 13], [58, 16]), ...line([56, 15], [56, 16]), [59, 15], [59, 16], [55, 16]], was: [] },
  clock: { now: [...line([66, 18], [68, 18]), ...line([66, 19], [68, 19]), ...line([67, 20], [67, 21])], was: [] },
  school: { now: line([75, 19], [75, 21]), was: line([70, 19], [70, 21]) },
  store: { now: [[52, 26]], was: [] }, cafe: { now: [[59, 26]], was: [] }, cottageA: { now: [[66, 26]], was: [] }, windmill: { now: line([76, 26], [76, 27]), was: [] },
  cottageB: { now: line([49, 26], [49, 38], [48, 39], [48, 43], [50, 43]), was: [] },
};
export const TOWN_PATHS = Object.values(PATHS).flatMap((p) => p.now);
