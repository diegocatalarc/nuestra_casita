// El menú: barra de tablas con seis botones, el tablón de notas que abre cada uno y los letreros de arriba. Qué hay en cada botón: game/menu.js. Aspecto: menu.css.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useGame } from '../store/gameStore';
import { direct, GESTURES, ICON, SEASON_ICON, visibleMenu, WEATHER_ICON } from '../game/menu';
import { RESOURCES, SEASONS, WEATHER_LABEL } from '../game/constants';
import { fmtHour, serverNow } from '../game/time';
import { goalProgress, goSleep } from '../game/actions';
import { hasFamily, vitals, weeklyGoals, weekKey } from '../game/logic';
import { loveProgress } from '../game/love';
import { objectiveFor } from '../game/story/director';
import { FEATURE_CHAPTER, progressiveMode } from '../game/unlocks';
import { isNewTab, markTab, tabSeen } from './news';
import { Ico } from './Ico';
import { Thing } from './Thing';
import { t } from '../i18n';
import './menu.css';

const buttons = () => ({ hand: t("Mano"), plant: t("Plantar"), construir: t("Construir"), mochila: t("Mochila"), diario: t("Diario"), valle: t("Valle") });
const titles = () => ({ construir: t("Construir"), mochila: t("La mochila"), diario: t("El diario"), valle: t("El Valle") });
/** id → [nombre, para qué sirve] */
export const menuText = () => ({
  build: [t("Edificios"), t("Habitaciones, corrales y talleres")], decor: [t("Decorar"), t("Muebles, caminos y estaciones")], land: [t("Terreno"), t("Ampliar la parcela y arar")],
  inv: [t("Mis cosas"), t("Todo lo que lleváis")], food: [t("Comer"), t("Cocina y come para no tener hambre")], sleep: [t("Dormir"), t("Recupera energía en una cama")], avatar: [t("Vestidor"), t("Cambia tu aspecto")],
  today: [t("Hoy"), t("Lo que pasa hoy y lo que está listo")], story: [t("Historia"), t("La historia del pueblo y sus misiones")], orders: [t("Pedidos"), t("Encargos de los vecinos")], quests: [t("Metas"), t("Las metas de esta semana y su premio")],
  love: [t("Renombre"), t("Lo que el pueblo aprecia a la casita")], mem: [t("Recuerdos"), t("Vuestra sala de fotos y notas")], album: [t("Álbum"), t("Vuestras fotos, con fecha y frase")], mail: [t("Cartas guardadas"), t("Las que ya os escribisteis, para releerlas")],
  explore: [t("Mapa y vecinos"), t("Mapa, excavar, mina, vecinos y mascotas")], market: [t("Mercado"), t("Vende cosecha y compra semillas")], animals: [t("Animales"), t("Cuida y recoge sus productos")], fish: [t("Pesca"), t("Caña, bote y diario de peces")],
  events: [t("Eventos"), t("Festivales y visitantes")], minigames: [t("Minijuegos"), t("Carrera del burro y remar juntos (hechos con Godot)")], family: [t("Familia"), t("Vuestros peques")],
  photo: [t("Cámara"), t("Posad y haceos una foto")], gifts: [t("Regalos"), t("Esconde algo para que lo encuentren")], hug: [t("Abrazar"), ''], wave: [t("Saludar"), ''],
});
const PANEL = { build: 'build', decor: 'decor', land: 'land', inv: 'inventory', food: 'food', avatar: 'avatar', today: 'today', story: 'story', orders: 'orders', quests: 'quests', love: 'love', mem: 'memories', album: 'album', mail: 'mailbox', explore: 'explore', market: 'market', animals: 'animals', fish: 'fishing', events: 'events', minigames: 'minigames', family: 'family' };
const openItem = (id) => {
  const s = useGame.getState();
  if (id === 'sleep') return goSleep();
  const p = PANEL[id], same = s.panel === p; return s.set({ panel: same ? null : p, ...(id === 'explore' ? { exploreTab: null, neighborFocus: null } : {}) });
};
const isOn = (id, panel, tool) => panel === PANEL[id] || (id === 'explore' && panel === 'map') || (id === 'fish' && tool === 'fish') || (id === 'build' && tool === 'build') || (id === 'decor' && tool === 'decor');

/** 🆕 de las funciones recién abiertas: hasta que se abren por primera vez. */
export function useNewMark() {
  const prog = progressiveMode(useGame((s) => s.couple)), [, tick] = useState(0);
  return { isNew: (id) => isNewTab(id) || (prog && (FEATURE_CHAPTER[id] || 0) > 1 && !tabSeen(id)), seen: (id) => { markTab(id); tick((n) => n + 1); } };
}

/** Sellos de lacre: solo lo que espera a que alguien lo recoja o lo lea. */
function useSeals() {
  const couple = useGame((s) => s.couple), uid = useGame((s) => s.user.uid), week = weekKey(useGame((s) => s.now) || serverNow());
  const unread = useGame((s) => Object.values(s.mailbox).filter((m) => m.to === s.user.uid && !m.readAt).length);
  return useMemo(() => ({
    mail: unread, story: objectiveFor({ couple })?.ready ? 1 : 0,
    quests: weeklyGoals(serverNow()).filter((g) => goalProgress({ couple }, g) >= g.target && !couple?.goalsClaimed?.[week]?.[g.id]).length,
  }), [couple, uid, week, unread]);
}
const Seal = ({ n, fresh }) => (n > 0 || fresh ? <em className="seal" aria-label={n > 0 ? t("{0} por recoger", [n]) : t("Nuevo")}>{n > 1 ? n : ''}</em> : null);

/** Lo que solo tiene sentido si ya existe (familia, cartas) o si vive alguien más en la casita. */
export function useShown(unlocked) {
  const family = useGame(hasFamily), letters = useGame((s) => Object.keys(s.mailbox).length > 0), company = useGame((s) => (s.couple?.members?.length || 1) > 1);
  const RELEVANT = { family, mail: letters, hug: company, gifts: company };
  return (id) => unlocked(id) && RELEVANT[id] !== false;
}

export default function Menu({ unlocked }) {
  const tool = useGame((s) => s.tool), panel = useGame((s) => s.panel), hl = useGame((s) => s.tutorialHl), couple = useGame((s) => s.couple);
  const [menu, setMenu] = useState(null), board = useRef(), bar = useRef(), shown = useShown(unlocked), seals = useSeals(), { isNew, seen } = useNewMark();
  const groups = visibleMenu(shown), names = buttons(), txt = menuText(), open = groups.find((g) => g.id === menu);
  useEffect(() => setMenu(null), [panel, tool]); // si se abre una ventana por otro lado, el tablón se cierra
  useEffect(() => {
    if (!menu) return undefined;
    const k = (e) => { if (e.code === 'Escape') { setMenu(null); bar.current?.querySelector(`[data-menu="${menu}"]`)?.focus({ preventScroll: true }); } };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [menu]);
  useEffect(() => { if (menu && document.activeElement?.matches?.('.tb:focus-visible')) board.current?.querySelector('button')?.focus(); }, [menu]); // con teclado, al tablón
  // aviso cuando se abre algo nuevo (no al cargar: las colecciones llegan después de la casita)
  const ready = useGame((s) => ['animals', 'children', 'buildings', 'decor', 'memories', 'questLog', 'mailbox'].every((k) => s.loaded[k])), known = useRef(null), key = unlocked.ids().join(',');
  useEffect(() => {
    if (!ready) return;
    const now = key ? key.split(',') : [];
    if (known.current && progressiveMode(couple)) {
      const fresh = [...groups.flatMap((g) => g.items), ...GESTURES].filter((id) => now.includes(id) && !known.current.includes(id) && shown(id)).map((id) => txt[id][0]);
      if (fresh.length) useGame.getState().toast(t("🆕 Desbloqueado: {0}", [fresh.join(', ')]));
    }
    known.current = now;
  }, [key, ready]);
  const use = (id) => { setMenu(null); if (isNew(id)) seen(id); openItem(id); };
  const hand = (k) => () => { setMenu(null); useGame.getState().setTool(k, { panel: null }); };
  const tab = ({ id, icon, on, active, ids = [id], n = 0, fresh, more }) => (
    <button key={id} data-menu={id} className={`tb ${active ? 'on' : ''} ${more ? 'group' : ''} ${ids.includes(hl) ? 'hl' : ''}`} onClick={on} aria-expanded={more ? menu === id : undefined} aria-pressed={more ? undefined : active}>
      <Ico id={icon} /><small>{names[id]}</small><Seal n={n} fresh={fresh} />
    </button>
  );
  return (
    <>
      {open && <div className="menu-catch" onClick={() => setMenu(null)} />}
      {open && <div className="menu-pop" ref={board} role="group" aria-label={titles()[open.id]}>
        <div className="menu-title">{titles()[open.id]}</div>
        <div className={`menu-list n${Math.min(open.items.length, 4)}`}>{open.items.map((id) => (
          <button key={id} data-item={id} className={`mrow ${isOn(id, panel, tool) ? 'on' : ''} ${hl === id ? 'hl' : ''}`} onClick={() => use(id)} title={txt[id][1]}>
            <Ico id={ICON[id]} /><b>{txt[id][0]}</b>{isNew(id) && !seals[id] ? <em className="ribbon">{t("Nuevo")}</em> : <Seal n={seals[id] || 0} />}
          </button>
        ))}</div>
      </div>}
      <div className={`toolbar ${open ? 'open' : ''}`} ref={bar}>
        {tab({ id: 'hand', icon: 'mano', on: hand('interact'), active: tool === 'interact' && !menu && !panel })}
        {tab({ id: 'plant', icon: 'plantar', on: hand('plant'), active: tool === 'plant' && !menu })}
        {groups.map((g) => tab({ id: g.id, icon: g.id, ids: g.items, more: !direct(g), n: g.items.reduce((a, id) => a + (seals[id] || 0), 0), fresh: g.items.some(isNew),
          active: menu === g.id || (!menu && g.items.some((id) => isOn(id, panel, tool))), on: () => (direct(g) ? use(g.items[0]) : setMenu(menu === g.id ? null : g.id)) }))}
      </div>
    </>
  );
}

/** Letrero de la izquierda: estación, día, hora y tiempo. */
export function DaySign({ here, env }) {
  return (
    <div className="plank pill-box" title={`${SEASONS[here.season].label} · ${WEATHER_LABEL[here.weather]}`}>
      <Ico id={SEASON_ICON[here.season]} /><span className="wide">{SEASONS[here.season].label}</span><span>{t("Día")} {env.day}</span><span className="hour">{fmtHour(env.hour)}</span><Ico id={WEATHER_ICON[here.weather] || 'sol'} className="sky" />
    </div>
  );
}

const Meter = ({ icon, val, warn, on, label }) => <button className={`meter ${icon} ${warn ? 'warn' : ''}`} onClick={on} title={label} aria-label={`${label}: ${Math.round(val)} %`}><Ico id={icon} /><i><u style={{ width: `${val}%` }} /></i></button>;

/** Letrero de la derecha: energía (toca para dormir), hambre (toca para comer), renombre y monedas; debajo, los materiales. */
export function PurseSign({ unlocked }) {
  const couple = useGame((s) => s.couple), me = useGame((s) => s.couple?.players?.[s.user.uid]), now = useGame((s) => s.now), v = vitals(me, now), love = loveProgress(couple?.heartsTotal || 0);
  const open = (id) => () => { markTab(id); openItem(id); }, prog = progressiveMode(couple), inv = couple?.inventory || {}, res = Object.keys(RESOURCES).filter((k) => !prog || (unlocked('build') && (inv[k] || 0) > 0));
  return (
    <>
      <div className="plank purse">
        {unlocked('vitals') && <div className="vitals"><Meter icon="energia" val={v.energy} warn={v.tired} on={open('sleep')} label={t("Energía")} /><Meter icon="hambre" val={v.full} warn={v.hungry} on={open('food')} label={t("Hambre")} /></div>}
        <button className="love" onClick={open('love')} title={t("Renombre del Valle: lo que el pueblo aprecia a la casita. No se gasta")} aria-label={t("Renombre del Valle: nivel {0}", [love.level])}><Ico id="renombre" /><b>{love.level}</b></button>
        <span className="coins" title={t("Monedas")}><Ico id="moneda" /><b>{Math.max(0, couple?.coins ?? 0)}</b></span>
      </div>
      {res.length > 0 && <div className="plank res">{res.map((k) => <span key={k} title={RESOURCES[k].label}><Thing id={k} emoji={RESOURCES[k].emoji} />{inv[k] || 0}</span>)}</div>}
    </>
  );
}
