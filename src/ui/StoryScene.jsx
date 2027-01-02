// Escenas narradas de la historia: pantalla completa con retrato, texto que se escribe solo y toque para seguir.
// También hace de «director»: cada segundo mira si toca alguna escena (director.js) y la encola cuando no estorba.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useGame, partnerUid } from '../store/gameStore';
import { fillTokens, localZone, cityOf, clockText, minutesApart, diffText } from '../game/tz';
import { NARRATOR } from '../game/story/scenes';
import { coupleLevel, LOVE_LEVELS } from '../game/love';
import { RENOWN_SCENES } from '../game/renownScenes';
import { BOOK_TITLES, CHAPTERS, chapterLabel } from '../game/story/chapters';
import { speakerById } from '../game/story/speakers';
import { SCENES, sceneCast, scenePages, dueLoveScene, dueLetterScene, dueScenes, loadSeen, addSeen, enqueueScenes, nextScene, useScene, objectiveFor } from '../game/story/director';
import { claimStoryChapter } from '../game/actions';
import { dialogueNpc } from './DialogueModal';
import LetterPage from './LetterPage';
import { rewardChips } from './StoryPanel';
import { sfx } from '../game/audio';
import { useBoot } from '../game/boot';
import { me } from '../game/runtime';
import { serverNow } from '../game/time';
import { t } from '../i18n';

const MOODS = {
  dawn: 'linear-gradient(180deg, rgba(255,214,170,.96), rgba(176,120,120,.97))',
  day: 'linear-gradient(180deg, rgba(190,226,240,.96), rgba(236,214,170,.97))',
  dusk: 'linear-gradient(180deg, rgba(120,92,140,.96), rgba(240,150,120,.97))',
  night: 'linear-gradient(180deg, rgba(30,36,70,.95), rgba(70,60,110,.95))',
};
const DARK = new Set(['dusk', 'night']);

const noScenes = () => { try { return localStorage.getItem('nc_noscenes') === '1'; } catch { return false; } };

/** El guion de una escena: las de los niveles de renombre tienen texto propio. */
export const sceneOf = (id) => RENOWN_SCENES[id] || SCENES[id];

/** Páginas que se muestran de una escena: tarjeta de título, diálogos y, en un cierre, la tarjeta de recompensa. */
export function buildPages(id, replay = false, cast = {}) {
  const sc = sceneOf(id);
  if (!sc) return [];
  const [chId, part] = id.split('.');
  const ch = CHAPTERS.find((c) => c.id === chId);
  const pages = [];
  if (id === 'prologue') pages.push({ kind: 'card', kicker: t("Libro I"), title: t("El Valle Atrasado") });
  if (id === 'd1.intro') pages.push({ kind: 'card', kicker: t("Libro II"), title: BOOK_TITLES[2] });
  if (part === 'intro' && ch) pages.push({ kind: 'card', kicker: chapterLabel(ch), title: ch.title });
  if (chId === 'exp') pages.push({ kind: 'card', kicker: t("Expediente de estación"), title: sc.title });
  if (chId === 'love') pages.push({ kind: 'card', kicker: t("Renombre del Valle · nivel {0}", [+part]), title: LOVE_LEVELS[part - 1].name });
  (RENOWN_SCENES[id]?.pages || scenePages(id, cast)).forEach((p) => {
    pages.push({ kind: p.letter ? 'letter' : 'say', ...p });
    if (id === 'c6.outro' && p.many) pages.push({ kind: 'clocks' }); // las dos horas, lado a lado
  });
  if (id === 'c7.outro') pages.push({ kind: 'card', kicker: t("Fin del Libro I"), title: t("El Valle Atrasado") });
  if (id === 'd6.outro') pages.push({ kind: 'card', kicker: t("Fin del Libro II"), title: BOOK_TITLES[2] });
  if (part === 'outro' && ch && !replay) pages.push({ kind: 'reward', ch });
  return pages;
}

/** Dos relojes con la hora de cada ciudad y la diferencia entre ellas (se actualizan cada segundo). */
function TwoClocks({ zones }) {
  const other = useGame((s) => s.partner?.name);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(id); }, []);
  const known = zones.me && zones.partner;
  const col = (zone, who) => (
    <div className="ss-clock"><small>{cityOf(zone) || who}</small><b>{zone ? clockText(zone, now) : '--:--'}</b></div>
  );
  return (
    <div className="ss-card clocks" onClick={(e) => e.stopPropagation()}>
      <small>{t("La torre marca dos horas a la vez")}</small>
      <div className="ss-clocks">{col(zones.me, t("Tú"))}<span>🕰️</span>{col(zones.partner, other)}</div>
      <p>{known ? t("Entre las dos hay {0} de diferencia.", [diffText(minutesApart(zones.me, zones.partner, now))]) : t("Cuando entre la otra persona, aquí saldrá su hora.")}</p>
      <p>{t("Toca para continuar")}</p>
    </div>
  );
}

function Typewriter({ text, shown }) {
  return <span>{text.slice(0, shown)}<span style={{ opacity: 0 }} aria-hidden="true">{text.slice(shown)}</span></span>;
}

function Scene({ id, replay }) {
  const pages = useMemo(() => buildPages(id, replay, sceneCast(id, useGame.getState().couple)), [id, replay]);
  const sc = sceneOf(id);
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(0);
  const page = pages[i];
  const zones = useGame((s) => ({ me: localZone() || s.couple?.players?.[s.user?.uid]?.tz || null, partner: s.couple?.players?.[partnerUid(s)]?.tz || null }), (a, b) => a.me === b.me && a.partner === b.partner);
  const text = page?.kind === 'say' ? fillTokens(page.text, zones) : '';
  const len = text.length;
  useEffect(() => { setShown(0); }, [i, id]);
  useEffect(() => {
    if (!len || shown >= len) return;
    const h = setTimeout(() => setShown((n) => Math.min(len, n + 2)), 22);
    return () => clearTimeout(h);
  }, [shown, len]);
  const last = i >= pages.length - 1;
  const finish = () => {
    if (!replay) { const g = useGame.getState(); if (g.coupleId && g.user?.uid) addSeen(g.coupleId, g.user.uid, [id]); } // se da por vista al terminarla (o saltarla), no al encolarla
    nextScene();
  };
  const advance = () => {
    if (!page) return finish();
    if (page.kind === 'reward') return; // el botón de recompensa cierra
    if (shown < len) { setShown(len); return; }
    sfx('pop');
    if (last) finish(); else { setI(i + 1); setShown(0); }
  };
  const skip = (e) => {
    e.stopPropagation();
    const r = pages.findIndex((p) => p.kind === 'reward');
    if (r >= 0) setI(r); else finish();
  };
  const box = useRef();
  useEffect(() => { document.activeElement?.blur?.(); box.current?.focus?.({ preventScroll: true }); }, []); // el foco pasa a la escena: Enter/Espacio avanzan, no activan botones de debajo
  useEffect(() => {
    const k = (e) => { if (/^(INPUT|TEXTAREA|BUTTON|SELECT)$/.test(e.target?.tagName || '')) return; if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); advance(); } };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });
  const couple = useGame((s) => s.couple);
  const obj = useMemo(() => objectiveFor({ couple }), [couple]);
  useEffect(() => { if (!page) finish(); }, [page]); // escena sin páginas: no se queda colgada
  if (!page) return null;
  const c = page.kind === 'say' && page.who !== NARRATOR ? speakerById[page.who] : null;
  const mood = sc.mood || 'day';
  const ink = DARK.has(mood) ? '#fff7ec' : '#4a3828';
  const showGuide = page.kind === 'say' && last && !id.endsWith('.outro') && id !== 'prologue' && !/^(love|exp)\./.test(id) && obj;
  return (
    <div className="story-scene" ref={box} tabIndex={-1} role="dialog" aria-label={t("Escena de la historia")} onClick={advance} style={{ background: MOODS[mood] || MOODS.day, color: ink }}>
      <div className="ss-bar top" /><div className="ss-bar bottom" />
      <button className="ss-skip" onClick={skip}>{t("Saltar ⏭")}</button>
      <div className="ss-body" key={`${id}-${i}`}>
        {page.kind === 'card' && (
          <div className="ss-card">
            <small>{page.kicker}</small>
            <h1>{page.title}</h1>
            <p>{t("Toca para continuar")}</p>
          </div>
        )}
        {page.kind === 'say' && (
          <div className={`ss-say ${c ? 'npc' : 'narr'}`}>
            {c && (
              <div className="ss-who">
                <div className="ss-face">{c.emoji}</div>
                <div><b>{c.name}</b><small>{c.role}</small></div>
              </div>
            )}
            <p className={c ? '' : 'narr-text'}>{!c && <span className="ss-ico">📜</span>}<Typewriter text={text} shown={shown} /></p>
            {showGuide && shown >= len && (
              <div className="ss-guide">🎯 <b>{t("Ahora")}:</b> {obj.text}</div>
            )}
            <div className="ss-next">{shown >= len ? (last ? (/^(love|exp)\./.test(id) ? t("Toca para continuar") : t("Toca para empezar ▶")) : '▶') : ''}</div>
          </div>
        )}
        {page.kind === 'letter' && <LetterPage letter={page.letter} />}
        {page.kind === 'clocks' && <TwoClocks zones={zones} />}
        {page.kind === 'reward' && (
          <div className="ss-card reward" onClick={(e) => e.stopPropagation()}>
            <small>{t("Capítulo completado")}</small>
            <h1>📜 {page.ch.title}</h1>
            <div className="costs">{rewardChips(page.ch.reward).map((x) => <span key={x} className="chip">{x}</span>)}</div>
            <button className="btn primary big" onClick={() => { claimStoryChapter(page.ch.id); finish(); }}>{t("🎁 Recibir")}</button>
          </div>
        )}
      </div>
      <div className="ss-dots">{pages.map((p, k) => <i key={k} className={k === i ? 'cur' : k < i ? 'done' : ''} />)}</div>
    </div>
  );
}

const loveShown = new Set(), letterShown = new Set();

export default function StoryScene() {
  const cur = useScene((s) => s.cur);
  const replay = useScene((s) => s.replay);
  const uid = useGame((s) => s.user?.uid);
  const coupleId = useGame((s) => s.coupleId);
  const entered = useBoot((s) => s.entered);
  const ready = useGame((s) => !!s.couple) && entered; // la historia es lo PRIMERO que se ve al entrar (antes del avatar y del tutorial)
  useEffect(() => {
    if (!ready || !uid || !coupleId) return;
    const id = setInterval(() => {
      const s = useGame.getState(), sc = useScene.getState();
      if (noScenes() || !useBoot.getState().entered || s.chatOpen || s.panel || dialogueNpc() || sc.cur || sc.queue.length) return;
      const seen = loadSeen(coupleId, uid), { play, mark } = dueScenes(s, seen);
      // una escena de renombre por visita, y nunca antes de que haya empezado la historia
      const love = !play.length && !loveShown.has(coupleId) && seen.size > 0 && dueLoveScene(coupleLevel(s.couple), seen);
      if (love) { loveShown.add(coupleId); play.push(love); }
      // las del expediente, cuando no hay otra cosa: cada persona las ve en su dispositivo, aunque la otra ya las haya leído
      const idle = !s.play && !s.photoMode && !me.fish; // el sexto sello lo puede poner la otra persona: no se tapa lo que se esté haciendo
      const exp = !play.length && idle && seen.size > 0 && dueLetterScene(s.couple, seen);
      // una carta atrasada por visita (en un aparato nuevo saldrían todas seguidas); la recién ganada sale siempre
      const k = exp && /^exp\.carta(\d)$/.exec(exp)?.[1], old = k && serverNow() - (s.couple.expediente[k].s6 || 0) > 600000;
      if (exp && !(old && letterShown.has(coupleId))) { if (k) letterShown.add(coupleId); play.push(exp); }
      if (!play.length && !mark.length) return;
      if (mark.length) addSeen(coupleId, uid, mark);
      if (play.length) enqueueScenes(play);
    }, 400);
    return () => clearInterval(id);
  }, [ready, uid, coupleId]);
  if (!cur || !entered) return null;
  return <Scene key={cur} id={cur} replay={replay} />;
}
