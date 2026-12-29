import { useEffect, useMemo, useRef, useState } from 'react';
import { useGame } from '../store/gameStore';
import { DISHES, ITEMS, SEASONS, WEATHER_EMOJI, WEATHER_LABEL } from '../game/constants';
import { canAfford, dayUTC, vitals, weekIdx } from '../game/logic';
import { SEASON_MS, fmtDuration, fmtHour } from '../game/time';
import { SITE, activeSites } from '../game/sites';
import { DAWN, FERRY, KITE, MAIL, PICNIC, POOLS, SALT, SHARE, SWAN, SWAN_FOOD, TIDE, CLUES, bearing, covered, dishesAt, foodName, forecast, isRain, mailNow, nookState, partsOpen, treasure, windowAt } from '../game/nooks';
import { nextStars } from '../game/cookDuo';
import { castById } from '../game/story/characters';
import { crossLake, deliverMail, feedSwans, fishKoi, fixFerry, flyKite, guestToday, lookPool, rakeSalt, readMessage, shareDish, takeBag } from '../game/actions';
import { others } from '../game/runtime';
import Modal, { Cost } from './Modal';
import { t } from '../i18n';
import './site.css';

const Row = ({ emoji, title, children }) => (
  <div className="evcard"><div className="ev-head"><span className="npc">{emoji}</span><div><b>{title}</b><small>{children}</small></div></div></div>
);
const Say = ({ children }) => <p className="say">{children}</p>;
/** «Hecho» y cuándo vuelve. */
const Back = ({ ms, children }) => <p className="site-done" data-done="1">✅ {children} <small>{t("Vuelve en {0}.", [fmtDuration(ms)])}</small></p>;
/** Un parte manuscrito del Negociado: insinúa hasta terminar el Libro I; después se lee entero. */
const Part = ({ open, hint, full }) => <div className="site-part"><b>{t("Parte manuscrito · Negociado de Estaciones")}</b><p>{open ? full : hint}</p></div>;

function Pozas({ hour, done, back }) {
  const w = windowAt(hour, TIDE), [got, setGot] = useState(null);
  return (<>
    <Say>{w.open ? t("El mar se ha ido un momento y se ha dejado tres charcas. Da tiempo a mirar en una antes de que vuelva a por ellas.") : t("Las pozas están debajo del agua. El mar todavía no ha terminado con ellas.")}</Say>
    <Row emoji="🌊" title={w.open ? t("Marea baja") : t("Marea alta")}>{w.open ? t("Sube a las {0} · en {1}", [fmtHour(w.at), fmtDuration(w.ms)]) : t("Baja a las {0} · en {1}", [fmtHour(w.at), fmtDuration(w.ms)])}</Row>
    {done ? <Back ms={back}>{got ? t("En la charca había: {0}", [got.map(foodName).join(' · ')]) : t("Hoy ya has mirado una charca.")}</Back>
      : <div className="row pools">{Array.from({ length: POOLS }, (_, i) => <button key={i} className="btn primary" disabled={!w.open} onClick={async () => setGot(await lookPool(i))}>{t("🦀 Charca {0}", [i + 1])}</button>)}</div>}
    <small className="hint">{t("Conchas para el álbum: una charca al día por persona. La marea baja de 5:00 a 9:00 y de 17:00 a 21:00.")}</small>
  </>);
}

function Salinas({ couple, done, back }) {
  return (<>
    <Say>{done ? t("La sal se está cuajando otra vez. No sirve de nada mirarla: va más despacio.") : t("El agua se ha marchado y ha dejado la cuenta en blanco. Basta con rastrillar.")}</Say>
    <Row emoji="🧂" title={t("Sal")}>{t("+{0} al día para toda la casita · tenéis {1}", [SALT.rake, couple.inventory?.salt || 0])}</Row>
    {done ? <Back ms={back}>{t("La sal de hoy ya está recogida.")}</Back> : <button className="btn primary" onClick={rakeSalt}>{t("🧂 Rastrillar")}</button>}
    <small className="hint">{t("En 🍽️ Comer › Cocinar se puede echar una pizca: ese plato da +{0} ⚡ más.", [SALT.energy])}</small>
  </>);
}

const HOLD = 2200;
/** Mantener pulsado para soltar hilo; si se suelta antes, la cometa baja. */
function Hold({ onDone, children }) {
  const [p, setP] = useState(0), t0 = useRef(0), raf = useRef(0);
  const stop = () => { cancelAnimationFrame(raf.current); t0.current = 0; setP(0); };
  const start = () => {
    if (t0.current) return;
    t0.current = performance.now();
    const step = () => { const q = (performance.now() - t0.current) / HOLD; if (q >= 1) { stop(); onDone(); return; } setP(q); raf.current = requestAnimationFrame(step); };
    raf.current = requestAnimationFrame(step);
  };
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const key = (f) => (e) => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); e.stopPropagation(); f(); } };
  return (
    <button className="btn primary hold" onPointerDown={(e) => { try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* noop */ } start(); }} onPointerUp={stop} onPointerCancel={stop} onKeyDown={key(start)} onKeyUp={key(stop)} onBlur={stop} onContextMenu={(e) => e.preventDefault()}>
      <i style={{ width: `${p * 100}%` }} /><span>{children}</span>
    </button>
  );
}

function Cometas({ couple, uid, now, env, done, back, site }) {
  const next = SEASONS[(env.season + 1) % 4], left = SEASON_MS - (Math.max(0, now - (couple.startedAt || now)) % SEASON_MS);
  const wind = { storm: t("viento fuerte"), rain: t("viento con agua"), snow: t("viento del norte"), fog: t("casi sin viento") }[env.weather] || t("brisa suave");
  const mate = site && Object.values(others).find((o) => o.online && Math.hypot(o.x - site.x, o.z - site.z) < 7), full = vitals(couple.players?.[uid], now).energy > 95;
  return (<>
    <Say>{done ? t("La cometa sigue arriba, muy quieta, como quien ha encontrado por fin su despacho.") : t("Aquí arriba el viento no molesta: trabaja. Solo hay que darle hilo.")}</Say>
    <Row emoji="🧭" title={t("La veleta: {0}", [wind])}>{t("{0} {1} · {2} {3} entra en {4}", [SEASONS[env.season].emoji, SEASONS[env.season].label, next.emoji, next.label, fmtDuration(left)])}</Row>
    {done ? <Back ms={back}>{t("Hoy ya la has volado: +{0} ⚡.", [KITE.energy])}</Back> : <Hold onDone={flyKite}>{t("🪁 Mantén pulsado para soltar hilo · +{0} ⚡", [KITE.energy])}</Hold>}
    {!done && full && <small className="hint">{t("Ya tienes toda la energía: si esperas un poco, cunde más.")}</small>}
    {mate && <p className="sub">{t("🪁🪁 {0} también está en la loma: hay cometa para cada persona.", [mate.name || t("Otra persona")])}</p>}
    {couple.nooks?.cometas?.[uid] && <Part open={partsOpen(couple)}
      hint={t("«Viento de la loma: contento. Motivo: desconocido. Se ruega no preguntar a quien…» El resto está doblado hacia dentro. La letra recuerda mucho a la de alguien que conoces. No caes en quién.")}
      full={t("«Viento de la loma: contento. Motivo: alguien ha subido a volar una cometa. Se ruega no preguntar a quien la sujeta: todavía no sabe que el viento es cosa suya.» Es tu letra. Está fechado el día antes de tu llegada.")} />}
  </>);
}

function Cartero({ couple, now, open, done, back }) {
  const w = weekIdx(now), m = mailNow(couple, w, open), late = (couple.story?.chapter || 1) > 3;
  return (<>
    <Say>{done ? t("La saca cuelga vacía. Por primera vez en años, parece descansar y no esperar.") : m ? t("La saca pesa una sola carta. Pesa bastante.") : t("El cartero se jubiló y dejó aquí la saca, por si a alguien le venía de paso.")}</Say>
    {m && m.drop === 'cartero' ? (<>
      <Row emoji="✉️" title={t("Señas que ya no están a la vista")}>{t("Algo tapa ese sitio. La carta se queda aquí, bien guardada, y cuenta como repartida.")}</Row>
      <button className="btn primary" onClick={() => deliverMail('cartero')}>{t("✉️ Dejarla en su casilla")}</button>
    </>) : m ? <Row emoji="✉️" title={t("La carta de esta semana")}>{CLUES[m.to]}</Row>
      : done ? <Back ms={back}>{t("La carta de esta semana ya está entregada.")}</Back>
        : <button className="btn primary" onClick={takeBag}>{t("📮 Coger la carta de esta semana")}</button>}
    {m && m.drop !== 'cartero' && <p className="sub">{SITE[m.to] ? t("Es para un rincón que ya conocéis: ve y tócalo.") : t("Es para alguien del valle: háblale y entrégasela.")}</p>}
    <small className="hint">{late ? t("Es una de las 214 de Tomás: algunas llevaban señas de otros rincones del valle.") : t("Nadie sabe cuánto tiempo llevan aquí. Las señas no dicen calle ni número.")} {t("Una por semana: {0} 🪙 y amistad.", [MAIL.coins])}</small>
  </>);
}

function Botellas({ st, now, done, back }) {
  const w = weekIdx(now), b = treasure(st.couple, w), lost = b && covered(st, b.x, b.z), site = st.world.sites.find((s) => s.id === 'botellas'), p = b && bearing(site, b);
  return (<>
    <Say>{done ? t("Las botellas vuelven a estar vacías. El mar necesita unos días para pensar otra cosa.") : b ? t("El papel está seco del todo. Alguien se tomó su tiempo con el corcho.") : t("Entre tantas botellas vacías hay una con algo dentro. No es vino: es letra.")}</Say>
    {done ? <Back ms={back}>{t("El tesoro de esta semana ya está fuera.")}</Back>
      : b && !lost ? <Row emoji="📜" title={t("«Desde aquí, {0} pasos {1}.»", [p.steps, p.dir])}>{t("Rumbo según el mapa. La cruz solo se ve de cerca.")}</Row>
        : <button className="btn primary" onClick={readMessage}>{lost ? t("📜 Algo tapa la cruz: volver a leer") : t("🍾 Leer el mensaje")}</button>}
    <small className="hint">{t("Un tesoro por semana para toda la casita: monedas y una pieza para el álbum.")}</small>
  </>);
}

function Lluvia({ couple, now, env }) {
  const minute = Math.floor(now / 15000) * 15000;
  const list = useMemo(() => forecast(minute, couple.startedAt, couple.seed), [minute, couple.startedAt, couple.seed]);
  const wet = list.find((f) => isRain(f.weather)), snow = list.some((f) => f.weather === 'snow');
  return (<>
    <Say>{!wet ? t("«Lluvia: no consta. Conviene regar.»") : wet.ms === 0 ? t("«Lluvia: personada. El huerto al aire libre se riega solo.»") : t("«Lluvia: citada. Se presentará en {0}. Si no hay prisa, no hace falta regar.»", [fmtDuration(wet.ms)])}</Say>
    <ul className="site-cast">{list.slice(0, 7).map((f, i) => (
      <li key={f.ms} className={isRain(f.weather) ? 'wet' : ''} data-w={f.weather}><span className="emoji">{WEATHER_EMOJI[f.weather]}</span><b>{i ? fmtHour(f.hour) : t("Ahora")}</b><small>{WEATHER_LABEL[f.weather]}{i ? ` · ${t("en {0}", [fmtDuration(f.ms)])}` : ''}</small></li>
    ))}</ul>
    <small className="hint">{t("Son los próximos 48 minutos: dos días del valle. La lluvia riega lo que está al aire libre; el invernadero, no.")}{snow || env.season === 3 ? ` ${t("La nieve tampoco riega.")}` : ''}</small>
    <Part open={partsOpen(couple)}
      hint={t("«Llueve cuando…» y ahí se corta, con una mancha de tinta. En el margen, otra mano ha escrito: «No contárselo todavía».")}
      full={t("«Llueve cuando alguien de la casita se queda en la ventana sin decir nada. Escampa cuando sale. No es queja: es horario.» La mancha del margen era de tu bolígrafo.")} />
  </>);
}

function Barquero({ couple }) {
  const ready = !!couple.nooks?.ferry, inv = couple.inventory || {};
  return (<>
    <Say>{ready ? t("La campana suena, la barca se suelta sola y espera a que te sientes. No hay barquero. Nunca parece hacer falta.") : t("La barca tiene más agua por dentro que por fuera. La campana, en cambio, está impecable.")}</Say>
    {ready ? <button className="btn primary" onClick={() => crossLake('barquero')}>{t("🔔 Tocar la campana y cruzar")}</button> : (<>
      <Row emoji="🛶" title={t("Arreglar la barca")}>{t("Una sola vez. Después se cruza el lago gratis, siempre que quieras.")}</Row>
      <Cost cost={FERRY} inv={inv} />
      <button className="btn primary" disabled={!canAfford(inv, FERRY)} onClick={fixFerry}>{canAfford(inv, FERRY) ? t("🔨 Arreglar la barca") : t("Faltan recursos")}</button>
    </>)}
    <small className="hint">{t("Lleva a la otra orilla y trae de vuelta. La montura también sube.")}</small>
  </>);
}

const PICNIC_LINES = {
  marta: t("«Anselmo y yo veníamos los domingos. Hoy no es domingo, pero no pienso decírselo a nadie.»"), pablo: t("«…» Pablo parte el pan en dos trozos exactos. Es lo más largo que ha dicho hoy."),
  luna: t("«No lo pintes, me digo. Solo come. Y luego me paso la merienda buscando ese verde.»"), remedios: t("«Como alcaldesa no puedo aceptar regalos. Como persona que tiene hambre, traiga usted.»"),
  rosa: t("«Que cocine otra persona. No sabes lo que es eso. Bueno, tú sí.»"), inigo: t("«Aquí mi reloj se atrasa siempre siete minutos. He decidido no arreglarlo.»"),
  celia: t("«Lola, Biel y Nuri querían venir. Les he dicho que esto es una reunión de trabajo. Pásame eso.»"), tomas: t("«He dejado el cartel de ‘Vuelvo en cinco minutos’. Hoy, por una vez, es casi verdad.»"),
};
function Merendero({ couple, uid, hour, done, back }) {
  const w = windowAt(hour, PICNIC), mine = couple.nooks?.merendero?.[uid], npc = done ? mine.npc : guestToday(), c = castById[npc], list = dishesAt(couple).sort((a, b) => nextStars(couple, b) - nextStars(couple, a));
  if (!w.open && !done) return (<><Say>{t("La mesa está puesta y no hay nadie. Los farolillos hacen compañía, pero no comen.")}</Say><Row emoji="🌙" title={t("Hoy baja {0}", [c.name])}>{t("De 9:00 a 21:00 · en {0}", [fmtDuration(w.ms)])}</Row></>);
  return (<>
    <Say>{done ? PICNIC_LINES[npc] : t("{0} ha bajado hoy a merendar y ha dejado un sitio libre. No por casualidad.", [c.name])}</Say>
    <Row emoji={c.emoji} title={c.name}>{done ? t("Habéis merendado a la orilla del lago.") : t("Compartir un plato: +{0} de amistad · con ⭐⭐ +{1} · con ⭐⭐⭐ +{2}", [SHARE[1], SHARE[2], SHARE[3]])}</Row>
    {done ? <Back ms={back}>{t("Mañana bajará otra persona.")}</Back>
      : list.length ? <div className="row">{list.slice(0, 6).map((id, i) => { const s = nextStars(couple, id); return <button key={id} className={`btn ${i ? '' : 'primary'}`} onClick={() => shareDish(id)}>{DISHES[id].emoji} {DISHES[id].label}{s > 1 ? ` ${'⭐'.repeat(s)}` : ''}</button>; })}</div>
        : <p className="sub">{t("Hace falta un plato cocinado: 🍽️ Comer › Cocinar.")}</p>}
    <small className="hint">{t("Una merienda al día por persona, cada día con alguien distinto.")}</small>
  </>);
}

function Cisnes({ couple, env, done, back }) {
  const have = SWAN_FOOD.filter((k) => couple.inventory?.[k] >= 1), spring = env.season === 0;
  return (<>
    <Say>{done ? t("Se han alejado sin dar las gracias, que en un cisne es casi un abrazo.") : spring ? t("Hay crías. Van en fila, muy serias, y la última siempre llega tarde.") : t("Dos cisnes fingen no haberte visto. Uno de ellos finge peor.")}</Say>
    <Row emoji="🪶" title={t("Plumón: +{0} 🧶", [spring ? SWAN.spring : SWAN.cloth])}>{t("Vale como tela. En primavera, con las crías, dejan el doble.")}</Row>
    {done ? <Back ms={back}>{t("Hoy ya han comido.")}</Back>
      : have.length ? <div className="row">{have.map((k) => <button key={k} className="btn primary" onClick={() => feedSwans(k)}>{t("Darles {0} ×1", [foodName(k)])}</button>)}</div>
        : <p className="sub">{t("Comen {0}. Ahora no tenéis.", [SWAN_FOOD.map(foodName).join(', ')])}</p>}
    <small className="hint">{t("Una vez al día entre toda la casita.")}</small>
  </>);
}

function Koi({ couple, hour, done, back }) {
  const w = windowAt(hour, DAWN), known = Object.keys(couple.nooks?.koi || {}).length > 0;
  return (<>
    <Say>{known ? t("Pablo lo supo antes de que se lo contaras. «Dorado, ¿verdad? —dijo—. Hace diez años le puse nombre. No te lo digo, que se entera.» Se quedó un rato callado. Era un silencio contento.") : t("Tres sombras dan vueltas despacio. La más grande brilla como si se hubiera tragado un amanecer. Alguien lleva diez años buscándola en el río equivocado.")}</Say>
    <Row emoji="🎏" title={w.open ? t("Es la hora: están despiertos") : t("Solo pican al alba")}>{w.open ? t("Hasta las {0} · quedan {1}", [fmtHour(w.at), fmtDuration(w.ms)]) : t("De 5:00 a 9:00 · en {0}", [fmtDuration(w.ms)])}</Row>
    {done ? <Back ms={back}>{t("Hoy ya has pescado el tuyo.")}</Back> : <button className="btn primary" disabled={!w.open} onClick={fishKoi}>{t("🎣 Lanzar la caña")}</button>}
    {couple.nooks?.ferry && couple.sites?.barquero && <button className="btn" onClick={() => crossLake('koi')}>{t("🛶 Volver en la barca")}</button>}
    <small className="hint">{t("Un koi al día por persona. Si se escapa, se puede volver a probar.")}</small>
  </>);
}

const BODY = { pozas: Pozas, salinas: Salinas, cometas: Cometas, cartero: Cartero, botellas: Botellas, lluvia: Lluvia, barquero: Barquero, merendero: Merendero, cisnes: Cisnes, koi: Koi };

/** La ventana de un rincón de la Costa o el Lago (store.siteId). Se abre tocándolo; lo que da cada uno está en game/nooks.js. */
export default function SitePanel() {
  const id = useGame((s) => s.siteId), couple = useGame((s) => s.couple), uid = useGame((s) => s.user.uid), now = useGame((s) => s.now), env = useGame((s) => s.env), active = useGame(activeSites);
  const Body = BODY[id], site = active.find((s) => s.id === id);
  if (!Body || !site || !couple) return null;
  const open = active.map((s) => s.id), m = id !== 'cartero' && mailNow(couple, weekIdx(now), open), q = nookState(couple, id, uid, now);
  return (
    <Modal title={`${SITE[id].emoji} ${SITE[id].name}`}>
      <div className="site-panel" data-site={id}>
        {m && m.drop === id && <button className="btn primary" onClick={() => deliverMail(id)}>{t("✉️ Entregar la carta")}</button>}
        <Body st={useGame.getState()} site={site} couple={couple} uid={uid} now={now} env={env} hour={env.hour} day={dayUTC(now)} open={open} done={q.done} back={q.back} />
      </div>
    </Modal>
  );
}
