import { useEffect, useRef, useState } from 'react';
import { t } from '../i18n';
import { useGame } from '../store/gameStore';
import { ICON } from '../game/menu';
import { openCamera } from '../game/actions';
import { Ico } from './Ico';
import { menuText, useNewMark, useShown } from './Menu';
import { DuoButtons } from './Duo';
import { EMOTES, playEmote } from '../game/emotes';

export { playEmote };

/** Textos de cada gesto (se evalúan al pintar, para que cambien con el idioma). */
export function emoteLabels() {
  return {
    wave: t("Saludar"),
    dance: t("Bailar"),
    clap: t("Aplaudir"),
    hug: t("Abrazo"),
    laugh: t("Reír"),
    heart: t("Corazón"),
    surprise: t("¡Sorpresa!"),
    sleep: t("Dormir"),
    cheer: t("¡Celebrar!"),
    sad: t("Triste"),
    think: t("Pensar"),
    stretch: t("Estirarse"),
    bow: t("Reverencia"),
    point: t("¡Mira!"),
    angry: t("Enfado"),
  };
}

/** Medalla 😊 junto al chat: gestos, gestos de dos, la cámara y los regalos escondidos. */
export default function Emotes({ style, unlocked }) {
  const [open, setOpen] = useState(false);
  const panel = useGame((s) => s.panel);
  const btn = useRef();
  useEffect(() => { if (panel) setOpen(false); }, [panel]);
  useEffect(() => {
    if (!open) return undefined;
    const k = (e) => { if (e.code === 'Escape') { setOpen(false); btn.current?.focus({ preventScroll: true }); } };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [open]);
  const txt = emoteLabels(), names = menuText(), shown = useShown(unlocked), { isNew, seen } = useNewMark(), extra = ['photo', 'gifts'].filter(shown);
  return (
    <div className="emotes" style={style}>
      {open && <div className="menu-catch" onClick={() => setOpen(false)} />}
      {open && (
        <div role="menu" aria-label={t("Gestos")} className="emotes-pop">
          {extra.length > 0 && <div className="emotes-top">{extra.map((id) => <button key={id} role="menuitem" data-item={id} onClick={() => { setOpen(false); seen(id); if (id === 'photo') openCamera(); else useGame.getState().set({ panel: 'gifts' }); }}><Ico id={ICON[id]} /><b>{names[id][0]}</b>{isNew(id) && <em className="ribbon">{t("Nuevo")}</em>}</button>)}</div>}
          {EMOTES.map((e) => <button key={e.id} role="menuitem" aria-label={txt[e.id]} onClick={() => { playEmote(e.id); setOpen(false); }}><span>{e.emoji}</span><small>{txt[e.id]}</small></button>)}
          <DuoButtons onPick={() => setOpen(false)} />
        </div>
      )}
      <button ref={btn} className="medal" aria-expanded={open} aria-label={t("Emotes")} title={t("Gestos")} onClick={() => setOpen((o) => !o)}><Ico id="gestos" />{extra.some(isNew) && <em className="seal" />}</button>
    </div>
  );
}
