import { useEffect, useState } from 'react';
import { useGame } from '../store/gameStore';
import { DISHES, FOOD_VALUE, ITEMS } from '../game/constants';
import { STAR_ENERGY, cookPlan, hasCrop, nextStars, starred } from '../game/cookDuo';
import { SALT, salted } from '../game/nooks';
import { eatItem, cook, openPot, proposePlay } from '../game/actions';
import { knack, knows, KNACK } from '../game/fogones';
import { premiumCount } from '../game/garden';
import { vitals, canAfford } from '../game/logic';
import Modal, { Cost } from './Modal';
import { useUnlocked } from './useUnlocked';
import { waiting } from '../store/lessonStore'; // la primera vez, «Cocinar» lleva a la olla con Rosa
import { PinButton } from './Pinned';
import { t } from '../i18n';

export default function FoodPanel() {
  const [tab, setTab] = useState(() => useGame.getState().foodTab || 'eat'); // la olla lleva directamente a las recetas
  useEffect(() => { useGame.getState().set({ foodTab: null }); }, []);
  const uid = useGame((s) => s.user.uid);
  const couple = useGame((s) => s.couple);
  const online = useGame((s) => s.partner.online);
  const inv = useGame((s) => s.couple?.inventory) || {};
  const buildings = useGame((s) => s.buildings);
  const me = useGame((s) => s.couple?.players?.[s.user.uid]);
  const now = useGame((s) => s.now);
  const best = useGame((s) => s.cookBest), pinch = useGame((s) => s.cookSalt), salt = inv.salt || 0;
  const unlocked = useUnlocked();
  const v = vitals(me, now);
  const kitchen = Object.values(buildings).some((b) => b.type === 'kitchen');
  const raw = Object.keys(FOOD_VALUE).filter((k) => (inv[k] || 0) > 0);
  const dishes = Object.keys(DISHES).filter((k) => (inv[k] || 0) > 0);

  return (
    <Modal title={t("🍽️ Comer y cocinar")} wide>
      <div className="vitals-line">
        <span>{t("⚡ Energía")} <b>{Math.round(v.energy)}</b></span><span>{t("🍽️ Saciedad")} <b>{Math.round(v.full)}</b></span>
      </div>
      <div className="tabs">
        <button className={tab === 'eat' ? 'on' : ''} onClick={() => setTab('eat')}>{t("Comer")}</button>
        <button className={tab === 'cook' ? 'on' : ''} onClick={() => setTab('cook')}>{t("Cocinar")}</button>
      </div>
      {tab === 'eat' && (
        <>
          <p className="sub">{t("Los platos saben mejor junto a una mesa o dentro de casa (+20 %).")}</p>
          <div className="grid">
            {[...dishes, ...raw].map((k) => {
              const dish = DISHES[k], stars = dish ? nextStars(couple, k) : 1, sc = dish && starred(couple, k);
              return (
                <div className="item" key={k}>
                  <div className="emoji">{ITEMS[k].emoji}</div>
                  <h3>{ITEMS[k].label} <small>×{inv[k]}</small></h3>
                  <p>{dish ? t("+{0} saciedad · +{1} energía{2}", [dish.food, dish.energy, '']) : `+${FOOD_VALUE[k]} saciedad`}</p>
                  {stars > 1 && <p>{t("{0} ×{1}: +{2} ⚡ extra", ['⭐'.repeat(stars), sc[`s${stars}`], STAR_ENERGY[stars]])}</p>}
                  {dish && salted(couple, k) > 0 && <p>{t("🧂 ×{0}: +{1} ⚡ extra", [salted(couple, k), SALT.energy])}</p>}
                  <button className="btn primary" onClick={() => eatItem(k)}>{t("Comer")}</button>
                </div>
              );
            })}
          </div>
          {dishes.length + raw.length === 0 && <p className="hint">{t("No hay nada que comer. Cosechad, recoged huevos o cocinad algo.")}</p>}
        </>
      )}
      {tab === 'cook' && (
        <>
          <p className="sub">{kitchen ? t("Cocinad platos con vuestra cosecha. Se guardan en la mochila compartida.") : t("⚠️ Necesitáis construir la Cocina para cocinar.")}</p>
          {!kitchen && unlocked('build') && <button className="btn primary to-build" onClick={() => useGame.getState().set({ panel: 'build' })}>{t("🔨 Ir a Construir")}</button>}
          {kitchen && <p className="hint">{t("🍲 En la olla: remueves, sueltas a tiempo y tocas cuando el vapor se dora. Si sale bien, el plato gana una estrella; si no, sale el de siempre. Tras tres buenos, te lo sabes de memoria.")}</p>}
          {kitchen && online && <p className="hint">{t("👥 A dúo: una persona corta y la otra remueve, al compás. Si os sale bien, el plato da hasta +{0} ⚡ extra.", [STAR_ENERGY[3]])}</p>}
          {kitchen && (
            <label className="sub cook-best"><input type="checkbox" checked={best} onChange={(e) => useGame.setState({ cookBest: e.target.checked })} /> {t("Usar cosecha ⭐: cada una da una estrella más al plato (hasta tres) y más ⚡ al comerlo. Si no, se guarda para vender.")}</label>
          )}
          {kitchen && salt > 0 && (
            <label className="sub cook-best cook-salt"><input type="checkbox" checked={pinch} onChange={(e) => useGame.setState({ cookSalt: e.target.checked })} /> {t("Echar una pizca de sal 🧂 ({0}): +{1} ⚡ más al comerlo.", [salt, SALT.energy])}</label>
          )}
          <div className="grid">
            {Object.entries(DISHES).map(([k, d]) => { const p = kitchen && canAfford(inv, d.need) && hasCrop(d.need) ? cookPlan(couple, d.need, 1, best) : null; return (
              <div className="item pinnable" key={k}>
                <PinButton kind="dish" id={k} />
                <div className="emoji">{d.emoji}</div>
                <h3>{d.label}</h3>
                <Cost cost={d.need} inv={inv} />
                <p>+{d.food} {t("saciedad · +")}{d.energy} {t("energía")}</p>
                {hasCrop(d.need) && <p className="cook-stock">{Object.keys(d.need).filter((i) => premiumCount(couple, i)).map((i) => `${ITEMS[i].emoji}⭐${premiumCount(couple, i)}`).join(' ')}</p>}
                {p?.stars > 1 && <p className="cook-out" data-stars={p.stars}><b>{t("Saldrá {0}: +{1} ⚡ extra", ['⭐'.repeat(p.stars), STAR_ENERGY[p.stars]])}</b></p>}
                <button className="btn primary" disabled={!kitchen || !canAfford(inv, d.need)} onClick={() => (waiting(useGame.getState(), 'olla') ? openPot({ dish: k }) : cook(k))}>{t("Cocinar")}</button>
                {knows(couple, uid, k)
                  ? <button className="btn" data-pot={k} disabled={!kitchen || !canAfford(inv, d.need)} onClick={() => cook(k, 1, 'memory')}>{t("🧠 De memoria ⭐⭐")}</button>
                  : <button className="btn" data-pot={k} disabled={!kitchen || !canAfford(inv, d.need)} onClick={() => openPot({ dish: k })}>{t("🍲 En la olla ⭐⭐")}{knack(couple, uid, k) > 0 && ` ${knack(couple, uid, k)}/${KNACK}`}</button>}
                {online && <button className="btn" disabled={!kitchen || !canAfford(inv, d.need)} onClick={() => proposePlay('cook', k)}>{t("👥 A dúo")}</button>}
              </div>
            ); })}
          </div>
        </>
      )}
    </Modal>
  );
}
