import { CROPS } from '../constants';
import { serverNow } from '../time';
import { sfx } from '../audio';
import { t } from '../../i18n';
import { cleanName, crossOf, crossPlan, isKnown, savePlan, seedBlock, SEEDS_SAVED, VARIETIES, varietyName, varietyOf, cropName } from '../varieties';
import { goAndDo } from './base';
import { doAnim, fx, once, st, toast } from './core';
import { seedCrossed, seedKept } from '../../store/lessonStore';

// =====================================================================
//  SEMILLAS Y CRUCES (reglas y planes en game/varieties.js)
// =====================================================================
const gone = () => ({ done: t("🤝 Esa planta ya no está: alguien se te ha adelantado.") });

/** Con 🫙 Semillas en la mano, tocar una planta madura abre lo que se puede hacer con ella. */
export function openSeeds(key) {
  const c = st().crops[key], why = seedBlock(c, serverNow());
  if (why === 'empty') return toast(t("Aquí no hay ninguna planta. Toca una madura."));
  return goAndDo(c.x + 0.5, c.z + 0.5, () => {
    const s = st(), b = seedBlock(s.crops[key], serverNow());
    if (b === 'empty') return toast(gone().done);
    if (b === 'young') return toast(t("🌱 Aún no está madura: la semilla se guarda al final."));
    if (b === 'lost') return toast(t("🥀 Esta planta se ha perdido. Recógela con ✋ y salvarás su semilla."));
    s.set({ panel: 'seeds', seedAt: key }); // 'dry' también: la ventana explica qué le faltó
  }, 1.6);
}

export async function saveSeed(key) {
  const s = st(), c = s.crops[key];
  if (!c || !await once(`crop.${key}`, savePlan(c, serverNow()), gone(), { at: ['crops', key] })) return false;
  const v = varietyOf(c);
  doAnim('harvest'); s.set({ panel: null }); seedKept(c.type);
  fx(`🫙 +${SEEDS_SAVED} ${CROPS[c.type].emoji}${v ? VARIETIES[v].mark : ''} +🍂`, c.x + 0.5, c.z + 0.5);
  toast(t("🫙 {0} semillas guardadas: {1}. Se plantan desde 🌱 Plantar.", [SEEDS_SAVED, cropName(s.couple, c)]));
  return true;
}

/** Cruza dos plantas vecinas. La primera vez que sale una variedad se abre el cuaderno para ponerle nombre. */
export async function crossSeeds(a, b) {
  const s = st(), p = s.crops[a], q = s.crops[b];
  if (!p || !q) return false;
  const plan = crossPlan([p, q], s.user.uid, serverNow()), id = crossOf(p.type, q.type);
  let first = false;
  if (!await once(`crop.${a}`, (couple, docs) => { first = !isKnown(couple, id); return plan(couple, docs); }, gone(), { at: [['crops', a], ['crops', b]] })) return false;
  doAnim('harvest'); seedCrossed(); if (first) sfx('love');
  for (const c of [p, q]) fx('+🍂', c.x + 0.5, c.z + 0.5);
  fx(`🫙 +${SEEDS_SAVED} ${VARIETIES[id].emoji}${VARIETIES[id].mark}`, (p.x + q.x + 1) / 2, (p.z + q.z + 1) / 2);
  if (first) s.set({ panel: 'seedbook', seedNew: id });
  else {
    s.set({ panel: null });
    toast(t("🫙 {0} semillas guardadas: {1}. Se plantan desde 🌱 Plantar.", [SEEDS_SAVED, varietyName(s.couple, id)]));
  }
  return true;
}

/** Pone nombre a una variedad descubierta (vacío: el de fábrica). */
export const nameVariety = (id, name) => once(`var.${id}`, (c) => (isKnown(c, id) ? [{ op: 'patch', data: { [`varBook.${id}.name`]: cleanName(id, name) } }] : 'done')).then((ok) => { if (ok) sfx('pop'); return ok; });
