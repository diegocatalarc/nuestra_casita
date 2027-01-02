import { useState } from 'react';
import { useGame } from '../store/gameStore';
import { CROPS } from '../game/constants';
import { NAME_MAX, SEEDS_SAVED, VARIETIES, isKnown, varietyName, varSeedCount } from '../game/varieties';
import { nameVariety } from '../game/actions';
import { t } from '../i18n';
import Modal from './Modal';
import { Thing } from './Thing';
import './seeds.css';

/** Nombre de una variedad. Vacío, se queda el de fábrica. */
function NameForm({ id, first, onDone }) {
  const couple = useGame((s) => s.couple), v = VARIETIES[id];
  const [name, setName] = useState(varietyName(couple, id)), [busy, setBusy] = useState(false);
  const save = async (e) => { e.preventDefault(); setBusy(true); const ok = await nameVariety(id, name); setBusy(false); if (ok) onDone(); };
  return (
    <form className="seed-name" onSubmit={save}>
      <label>{t("Nombre de la variedad")}<input value={name} maxLength={NAME_MAX} placeholder={v.label} autoComplete="off" onChange={(e) => setName(e.target.value)} /></label>
      <div className="row">
        <button className="btn primary" disabled={busy}>{t("Guardar nombre")}</button>
        <button type="button" className="btn ghost" disabled={busy} onClick={onDone}>{first ? t("Dejar «{0}»", [varietyName(couple, id)]) : t("Cancelar")}</button>
      </div>
    </form>
  );
}

function Card({ id, couple }) {
  const [edit, setEdit] = useState(false), v = VARIETIES[id], known = isKnown(couple, id);
  return (
    <li className={`seed-card ${known ? '' : 'dark'}`} data-variety={id}>
      <span className="pic"><Thing id={`vr.${id}`} emoji={v.emoji} /></span>
      {known ? (
        <div>
          <h3>{varietyName(couple, id)}<button className="link" onClick={() => setEdit(!edit)} aria-label={t("Cambiar el nombre de {0}", [varietyName(couple, id)])}>✏️</button></h3>
          <p>{v.effect}</p>
          <small>{v.parents.map((p) => `${CROPS[p].emoji} ${CROPS[p].label}`).join(' + ')}</small>
          <small>{t("🫙 {0} semillas · cuenta como {1}", [varSeedCount(couple, id), CROPS[v.crop].label.toLowerCase()])}</small>
          {edit && <NameForm id={id} onDone={() => setEdit(false)} />}
        </div>
      ) : <div><h3>¿?</h3><p>{v.hint}</p></div>}
    </li>
  );
}

/** Cuaderno de variedades. La primera vez que sale una (`seedNew`), se abre aquí para ponerle nombre. */
export default function SeedBookPanel() {
  const couple = useGame((s) => s.couple), fresh = useGame((s) => s.seedNew), set = useGame((s) => s.set);
  const close = () => set({ panel: null, seedNew: null }), ids = Object.keys(VARIETIES), n = ids.filter((id) => isKnown(couple, id)).length;
  if (fresh && isKnown(couple, fresh)) return (
    <Modal title={t("🌼 ¡Una variedad nueva!")} onClose={close}>
      <div className="seed-new">
        <span className="pic big"><Thing id={`vr.${fresh}`} emoji={VARIETIES[fresh].emoji} /></span>
        <h3>{VARIETIES[fresh].label}</h3>
        <p>{VARIETIES[fresh].effect}</p>
        <p className="sub">{t("Tienes {0} semillas: se plantan desde 🌱 Plantar. ¿Le pones nombre?", [SEEDS_SAVED])}</p>
      </div>
      <NameForm id={fresh} first onDone={close} />
    </Modal>
  );
  return (
    <Modal title={t("📔 Cuaderno de variedades")} onClose={close}>
      <p className="sub">{t("{0} de {1} descubiertas. Con 🫙 Semillas, toca una planta madura y regada que tenga al lado otro cultivo con el que se entienda.", [n, ids.length])}</p>
      <ul className="seed-book">{ids.map((id) => <Card key={id} id={id} couple={couple} />)}</ul>
    </Modal>
  );
}
