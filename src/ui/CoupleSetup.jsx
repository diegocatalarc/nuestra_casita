import { useState } from 'react';
import { explainError } from '../game/errors';
import LangSwitch from './LangSwitch';
import { t } from '../i18n';

export default function CoupleSetup({ user, onCreate, onJoin, onSignOut, code, onContinue }) {
  const [input, setInput] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (fn) => {
    setBusy(true); setErr('');
    try { await fn(); } catch (e) { setErr(explainError(e)); } finally { setBusy(false); }
  };

  if (code) {
    return (
      <div className="screen login">
      <LangSwitch className="corner" />
        <div className="card center">
          <div className="logo">🏡</div>
          <h2>{t("¡La casita está lista!")}</h2>
          <p className="sub">{t("Puedes jugar por tu cuenta. Si quieres compañía, comparte este código:")}</p>
          <div className="code">{code}</div>
          <button className="btn ghost" onClick={() => navigator.clipboard?.writeText(code)}>{t("Copiar código")}</button>
          <button className="btn primary big" onClick={onContinue}>{t("Entrar a la casita")}</button>
        </div>
      </div>
    );
  }

  return (
    <div className="screen login">
      <LangSwitch className="corner" />
      <div className="card">
        <h2>{t("Hola,")} {user.name} 👋</h2>
        <p className="sub">{t("Puedes vivir aquí por tu cuenta o con otra persona. ¿Empiezas una casita nueva o te están esperando?")}</p>
        <div className="two">
          <div className="box">
            <h3>{t("🏡 Crear una casita")}</h3>
            <p>{t("Empieza una partida nueva. Tendrás un código por si quieres invitar a alguien.")}</p>
            <button className="btn primary" disabled={busy} onClick={() => run(onCreate)}>{t("Crear")}</button>
          </div>
          <div className="box">
            <h3>{t("🔑 Unirme con un código")}</h3>
            <input placeholder={t("CÓDIGO")} value={input} maxLength={6} onChange={(e) => setInput(e.target.value.toUpperCase())} />
            <button className="btn primary" disabled={busy || input.length < 6} onClick={() => run(() => onJoin(input))}>{t("Unirme")}</button>
          </div>
        </div>
        {err && <div className="err">{err}</div>}
        <button className="link" onClick={onSignOut}>{t("Cambiar de cuenta")}</button>
      </div>
    </div>
  );
}
