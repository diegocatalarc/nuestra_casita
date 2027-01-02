import { useEffect, useState } from 'react';
import { useGame } from '../store/gameStore';
import { waystonesFor } from '../game/travel';
import { travelTo } from '../game/actions';
import Modal from './Modal';
import { t } from '../i18n';

/** Destinos del poste de viaje (y fundido al viajar). */
export default function TravelModal() {
  const from = useGame((s) => s.travelFrom);
  const fade = useGame((s) => s.travelFade);
  const world = useGame((s) => s.world);
  const couple = useGame((s) => s.couple);
  const [fading, setFading] = useState(false);
  useEffect(() => { if (!fade) return; setFading(true); const id = setTimeout(() => setFading(false), 750); return () => clearTimeout(id); }, [fade]);
  const veil = <div className={`travel-fade ${fading ? 'on' : ''}`} />;
  if (!from) return veil;
  const list = waystonesFor(world, couple);
  const here = list.find((w) => w.id === from);
  const dest = list.filter((w) => w.id !== from);
  const close = () => useGame.setState({ travelFrom: null });
  return (<>
    {veil}
    <Modal title={t("🪧 Poste de viaje · {0}", [here?.label || ''])} onClose={close}>
      <p className="sub">{t("¿A dónde vais? Si vas en montura, viene contigo.")}</p>
      <div className="list">
        {dest.map((w) => (
          <button key={w.id} className={`btn ${w.active ? 'primary' : 'ghost'} big`} disabled={!w.active} onClick={() => travelTo(w.id)}>
            {w.active ? `🪧 ${w.label}` : t("🔒 {0} · activad su poste allí", [w.label])}
          </button>
        ))}
        {!dest.length && <p className="hint">{t("Activad postes en otras zonas para viajar entre ellos.")}</p>}
      </div>
    </Modal>
  </>);
}
