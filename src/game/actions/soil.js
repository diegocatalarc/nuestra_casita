import { CROPS, ITEMS } from '../constants';
import { fmtDuration, serverNow } from '../time';
import { buildingAt, isPlantable } from '../logic';
import { growRate } from '../garden';
import { varietyOf } from '../varieties';
import { COMPOST, COMPOSTABLE, LAND, compostCount, compostState, landLevel, landNow, rebase, restLeft, tiresLand } from '../soil';
import { sfx } from '../audio';
import { t } from '../../i18n';
import { goAndDo } from './base';
import { doAnim, fx, gain, once, st, toast, xpOp } from './core';
import { nota } from './expediente';

// =====================================================================
//  TIERRA VIVA Y COMPOST (reglas en game/soil.js)
// =====================================================================
/** Qué se lee al tocar una parcela vacía. */
export function landText(c, now) {
  const v = landNow(c, now), lv = landLevel(v), last = CROPS[c?.type]?.label;
  if (lv === 0) return t("🟫 Tierra cansada. Se recupera sola en {0}, o antes con compost.", [fmtDuration(restLeft(v) * 3600000)]);
  if (lv === 2) return t("🌿 Tierra rica: aquí todo crece más rápido y sale más ⭐.");
  return last ? t("🌱 Tierra buena. Lo último fue {0}: cambia de cultivo para no cansarla.", [last.toLowerCase()]) : t("🌱 Tierra buena, lista para sembrar.");
}

/** Esparce una ración de compost en una parcela, vacía o con algo creciendo. */
export function spreadCompost(tx, tz) {
  goAndDo(tx + 0.5, tz + 0.5, async () => {
    const s = st(), key = `${tx}_${tz}`, c0 = s.crops[key], b = buildingAt(s.buildings, tx, tz);
    if (b?.type === 'shroomhouse' || !isPlantable(s.world, s.buildings, tx, tz, null, s.soil)) return toast(t("El compost se echa en tierra de cultivo"));
    if (!compostCount(s.couple)) return toast(t("No queda compost: se hace en el compostador con los restos de las cosechas"));
    if (landNow(c0, serverNow()) >= LAND.max) return toast(t("Esta tierra ya no puede estar mejor"));
    const season = s.env.season;
    const ok = await once(`land.${key}`, (couple, c) => {
      const now = serverNow(), v = landNow(c, now);
      if (!compostCount(couple)) return 'none';
      if (v >= LAND.max) return 'full';
      const land = Math.min(LAND.max, v + LAND.compost), data = { land, landAt: now };
      if (!c) Object.assign(data, { x: tx, z: tz, type: null, harvested: true, harvestedAt: now }); // parcela sin estrenar
      else if (!c.harvested && c.wateredAt && tiresLand(c.type)) { const rate = growRate(c.type, varietyOf(c), season, s.buildings, tx, tz, land); if (rate > (c.rate || 1)) Object.assign(data, { rate, wateredAt: rebase(c, rate, now) }); }
      return [gain('compost', -1), { op: 'set', col: 'crops', id: key, data }, ...nota(couple, 'abono', key)];
    }, { none: t("No queda compost: se hace en el compostador con los restos de las cosechas"), full: t("Esta tierra ya no puede estar mejor") }, { at: ['crops', key] });
    if (!ok) return;
    doAnim('dig'); sfx('pop'); fx('🌿', tx + 0.5, tz + 0.5);
  }, 1.6);
}

// ---------- Compostador ----------
/** Al tocarlo: se llena (abre su ventana), se remueve o se recoge, según cómo esté. */
export function touchComposter(o) {
  goAndDo(o.x, o.z, () => {
    const q = compostState(st().couple, serverNow());
    if (q.phase === 'fill') return st().set({ panel: 'compost' });
    if (q.phase === 'ready') return collectCompost(o);
    if (q.turnIn) return toast(t("🍂 El compost se está haciendo: faltan {0}. Se podrá remover en {1}.", [fmtDuration(q.left), fmtDuration(q.turnIn)]));
    return turnCompost(o);
  }, 1.7);
}
/** Echa `n` unidades de algo de la mochila. */
export function fillCompost(item, n = 1) {
  if (!COMPOSTABLE.includes(item)) return undefined;
  return once(null, (c) => {
    const q = compostState(c, serverNow()), k = Math.min(n, COMPOST.max - q.n, c.inventory?.[item] || 0);
    if (q.phase !== 'fill') return 'shut';
    if (k <= 0) return q.n >= COMPOST.max ? 'full' : 'none';
    const ops = [gain(item, -k), { op: 'patch', data: { compost: { n: q.n + k } } }], star = c.premium?.[item] || 0, rest = (c.inventory[item] || 0) - k;
    return star > rest ? [...ops, { op: 'patch', data: { [`premium.${item}`]: rest } }] : ops; // las ⭐ se guardan para el final
  }, { shut: t("El compostador ya está tapado"), full: t("El compostador está lleno"), none: t("No queda más: {0}", [ITEMS[item].label]) }).then((ok) => { if (ok) sfx('pop', 0.6); return ok; });
}
export const closeCompost = () => once('compost.close', (c) => {
  const q = compostState(c, serverNow());
  return q.phase !== 'fill' ? 'done' : q.n < COMPOST.per ? 'few' : [{ op: 'patch', data: { compost: { n: q.n, at: serverNow(), turns: 0 } } }];
}, { done: t("El compostador ya está tapado"), few: t("Echa al menos {0} cosas", [COMPOST.per]) }).then((ok) => {
  if (ok) { sfx('build'); st().set({ panel: null }); toast(t("🍂 ¡Tapado! Vuelve a removerlo: irá más deprisa y dará más.")); }
  return ok;
});
export async function turnCompost(o) {
  const ok = await once('compost.turn', (c) => {
    const now = serverNow(), q = compostState(c, now);
    return q.phase !== 'work' || q.turnIn ? 'done' : [{ op: 'patch', data: { 'compost.turns': q.turns + 1, 'compost.turnAt': now } }, xpOp('farm', 1)];
  }, { done: t("🤝 Alguien lo acaba de remover") });
  if (!ok) return;
  doAnim('dig'); sfx('pop');
  if (o) fx('🍂', o.x, o.z);
  const q = compostState(st().couple, serverNow());
  toast(q.turns >= COMPOST.turnsForBonus ? t("🍂 Bien removido: dará una ración de más. Faltan {0}.", [fmtDuration(q.left)]) : t("🍂 Removido: ahora faltan {0}.", [fmtDuration(q.left)]));
}
export async function collectCompost(o) {
  let n = 0;
  const ok = await once('compost.take', (c) => {
    const q = compostState(c, serverNow());
    if (q.phase !== 'ready') return 'done';
    n = q.out;
    return [gain('compost', n), { op: 'patch', data: { compost: { n: 0 } } }, xpOp('farm', 2), ...(q.n >= 6 ? nota(c, 'restos') : [])];
  }, { done: t("🤝 Ya está recogido: se te han adelantado.") });
  if (!ok) return;
  doAnim('harvest'); sfx('build');
  if (o) fx(`+${n} 🌿`, o.x, o.z);
  toast(t("🌿 +{0} de compost. Espárcelo desde 🌱 Plantar.", [n]));
}
