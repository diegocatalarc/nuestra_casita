import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useGame } from '../store/gameStore';
import { rareCrop } from '../game/logic';
import { CROPS, RESOURCES, SEASONS, WEATHER_EMOJI, WEATHER_LABEL, DECOR, BUILDINGS } from '../game/constants';
import { fmtHour, fmtDuration } from '../game/time';
import MemoriesPanel, { MemoryViewer } from './MemoriesPanel';
import ChatPanel from './ChatPanel';
import ChatFab from './ChatFab';
import TouchControls, { isTouchDevice } from './TouchControls';
import StoryPanel from './StoryPanel';
import StoryScene from './StoryScene';
import InstallPrompt from './InstallPrompt';
import Objective from './Objective';
import Emotes from './Emotes';
import { DuoBar } from './Duo';
import Play from './Play';
import PhotoMode from './PhotoMode';
import DialogueModal from './DialogueModal';
import { jobList } from '../game/logic';
import { respondDate, dateCondition } from '../game/actions';
import { warmth } from '../game/logic';
import { DATES, ITEMS, MOUNTS } from '../game/constants';
import Modal from './Modal';
import { me as meRt } from '../game/runtime';
import { eventsFor, meteorActive, dayUTC } from '../game/logic';
import NewsModal from './NewsModal';
import DaySummaryModal from './DaySummaryModal';
import TravelModal from './TravelModal';
import { isNewTab, markTab, tabSeen } from './news';
import { useUnlocked } from './useUnlocked';
import { loveProgress } from '../game/love';
import LovePanel from './LovePanel';
import { seedCount, seedPrice } from '../game/garden';
import { FEATURE_CHAPTER, progressiveMode } from '../game/unlocks';
import Tutorial from './Tutorial';
import AwayModal from './AwayModal';
import { weeklyGoals, weekKey } from '../game/logic';
import { goalProgress } from '../game/actions';
import { hug, wave, openCamera, goSleep, wake, reelIn, cancelFish, leaveBoat, leaveMount, rotateDecor, recolorDecor, startMoveDecor, deleteSelectedDecor } from '../game/actions';
import { vitals } from '../game/logic';
import { localEnv, seasonAt, ISLE } from '../game/austral';
import FerryModal from './FerryModal';
import { t } from '../i18n';
import { retryImport } from './lazyRetry';

// Paneles bajo demanda (salen del chunk de entrada); se precargan en reposo para que abrirlos sea inmediato.
const panelLoaders = {
  BuildPanel: () => import('./BuildPanel'),
  DecorPanel: () => import('./DecorPanel'),
  AnimalsPanel: () => import('./AnimalsPanel'),
  QuestsPanel: () => import('./QuestsPanel'),
  InventoryPanel: () => import('./InventoryPanel'),
  FoodPanel: () => import('./FoodPanel'),
  FamilyPanel: () => import('./FamilyPanel'),
  MailboxPanel: () => import('./MailboxPanel'),
  HelpPanel: () => import('./HelpPanel'),
  FishingPanel: () => import('./FishingPanel'),
  OrdersPanel: () => import('./OrdersPanel'),
  MarketPanel: () => import('./MarketPanel'),
  EventsPanel: () => import('./EventsPanel'),
  LandPanel: () => import('./LandPanel'),
  MinigamesPanel: () => import('./MinigamesPanel'),
  DatesPanel: () => import('./DatesPanel'),
  ExplorePanel: () => import('./ExplorePanel'),
  MinePanel: () => import('./MinePanel'),
  CraftPanel: () => import('./CraftPanel'),
  MapPanel: () => import('./MapPanel'),
  TodayPanel: () => import('./TodayPanel'),
  ProjectPanel: () => import('./ProjectPanel'),
  AlbumPanel: () => import('./AlbumPanel'),
  AvatarPanel: () => import('./AvatarPanel'),
};
const L = Object.fromEntries(Object.entries(panelLoaders).map(([k, f]) => [k, lazy(() => retryImport(f))]));
const { AlbumPanel, BuildPanel, DecorPanel, AnimalsPanel, QuestsPanel, InventoryPanel, FoodPanel, FamilyPanel, MailboxPanel, HelpPanel, FishingPanel, OrdersPanel, MarketPanel, EventsPanel, LandPanel, MinigamesPanel, DatesPanel, ExplorePanel, MinePanel, CraftPanel, MapPanel, TodayPanel, ProjectPanel, AvatarPanel } = L;
let prefetched = false;
function prefetchPanels() {
  if (prefetched) return; prefetched = true;
  const run = () => Object.values(panelLoaders).forEach((f, i) => setTimeout(() => f().catch(() => { prefetched = false; }), i * 120));
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(run, { timeout: 8000 }); else setTimeout(run, 3000);
}

function Toast() {
  const t = useGame((s) => s.toastMsg);
  const [shown, setShown] = useState(null);
  useEffect(() => {
    if (!t) return;
    setShown(t);
    const id = setTimeout(() => setShown(null), 3800);
    return () => clearTimeout(id);
  }, [t]);
  return shown ? <div className="toast" key={shown.id}>{shown.text}</div> : null;
}

function PartnerChip() {
  const p = useGame((s) => s.partner);
  const members = useGame((s) => s.couple?.members?.length || 1);
  const code = useGame((s) => s.couple?.inviteCode);
  const now = useGame((s) => s.now);
  if (members < 2) return (
    <div className="chip-top col">
      <span><span className="dot off" /> {t("Esperando a tu pareja · código")} <b>{code}</b></span>
      <button className="link" onClick={() => useGame.getState().set({ panel: 'help' })}>{t("¿Tu pareja ya creó una casita? Únete con su código")}</button>
    </div>
  );
  return (
    <div className="chip-top">
      <span className={`dot ${p.online ? 'on' : 'off'}`} />
      <b>{p.name}</b> {p.online ? t("está en la casita") : p.lastSeen ? t("· visto hace {0}", [fmtDuration(now - p.lastSeen)]) : t("· desconectada/o")}
    </div>
  );
}

function ModeBar() {
  const couple = useGame((s) => s.couple);
  const tool = useGame((s) => s.tool);
  const seed = useGame((s) => s.seedSel);
  const season = useGame((s) => seasonAt(s.env.season, s.region === 'austral' ? ISLE.x0 : 0));
  const buildSel = useGame((s) => s.buildSel);
  const buildMoving = useGame((s) => !!s.moveBuildId);
  const decorSel = useGame((s) => s.decorSel);
  const dragId = useGame((s) => s.dragId);
  const selId = useGame((s) => s.selId);
  const moveMode = useGame((s) => s.moveMode);
  const selType = useGame((s) => s.decor[s.selId]?.type);
  const g = useGame.getState;
  if (tool === 'plant') {
    return (
      <div className="modebar">
        <b>{t("🌱 Semillas")}</b>
        {Object.entries(CROPS).filter(([id]) => rareCrop(couple, id)).map(([id, c]) => {
          const good = c.shade || c.seasons.includes(season);
          return (
            <button key={id} className={`seed ${seed === id ? 'on' : ''}`} onClick={() => g().set({ seedSel: id })} title={c.shade ? t("{0} min · suelo del bosque o Cobertizo de hongos", [c.growMin]) : t("{0} min · {1}", [c.growMin, good ? t("buena estación") : t("fuera de estación (×0.5)")])}>
              {c.emoji}<small>{c.growMin}′{good ? '' : ' ⚠'}</small>
              <small className="stock">{seedCount(couple, id) ? `×${seedCount(couple, id)}` : `🪙 ${seedPrice(id, couple)}`}</small>
            </button>
          );
        })}
        <button className={`seed ${seed === 'till' ? 'on' : ''}`} onClick={() => g().set({ seedSel: 'till' })} title={t("Convierte hierba y pradera en tierra de cultivo")}>⛏️<small>{t("Arar")}</small></button>
        <button className={`seed ${seed === 'untill' ? 'on' : ''}`} onClick={() => g().set({ seedSel: 'untill' })} title={t("Deshace la tierra arada")}>↩️<small>{t("Quitar")}</small></button>
        <small className="hint">{seed === 'till' ? t("Clic en hierba o pradera para arar") : seed === 'untill' ? t("Clic en tierra arada para quitarla") : CROPS[seed]?.shade ? t("Hongos: suelo del bosque o Cobertizo de hongos") : (seedCount(couple, seed) ? t("Clic en tierra labrada") : t("Sin semillas: cada una se compra al plantar"))} {t("· Esc para salir")}</small>
      </div>
    );
  }
  if (tool === 'fish') return <div className="modebar"><b>{t("🎣 Pesca")}</b><small className="hint">{t("Clic en el agua para lanzar · Espacio/clic para tirar cuando salga ❗ · Esc salir")}</small><button className="btn ghost" onClick={() => g().set({ panel: 'fishing' })}>{t("📖 Diario")}</button></div>;
  if (tool === 'build' && buildSel) return <div className="modebar"><b>{BUILDINGS[buildSel].emoji} {BUILDINGS[buildSel].label}</b><small className="hint">{buildMoving ? t("Toca el sitio nuevo para mover el edificio · Esc cancela") : t("Clic para construir · Esc cancela")}</small></div>;
  if (tool === 'decor') {
    const editing = !decorSel;
    const name = decorSel ? `${DECOR[decorSel].emoji} ${DECOR[decorSel].label}` : selType ? `${DECOR[selType].emoji} ${DECOR[selType].label}` : t("🛋️ Editar decoración");
    return (
      <div className="modebar decorbar">
        <b>{name}</b>
        {(decorSel || selId) && (
          <div className="dtools">
            <button className="btn ghost" onClick={() => rotateDecor(-1)} title={t("Rotar a la izquierda (Mayús+R)")}>↺</button>
            <button className="btn ghost" onClick={() => rotateDecor(1)} title={t("Rotar (R)")}>↻ {t("Rotar")}</button>
            {DECOR[decorSel || selType]?.colors.length > 1 && <button className="btn ghost" onClick={recolorDecor} title={t("Cambiar color (C)")}>🎨</button>}
            {editing && !moveMode && <button className="btn ghost" onClick={startMoveDecor}>✋ {t("Mover")}</button>}
            {editing && <button className="btn danger" onClick={deleteSelectedDecor} title={t("Eliminar (X)")}>🗑️ {t("Eliminar")}</button>}
          </div>
        )}
        <small className="hint">{decorSel ? t("Clic para colocar · Esc salir") : moveMode ? t("Toca el sitio nuevo para soltarlo") : selId ? t("Arrastra para moverlo · Esc salir") : t("Toca un objeto para seleccionarlo · arrástralo para moverlo")}</small>
      </div>
    );
  }
  return null;
}

function Vitals() {
  const me = useGame((s) => s.couple?.players?.[s.user.uid]);
  const now = useGame((s) => s.now);
  const v = vitals(me, now);
  const Bar = ({ icon, val, warn }) => (
    <div className={`vbar ${warn ? 'warn' : ''}`} title={`${Math.round(val)} %`}><span>{icon}</span><div><i style={{ width: `${val}%` }} /></div></div>
  );
  return <div className="vitals"><Bar icon="⚡" val={v.energy} warn={v.tired} /><Bar icon="🍽️" val={v.full} warn={v.hungry} /></div>;
}

function SleepOverlay() {
  const sleeping = useGame((s) => s.sleeping);
  const me = useGame((s) => s.couple?.players?.[s.user.uid]);
  const partner = useGame((s) => s.partner);
  const now = useGame((s) => s.now);
  if (!sleeping) return null;
  const v = vitals(me, now);
  return (
    <div className="sleep-overlay">
      <div className="moon">🌙</div>
      <div className="zs"><span>z</span><span>z</span><span>Z</span></div>
      <p>{t("Durmiendo… ⚡")} {Math.round(v.energy)} %</p>
      {partner.online && <p className="hint">{t("Si")} {partner.name} {t("también duerme, ganaréis corazones 💤")}</p>}
      <button className="btn primary big" onClick={wake}>{t("☀️ Despertar")}</button>
    </div>
  );
}

/** Botones contextuales: tirar de la caña y bajar del bote. */
function ActionBar() {
  const fs = useGame((s) => s.fishState);
  const boating = useGame((s) => s.boating);
  const riding = useGame((s) => s.riding);
  if (fs === 'idle' && !boating && !riding) return null;
  return (
    <div className="actionbar">
      {fs === 'bite' && <button className="btn primary big pulse" onClick={reelIn}>{t("❗ ¡Tira!")}</button>}
      {fs === 'wait' && <><span className="chip-top">{t("🎣 Esperando a que pique…")}</span><button className="btn ghost" onClick={() => cancelFish()}>{t("Recoger")}</button></>}
      {boating > 0 && fs === 'idle' && <button className="btn big" onClick={() => leaveBoat()}>{t("⚓ Bajar del bote")}</button>}
      {riding && fs === 'idle' && <button className="btn big" onClick={() => leaveMount()}>{t("{0} Bajar", [MOUNTS[riding]?.emoji || ''])}</button>}
    </div>
  );
}

/** Aviso de lo que pasa hoy (festival, visitante, estrellas) */
function EventChip() {
  const seed = useGame((s) => s.couple?.seed);
  const now = useGame((s) => s.now);
  const env = useGame((s) => s.env);
  const wished = useGame((s) => !!s.couple?.events?.[dayUTC(s.now)]?.wish?.[s.user.uid]);
  const ev = eventsFor(seed, now, env.season);
  const night = meteorActive(ev, env.hour);
  const label = ev.festival ? `${ev.festival.emoji} ${t("¡Hoy hay festival!")}` : night && !wished ? t("🌠 ¡Lluvia de estrellas! Pide un deseo") : ev.visitor && env.hour >= 7 && env.hour < 21 ? `${ev.visitor.emoji} ${t("Visita en la plaza")}` : null;
  if (!label) return null;
  return <button className="chip-top goal-chip evt" onClick={() => useGame.getState().set({ panel: 'events' })}>{label}</button>;
}

/** Cita en marcha / invitación */
function DateChip() {
  const date = useGame((s) => s.couple?.date);
  const uid = useGame((s) => s.user.uid);
  useGame((s) => s.now);
  if (!date) return null;
  const k = DATES[date.kind];
  if (date.state === 'invited' && date.by !== uid) return (
    <div className="chip-top col evt"><span>{k.emoji} {t("Tu pareja te invita a: {0}", [k.label])}</span><div className="row"><button className="btn primary" onClick={() => respondDate(true)}>{t("💞 Aceptar")}</button><button className="btn ghost" onClick={() => respondDate(false)}>{t("Ahora no")}</button></div></div>
  );
  if (date.state === 'invited') return <button className="chip-top" onClick={() => useGame.getState().set({ panel: 'dates' })}>{k.emoji} {t("Esperando respuesta…")}</button>;
  const c = date.by === uid ? dateCondition(date) : { ok: true };
  return <button className="chip-top" onClick={() => useGame.getState().set({ panel: 'dates' })}>{k.emoji} {k.label} · {Math.round(date.progress || 0)}/{k.goal} s {date.by === uid && !c.ok ? `· ${c.why}` : ''}</button>;
}

/** Pista «frío / caliente» del regalo escondido más cercano */
function GiftChip() {
  const uid = useGame((s) => s.user.uid);
  const gifts = useGame((s) => s.gifts);
  useGame((s) => s.now);
  const list = Object.values(gifts).filter((g) => g.from !== uid && !g.foundBy);
  if (!list.length) return null;
  const near = list.reduce((a, g) => (Math.hypot(meRt.x - g.x, meRt.z - g.z) < Math.hypot(meRt.x - a.x, meRt.z - a.z) ? g : a));
  const w = warmth(Math.hypot(meRt.x - near.x, meRt.z - near.z));
  return <button className="chip-top" onClick={() => useGame.getState().set({ panel: 'dates' })}>🎁 {t("Regalo escondido")}: {w.icon} {w.text}</button>;
}

/** Aviso al encontrar un regalo, con la nota */
function GiftFoundModal() {
  const g = useGame((s) => s.giftFound);
  const players = useGame((s) => s.couple?.players) || {};
  if (!g) return null;
  const close = () => useGame.getState().set({ giftFound: null });
  return (
    <Modal title={t("🎁 ¡Has encontrado un regalo!")} onClose={close}>
      <p className="sub">{t("{0} lo escondió para ti:", [players[g.from]?.name || t("Tu pareja")])}</p>
      <div className="evcard"><b>{g.kind === 'coins' ? `🪙 ${g.n}` : `${ITEMS[g.item].emoji} ×${g.n}`} · +6 💗</b>{g.note && <p className="say">“{g.note}”</p>}</div>
      <button className="btn primary big" onClick={close}>{t("💗 Qué bonito")}</button>
    </Modal>
  );
}

/** Aviso de trabajos del taller terminados */
function CraftChip() {
  const crafts = useGame((s) => s.crafts);
  const now = useGame((s) => s.now);
  const uid = useGame((s) => s.user.uid);
  const ready = jobList(crafts).filter((j) => now >= j.end).length;
  const asks = Object.values(crafts).filter((j) => j.state === 'request' && j.by !== uid).length;
  if (!ready && !asks) return null;
  return <button className="chip-top" onClick={() => useGame.getState().set({ panel: 'craft', craftTab: 'bench' })}>🛠️ {ready ? t("{0} listo(s) para recoger", [ready]) : ''}{ready && asks ? ' · ' : ''}{asks ? t("🙏 {0} petición(es)", [asks]) : ''}</button>;
}

export default function HUD({ onSignOut, onSwitchHouse, onStartOver }) {
  useEffect(() => { prefetchPanels(); }, []);
  const env = useGame((s) => s.env);
  const here = localEnv(env, useGame((s) => (s.region === 'austral' ? ISLE.x0 : 0))); // estación y clima de donde estás
  const couple = useGame((s) => s.couple);
  const tool = useGame((s) => s.tool);
  const panel = useGame((s) => s.panel);
  const love = loveProgress(couple?.heartsTotal || 0);
  const first = useGame((s) => !s.couple?.players?.[s.user.uid]?.avatar);
  const set = useGame.getState().set;
  const [hint, setHint] = useState(true);
  useEffect(() => { const id = setTimeout(() => setHint(false), 14000); return () => clearTimeout(id); }, []);
  const inv = couple?.inventory || {};
  const open = (p) => () => set({ panel: panel === p ? null : p });
  const hl = useGame((s) => s.tutorialHl);
  const unlocked = useUnlocked();
  const prog = progressiveMode(couple);
  // 🆕: las funciones nuevas del modo progresivo se marcan hasta que se abren por primera vez
  const isNew = (id) => isNewTab(id) || (prog && (FEATURE_CHAPTER[id] || 0) > 1 && !tabSeen(id));
  const photoMode = useGame((s) => s.photoMode);
  const chatOpen = useGame((s) => s.chatOpen);
  const unread = useGame((s) => Object.values(s.mailbox).filter((m) => m.to === s.user.uid && !m.readAt).length);
  const tb = (id, icon, label, on, active) => (
    <button key={id} className={`tb ${active ? 'on' : ''} ${hl === id ? 'hl' : ''}`} onClick={() => { if (isNew(id)) { markTab(id); } on(); }} title={label}><span>{icon}{isNew(id) ? <em className="badge new">🆕</em> : null}{id === 'mail' && unread > 0 ? <em className="badge">{unread}</em> : null}</span><small>{label}</small></button>
  );

  const [menu, setMenu] = useState(null);
  useEffect(() => { const k = (e) => { if (e.code === 'Escape') setMenu(null); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, []);
  const G = useGame.getState;
  // [id, icono, nombre, acción, activo, descripción corta]
  const GROUPS = [
    { id: 'home', icon: '🏡', short: t("Hogar"), label: t("🏡 Hogar"), items: [
      ['sleep', '😴', t("Dormir"), goSleep, false, t("Recupera energía en una cama")],
      ['food', '🍽️', t("Comer"), open('food'), panel === 'food', t("Cocina y come para no tener hambre")],
      ['inv', '🎒', t("Mochila"), open('inventory'), panel === 'inventory', t("Todo lo que lleváis")],
      ['craft', '🛠️', t("Taller"), () => G().set({ panel: panel === 'craft' ? null : 'craft', craftTab: 'bench' }), panel === 'craft', t("Fabrica muebles, ropa y mejoras")],
      ['animals', '🐾', t("Animales"), open('animals'), panel === 'animals', t("Cuida y recoge sus productos")],
      ['family', '👶', t("Familia"), open('family'), panel === 'family', t("Vuestros peques")],
      ['avatar', '👗', t("Vestidor"), open('avatar'), panel === 'avatar', t("Cambia tu aspecto")],
    ] },
    { id: 'love', icon: '💞', short: t("Pareja"), label: t("💞 Pareja"), items: [
      ['hug', '🤗', t("Abrazar"), hug, false, t("Se lo propones y os abrazáis: +3 💗 (cada 30 min)")],
      ['wave', '👋', t("Saludar"), wave, false, t("Dile hola a tu pareja")],
      ['quests', '💌', t("Misiones"), open('quests'), panel === 'quests', t("Preguntas y retos del día")],
      ['mail', '📬', t("Buzón"), open('mailbox'), panel === 'mailbox', t("Cartas para vuestra pareja")],
      ['dates', '💞', t("Citas"), open('dates'), panel === 'dates', t("Planes para hacer juntos")],
      ['photo', '📷', t("Cámara"), openCamera, false, t("Posad y haceos una foto")],
      ['album', '📸', t("Álbum"), open('album'), panel === 'album', t("Vuestras fotos, con fecha y frase")],
      ['mem', '🖼️', t("Recuerdos"), open('memories'), panel === 'memories', t("Vuestra sala de fotos y notas")],
    ] },
    { id: 'world', icon: '🌍', short: t("Mundo"), label: t("🌍 Mundo"), items: [
      ['story', '📖', t("Diario del Valle"), open('story'), panel === 'story', t("La historia del pueblo y sus misiones")],
      ['explore', '🧭', t("Explorar"), () => G().set({ panel: panel === 'explore' ? null : 'explore', exploreTab: null, neighborFocus: null }), panel === 'explore' || panel === 'map', t("Mapa, excavar, mina, vecinos y mascotas")],
      ['fish', '🎣', t("Pescar"), open('fishing'), tool === 'fish' || panel === 'fishing', t("Caña, bote y diario de peces")],
      ['land', '📐', t("Terreno"), open('land'), panel === 'land', t("Ampliar la parcela y arar")],
      ['events', '🎪', t("Eventos"), open('events'), panel === 'events', t("Festivales y visitantes")],
      ['minigames', '🎮', t("Minijuegos"), open('minigames'), panel === 'minigames', t("Carrera del burro y remar juntos (hechos con Godot)")],
    ] },
    { id: 'trade', icon: '🏪', short: t("Comercio"), label: t("🏪 Comercio"), items: [
      ['orders', '📋', t("Pedidos"), open('orders'), panel === 'orders', t("Encargos de los vecinos")],
      ['market', '🏪', t("Mercado"), open('market'), panel === 'market', t("Vende cosecha y compra semillas")],
    ] },
  ];
  const VISIBLE = GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => unlocked(i[0])) })).filter((g) => g.items.length);
  // aviso cuando se desbloquea algo nuevo (no al cargar)
  const dataReady = useGame((s) => ['animals', 'children', 'buildings', 'decor', 'memories', 'questLog', 'mailbox'].every((k) => s.loaded[k]));
  const known = useRef(null);
  const unlockKey = unlocked.ids().join(',');
  useEffect(() => {
    if (!dataReady) return; // las colecciones llegan después de la pareja: no avisar por lo que ya se tenía al cargar
    const now = unlockKey ? unlockKey.split(',') : [];
    if (known.current && prog) {
      const added = now.filter((id) => !known.current.includes(id));
      const names = GROUPS.flatMap((g) => g.items).filter((it) => added.includes(it[0])).map((it) => `${it[1]} ${it[2]}`);
      if (names.length) useGame.getState().toast(t("🆕 Desbloqueado: {0}", [names.join(', ')]));
    }
    known.current = now;
  }, [unlockKey, dataReady]);
  return (
    <div className={`hud ${photoMode ? 'photo' : ''}`}>
      <div className="top-left">
        <div className="pill-box">
          <span>{SEASONS[here.season].emoji} {SEASONS[here.season].label}</span>
          <span>{t("Día")} {env.day}</span>
          <span>🕒 {fmtHour(env.hour)}</span>
          <span>{WEATHER_EMOJI[here.weather]} {WEATHER_LABEL[here.weather]}</span>
        </div>
        <PartnerChip />
        {unlocked('events') && <EventChip />}
        {unlocked('dates') && <DateChip />}
        {unlocked('mail') && <GiftChip />}
        {unlocked('craft') && <CraftChip />}
      </div>

      <div className="top-right">
        <div className="hearts"><button className="love" onClick={() => useGame.getState().set({ panel: panel === 'love' ? null : 'love' })} title={t("Vuestro vínculo: se gana con cosas de los dos y no se gasta")} aria-label={t("Nivel de pareja {0}", [love.level])}>💗 <b>{love.level}</b><i><u style={{ width: `${Math.round(love.p * 100)}%` }} /></i></button><span className="coins" title={t("Monedas")}>🪙 <b>{Math.max(0, couple?.coins ?? 0)}</b></span></div>
        {unlocked('vitals') && <Vitals />}
        <div className="res">
          {Object.entries(RESOURCES).filter(([k]) => !prog || (unlocked('build') && (inv[k] || 0) > 0)).map(([k, r]) => <span key={k} title={r.label}>{r.emoji} {inv[k] || 0}</span>)}
        </div>
      </div>

      <ModeBar />
      <Toast />
      {hint && <div className="helper">{isTouchDevice() ? t("Toca el suelo para moverte · pellizca para el zoom · gira dos dedos para la cámara · toca árboles, rocas y cultivos para actuar") : t("WASD o clic para moverte · Q/E girar cámara · rueda: zoom · clic en árboles, rocas y cultivos para actuar")}</div>}

      {menu && <div className="menu-catch" onClick={() => setMenu(null)} />}
      {menu && (() => { const g = VISIBLE.find((x) => x.id === menu); if (!g) return null; return (
        <div className="menu-pop">
          <div className="menu-title">{g.label}</div>
          <div className="menu-list">{g.items.map(([id, icon, label, on, active, desc]) => (
            <button key={id} className={`mrow ${active ? 'on' : ''} ${hl === id ? 'hl' : ''}`} onClick={() => { setMenu(null); if (isNew(id)) markTab(id); on(); }}>
              <span className="mi">{icon}{id === 'mail' && unread > 0 ? <em className="badge">{unread}</em> : isNew(id) ? <em className="badge new">🆕</em> : null}</span>
              <span className="mt"><b>{label}</b><small>{desc}</small></span>
            </button>
          ))}</div>
        </div>
      ); })()}
      <div className="toolbar">
        {tb('hand', '✋', t("Mano"), () => { setMenu(null); useGame.getState().setTool('interact', { panel: null }); }, tool === 'interact')}
        {tb('plant', '🌱', t("Plantar"), () => { setMenu(null); useGame.getState().setTool('plant', { panel: null }); }, tool === 'plant')}
        {unlocked('build') && tb('build', '🔨', t("Construir"), () => { setMenu(null); open('build')(); }, tool === 'build' || panel === 'build')}
        {unlocked('decor') && tb('decor', '🛋️', t("Decorar"), () => { setMenu(null); open('decor')(); }, tool === 'decor' || panel === 'decor')}
        <span className="tb-sep" />
        {unlocked('today') && tb('today', '☀️', t("Hoy"), open('today'), panel === 'today')}
        {VISIBLE.map((g) => {
          const ids = g.items.map((i) => i[0]);
          const badge = g.items.reduce((n, [id]) => n + (id === 'mail' ? unread : 0) + (isNew(id) ? 1 : 0), 0);
          const act = g.items.some((i) => i[4]);
          return (
            <button key={g.id} className={`tb group ${menu === g.id || act ? 'on' : ''} ${ids.includes(hl) ? 'hl' : ''}`} onClick={() => setMenu(menu === g.id ? null : g.id)} title={g.label}>
              <span>{g.icon}{badge > 0 ? <em className="badge">{badge}</em> : null}</span><small>{g.short}</small>
            </button>
          );
        })}
      </div>

      <Suspense fallback={null}>
      {panel === 'love' && <LovePanel />}
      {panel === 'build' && <BuildPanel />}
      {panel === 'decor' && <DecorPanel />}
      {panel === 'animals' && <AnimalsPanel />}
      {panel === 'quests' && <QuestsPanel />}
      {panel === 'album' && <AlbumPanel />}
      {panel === 'memories' && <MemoriesPanel />}
      {panel === 'inventory' && <InventoryPanel />}
      {panel === 'food' && <FoodPanel />}
      {panel === 'mailbox' && <MailboxPanel />}
      {panel === 'fishing' && <FishingPanel />}
      {panel === 'orders' && <OrdersPanel />}
      {panel === 'market' && <MarketPanel />}
      {panel === 'events' && <EventsPanel />}
      {panel === 'land' && <LandPanel />}
      {panel === 'minigames' && <MinigamesPanel />}
      {panel === 'dates' && <DatesPanel />}
      {panel === 'explore' && <ExplorePanel />}
      {panel === 'mine' && <MinePanel />}
      {panel === 'craft' && <CraftPanel />}
      {panel === 'map' && <MapPanel />}
      {panel === 'today' && <TodayPanel />}
      {panel === 'story' && <StoryPanel />}
      {panel === 'project' && <ProjectPanel />}
      </Suspense>
      <GiftFoundModal />
      <NewsModal />
      <DaySummaryModal />
      <TravelModal />
      <FerryModal />
      {chatOpen && <ChatPanel />}
      <ChatFab />
      {unlocked('emotes') && <Emotes />}
      <Objective />
      <DialogueModal />
      <TouchControls />
      <button className="signout gear" onClick={open('help')} title={t("Ajustes y ayuda")}>⚙️</button>
      <ActionBar />
      <DuoBar />
      <Play />
      {photoMode && <PhotoMode />}
      <Suspense fallback={null}>
      {panel === 'help' && <HelpPanel onSignOut={onSignOut} onSwitchHouse={onSwitchHouse} onStartOver={onStartOver} />}
      </Suspense>
      <Tutorial />
      <AwayModal />
      <Suspense fallback={null}>{panel === 'family' && <FamilyPanel />}</Suspense>
      <SleepOverlay />
      <Suspense fallback={null}>
      {(panel === 'avatar' || first) && <AvatarPanel first={first} />}
      </Suspense>
      <MemoryViewer />
      <StoryScene />
      <InstallPrompt />
    </div>
  );
}
