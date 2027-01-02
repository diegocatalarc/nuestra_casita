import { useState } from 'react';
import { useGame } from '../store/gameStore';
import { CROPS, DISHES, ITEMS } from '../game/constants';
import { dayUTC, vitals } from '../game/logic';
import { starred, STAR_ENERGY } from '../game/cookDuo';
import { seedCount, seedPrice } from '../game/garden';
import { PROJECTS } from '../game/story/projects';
import { castById } from '../game/story/characters';
import { BREAD, CAFE_PAY, SHOPS, cafePay, dishOfDay, nextShopStars, seedDayPrice, seedOfDay, seedsLeft } from '../game/town';
import { buySeedOfDay, eatBread, sellDishOfDay } from '../game/actions';
import Modal from './Modal';
import { t } from '../i18n';

const Row = ({ emoji, title, children }) => (
  <div className="evcard"><div className="ev-head"><span className="npc">{emoji}</span><div><b>{title}</b><small>{children}</small></div></div></div>
);

function Bakery({ couple, uid, now, day }) {
  const done = couple.services?.bakery?.[uid] === day, inv = couple.inventory || {}, full = vitals(couple.players?.[uid], now).energy > 95;
  return (<>
    <p className="say">{done ? t("«¿Estaba bueno? Mañana, otra hornada. La masa no perdona un día.»") : t("«Recién hecho. Tú pones el huevo y yo, el horno de mi abuela.»")}</p>
    <Row emoji="🥖" title={t("Pan del día")}>{t("+{0} ⚡ de energía · uno al día por persona", [BREAD.energy])}</Row>
    <p className="sub">{t("Cuesta {0} 🥚 y {1} 🪙 · tenéis {2} 🥚 y {3} 🪙", [BREAD.cost.egg, BREAD.coins, inv.egg || 0, Math.floor(couple.coins || 0)])}</p>
    <button className="btn primary" disabled={done || full || !(inv.egg >= BREAD.cost.egg) || !(couple.coins >= BREAD.coins)} onClick={eatBread}>{done ? t("✅ Hoy ya has tomado tu pan") : full ? t("Tienes toda la energía: vuelve luego") : t("🥖 Tomar el pan")}</button>
  </>);
}

function Store({ couple, day, season }) {
  const id = seedOfDay(couple, day, season), left = seedsLeft(couple, day), price = seedDayPrice(couple, id), coins = couple.coins || 0, c = CROPS[id];
  return (<>
    <p className="say">{left ? t("«Cada día saco un saco distinto a la puerta. El de hoy, casi regalado. No se lo digan a la caja.»") : t("«Se han llevado el saco entero. Mañana saco otro. ¡Y no estoy a punto de cerrar!»")}</p>
    <Row emoji={c.emoji} title={t("Semilla del día: {0}", [c.label])}>{t("{0} 🪙 cada una, en lugar de {1} · quedan {2} · tenéis {3}", [price, seedPrice(id, couple), left, seedCount(couple, id)])}</Row>
    <div className="row">
      {[1, 5, 10].map((n) => <button key={n} className={`btn ${n === 5 ? 'primary' : 'ghost'}`} disabled={left < n || coins < price * n} onClick={() => buySeedOfDay(n)}>{t("Comprar {0} · {1} 🪙", [n, price * n])}</button>)}
    </div>
    <small className="hint">{t("Como mucho 10 al día entre toda la casita. Para plantarlas: 🌱 Plantar.")}</small>
  </>);
}

function Cafe({ couple, day }) {
  const id = dishOfDay(couple, day), d = DISHES[id], done = couple.services?.cafe === day, n = couple.inventory?.[id] || 0, stars = nextShopStars(couple, id), s = starred(couple, id);
  return (<>
    <p className="say">{done ? t("«Se lo comió el fantasma de la mesa cuatro. Ha dejado propina, creo.»") : t("«Cada día pinto un plato en la pizarra. Si alguien lo trae bien hecho, se paga como un cuadro.»")}</p>
    <Row emoji={d.emoji} title={t("Plato del día: {0}", [d.label])}>{Object.keys(CAFE_PAY).map((k) => `${'⭐'.repeat(k)} ${cafePay(id, k)} 🪙`).join(' · ')}</Row>
    <p className="sub">{t("Lleva {0}. Tenéis {1}.", [Object.entries(d.need).map(([k, v]) => `${v} ${ITEMS[k].emoji}`).join(' + '), n ? `${n} ${d.emoji}` : t("ninguno")])}{s.s3 + s.s2 > 0 && !done ? ` ${t("Entregarás el mejor: {0} (al comerlo daría +{1} ⚡ extra).", ['⭐'.repeat(stars), STAR_ENERGY[stars]])}` : ''}</p>
    <button className="btn primary" disabled={done || n < 1} onClick={sellDishOfDay}>{done ? t("✅ Plato de hoy entregado") : n ? t("{0} Entregar por {1} 🪙", [d.emoji, cafePay(id, stars)]) : t("Cocínalo en 🍽️ Comer y vuelve")}</button>
  </>);
}

const BODY = { bakery: Bakery, store: Store, cafe: Cafe };

/** Una tienda del pueblo, ya reparada (store.shopId). Se entra tocando el edificio, hablando con quien la lleva o desde «Hoy». */
export default function ShopPanel() {
  const id = useGame((s) => s.shopId);
  const couple = useGame((s) => s.couple);
  const uid = useGame((s) => s.user.uid);
  const now = useGame((s) => s.now);
  const [season] = useState(() => useGame.getState().env.season);
  const Body = BODY[id];
  if (!Body) return null;
  return (
    <Modal title={`${SHOPS[id].emoji} ${PROJECTS[id].label}`}>
      <small>{t("Atiende {0}", [castById[SHOPS[id].npc].name])}</small>
      <Body couple={couple} uid={uid} now={now} day={dayUTC(now)} season={season} />
    </Modal>
  );
}
