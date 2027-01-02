import { useUnlocked } from './useUnlocked';
import { useState } from 'react';
import { useGame } from '../store/gameStore';
import { ITEMS, PRICES, CROPS, AVATAR_LOCKS, AVATAR_OPTS, UPGRADES, SKILLS, lockKey, skillLevel, skillNext } from '../game/constants';
import { rareCrop, dayUTC, demandItem, tierOf, weekIdx } from '../game/logic';
import { marketPrice, trendDir, saturation, upkeepPerDay, UPKEEP, STALL, stallYield, marketMood, INVEST } from '../game/market';
import { sellItem, buySeeds, buyUnlock, buyUpgrade, buyStall, collectStall, invest, claimInvest } from '../game/actions';
import { packPrice, premiumCount, seedCount, seedPrice, SEED_PACK, RISK, PREMIUM } from '../game/garden';
import Modal from './Modal';
import { t } from '../i18n';

const MAP = { hat: 'hats', glasses: 'glasses', neck: 'neck', back: 'back', topStyle: 'topStyles' };
const CAT = { hat: '🎩', glasses: '👓', neck: '🧣', back: '🎒', topStyle: '👕' };

/** Mercado: vender, comprar semillas raras y ropa, y mejorar herramientas y habilidades. */
export default function MarketPanel() {
  const [tab, setTab] = useState('sell');
  const unlocked = useUnlocked();
  const couple = useGame((s) => s.couple);
  const now = useGame((s) => s.now);
  const inv = couple.inventory || {};
  const coins = couple.coins || 0;
  const day = dayUTC(now);
  const hot = demandItem(couple.seed, day);
  const sellable = Object.keys(PRICES).filter((k) => (inv[k] || 0) > 0).sort((a, b) => (a === hot ? -1 : b === hot ? 1 : 0));
  const owned = (k) => !!couple.unlocks?.[k];
  const sold = couple.market?.[day] || {};
  const buildings = useGame((s) => s.buildings), animals = useGame((s) => s.animals);
  const [amount, setAmount] = useState(100);

  return (
    <Modal title={t("🏪 Mercado")} wide>
      <div className="vitals-line"><span>🪙 <b>{coins}</b></span><span>🔥 {t("Hoy se paga más:")} <b>{ITEMS[hot].emoji} {ITEMS[hot].label}</b></span></div>
      <div className="tabs">
        {[['sell', t("💰 Vender")], ['seeds', t("🌱 Semillas")], ['shop', t("🛍️ Tienda")], ['up', t("⬆️ Mejoras")], ['inv', t("📈 Inversiones")]].filter(([id]) => id === 'sell' || id === 'seeds' || id === 'inv' || unlocked('market_' + id)).map(([id, l]) => <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{l}</button>)}
      </div>

      {tab === 'sell' && (<>
        <p className="sub">{t("Vended lo que os sobre. Los precios cambian cada día (▲ sube, ▼ baja) y cuanto más vendéis de lo mismo hoy, menos os pagan: repartid las ventas.")}</p>
        <div className="grid">
          {sellable.map((k) => (
            <div className={`item ${k === hot ? 'hot' : ''}`} key={k}>
              <div className="emoji">{ITEMS[k].emoji}</div>
              <h3>{ITEMS[k].label} <small>×{inv[k]}{premiumCount(couple, k) ? ` · ⭐${premiumCount(couple, k)}` : ''}</small></h3>
              <p>🪙 {marketPrice(k, couple.seed, day, sold[k] || 0, hot)} {t("c/u")} {k === hot ? '🔥' : ''}
                {(() => { const d = trendDir(k, couple.seed, day); return d ? <span className={d > 0 ? 'up' : 'down'}> {d > 0 ? '▲' : '▼'}</span> : null; })()}
                {sold[k] > 0 && <small className="hint"> · {t("saturado {0} %", [Math.round((1 - saturation(sold[k])) * 100)])}</small>}</p>
              <div className="row">
                <button className="btn primary" onClick={() => sellItem(k, 1)}>{t("Vender 1")}</button>
                {inv[k] > 1 && <button className="btn ghost" onClick={() => sellItem(k, inv[k])}>{t("Todo")}</button>}
              </div>
            </div>
          ))}
        </div>
        {!sellable.length && <p className="hint">{t("No tenéis nada que vender. Cosechad, pescad o cocinad algo.")}</p>}
      </>)}

      {tab === 'seeds' && (<>
        <p className="sub">{t("Tomás vende saquitos de {0} semillas, un {1} % más baratos que comprarlas al plantar.", [SEED_PACK.n, SEED_PACK.off * 100])}</p>
        <div className="grid">
          {Object.entries(CROPS).filter(([id]) => rareCrop(couple, id)).map(([id, c]) => (
            <div className="item" key={id}>
              <div className="emoji">{c.emoji}</div><h3>{c.label} <small>×{seedCount(couple, id)}</small></h3>
              <p>{t("Semilla 🪙 {0} · cosecha 🪙 {1}", [seedPrice(id, couple), PRICES[id]])}</p>
              <button className="btn primary" disabled={coins < packPrice(id, couple)} onClick={() => buySeeds(id)}>{t("Saquito · 🪙 {0}", [packPrice(id, couple)])}</button>
            </div>
          ))}
        </div>
        {unlocked('market_shop') && (<>
        <h3>{t("🌱 Semillas raras")}</h3>
        <div className="grid">
          {Object.entries(CROPS).filter(([, c]) => c.rare).map(([id, c]) => (
            <div className="item" key={id}>
              <div className="emoji">{c.emoji}</div><h3>{c.label}</h3>
              <p>{t("{0} min · vale 🪙 {1}", [c.growMin, PRICES[id]])}</p>
              {owned('crop_' + id) ? <div className="done-tag">{t("✅ Desbloqueada")}</div>
                : <button className="btn primary" disabled={coins < c.price} onClick={() => buyUnlock('crop:' + id)}>🪙 {c.price}</button>}
            </div>
          ))}
        </div>
        </>)}
        <p className="hint">{t("⭐ Regar durante el crecimiento mejora la cosecha: las unidades ⭐ se venden un {0} % más caras.", [PREMIUM * 100])}</p>
        <p className="hint">{t("🐛 Una de cada {0} plantas coge plaga: tócala antes de que madure o solo recuperaréis la semilla. ❄️ En invierno, lo que no es de temporada puede helarse. Dentro del invernadero no pasa nada de esto.", [Math.round(1 / RISK.pest)])}</p>
      </>)}

      {tab === 'shop' && (<>
        <h3>{t("👗 Ropa para el Vestidor")}</h3>
        <div className="grid">
          {Object.entries(AVATAR_LOCKS).map(([key, l]) => {
            const [cat, i] = key.split(':');
            const name = AVATAR_OPTS[MAP[cat]][+i];
            return (
              <div className="item" key={key}>
                <div className="emoji">{CAT[cat]}</div><h3>{name}</h3>
                {owned(lockKey(key)) ? <div className="done-tag">{t("✅ Es vuestra")}</div>
                  : l.visitor ? <p className="hint">{t("Exclusiva: la traen los visitantes del Tablón o los vecinos")}</p>
                  : <button className="btn primary" disabled={coins < l.coins} onClick={() => buyUnlock(key)}>🪙 {l.coins}</button>}
              </div>
            );
          })}
        </div>
      </>)}

      {tab === 'up' && (<>
        <h3>{t("🔧 Herramientas")}</h3>
        <div className="grid">
          {Object.entries(UPGRADES).map(([k, u]) => {
            const lv = tierOf(couple, k), max = u.costs.length;
            return (
              <div className="item" key={k}>
                <div className="emoji">{u.emoji}</div><h3>{u.label} <small>{t("nivel {0}/{1}", [lv, max])}</small></h3>
                <p>{u.desc}</p>
                {lv >= max ? <div className="done-tag">{t("✅ Al máximo")}</div>
                  : <button className="btn primary" disabled={coins < u.costs[lv]} onClick={() => buyUpgrade(k)}>{t("Mejorar")} · 🪙 {u.costs[lv]}</button>}
              </div>
            );
          })}
        </div>
        <h3>{t("📈 Habilidades")}</h3>
        <p className="sub">{t("Suben solas con el uso: pescar, cosechar y cocinar da experiencia a toda la casita.")}</p>
        <div className="skills">
          {Object.entries(SKILLS).map(([k, sk]) => {
            const xp = couple.skills?.[k] || 0, lv = skillLevel(xp);
            const lo = lv === 1 ? 0 : skillNext(lv - 1), hi = skillNext(lv);
            const pct = lv >= 10 ? 100 : Math.round(((xp - lo) / (hi - lo)) * 100);
            return (
              <div className="skill" key={k}>
                <b>{sk.emoji} {sk.label} <small>{t("nivel {0}", [lv])}</small></b>
                <div className="vbar"><div><i style={{ width: `${pct}%` }} /></div></div>
                <small className="hint">{sk.desc}</small>
              </div>
            );
          })}
        </div>
      </>)}
      {tab === 'inv' && (() => {
        const per = upkeepPerDay(buildings, animals, couple.mounts);
        const y = stallYield(couple.seed, couple.stall, day), mood = marketMood(couple.seed, day);
        const wk = weekIdx(now), iv = couple.invest, last = couple.lastInvest;
        return (<>
          <h3>{t("🧾 Gastos de la casita")}</h3>
          <p className="sub">{t("Cada día se pagan {0} 🪙: {1} por edificio, {2} por animal y algo por las monturas. Nunca os dejan por debajo de {3} 🪙.", [per, UPKEEP.building, UPKEEP.animal, UPKEEP.keep])}</p>
          <h3>{t("🏪 Puesto propio")}</h3>
          {!couple.stall ? (<>
            <p className="sub">{t("Un puesto en el mercado del pueblo que vende por vosotros: rinde unos {0} 🪙 al día según el ánimo del mercado (de la mitad a casi el doble). Guarda la caja hasta {1} días.", [STALL.base, STALL.maxDays])}</p>
            <button className="btn primary" disabled={coins < STALL.cost} onClick={buyStall}>{t("Abrir puesto · {0} 🪙", [STALL.cost])}</button>
          </>) : (<>
            <p className="sub">{t("Ánimo del mercado hoy: {0}", [mood >= 1.3 ? t("🔥 eufórico") : mood >= 0.9 ? t("🙂 animado") : t("🌧️ flojo")])}</p>
            <button className="btn primary" disabled={!y.days} onClick={collectStall}>{y.days ? t("Recoger caja · +{0} 🪙", [y.coins]) : t("Caja recogida hoy")}</button>
          </>)}
          <h3>{t("🤝 Cooperativa del valle")}</h3>
          <p className="sub">{t("Invertid entre {0} y {1} 🪙 esta semana. El lunes que viene recuperáis más… o algo menos: una de cada cuatro semanas sale mal.", [INVEST.min, INVEST.max])}</p>
          {last && <p className="hint">{t("Última: {0} 🪙 → {1} 🪙", [last.amount, last.back])}</p>}
          {!iv ? (
            <div className="row">
              <input type="range" min={INVEST.min} max={Math.max(INVEST.min, Math.min(INVEST.max, coins))} step={10} value={Math.min(amount, Math.max(INVEST.min, Math.min(INVEST.max, coins)))} onChange={(e) => setAmount(+e.target.value)} />
              <button className="btn primary" disabled={coins < INVEST.min} onClick={() => invest(amount)}>{t("Invertir {0} 🪙", [Math.min(amount, Math.min(INVEST.max, coins))])}</button>
            </div>
          ) : wk > iv.week
            ? <button className="btn primary big" onClick={claimInvest}>{t("Ver cómo ha ido · {0} 🪙 invertidas", [iv.amount])}</button>
            : <p className="hint">{t("⏳ {0} 🪙 trabajando en la cooperativa. Volved el lunes.", [iv.amount])}</p>}
        </>);
      })()}
    </Modal>
  );
}
