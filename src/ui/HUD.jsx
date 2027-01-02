import { lazy, Suspense, useEffect, useState } from 'react';
import { useGame } from '../store/gameStore';
import { rareCrop } from '../game/logic';
import { CROPS, DECOR, BUILDINGS } from '../game/constants';
import { fmtDuration, serverNow } from '../game/time';
import MemoriesPanel, { MemoryViewer } from './MemoriesPanel';
import ChatPanel from './ChatPanel';
import ChatFab from './ChatFab';
import TouchControls, { isTouchDevice } from './TouchControls';
import StoryPanel from './StoryPanel';
import StoryScene from './StoryScene';
import InstallPrompt from './InstallPrompt';
import Objective from './Objective';
import { LearnButton, LessonHud } from './Lesson';
import { FieldLessons } from './FieldLesson';
import Emotes from './Emotes';
import Pinned, { PinWatch } from './Pinned';
import { DuoBar } from './Duo';
import Play from './Play';
import PhotoMode from './PhotoMode';
import DialogueModal from './DialogueModal';
import { jobList } from '../game/logic';
import { warmth } from '../game/logic';
import { ITEMS, MOUNTS } from '../game/constants';
import Modal from './Modal';
import { me as meRt } from '../game/runtime';
import { eventsFor, meteorActive, dayUTC } from '../game/logic';
import NewsModal from './NewsModal';
import DaySummaryModal from './DaySummaryModal';
import TravelModal from './TravelModal';
import { useUnlocked } from './useUnlocked';
import Menu, { DaySign, PurseSign } from './Menu';
import { Ico } from './Ico';
import LovePanel from './LovePanel';
import { seedCount, seedPrice } from '../game/garden';
import { compostCount } from '../game/soil';
import { VARIETIES, pickedVariety, varietyName, varSeedCount } from '../game/varieties';
import Tutorial from './Tutorial';
import AwayModal from './AwayModal';
import { openMesa, wake, reelIn, cancelFish, leaveBoat, leaveMount, rotateDecor, recolorDecor, startMoveDecor, deleteSelectedDecor } from '../game/actions';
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
  CompostPanel: () => import('./CompostPanel'),
  SeedsPanel: () => import('./SeedsPanel'),
  SeedBookPanel: () => import('./SeedBookPanel'),
  OrdersPanel: () => import('./OrdersPanel'),
  MarketPanel: () => import('./MarketPanel'),
  EventsPanel: () => import('./EventsPanel'),
  LandPanel: () => import('./LandPanel'),
  MinigamesPanel: () => import('./MinigamesPanel'),
  GiftsPanel: () => import('./GiftsPanel'),
  ExplorePanel: () => import('./ExplorePanel'),
  MinePanel: () => import('./MinePanel'),
  MapPanel: () => import('./MapPanel'),
  TodayPanel: () => import('./TodayPanel'),
  ProjectPanel: () => import('./ProjectPanel'),
  ShopPanel: () => import('./ShopPanel'),
  SitePanel: () => import('./SitePanel'),
  ExpedientePanel: () => import('./ExpedientePanel'),
  AlbumPanel: () => import('./AlbumPanel'),
  AvatarPanel: () => import('./AvatarPanel'),
};
const L = Object.fromEntries(Object.entries(panelLoaders).map(([k, f]) => [k, lazy(() => retryImport(f))]));
const { ExpedientePanel, AlbumPanel, BuildPanel, DecorPanel, AnimalsPanel, QuestsPanel, InventoryPanel, FoodPanel, FamilyPanel, MailboxPanel, HelpPanel, FishingPanel, CompostPanel, SeedsPanel, SeedBookPanel, OrdersPanel, MarketPanel, EventsPanel, LandPanel, MinigamesPanel, GiftsPanel, ExplorePanel, MinePanel, MapPanel, TodayPanel, ProjectPanel, ShopPanel, SitePanel, AvatarPanel } = L;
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
    <div className="chip-top col partner-chip">
      <span>🏡 {t("Código para invitar a alguien")} <b>{code}</b></span>
      <button className="link" onClick={() => useGame.getState().set({ panel: 'help' })}>{t("Unirme a otra casita con su código")}</button>
    </div>
  );
  return (
    <div className="chip-top partner-chip">
      <span className={`dot ${p.online ? 'on' : 'off'}`} />
      <b>{p.name}</b> {p.online ? t("está en la casita") : p.lastSeen ? t("· visto hace {0}", [fmtDuration(now - p.lastSeen)]) : t("· desconectada/o")}
    </div>
  );
}

/** Dejar de colocar sin teclado (con ratón también vale Esc). */
const Cancel = ({ done }) => <button className="btn ghost mb-cancel" onClick={() => useGame.getState().setTool('interact')}>{done ? t("✓ Hecho") : t("✕ Cancelar")}</button>;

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
  const g = useGame.getState, touch = isTouchDevice();
  if (tool === 'plant') {
    const vr = pickedVariety(seed);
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
        {Object.keys(VARIETIES).filter((id) => varSeedCount(couple, id) > 0 || seed === `vr:${id}`).map((id) => {
          const v = VARIETIES[id], c = CROPS[v.crop], good = c.seasons.includes(season) || (v.winter && season === 3);
          return (
            <button key={id} className={`seed ${seed === `vr:${id}` ? 'on' : ''}`} onClick={() => g().set({ seedSel: `vr:${id}` })} title={`${varietyName(couple, id)} · ${v.effect}`} aria-label={varietyName(couple, id)}>
              {v.emoji}{v.mark}<small>{c.growMin}′{good ? '' : ' ⚠'}</small><small className="stock">×{varSeedCount(couple, id)}</small>
            </button>
          );
        })}
        <button className={`seed ${seed === 'save' ? 'on' : ''}`} onClick={() => g().set({ seedSel: 'save' })} title={t("Guarda la semilla de una planta madura o crúzala con su vecina")}>🫙<small>{t("Semillas")}</small></button>
        <button className="seed" onClick={() => g().set({ panel: 'seedbook', seedNew: null })} title={t("Cuaderno de variedades")}>📔<small>{t("Cuaderno")}</small></button>
        {(compostCount(couple) > 0 || seed === 'compost') && <button className={`seed ${seed === 'compost' ? 'on' : ''}`} onClick={() => g().set({ seedSel: 'compost' })} title={t("Enriquece una parcela")}>🌿<small>{t("Compost")}</small><small className="stock">×{compostCount(couple)}</small></button>}
        <button className={`seed ${seed === 'till' ? 'on' : ''}`} onClick={() => g().set({ seedSel: 'till' })} title={t("Convierte hierba y pradera en tierra de cultivo")}>⛏️<small>{t("Arar")}</small></button>
        <button className={`seed ${seed === 'untill' ? 'on' : ''}`} onClick={() => g().set({ seedSel: 'untill' })} title={t("Deshace la tierra arada")}>↩️<small>{t("Quitar")}</small></button>
        {seed === 'save' && <LearnButton id="semillas" className="seed" />}
        <small className="hint">{seed === 'till' ? t("Toca hierba o pradera para arar") : seed === 'untill' ? t("Toca tierra arada para quitarla") : seed === 'compost' ? t("Toca una parcela para echarle compost, vacía o sembrada") : seed === 'save' ? t("Toca una planta madura para guardar su semilla o cruzarla") : vr ? (varSeedCount(couple, vr) ? t("{0}: toca la tierra labrada", [varietyName(couple, vr)]) : t("No quedan semillas de esta variedad")) : CROPS[seed]?.shade ? t("Hongos: suelo del bosque o Cobertizo de hongos") : (seedCount(couple, seed) ? t("Toca la tierra labrada") : t("Sin semillas: cada una se compra al plantar"))} {touch ? t("· ✋ Mano para salir") : t("· Esc para salir")}</small>
      </div>
    );
  }
  if (tool === 'fish') return <div className="modebar"><b>{t("🎣 Pesca")}</b><small className="hint">{touch ? t("Toca el agua para lanzar y tócala otra vez cuando salga ❗ · ✋ Mano para salir") : t("Clic en el agua para lanzar · Espacio/clic para tirar cuando salga ❗ · Esc salir")}</small><button className="btn ghost" onClick={() => g().set({ panel: 'fishing' })}>{t("📖 Diario")}</button><LearnButton id="pesca" className="btn ghost" /></div>;
  if (tool === 'build' && buildSel) return <div className="modebar"><b>{BUILDINGS[buildSel].emoji} {BUILDINGS[buildSel].label}</b><small className="hint">{touch ? (buildMoving ? t("Toca el sitio nuevo para mover el edificio") : t("Toca el terreno donde lo quieres construir")) : buildMoving ? t("Toca el sitio nuevo para mover el edificio · Esc cancela") : t("Clic para construir · Esc cancela")}</small>{!buildMoving && <LearnButton id="construir" className="btn ghost" />}<Cancel /></div>;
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
        <small className="hint">{decorSel ? (touch ? t("Toca el sitio donde lo quieres") : t("Clic para colocar · Esc salir")) : moveMode ? t("Toca el sitio nuevo para soltarlo") : selId ? (touch ? t("Arrástralo para moverlo") : t("Arrastra para moverlo · Esc salir")) : t("Toca un objeto para seleccionarlo · arrástralo para moverlo")}</small>
        <Cancel done={editing && !moveMode} />
      </div>
    );
  }
  return null;
}

function SleepOverlay() {
  const sleeping = useGame((s) => s.sleeping);
  const me = useGame((s) => s.couple?.players?.[s.user.uid]);
  const [, tick] = useState(0);
  useEffect(() => { if (!sleeping) return; const id = setInterval(() => tick((n) => n + 1), 80); return () => clearInterval(id); }, [sleeping]); // la barra sube seguida, no a saltos de 1 s
  if (!sleeping) return null;
  const v = vitals(me, serverNow());
  return (
    <div className="sleep-overlay">
      <div className="moon">🌙</div>
      <div className="zs"><span>z</span><span>z</span><span>Z</span></div>
      <p>{t("Durmiendo… ⚡")} {Math.round(v.energy)} %</p>
      <div className="sleep-bar"><i style={{ width: `${v.energy}%` }} /></div>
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

/** Pista «frío / caliente» del regalo escondido más cercano */
function GiftChip() {
  const uid = useGame((s) => s.user.uid);
  const gifts = useGame((s) => s.gifts);
  useGame((s) => s.now);
  const list = Object.values(gifts).filter((g) => g.from !== uid && !g.foundBy);
  if (!list.length) return null;
  const near = list.reduce((a, g) => (Math.hypot(meRt.x - g.x, meRt.z - g.z) < Math.hypot(meRt.x - a.x, meRt.z - a.z) ? g : a));
  const w = warmth(Math.hypot(meRt.x - near.x, meRt.z - near.z));
  return <button className="chip-top" onClick={() => useGame.getState().set({ panel: 'gifts' })}>🎁 {t("Regalo escondido")}: {w.icon} {w.text}</button>;
}

/** Aviso al encontrar un regalo, con la nota */
function GiftFoundModal() {
  const g = useGame((s) => s.giftFound);
  const players = useGame((s) => s.couple?.players) || {};
  if (!g) return null;
  const close = () => useGame.getState().set({ giftFound: null });
  return (
    <Modal title={t("🎁 ¡Has encontrado un regalo!")} onClose={close}>
      <p className="sub">{t("{0} lo escondió para ti:", [players[g.from]?.name || t("Otra persona")])}</p>
      <div className="evcard"><b>{g.kind === 'coins' ? `🪙 ${g.n}` : `${ITEMS[g.item].emoji} ×${g.n}`}</b>{g.note && <p className="say">“{g.note}”</p>}</div>
      <button className="btn primary big" onClick={close}>{t("🎁 ¡Gracias!")}</button>
    </Modal>
  );
}

/** Aviso de trabajos terminados y peticiones: lleva a la pizarra de la mesa de trabajo */
function CraftChip() {
  const crafts = useGame((s) => s.crafts);
  const now = useGame((s) => s.now);
  const uid = useGame((s) => s.user.uid);
  const ready = jobList(crafts).filter((j) => now >= j.end).length;
  const asks = Object.values(crafts).filter((j) => j.state === 'request' && j.by !== uid).length;
  if (!ready && !asks) return null;
  return <button className="chip-top" onClick={() => openMesa({ jobs: true })}>🛠️ {ready ? t("{0} listo(s) para recoger", [ready]) : ''}{ready && asks ? ' · ' : ''}{asks ? t("🙏 {0} petición(es)", [asks]) : ''}</button>;
}

export default function HUD({ onSignOut, onSwitchHouse, onStartOver }) {
  useEffect(() => { prefetchPanels(); }, []);
  const env = useGame((s) => s.env);
  const here = localEnv(env, useGame((s) => (s.region === 'austral' ? ISLE.x0 : 0))); // estación y clima de donde estás
  const couple = useGame((s) => s.couple);
  const tool = useGame((s) => s.tool);
  const panel = useGame((s) => s.panel);
  const first = useGame((s) => !s.couple?.players?.[s.user.uid]?.avatar);
  const set = useGame.getState().set;
  const [hint, setHint] = useState(true);
  useEffect(() => { const id = setTimeout(() => setHint(false), 14000); return () => clearTimeout(id); }, []);
  const open = (p) => () => set({ panel: panel === p ? null : p });
  const unlocked = useUnlocked();
  const photoMode = useGame((s) => s.photoMode);
  const chatOpen = useGame((s) => s.chatOpen);
  return (
    <div className={`hud ${photoMode ? 'photo' : ''}`}>
      <div className="top-left">
        <DaySign here={here} env={env} />
        <PartnerChip />
        {unlocked('events') && <EventChip />}
        {unlocked('gifts') && <GiftChip />}
        {unlocked('craft') && <CraftChip />}
        <Pinned />
      </div>

      <div className="top-right">
        <PurseSign unlocked={unlocked} />
      </div>

      <ModeBar />
      <Toast />
      {hint && <div className="helper">{isTouchDevice() ? t("Toca el suelo para moverte · pellizca para el zoom · gira dos dedos para la cámara · toca árboles, rocas y cultivos para actuar") : t("WASD o clic para moverte · Q/E girar cámara · rueda: zoom · clic en árboles, rocas y cultivos para actuar")}</div>}

      <Menu unlocked={unlocked} />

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
      {panel === 'compost' && <CompostPanel />}
      {panel === 'seeds' && <SeedsPanel />}
      {panel === 'seedbook' && <SeedBookPanel />}
      {panel === 'orders' && <OrdersPanel />}
      {panel === 'market' && <MarketPanel />}
      {panel === 'events' && <EventsPanel />}
      {panel === 'land' && <LandPanel />}
      {panel === 'minigames' && <MinigamesPanel />}
      {panel === 'gifts' && <GiftsPanel />}
      {panel === 'explore' && <ExplorePanel />}
      {panel === 'mine' && <MinePanel />}
      {panel === 'map' && <MapPanel />}
      {panel === 'today' && <TodayPanel />}
      {panel === 'story' && <StoryPanel />}
      {panel === 'project' && <ProjectPanel />}
      {panel === 'shop' && <ShopPanel />}
      {panel === 'site' && <SitePanel />}
      {panel === 'expediente' && <ExpedientePanel />}
      </Suspense>
      <GiftFoundModal />
      <NewsModal />
      <DaySummaryModal />
      <TravelModal />
      <FerryModal />
      {chatOpen && <ChatPanel />}
      <ChatFab />
      {unlocked('emotes') && <Emotes unlocked={unlocked} />}
      <Objective />
      <PinWatch />
      <DialogueModal />
      <TouchControls />
      <button className="signout gear" onClick={open('help')} title={t("Ajustes y ayuda")} aria-label={t("Ajustes y ayuda")}><Ico id="ajustes" /></button>
      <ActionBar />
      <DuoBar />
      <Play />
      {photoMode && <PhotoMode />}
      <Suspense fallback={null}>
      {panel === 'help' && <HelpPanel onSignOut={onSignOut} onSwitchHouse={onSwitchHouse} onStartOver={onStartOver} />}
      </Suspense>
      <Tutorial />
      <LessonHud />
      <FieldLessons />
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
