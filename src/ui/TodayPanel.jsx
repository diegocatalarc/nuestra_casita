import { useGame } from '../store/gameStore';
import { weeklyGoals, weekKey, eventsFor, dayUTC } from '../game/logic';
import { currentGoal, ordersStatus, todayEvent, craftSuggestion, recipeName } from '../game/today';
import { CROPS, DISHES, ITEMS } from '../game/constants';
import { goAndDo, openExpediente, openMesa, openService, ordersFor } from '../game/actions';
import { SERVICES, serviceLabel, servicesReady } from '../game/services';
import { SHOPS, SHOP_IDS, dishOfDay, seedOfDay, shopPending } from '../game/town';
import { FRIENDS, friendStory } from '../game/story/friendship';
import { TOWN_BUILDINGS } from '../game/exploreData';
import { currentChapter, nextStep, chapterStatus, canClaim } from '../game/story/engine';
import { SITE, activeSites } from '../game/sites';
import { nooksPending } from '../game/nooks';
import { TASKS, countOf, daysLeft, isOpen, needsNew, pending, sheetOf, stampsOf } from '../game/expediente';
import Modal from './Modal';
import { goalPrize } from '../game/love';
import { t } from '../i18n';
import './today.css';

const open = (panel) => useGame.getState().set({ panel });

function Card({ icon, title, doText, state, to, label, cls = '', go }) {
  return (
    <div className={`t-card ${cls}`}>
      <div className="t-top"><b>{icon} {title}</b></div>
      <p className="t-do">{doText}</p>
      {state && <p className="t-state">{state}</p>}
      {(to || go) && <button className="btn primary t-go" onClick={go || (() => open(to))}>{label}</button>}
    </div>
  );
}

/** "¿Qué hago hoy?": un único sitio con historia, meta semanal, pedidos y evento del día. */
export default function TodayPanel() {
  const couple = useGame((s) => s.couple);
  const uid = useGame((s) => s.user.uid);
  const now = useGame((s) => s.now);
  const env = useGame((s) => s.env);
  const decor = useGame((s) => s.decor);
  const day = dayUTC(now), sites = useGame(activeSites);

  // 0) Historia del Valle: capítulo actual y siguiente paso
  const gs = useGame.getState();
  const chapter = currentChapter(gs);
  const nstep = chapter && nextStep(gs);
  const storyCard = chapter && (
    <Card icon="📖" title={t("Historia del Valle")} to="story" cls={canClaim(gs, chapter) ? 'hot' : ''}
      label={canClaim(gs, chapter) ? t("Reclamar capítulo") : t("Abrir el diario")}
      doText={canClaim(gs, chapter) ? t("¡Capítulo completado! Reclama tu recompensa.") : (nstep ? nstep.step.text : chapter.title)}
      state={chapter.title} />
  );

  // 2) Meta semanal
  const g = currentGoal(weeklyGoals(now), couple.goalsClaimed?.[weekKey(now)], couple.stats?.[weekKey(now)]);
  const goal = g && (
    <Card icon="🎯" title={t("Meta de la semana")} to="quests"
      cls={g.ready ? 'hot' : g.left === 0 ? 'ok' : ''}
      label={g.ready ? t("Reclamar premio") : t("Ver metas")}
      doText={g.left === 0 ? t("¡Todas las metas de la semana reclamadas!") : g.goal.text}
      state={g.left === 0 ? null : `${g.progress}/${g.goal.target} · +${goalPrize(g.goal).text}${g.ready ? ' · ' + t("¡Lista para reclamar!") : ''}`} />
  );

  // 3) Pedidos
  const o = ordersStatus(ordersFor(couple, now, env.season), couple.orders?.[day]);
  const orders = (
    <Card icon="📋" title={t("Pedidos del tablón")} to="orders"
      cls={o.all ? 'ok' : ''}
      label={o.all ? t("Ver tablón") : t("Ir al tablón")}
      doText={o.all ? t("¡Todos los pedidos de hoy entregados!") : t("Entrega cosecha, pescado o platos a los vecinos para ganar 🪙 y 🌟.")}
      state={t("{0}/{1} entregados", [o.done, o.total])} />
  );

  // 3b) Mesa de trabajo: una receta fabricable con la mochila, o la más cercana (y lo que falta)
  const sug = craftSuggestion(couple, decor);
  const goCraft = () => openMesa(sug.id ? { recipe: sug.id } : {});
  const craft = (() => {
    if (sug.kind === 'ready') {
      const r = recipeName(sug.id);
      return { icon: '🛠️', title: t("Mesa de trabajo"), cls: 'hot', doText: t("Hoy podéis fabricar: {0}. ¡Ya tenéis los materiales!", [`${r.emoji} ${r.label}`]), state: null, label: t("Ir a la mesa") };
    }
    if (sug.kind === 'close') {
      const r = recipeName(sug.id);
      const lack = sug.lack.map((x) => `${x.short} ${ITEMS[x.key]?.emoji || ''} ${ITEMS[x.key]?.label || x.key}`).join(' · ');
      return { icon: '🛠️', title: t("Mesa de trabajo"), cls: '', doText: t("Lo más cercano: {0}.", [`${r.emoji} ${r.label}`]), state: t("Te faltan: {0}", [lack]), label: t("Ir a la mesa") };
    }
    return { icon: '🛠️', title: t("Mesa de trabajo"), cls: '', doText: t("Nada que fabricar hoy"), state: t("Consigue materiales (cultivos, pesca, recolección) y vuelve a mirar."), label: t("Ir a la mesa") };
  })();
  const workshop = <Card icon={craft.icon} title={craft.title} go={goCraft} label={craft.label} doText={craft.doText} state={craft.state} cls={craft.cls} />;

  // 3c) El pueblo: tiendas abiertas con algo para hoy y vecinos con una historia que contar
  const shops = SHOP_IDS.filter((id) => shopPending(couple, id, uid, day));
  const tellers = FRIENDS.filter((n) => friendStory(couple, n.id, day).ready);
  const shopText = { bakery: () => t("Pan del día"), store: () => t("Semilla del día: {0}", [CROPS[seedOfDay(couple, day, env.season)].label]), cafe: () => t("Plato del día: {0}", [DISHES[dishOfDay(couple, day)].label]) };
  const jobs = servicesReady(couple, gs.animals, now); // escuela, molino y torre, si se pueden usar ya
  const goTown = () => {
    open(null);
    if (!shops.length) return openService(jobs[0], { walk: true });
    const q = TOWN_BUILDINGS.find((b) => b.id === shops[0]);
    goAndDo(q.x + q.w / 2, q.z + q.d + 1.8, () => useGame.getState().set({ panel: 'shop', shopId: shops[0] }), 2.6);
  };
  const town = (shops.length > 0 || tellers.length > 0 || jobs.length > 0) && (
    <Card icon="🏘️" title={t("El pueblo")} cls={tellers.length ? 'hot' : ''}
      go={shops.length || jobs.length ? goTown : () => useGame.getState().set({ panel: 'explore', exploreTab: 'neighbors', neighborFocus: tellers[0].id })}
      label={shops.length || jobs.length ? t("Ir andando") : t("Ver vecinos")}
      doText={tellers.length ? t("Con una historia que contar: {0}.", [tellers.map((n) => n.name).join(', ')]) : shops.length ? t("Las tiendas tienen algo para hoy.") : t("Hay quien puede echar una mano hoy.")}
      state={[...shops.map((id) => `${SHOPS[id].emoji} ${shopText[id]()}`), ...jobs.map((id) => `${SERVICES[id].emoji} ${serviceLabel(id)}`)].join(' · ') || null} />
  );

  // 3d) Rincones secretos YA encontrados con algo pendiente (de los demás, ni palabra)
  const nooks = nooksPending(couple, uid, now, sites.map((s) => s.id));
  const corners = nooks.length > 0 && <Card icon="🤫" title={t("Vuestros rincones")} to="map" label={t("Ver el mapa")} doText={t("Tienen algo para hoy.")} state={nooks.map((id) => `${SITE[id].emoji} ${SITE[id].name}`).join(' · ')} />;

  // 3e) El expediente de estación: lo que falta y cuántos días quedan
  let paper = null;
  if (isOpen(couple) && !needsNew(couple, env.season, now)) {
    const sheet = sheetOf(couple, env.season), left = TASKS[env.season].filter((q) => !sheet.ok?.[q.key]), p = pending(couple), n = p.stamps.length + p.prizes.length, days = daysLeft(couple, now);
    if (left.length || n) paper = (
      <Card icon="📮" title={t("Expediente de estación")} cls={n ? 'hot' : ''} go={() => { open(null); openExpediente(); }} label={t("Ir andando")}
        doText={p.prizes.length ? t("Hay un premio esperando en la mesa de Remedios.") : n ? t("Encargos listos para estampar: {0}", [n]) : days === 1 ? t("{0} de 6 sellos. Hoy es el último día de la estación.", [stampsOf(sheet)]) : t("{0} de 6 sellos. Quedan {1} días de estación.", [stampsOf(sheet), days])}
        state={left.map((q) => `${q.emoji} ${countOf(sheet, q)}/${q.n}`).join(' · ') || null} />
    );
  }

  // 4) Evento de hoy
  const e = todayEvent(eventsFor(couple.seed, now, env.season), env.hour, couple.events?.[day]?.wish?.[uid]);
  let ev = null;
  if (e?.kind === 'festival') ev = { icon: e.emoji, title: e.name, doText: t("¡Hoy hay festival en la plaza! Jugad y reclamad premios."), state: null, label: t("Ir al festival"), cls: 'hot' };
  else if (e?.kind === 'meteor') ev = { icon: '🌠', title: t("Lluvia de estrellas"), doText: e.night ? (e.wished ? t("Ya pediste tu deseo esta noche ✨") : t("¡Es la hora! Pide un deseo.")) : t("Esta noche (a partir de las 21:00) caerán estrellas fugaces."), state: null, label: t("Ver eventos"), cls: e.night && !e.wished ? 'hot' : '' };
  else if (e?.kind === 'visitor') ev = { icon: e.emoji, title: e.name, doText: e.open ? t("Hay un visitante en la plaza: tiene un pedido especial.") : t("Un visitante llega a la plaza entre las 7:00 y las 21:00."), state: null, label: t("Ver eventos"), cls: '' };

  return (
    <Modal title={t("☀️ Hoy")} wide>
      <div className="today">
        <p className="sub">{t("Lo que podéis hacer hoy, en un solo sitio.")}</p>
        {storyCard}
        {goal}
        {orders}
        {workshop}
        {town}
        {corners}
        {paper}
        {ev ? <Card icon={ev.icon} title={ev.title} to="events" label={ev.label} doText={ev.doText} state={ev.state} cls={ev.cls} />
          : <div className="t-card"><div className="t-top"><b>🎪 {t("Evento de hoy")}</b></div><p className="t-none">{t("Nada hoy")}</p></div>}
      </div>
    </Modal>
  );
}
