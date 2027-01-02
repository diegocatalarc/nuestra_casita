import { useEffect, useState } from 'react';
import { useGame } from '../store/gameStore';
import { albumLimit, captionPhoto, deleteMemory, hangPhoto, openCamera } from '../game/actions';
import { CAPTION_MAX, albumPhotos } from '../game/photo';
import { SEASONS } from '../game/constants';
import { lang, t } from '../i18n';
import Modal from './Modal';
import { prepareSave, saveFile } from '../game/saveFile';

const fmt = (at) => new Date(at || Date.now()).toLocaleDateString(lang === 'en' ? 'en' : 'es', { day: 'numeric', month: 'long', year: 'numeric' });

function Photo({ m, list, go }) {
  const players = useGame((s) => s.couple?.players);
  const hasRoom = useGame((s) => Object.values(s.buildings).some((b) => b.type === 'memory'));
  const [text, setText] = useState(m.title || '');
  const [ask, setAsk] = useState(false);
  useEffect(() => { prepareSave(); }, []);
  useEffect(() => { setText(m.title || ''); setAsk(false); }, [m.id, m.title]);
  const i = list.findIndex((x) => x.id === m.id);
  const download = async () => {
    const jpg = new Blob([Uint8Array.from(atob(m.image.split(',')[1]), (c) => c.charCodeAt(0))], { type: 'image/jpeg' });
    try { await saveFile(`nuestra-casita-${new Date(m.at || 0).toISOString().slice(0, 10)}.jpg`, jpg); } catch (e) { if (e?.code !== 'declined') useGame.getState().toast(t("Este navegador no deja guardar archivos. Abre el juego en un ordenador o en Safari y prueba otra vez.")); }
  };
  const save = () => { if (text.trim() !== (m.title || '')) captionPhoto(m.id, text); };
  return (
    <div className="album-one">
      <div className="album-nav">
        <button className="btn ghost" onClick={() => go(null)}>{t("← Álbum")}</button>
        <span><button className="btn ghost" disabled={i <= 0} onClick={() => go(list[i - 1].id)} aria-label={t("Foto más nueva")}>‹</button> {i + 1}/{list.length} <button className="btn ghost" disabled={i >= list.length - 1} onClick={() => go(list[i + 1].id)} aria-label={t("Foto más antigua")}>›</button></span>
      </div>
      <figure className="polaroid big"><img src={m.image} alt={m.title || t("Foto")} />
        <input maxLength={CAPTION_MAX} placeholder={t("Escribe una frase (opcional)")} value={text} onChange={(e) => setText(e.target.value)} onBlur={save} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
      </figure>
      <p className="hint">{SEASONS[m.season]?.emoji} {t("Día")} {m.day} · {fmt(m.at)} · 📷 {players?.[m.by]?.name || '…'}{m.both ? ` · ${t("👥 en compañía")}` : ''}</p>
      <div className="row">
        <button className="btn" onClick={() => { hangPhoto(m.id, !m.hung); useGame.getState().toast(m.hung ? t("Foto descolgada: sigue en el álbum") : hasRoom ? t("🖼️ Enmarcada en la Sala de recuerdos") : t("🖼️ Enmarcada junto a la casita (con la Sala de recuerdos irá allí)")); }}>{m.hung ? t("🖼️ Descolgar") : t("🖼️ Enmarcar en casa")}</button>
        <button className="btn ghost" onClick={download}>{t("⬇️ Descargar")}</button>
        {ask ? <button className="btn danger" onClick={() => { deleteMemory(m.id); go(null); }}>{t("Sí, borrarla para toda la casita")}</button> : <button className="btn ghost" onClick={() => setAsk(true)}>{t("🗑 Quitar")}</button>}
      </div>
    </div>
  );
}

export default function AlbumPanel() {
  const memories = useGame((s) => s.memories);
  const [id, setId] = useState(null);
  const list = albumPhotos(memories);
  const m = id && list.find((x) => x.id === id);
  return (
    <Modal title={t("📸 Álbum de fotos")} wide>
      {m ? <Photo m={m} list={list} go={setId} /> : (<>
        <div className="album-head"><button className="btn primary" onClick={openCamera}>{t("📷 Hacer una foto")}</button><small>{t("{0} de {1} fotos", [list.length, albumLimit()])}</small></div>
        {!list.length && <p className="sub">{t("Aquí se guardarán vuestras fotos. Poneos guapos, elegid una pose y ¡clic!")}</p>}
        <div className="album">{list.map((x) => (
          <button key={x.id} className="polaroid" onClick={() => setId(x.id)}><img src={x.image} alt={x.title || t("Foto")} loading="lazy" /><span>{x.title || fmt(x.at)}</span>{x.hung && <em>🖼️</em>}</button>
        ))}</div>
      </>)}
    </Modal>
  );
}
