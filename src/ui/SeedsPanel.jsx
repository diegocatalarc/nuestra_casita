import { useState } from 'react';
import { useGame } from '../store/gameStore';
import { CROPS } from '../game/constants';
import { SEEDS_SAVED, VARIETIES, cropName, crossesFor, isKnown, seedBlock, varietyName, varietyOf } from '../game/varieties';
import { crossSeeds, saveSeed } from '../game/actions';
import { t } from '../i18n';
import Modal from './Modal';
import { Thing } from './Thing';
import { SeedSay } from './FieldLesson';
import './seeds.css';

const WHY = { young: t("Aún no está madura."), lost: t("Se ha perdido."), dry: t("Nadie la regó mientras crecía.") };
const faceOf = (c) => { const v = varietyOf(c); return CROPS[c.type].emoji + (v ? VARIETIES[v].mark : ''); };

/** Lo que se puede hacer con una planta madura: guardar su semilla o cruzarla con una vecina (actions/seeds.js). */
export default function SeedsPanel() {
  const couple = useGame((s) => s.couple), crops = useGame((s) => s.crops), at = useGame((s) => s.seedAt), now = useGame((s) => s.now);
  const [busy, setBusy] = useState(false);
  const c = crops[at], why = seedBlock(c, now);
  if (why && why !== 'dry') return <Modal title={t("🫙 Semillas")}><p className="sub">{t("Esta planta ya no está lista: elige otra.")}</p></Modal>;
  const run = (f) => async () => { setBusy(true); await f(); setBusy(false); };
  const list = crossesFor(crops, c, now), name = cropName(couple, c);
  return (
    <Modal title={`🫙 ${name}`}>
      <SeedSay />
      {why === 'dry' && <p className="seed-warn">{t("💧 A esta planta nadie la regó mientras crecía, y así no da semilla. Coséchala con ✋ y riega la próxima a media crecida.")}</p>}
      <button className="seed-act" data-act="save" disabled={busy || !!why} onClick={run(() => saveSeed(at))}>
        <span className="emoji">{faceOf(c)}</span>
        <span><b>{t("Guardar semilla")}</b><small>{t("+{0} semillas ({1}), en lugar de cosecharla", [SEEDS_SAVED, name])}</small></span>
      </button>
      {list.map(({ c: n, id, block }) => {
        const known = isKnown(couple, id);
        return (
          <button key={n.id} className="seed-act" data-act="cross" disabled={busy || !!why || !!block} onClick={run(() => crossSeeds(at, n.id))}>
            {known ? <span className="pic"><Thing id={`vr.${id}`} emoji={VARIETIES[id].emoji} /></span> : <span className="emoji q">¿?</span>}
            <span>
              <b>{t("Cruzar con {0} {1}", [faceOf(n), cropName(couple, n)])}</b>
              <small>{block ? WHY[block] : known ? t("+{0} semillas ({1}). Se gastan las dos plantas.", [SEEDS_SAVED, varietyName(couple, id)]) : t("{0} Se gastan las dos plantas.", [VARIETIES[id].hint])}</small>
            </span>
          </button>
        );
      })}
      {!list.length && <p className="sub seed-tip">{t("Para cruzarla necesita al lado otro cultivo con el que se entienda. En 📔 Cuaderno hay pistas.")}</p>}
    </Modal>
  );
}
