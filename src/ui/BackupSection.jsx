import { useEffect, useRef, useState } from 'react';
import { useGame } from '../store/gameStore';
import { backupName, backupReady, inPractice, lastBackup, leavePractice, makeBackup, markBackup, openPractice, parseBackup } from '../game/backup';
import { prepareSave, saveFile } from '../game/saveFile';
import { t } from '../i18n';

const ago = (at) => { const d = Math.floor((Date.now() - at) / 864e5); return d < 1 ? t("hoy") : d === 1 ? t("ayer") : t("hace {0} días", [d]); };

/** Ajustes → Copia de seguridad: guardar la partida en un archivo y abrir una copia para probar sin arriesgar. */
export default function BackupSection() {
  const ready = useGame(backupReady);
  const [msg, setMsg] = useState(null); // { ok, text }
  const [last, setLast] = useState(lastBackup());
  const file = useRef(null);
  useEffect(() => { prepareSave(); }, []);

  const save = async () => {
    const b = makeBackup(useGame.getState());
    try {
      await saveFile(backupName(b.at), JSON.stringify(b));
      markBackup(b.at); setLast(b.at); setMsg({ ok: true, text: t("Copia lista. Guárdala en un sitio seguro, por ejemplo en iCloud o Drive.") });
    } catch (e) {
      setMsg({ text: e?.code === 'declined' ? t("No se ha guardado la copia.") : t("Este navegador no deja guardar archivos. Abre el juego en un ordenador o en Safari y prueba otra vez.") });
    }
  };
  const open = (get) => async () => { try { openPractice(await get()); } catch (e) { setMsg({ text: e.message }); } };
  const pick = async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) await open(async () => parseBackup(await f.text()))(); };

  if (inPractice()) return (<>
    <h3>{t("🧪 Partida de prueba")}</h3>
    <p className="sub">{t("Esto es una copia. Nada de lo que hagas aquí cambia vuestra partida, y se borra al salir.")}</p>
    <div className="row"><button className="btn primary" onClick={leavePractice}>{t("Volver a mi partida")}</button></div>
  </>);
  return (<>
    <h3>{t("Copia de seguridad")}</h3>
    <p className="sub">{t("Guarda la partida entera en un archivo de tu dispositivo: casita, huerto, objetos, historia y fotos.")} {last ? t("Última copia: {0}.", [ago(last)]) : t("Todavía no has hecho ninguna.")}</p>
    <div className="row"><button className="btn primary" disabled={!ready} onClick={save}>{t("💾 Guardar una copia")}</button></div>
    <p className="sub">{t("También puedes abrir una copia como partida de prueba, solo en esta pestaña, para ver que está bien o probar cosas sin arriesgar la vuestra.")}</p>
    <div className="row">
      <button className="btn ghost" disabled={!ready} onClick={open(async () => makeBackup(useGame.getState()))}>{t("🧪 Probar con una copia de ahora")}</button>
      <button className="btn ghost" onClick={() => file.current.click()}>{t("📂 Abrir un archivo de copia")}</button>
      <input ref={file} type="file" accept=".json,application/json" hidden onChange={pick} />
    </div>
    {msg && <p className={msg.ok ? 'hint' : 'err'} role="status">{msg.text}</p>}
  </>);
}
