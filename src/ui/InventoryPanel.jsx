import { useGame } from '../store/gameStore';
import { CROPS, FARM_RES, ITEMS, RESOURCES, SIERRA_RES } from '../game/constants';
import { premiumCount, seedCount } from '../game/garden';
import { knowsSalt } from '../game/nooks';
import { knowsAzurite } from '../game/nooksWild';
import Modal from './Modal';
import MiniMesa from './MiniMesa';
import { t } from '../i18n';

export default function InventoryPanel() {
  const inv = useGame((s) => s.couple?.inventory) || {};
  const couple = useGame((s) => s.couple);
  const seeds = Object.keys(CROPS).filter((k) => seedCount(couple, k));
  const keys = Object.keys(ITEMS).filter((k) => (k !== 'salt' || knowsSalt(couple)) && (k !== 'azurite' || knowsAzurite(couple))); // lo secreto no se anuncia
  return (
    <Modal title={t("🎒 Mochila compartida")}>
      <p className="sub">{t("Todo lo que recojáis es de toda la casita.")}</p>
      <MiniMesa />
      {seeds.length > 0 && <div className="costs">{t("🌱 Semillas")} {seeds.map((k) => <span className="chip" key={k}>{CROPS[k].emoji} ×{seedCount(couple, k)}</span>)}</div>}
      <div className="inv">
        {keys.map((k) => (
          <div key={k} className={`inv-cell ${(inv[k] || 0) === 0 ? 'zero' : ''}`}>
            <span className="emoji">{ITEMS[k].emoji}</span>
            <b>{inv[k] || 0}</b><small>{ITEMS[k].label}{premiumCount(couple, k) ? ` ⭐${premiumCount(couple, k)}` : ''}</small>
            {SIERRA_RES[k] || FARM_RES[k] ? <small className="inv-from">{(SIERRA_RES[k] || FARM_RES[k]).from}</small> : k in RESOURCES ? null : <i className="tag">{t("cosecha")}</i>}
          </div>
        ))}
      </div>
    </Modal>
  );
}
