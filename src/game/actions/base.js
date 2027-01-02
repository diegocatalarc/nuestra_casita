import { CROPS, NODE_DEFS, BUILDINGS, DECOR, ANIMALS, FOOD, ITEMS, PASTURE, HOUSE, PET, STARS_COINS } from '../constants';
import { serverNow, dateKey, daysBetween, TIME_SCALE, fmtDuration } from '../time';
import { cropInfo, isPlantable, nodeAlive, nodeAmount, animalStats, animalPos, validateBuilding, validateDecor, canAfford, newId, petTrait, doubleHarvestChance, tierOf, rareCrop, animalCapacity, buildingAt } from '../logic';
import { findPath } from '../movement';
import { touchesSite } from '../sites';
import { touchesService } from '../services';
import { touchesTown, townText } from '../townLayout';
import { getUp, me } from '../runtime';
import { HOUSE_DOC } from '../initialState';
import { localZone } from '../tz';
import { t } from '../../i18n';
import { coinOp, commit, doAnim, fx, gain, logActivity, once, spend, partnerNear, st, statOp, toast, xpOp } from './core';
import { seasonAt } from '../austral';
import { cropTrouble, extraChance, growRate, premiumChance, rollRisk, seedCount, seedPrice } from '../garden';
import { landAfter, landLevel, landNow, tiresLand } from '../soil';
import { cropName, pickedCrop, pickedVariety, samePlant, VARIETIES, varietyName, varietyOf, varSeedCount } from '../varieties';
import { cancelFish } from './fishing';
import { wake } from './vitals';
import { landText } from './soil';
import { nota } from './expediente';
import { didBuild, tiredPlot, useLesson } from '../../store/lessonStore';
import { isTired } from '../lessons';
import { pinDone } from '../../store/pinStore';

/** Velocidad de lo que hay en una parcela, contando la variedad y cómo está la tierra. */
const rateFor = (s, c) => growRate(c.type, varietyOf(c), s.env.season, s.buildings, c.x, c.z, c.land);

export function goAndDo(tx, tz, fn, reach = 1.5) {
  if (!getUp()) return false;
  if (me.sleeping) wake();
  if (Math.hypot(me.x - tx, me.z - tz) <= reach) {
    me.rot = Math.atan2(tx - me.x, tz - me.z);
    me.path = []; me.pending = null;
    fn();
    return true;
  }
  const path = findPath(me.x, me.z, Math.floor(tx), Math.floor(tz), Math.max(0.5, reach - 0.1), me.boat);
  if (!path) { toast(t("No puedo llegar hasta ahí")); return false; }
  me.path = path;
  me.pending = { fn, tx, tz, reach };
  return true;
}

export function walkTo(tx, tz) {
  if (!getUp()) return;
  if (me.sleeping) wake();
  if (me.fish) cancelFish();
  const path = findPath(me.x, me.z, tx, tz, 0.5, me.boat);
  if (!path) { toast(me.boat ? t("El bote solo navega por el agua") : t("No puedo llegar hasta ahí")); return; }
  me.path = path; me.pending = null;
}

// ---------- Mundo base ----------
export function ensureHouse() {
  const s = st();
  if (s.loaded.buildings && !s.buildings.house) commit([{ op: 'set', col: 'buildings', id: 'house', data: HOUSE_DOC }]);
}

/** Guarda la zona horaria de este dispositivo en la entrada propia de `players` (solo el nombre de la zona). Una escritura por cambio. */
let tzSent = null;
/** Al cambiar de casita: la zona horaria hay que volver a escribirla en la nueva. */
export const resetTimezoneSync = () => { tzSent = null; };
export function syncTimezone() {
  const s = st();
  const uid = s.user?.uid, p = uid && s.couple?.players?.[uid];
  const zone = localZone();
  if (!p || !zone || p.tz === zone || tzSent === zone) return;
  tzSent = zone;
  commit([{ op: 'patch', data: { [`players.${uid}.tz`]: zone } }]);
}

export function dailyLogin() {
  const s = st();
  const uid = s.user.uid, date = dateKey();
  const p = s.couple.players?.[uid];
  if (!p || p.lastLogin === date) return;
  const streak = p.lastLogin && daysBetween(p.lastLogin, date) === 1 ? (p.streak || 0) + 1 : 1;
  const n = 5 + Math.min(streak - 1, 7);
  commit([coinOp(n), { op: 'patch', data: { [`players.${uid}.lastLogin`]: date, [`players.${uid}.streak`]: streak } }]);
  toast(t("¡Bienvenida/o de nuevo! +{0} 🪙{1}", [n, streak > 1 ? t(" · racha de {0} días", [streak]) : '']));
}

/** La lluvia riega los cultivos al aire libre (idéntico en ambos clientes). */
let lastRainSlot = -1;
export function rainWater() {
  const s = st();
  if ((s.env.weather !== 'rain' && s.env.weather !== 'storm') || s.env.slot === lastRainSlot || !s.loaded.crops) return;
  lastRainSlot = s.env.slot;
  const t0 = s.env.slot * 8 * 60 * 1000;
  const ops = Object.values(s.crops)
    .filter((c) => !c.harvested && !c.wateredAt && !buildingAt(s.buildings, c.x, c.z))
    .map((c) => ({ op: 'set', col: 'crops', id: c.id, data: { wateredAt: t0, lastWaterAt: t0, rate: rateFor(s, c) } }));
  if (ops.length) { commit(ops); toast(t("🌧️ La lluvia ha regado el huerto")); }
}

// ---------- Huerto ----------
/** Para no quedarse nunca sin poder jugar: sin semillas ni dinero, Tomás regala tres lechugas (una vez al día). */
function seedGift() {
  const s = st(), day = dateKey();
  if (Object.values(s.couple.seeds || {}).some((n) => n > 0) || (s.couple.coins || 0) >= seedPrice('lettuce', s.couple) || s.couple.seedGift === day) return false;
  commit([{ op: 'patch', data: { seedGift: day } }, { op: 'inc', field: 'seeds.lettuce', by: 3 }]);
  toast(t("🥬 Tomás os fía: 3 semillas de lechuga para volver a empezar"));
  return true;
}

let troubleSeen = null;
/** Avisa una vez cuando aparece una plaga o una helada en el huerto (no al cargar la partida). */
export function gardenNotices() {
  const s = st();
  if (!s.loaded.crops) return;
  const now = serverNow(), cur = new Set(), first = !troubleSeen;
  let fresh = null;
  for (const c of Object.values(s.crops)) {
    const k = cropTrouble(c, now);
    if (k !== 'pest' && k !== 'frost') continue;
    const id = `${c.id}:${c.plantedAt}`; cur.add(id);
    if (!first && !troubleSeen.has(id)) fresh = k;
  }
  troubleSeen = cur;
  if (fresh) toast(fresh === 'pest' ? t("🐛 ¡Hay una plaga en el huerto! Toca la planta para quitarla antes de que madure.") : t("❄️ ¡Una planta se hiela! Tócala para abrigarla antes de que madure."));
}

/** Lo que se escribe en una parcela al sembrar. `ex`: lo que había. `vr` va siempre, también a null: borra el de la siembra anterior. */
function sowing(s, ex, x, z, type, vr, now, r) {
  const auto = tierOf(s.couple, 'auto') > 0, land = landAfter(ex, type, now);
  return {
    type, x, z, plantedAt: now, vr: vr ? { id: vr, at: now } : null, wateredAt: auto ? now : null, lastWaterAt: auto ? now : 0, harvested: false, by: s.user.uid,
    rate: auto ? growRate(type, vr, s.env.season, s.buildings, x, z, land) : 1, waters: 0, cured: false, land, landAt: now,
    risk: rollRisk(type, seasonAt(s.env.season, x), !!buildingAt(s.buildings, x, z), s.couple, r, vr),
  };
}
function tiredNotice(ex, data, now) {
  if (tiresLand(data.type) && landLevel(data.land) === 0 && landLevel(landNow(ex, now)) > 0) toast(t("🟫 La tierra se ha cansado de {0}: crecerá más despacio. Alterna cultivos, échale compost o déjala descansar.", [CROPS[data.type].label.toLowerCase()]));
}
/** Las semillas de variedad no se compran: solo se gasta una si la siembra entra de verdad. */
async function plantVariety(key, tx, tz, vr) {
  const s = st(), r = Math.random(), none = t("No quedan semillas de {0}. Guarda la de una planta madura o vuelve a cruzarla.", [varietyName(s.couple, vr)]);
  if (!varSeedCount(s.couple, vr)) return toast(none);
  let ex, data;
  if (!await once(`crop.${key}`, (couple, c) => {
    if (c && !c.harvested) return 'used';
    if (!varSeedCount(couple, vr)) return 'none';
    const now = serverNow(); ex = c; data = sowing(s, c, tx, tz, VARIETIES[vr].crop, vr, now, r);
    return [{ op: 'set', col: 'crops', id: key, data }, { op: 'inc', field: `varSeeds.${vr}`, by: -1 }, ...rotated(couple, c, VARIETIES[vr].crop, key)];
  }, { none, used: t("Ya hay algo plantado ahí") }, { at: ['crops', key] })) return undefined;
  doAnim('dig'); fx(`🌱 ${VARIETIES[vr].emoji}${VARIETIES[vr].mark}`, tx + 0.5, tz + 0.5);
  return tiredNotice(ex, data, data.plantedAt);
}

/** `pick`: lo elegido en la barra (un cultivo o 'vr:<variedad>'). */
export function plantAt(tx, tz, pick) {
  const vr = pickedVariety(pick), cropId = pickedCrop(pick);
  goAndDo(tx + 0.5, tz + 0.5, () => {
    const s = st();
    const key = `${tx}_${tz}`;
    if (!rareCrop(s.couple, cropId)) return toast(t("Esa semilla se desbloquea en Valle › Mercado"));
    if (!isPlantable(s.world, s.buildings, tx, tz, cropId, s.soil)) return toast(CROPS[cropId]?.shade ? t("Los hongos crecen en el suelo del bosque o en el Cobertizo de hongos") : t("Aquí no se puede plantar"));
    if (touchesSite(s, tx, tz)) return toast(t("Aquí hay un rincón del Valle: no se puede tapar"));
    if (touchesTown(tx, tz, 1, 1, s) && !s.soil[key]) return toast(townText(tx, tz, 1, 1, s, t("Aquí hay una casa o un edificio del pueblo")));
    if (touchesService(tx, tz, 1, 1, s) && !s.soil[key]) return toast(townText(tx, tz, 1, 1, s, t("Aquí trabaja la gente del pueblo: hay que dejarlo libre"))); // lo que ya estaba arado se puede seguir usando
    const ex = s.crops[key];
    if (ex && !ex.harvested) return toast(t("Ya hay algo plantado ahí"));
    if (vr) return plantVariety(key, tx, tz, vr);
    // la semilla sale de la mochila; si no quedan, se compra al momento
    const have = seedCount(s.couple, cropId) > 0, price = seedPrice(cropId, s.couple), now = serverNow();
    if (!have && (s.couple.coins || 0) < price) { if (!seedGift()) toast(t("Una semilla de {0} cuesta {1} 🪙 y no os llega. Vended algo en Valle › Mercado.", [CROPS[cropId].label.toLowerCase(), price])); return; }
    const data = sowing(s, ex, tx, tz, cropId, null, now, Math.random());
    doAnim('dig');
    commit([
      { op: 'set', col: 'crops', id: key, data },
      have ? { op: 'inc', field: `seeds.${cropId}`, by: -1 } : coinOp(-price),
      ...rotated(s.couple, ex, cropId, key),
    ]);
    fx(have ? '🌱' : `🌱 −${price} 🪙`, tx + 0.5, tz + 0.5);
    tiredNotice(ex, data, now);
  }, 1.6);
}

/** Expediente de estación: plantar algo distinto de lo que había. */
export const rotated = (couple, ex, cropId, key) => (ex?.type && ex.type !== cropId ? nota(couple, 'rotar', key) : []);
/** El cobertizo y el suelo del bosque son de hongos: ahí la tierra no se cansa. */
const tiresLandAt = (s, c) => isPlantable(s.world, s.buildings, c.x, c.z, null, s.soil);

const reaped = () => ({ done: t("🤝 Esa planta ya no está: alguien se te ha adelantado.") });
export function cropInteract(key) {
  const c = st().crops[key];
  if (!c) return;
  goAndDo(c.x + 0.5, c.z + 0.5, async () => {
    const s = st();
    const c2 = s.crops[key];
    if (isTired(c2, serverNow()) && c2.type && tiresLandAt(s, c2) && tiredPlot(key, c2.type, landNow(c2, serverNow()), serverNow())) return undefined; // Celia lo explica
    if (!c2 || c2.harvested) return toast(c2 && tiresLandAt(s, c2) ? landText(c2, serverNow()) : t("La parcela está vacía. Elige 🌱 para plantar."));
    const now = serverNow();
    const info = cropInfo(c2, now);
    const def = CROPS[c2.type], vr = varietyOf(c2), mark = VARIETIES[vr]?.mark || '';
    const trouble = cropTrouble(c2, now);
    // Lo que da algo pasa por `once`: la misma planta no puede dar cosecha a uno y semillas a otro. Sin conexión se guarda y se envía al volver.
    const reap = (ops) => once(`crop.${key}`, (couple, d) => (samePlant(d, c2) && cropInfo(d, now).stage === 4 && (cropTrouble(d, now) === 'lost') === (trouble === 'lost')
      ? [{ op: 'set', col: 'crops', id: key, data: { harvested: true, harvestedAt: now } }, ...ops(couple, d)] : 'done'), reaped(), { at: ['crops', key], keep: true });
    if (trouble === 'lost') {
      doAnim('harvest');
      if (!await reap(() => [{ op: 'inc', field: vr ? `varSeeds.${vr}` : `seeds.${c2.type}`, by: 1 }, gain('scraps', 2)])) return;
      fx('🥀 +🌱 +2 🍂', c2.x + 0.5, c2.z + 0.5);
      toast(c2.risk === 'pest' ? t("🥀 La plaga se comió esta planta, pero habéis salvado la semilla. La próxima vez, toca los bichos en cuanto salgan.") : t("🥀 La helada pudo con esta planta, pero habéis salvado la semilla. El invernadero protege del frío."));
      return;
    }
    if (trouble) {
      doAnim('harvest');
      commit([{ op: 'set', col: 'crops', id: key, data: { cured: true } }]);
      fx(trouble === 'pest' ? t("🐛 ¡fuera!") : t("🧣 ¡abrigada!"), c2.x + 0.5, c2.z + 0.5);
      return;
    }
    if (info.stage === 4) {
      const r = [Math.random(), Math.random()], near = partnerNear(), more = VARIETIES[vr]?.more || {};
      let dbl, star, n;
      doAnim('harvest');
      if (!await reap((couple, d) => {
        dbl = r[0] < doubleHarvestChance(couple) + extraChance(d); star = r[1] < premiumChance(couple, d, near);
        n = (dbl ? 2 : 1) + (more[c2.type] || 0);
        return [gain(c2.type, n), statOp('harvest', 1), xpOp('farm', 2), gain('scraps', 1),
          ...Object.entries({ ...def.bonus, ...more }).filter(([k]) => k !== c2.type).map(([k, v]) => gain(k, v)),
          ...(star ? [{ op: 'inc', field: `premium.${c2.type}`, by: n }, ...nota(couple, 'estrella', c2.type, n)] : [])];
      })) return;
      logActivity('harvest', cropName(s.couple, c2));
      fx(`+${n} ${def.emoji}${mark}${dbl ? '✨' : ''}${star ? ' ⭐' : ''}${more.flower ? ' +🌸' : ''} +🍂`, c2.x + 0.5, c2.z + 0.5);
      if (tiresLandAt(s, c2) && landLevel(landNow(c2, now)) === 0) tiredPlot(key, c2.type, landNow(c2, now), now);
      return;
    }
    if (!c2.wateredAt) {
      doAnim('water');
      commit([{ op: 'set', col: 'crops', id: key, data: { wateredAt: now, lastWaterAt: now, rate: rateFor(s, c2) } }]);
      fx('💧', c2.x + 0.5, c2.z + 0.5);
      return;
    }
    if (now - (c2.lastWaterAt || 0) > 4 * 60000) {
      const shift = ((0.1 + 0.05 * tierOf(s.couple, 'can')) * def.growMin * 60000) / ((c2.rate || 1) * TIME_SCALE);
      doAnim('water');
      commit([{ op: 'set', col: 'crops', id: key, data: { wateredAt: c2.wateredAt - shift, lastWaterAt: now, waters: (c2.waters || 0) + 1 } }]);
      fx(t("💧 ¡crece más rápido!{0}", [(c2.waters || 0) < 3 ? ' +⭐' : '']), c2.x + 0.5, c2.z + 0.5);
      return;
    }
    toast(t('{0} {1}: listo en {2}', [def.emoji + mark, cropName(s.couple, c2), fmtDuration(info.remaining)]));
  }, 1.6);
}

// ---------- Recursos ----------
export function gatherNode(node) {
  goAndDo(node.x + 0.5, node.z + 0.5, () => {
    const s = st();
    const now = serverNow();
    if (!nodeAlive(node, s.nodes, now)) return toast(t("Ya se ha recolectado. Volverá a crecer."));
    const def = NODE_DEFS[node.type];
    const n = nodeAmount(node);
    doAnim('harvest');
    commit([{ op: 'set', col: 'nodes', id: node.key, data: { until: now + def.respawnMin * 60000 } }, gain(def.res, n), statOp('gather', 1), ...nota(s.couple, 'nodo', node.type, n)]);
    fx(`+${n} ${ITEMS[def.res].emoji}`, node.x + 0.5, node.z + 0.5);
  }, 1.6);
}

// ---------- Construcción ----------
export function placeBuilding(type, x, z) {
  const s = st();
  const def = BUILDINGS[type];
  const now = serverNow();
  const v = validateBuilding(s.world, s, type, x, z, now);
  if (!v.ok) return toast(v.reason);
  if (!canAfford(s.couple.inventory, def.cost)) return toast(t("Faltan recursos"));
  const id = newId('b');
  doAnim('build', 1400);
  commit([...spend(def.cost), { op: 'set', col: 'buildings', id, data: { type, x, z, w: def.w, d: def.d, builtAt: now, by: s.user.uid } }, statOp('build', 1)]);
  pinDone('build', type);
  logActivity('build', def.label);
  fx(`¡${def.label}!`, x + def.w / 2, z + def.d / 2);
  didBuild();
  s.setTool('interact');
}

/** Cambia de sitio un edificio ya construido (gratis; la casa y los edificios fijos no se mueven). */
export function moveBuilding(id, x, z) {
  const s = st();
  const b = s.buildings[id];
  if (!b || id === 'house' || BUILDINGS[b.type]?.fixed) return toast(t("Ese edificio no se puede mover"));
  const v = validateBuilding(s.world, s, b.type, x, z, serverNow(), id);
  if (!v.ok) return toast(v.reason);
  if (x === b.x && z === b.z) { s.setTool('interact'); return; }
  const inside = (px, pz) => px >= b.x && px < b.x + b.w && pz >= b.z && pz < b.z + b.d;
  if (Object.values(s.crops).some((c) => !c.harvested && inside(c.x, c.z))) return toast(t("Cosecha antes los cultivos de ese edificio"));
  const dx = x - b.x, dz = z - b.z;
  // la decoración de dentro (camas, lámparas, muebles) se va con el edificio
  const carried = Object.entries(s.decor).filter(([, o]) => inside(o.x, o.z)).map(([did, o]) => ({ op: 'set', col: 'decor', id: did, data: { x: o.x + dx, z: o.z + dz } }));
  commit([{ op: 'set', col: 'buildings', id, data: { x, z } }, ...carried]);
  logActivity('build', t("{0} cambiado de sitio", [BUILDINGS[b.type].label]));
  fx(`${BUILDINGS[b.type].emoji} ✓`, x + b.w / 2, z + b.d / 2);
  s.setTool('interact');
}

// ---------- Decoración ----------
export function placeDecor(type, x, z, rot, variant) {
  const s = st();
  const def = DECOR[type];
  const v = validateDecor(s.world, s, type, x, z, rot, null, serverNow());
  if (!v.ok) return toast(v.reason);
  if (!canAfford(s.couple.inventory, def.cost)) { toast(t("Faltan recursos")); s.setTool('interact'); return; }
  if (def.coinCost && (s.couple.coins || 0) < def.coinCost) { toast(t("Faltan monedas 🪙")); s.setTool('interact'); return; }
  commit([...spend(def.cost), ...(def.coinCost ? [coinOp(-def.coinCost)] : []), { op: 'set', col: 'decor', id: newId('d'), data: { type, x, z, rot, variant, by: s.user.uid, ...(def.coinCost ? { paid: def.coinCost } : {}), ...(useLesson.getState().placing ? { lesson: true } : {}) } }]); // `lesson`: el taburete de la lección, que no abre 🛋️ Decorar antes de tiempo
  fx('✨', x, z);
}

export function moveDecor(id, x, z, rot, variant) {
  const s = st();
  const o = s.decor[id];
  if (!o) return;
  const v = validateDecor(s.world, s, o.type, x, z, rot, id, serverNow());
  if (!v.ok) return toast(v.reason);
  commit([{ op: 'set', col: 'decor', id, data: { x, z, rot, variant } }]);
}

/** Gira 90° el objeto seleccionado (o el fantasma mientras lo mueves / colocas uno nuevo). */
export function rotateDecor(dir = 1) {
  const s = st();
  if (s.dragId || s.decorSel) { s.set({ decorRot: (((s.decorRot + dir) % 4) + 4) % 4 }); return; }
  const o = s.decor[s.selId];
  if (!o) return toast(t("Toca un objeto para seleccionarlo"));
  const rot = ((((o.rot || 0) + dir) % 4) + 4) % 4;
  const v = validateDecor(s.world, s, o.type, o.x, o.z, rot, o.id, serverNow());
  if (!v.ok) return toast(v.reason);
  commit([{ op: 'set', col: 'decor', id: o.id, data: { rot } }]);
}

export function recolorDecor() {
  const s = st();
  if (s.dragId || s.decorSel) { s.set({ decorVariant: (s.decorVariant + 1) % 3 }); return; }
  const o = s.decor[s.selId];
  if (!o) return toast(t("Toca un objeto para seleccionarlo"));
  commit([{ op: 'set', col: 'decor', id: o.id, data: { variant: ((o.variant || 0) + 1) % (DECOR[o.type].colors?.length || 3) } }]);
}

/** Modo "mover": el objeto sigue al cursor y se suelta con el siguiente clic o toque. */
export function startMoveDecor() {
  const s = st();
  const o = s.decor[s.selId];
  if (!o) return toast(t("Toca un objeto para seleccionarlo"));
  s.set({ dragId: o.id, moveMode: true, decorRot: o.rot || 0, decorVariant: o.variant || 0 });
  toast(t("Toca el sitio nuevo para soltarlo"));
}

export function deleteSelectedDecor() {
  const s = st();
  if (!s.selId || !s.decor[s.selId]) return toast(t("Toca un objeto para seleccionarlo"));
  removeDecor(s.selId);
  s.set({ selId: null, dragId: null, moveMode: false });
}

export async function removeDecor(id) {
  const o = st().decor[id];
  if (!o) return;
  const refund = Object.entries(DECOR[o.type].cost).map(([k, v]) => gain(k, DECOR[o.type].craft ? v : Math.floor(v / 2)));
  // reembolso del 50 % de lo pagado; lo comprado en su día con corazones (sin `paid`) devuelve una décima parte
  const back = Math.floor((o.paid ?? (DECOR[o.type].coinCost || 0) / 5) / 2);
  if (!await once(`decor.${id}`, (_, d) => (d ? [{ op: 'del', col: 'decor', id }, ...refund, ...(back ? [coinOp(back)] : [])] : 'done'), {}, { at: ['decor', id] })) return;
  toast(DECOR[o.type].craft ? t("Objeto guardado en la mochila") : t("Objeto guardado (50 % de reembolso)"));
}

// ---------- Animales ----------
export function adoptAnimal(type) {
  const s = st();
  const def = ANIMALS[type];
  const c = s.couple;
  if ((c.coins || 0) < def.cost) return toast(t("Faltan monedas 🪙"));
  if (def.needsBarn && !Object.values(s.buildings).some((b) => b.type === 'barn')) return toast(t("Necesitáis construir un Granero para esos animales"));
  const total = Object.keys(s.animals).length, cap = animalCapacity(s.buildings);
  if (total >= cap) return toast(t("El corral está lleno ({0}/{1}). Un Granero da +6 plazas.", [total, cap]));
  const count = Object.values(s.animals).filter((a) => a.type === type).length;
  const now = serverNow();
  const name = def.names[count % def.names.length];
  const home = { x: PASTURE.x0 + 1 + Math.random() * (PASTURE.x1 - PASTURE.x0 - 2), z: PASTURE.z0 + 1 + Math.random() * (PASTURE.z1 - PASTURE.z0 - 2) };
  commit([
    coinOp(-def.cost),
    { op: 'set', col: 'animals', id: newId('a'), data: { type, name, home, bornAt: now, fedAt: now, pettedAt: 0, lastCollectAt: now } },
  ]);
  toast(t("{0} ¡{1} se ha mudado a la casita!", [def.emoji, name]));
  logActivity('adopt', `${def.label} (${name})`);
}

export function animalInteract(id) {
  const a0 = st().animals[id];
  if (!a0) return;
  const p = animalPos(a0, serverNow());
  goAndDo(p.x, p.z, () => {
    const s = st();
    const a = s.animals[id];
    if (!a) return;
    const now = serverNow();
    const stt = animalStats(a, now);
    const pos = animalPos(a, now);
    if (stt.ready) {
      const prod = stt.def.prod;
      commit([
        { op: 'set', col: 'animals', id, data: { lastCollectAt: now, bond: (a.bond || 0) + PET.collect } },
        gain(prod.item, prod.amount),
      ]);
      doAnim('harvest');
      fx(`+${prod.amount} ${ITEMS[prod.item].emoji}`, pos.x, pos.z);
      return;
    }
    if (stt.hunger > 0.3) {
      const food = FOOD.find((f) => (s.couple.inventory?.[f] || 0) > 0);
      if (!food) return toast(t("No tenéis comida. ¡Cosechad algo del huerto!"));
      commit([{ op: 'set', col: 'animals', id, data: { fedAt: now, bond: (a.bond || 0) + PET.feed * (petTrait(a) === 'greedy' ? 2 : 1) } }, gain(food, -1), statOp('feed', 1)]);
      doAnim('harvest');
      fx(t("{0} ñam{1}", [ITEMS[food].emoji, '']), pos.x, pos.z);
      return;
    }
    commit([{ op: 'set', col: 'animals', id, data: { pettedAt: now, bond: (a.bond || 0) + PET.pet } }]);
    doAnim('wave');
    fx('💗', pos.x, pos.z);
  }, 1.6);
}

// ---------- Recuerdos ----------
export function addMemory(mem) {
  const s = st();
  const id = newId('m');
  commit([{ op: 'set', col: 'memories', id, data: { ...mem, by: s.user.uid, at: serverNow() } }, statOp('memory', 1)]);
  logActivity('memory', mem.title || '');
  return id;
}
export function deleteMemory(id) { commit([{ op: 'del', col: 'memories', id }]); }

/** Mirar el cielo de noche desde el observatorio: una vez al día por casita, sin que haga falta compañía. */
export async function checkStars() {
  const s = st(), date = dateKey();
  if (s.couple.lastStars === date || (s.env.hour > 5 && s.env.hour < 20)) return;
  const obs = Object.values(s.buildings).find((b) => b.type === 'observatory');
  if (!obs || me.insideId !== obs.id) return;
  // si hay varias personas dentro, todos los aparatos lo comprueban a la vez: solo cuenta uno
  if (!await once('lastStars', (c) => (c.lastStars === date ? 'done' : [{ op: 'patch', data: { lastStars: date } }, coinOp(STARS_COINS)]), {}, { keep: true })) return;
  toast(t("🔭 Una noche mirando las estrellas: +{0} 🪙", [STARS_COINS]));
}

// ---------- Emotes ----------
export function wave() { doAnim('wave', 1500); }


