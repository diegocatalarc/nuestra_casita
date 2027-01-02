import { useState } from 'react';
import { useGame } from '../store/gameStore';
import { readLetter } from '../game/actions';
import Modal from './Modal';
import { t } from '../i18n';

const fmt = (at) => new Date(at).toLocaleString([], { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/** Las cartas que os escribisteis: solo para leerlas (ya no se envían nuevas). */
export default function MailboxPanel() {
  const [tab, setTab] = useState('in');
  const uid = useGame((s) => s.user.uid);
  const mailbox = useGame((s) => s.mailbox);
  const players = useGame((s) => s.couple.players) || {};
  const all = Object.values(mailbox).sort((a, b) => b.at - a.at);
  const inbox = all.filter((m) => m.to === uid), sent = all.filter((m) => m.from === uid);
  const unread = inbox.filter((m) => !m.readAt).length;
  const name = (id) => players[id]?.name || t("otra persona");

  const Letter = ({ m, mine }) => (
    <div className={`letter ${!mine && !m.readAt ? 'new' : ''}`} onClick={() => !mine && readLetter(m.id)}>
      <div className="l-head"><b>{mine ? t("Para {0}", [name(m.to)]) : t("De {0}", [name(m.from)])}</b><small>{fmt(m.at)}{mine && m.readAt ? t(" · leída ✓") : ''}</small></div>
      {m.text && <p>{m.text}</p>}
      {m.image && <img src={m.image} alt="" className="preview" />}
      {!mine && !m.readAt && <span className="chip">{t("Toca para marcarla como leída")}</span>}
    </div>
  );

  if (!all.length) return <Modal title={t("📬 Buzón")}><p className="sub">{t("El buzón está vacío. El valle escribe cuando tiene algo que contar: míralo en 📖 Diario del Valle.")}</p></Modal>;
  const list = tab === 'in' ? inbox : sent;
  return (
    <Modal title={t("📬 Cartas guardadas")} wide>
      <p className="sub">{t("Las cartas que se escribieron en esta casita. Se quedan aquí para releerlas.")}</p>
      <div className="tabs">
        <button className={tab === 'in' ? 'on' : ''} onClick={() => setTab('in')}>{t("Recibidas")}{unread ? ` (${unread})` : ''}</button>
        <button className={tab === 'out' ? 'on' : ''} onClick={() => setTab('out')}>{t("Enviadas")}</button>
      </div>
      {list.length ? <div className="letters">{list.map((m) => <Letter key={m.id} m={m} mine={tab === 'out'} />)}</div> : <p className="hint">{t("No hay cartas aquí.")}</p>}
    </Modal>
  );
}
