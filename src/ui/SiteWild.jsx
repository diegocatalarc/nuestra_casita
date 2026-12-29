// Ventanas de los rincones del Bosque Hondo y el Pico (SitePanel.jsx las reparte). Reglas en game/nooksWild.js; acciones en game/actions/nooks.js.
import { useMemo } from 'react';
import { CROPS, ITEMS, SEASONS, WEATHER_EMOJI, WEATHER_LABEL } from '../game/constants';
import { canAfford, weekIdx } from '../game/logic';
import { fmtDuration, fmtHour } from '../game/time';
import { bearing, covered, foodName, forecast, partsOpen, windowAt } from '../game/nooks';
import { DOOR_SEEDS, DRINK, FAUNA, HEARTH, NOTES, SHORE, SWAP_ITEMS, SWAP_WHO, VEINS, WATCH, faunaOf, gazeSpot, hasKey, keyOut, misty, mistCast, motherGift, nextSnow, notesRead, seasonNo, snowFallen, swapState, tunnelOpen } from '../game/nooksWild';
import { VARIETIES, varietyName, isKnown } from '../game/varieties';
import { crossTunnel, faunaHere, leaveItem, lightHearth, mateAt, openDoor, peekKeyhole, pickVein, saveMother, shoreTunnel, takeSwap, watchFauna } from '../game/actions';
import { hashStr } from '../game/rng';
import { Cost } from './Modal';
import { Back, Hold, Part, Row, Say } from './SiteKit';
import { t } from '../i18n';

function Tronco({ couple, day, done, back }) {
  const q = couple.nooks?.trueque, s = swapState(couple, day), n = q?.n || 0, inv = couple.inventory || {}, have = SWAP_ITEMS.filter((k) => inv[k] >= 1), got = q?.taken && q.got;
  return (<>
    <Say>{s === 'ready' ? t("Lo tuyo ya no está. En su sitio hay algo envuelto en una hoja, con un nudo muy serio.") : s === 'wait' ? t("Está dentro, justo donde lo dejaste. Mirarlo no ayuda.") : t("Es un tronco hueco con un cajón que alguien lija de vez en cuando. Dentro, un cartel: «Una cosa por otra».")}</Say>
    {got && s === 'free' && <Row emoji="🎁" title={t("Había: {0} ×{1}", [foodName(got.item), got.n])}>{t("A cambio de {0} ×1", [foodName(q.item)])}</Row>}
    {s === 'ready' ? <button className="btn primary" onClick={takeSwap}>{t("🎁 Ver qué han dejado")}</button>
      : done ? <Back ms={back}>{t("Dentro está: {0}.", [foodName(q.item)])}</Back>
        : have.length ? <div className="row">{have.map((k) => <button key={k} className="btn" data-leave={k} onClick={() => leaveItem(k)}>{t("Dejar {0} ×1", [foodName(k)])}</button>)}</div>
          : <p className="sub">{t("Hace falta madera, piedra, flores… cualquier cosa recogida.")}</p>}
    <small className="hint">{t("Uno al día para toda la casita: dejas una cosa y mañana hay otra.")}</small>
    {n > 0 && <p className="sub" data-who={n >= SWAP_WHO ? 1 : 0}>{n >= SWAP_WHO
      ? t("🔎 Bajo la hoja, tres firmas a lápiz: una dibujada, una con interrogación y una tan pequeña que hay que buscarla. Lola, Biel y Nuri. Celia dice que los jueves tienen «clase de economía».")
      : n === 1 ? t("🔎 En el barro hay huellas. Son de zapatos muy pequeños y muy decididos.") : t("🔎 Hay polvo de tiza en el nudo. Y seis huellas, no dos.")}</p>}
  </>);
}

function Bebedero({ couple, day, hour, site, done, back }) {
  const w = windowAt(hour, DRINK), f = couple.nooks?.fauna || {}, id = faunaOf(couple, day), here = faunaHere(hour, site), kinds = Object.keys(FAUNA), n = kinds.filter((k) => f[k]).length;
  return (<>
    <Say>{done ? t("Se han ido sin prisa. Uno ha vuelto la cabeza, que en su idioma es muchísimo.") : !w.open ? t("El agua está sola. En el barro hay pisadas de todas las tallas, y ninguna tuya.") : here ? t("Están ahí. Han levantado la cabeza, te han mirado y han decidido seguir bebiendo.") : t("Con la montura al lado no se acerca nadie.")}</Say>
    <Row emoji={w.open ? '🌅' : '💧'} title={w.open ? t("Es la hora de beber") : t("Todavía no es la hora")}>{w.open ? t("Hasta las {0} · quedan {1}", [fmtHour(w.at), fmtDuration(w.ms)]) : t("Bajan a las {0} · en {1}", [fmtHour(w.at), fmtDuration(w.ms)])}</Row>
    {done ? <Back ms={back}>{t("Hoy te has fijado en: {0} {1}. +{2} ⚡", [FAUNA[id].emoji, FAUNA[id].label, WATCH.energy])}</Back>
      : here && <Hold onDone={watchFauna}>{t("🤫 Mantén pulsado para no moverte · +{0} ⚡", [WATCH.energy])}</Hold>}
    <div className="site-book"><b>{t("📓 Cuaderno de fauna: {0} de {1}", [n, kinds.length])}</b><ul>{kinds.map((k) => <li key={k} className={f[k] ? 'on' : ''}><span className="emoji">{f[k] ? FAUNA[k].emoji : '❔'}</span><small>{f[k] ? <><b>{FAUNA[k].label}.</b> {FAUNA[k].note}</> : t("Todavía no lo has visto.")}</small></li>)}</ul></div>
    <small className="hint">{t("De 5:00 a 9:00 y de 17:00 a 21:00, una vez al día por persona. Cada animal nuevo: +{0} 🪙; el cuaderno entero: +{1} 🪙.", [WATCH.coins, WATCH.all])}</small>
  </>);
}

function Vivero({ couple, now, done, back }) {
  const g = motherGift(couple, weekIdx(now)), v = VARIETIES[g.id], known = isKnown(couple, g.id), names = v.parents.map((p) => `${CROPS[p].emoji} ${CROPS[p].label}`);
  return (<>
    <Say>{done ? t("La planta madre se ha enderezado. Los cristales rotos siguen rotos, pero ahora parece que es por ventilar.") : t("Nadie riega aquí desde hace años. Una planta ha decidido no enterarse. Está enredada, seca por arriba y muy viva por abajo.")}</Say>
    <Row emoji={known ? `${v.emoji}${v.mark}` : '🌿'} title={known ? t("Planta madre: {0}", [varietyName(couple, g.id)]) : t("Planta madre: no la conoces")}>{known ? v.effect : v.hint}</Row>
    {done ? <Back ms={back}>{t("La de esta semana ya está a salvo.")}</Back> : <Hold onDone={saveMother}>{t("🌿 Mantén pulsado para desenredarla")}</Hold>}
    <p className="sub">{known ? t("Da 2 semillas de {0}.", [varietyName(couple, g.id)]) : t("Da una semilla de {0} y otra de {1}. Plantadas una junto a otra, quizá se acuerden de algo.", names)}</p>
    <small className="hint">{t("Una planta por semana para toda la casita. Si ya conoces la variedad, da sus semillas.")}</small>
  </>);
}

/** Los partes de las garitas cambian cada día. */
const daily = (list, seed, day) => list[hashStr(`parte${seed}${day}`) % list.length];
const FOG_PARTS = [
  [t("«Niebla: autorizada. La solicitud venía sin nombre. La firma es de…» y ahí, justo ahí, hay una mancha de humedad. Los puntos de las íes recuerdan a los de alguien que conoces."), t("«Niebla: autorizada. La solicitud venía sin nombre: alguien no quería decidir nada antes de desayunar. Se comprende y se concede.» Los puntos de las íes son los tuyos.")],
  [t("«Hoy el bosque ha pedido no ver lo que viene. No ha sido el bosque.» El resto de la hoja se ha usado para secar una taza."), t("«Hoy el bosque ha pedido no ver lo que viene. No ha sido el bosque: ha sido alguien con una maleta a medio hacer.» La letra es tuya, de cuando tenías prisa.")],
  [t("«Consulta por ventanilla: ¿la niebla esconde o abriga? Respuesta del Negociado: pendiente.» Alguien ha dibujado una casita en el margen."), t("«¿La niebla esconde o abriga? Respuesta del Negociado: depende de quién esté dentro.» La casita del margen es la vuestra. La dibujaste antes de verla.")],
];
const SNOW_PARTS = [
  [t("«Último parte. Aquí no deja de nevar porque nadie ha venido a decir que ya está.» Falta media hoja. Quien escribió la otra aprieta el lápiz como tú."), t("«Último parte. Aquí no deja de nevar porque nadie ha venido a decir que ya está. Cuando venga, no se lo digáis de golpe: que lo diga por su cuenta.» Es tu letra, y aprieta igual el lápiz.")],
  [t("«Nieve acumulada: la de siempre. Pena acumulada: no es competencia de esta oficina.» Alguien ha tachado «no»."), t("«Nieve acumulada: la de siempre. Pena acumulada: es competencia de esta oficina.» El «no» lo tachaste tú, y luego dejaste la pluma muy bien puesta.")],
  [t("«Se cierra la garita. Quien la abra otra vez sabrá por qué nevaba.» La llave estaba puesta por dentro."), t("«Se cierra la garita. Quien la abra otra vez sabrá por qué nevaba: porque alguien se fue sin despedirse, y el tiempo se quedó esperando.» Firmado con tus iniciales.")],
];

function Cast({ now, couple, cls }) {
  const m = Math.floor(now / 15000) * 15000, list = useMemo(() => forecast(m, couple.startedAt, couple.seed), [m, couple.startedAt, couple.seed]);
  return <ul className="site-cast">{list.slice(0, 5).map((f, i) => <li key={f.ms} className={cls(f.weather) ? 'wet' : ''} data-w={f.weather}><span className="emoji">{WEATHER_EMOJI[f.weather]}</span><b>{i ? fmtHour(f.hour) : t("Ahora")}</b><small>{WEATHER_LABEL[f.weather]}{i ? ` · ${t("en {0}", [fmtDuration(f.ms)])}` : ''}</small></li>)}</ul>;
}

function Niebla({ couple, now, env, day }) {
  const m = Math.floor(now / 15000) * 15000, c = useMemo(() => mistCast(m, couple.startedAt, couple.seed), [m, couple.startedAt, couple.seed]), on = misty(env.hour, env.weather), [hint, full] = daily(FOG_PARTS, couple.seed, day);
  return (<>
    <Say>{on ? t("«Niebla baja: presente. Ha llegado antes que el funcionario.»") : t("«Niebla baja: ausente. Consta que volverá: siempre vuelve.»")}</Say>
    <div data-mist={on ? 1 : 0}><Row emoji="🌫️" title={on ? t("Ahora hay niebla baja en la garita") : t("Ahora no hay niebla")}>{c.ms == null ? t("No cambia en los próximos 48 minutos.") : on ? t("Se levanta a las {0} · en {1}", [fmtHour(c.at), fmtDuration(c.ms)]) : t("Llega a las {0} · en {1}", [fmtHour(c.at), fmtDuration(c.ms)])}</Row></div>
    <Cast now={now} couple={couple} cls={(w) => w === 'rain' || w === 'storm' || w === 'fog'} />
    <small className="hint">{t("Sube del suelo del bosque al amanecer, de 5:00 a 9:00, y siempre que llueve.")}</small>
    <Part open={partsOpen(couple)} hint={hint} full={full} />
  </>);
}

function Cantera({ couple, done, back }) {
  return (<>
    <Say>{done ? t("La vagoneta está medio llena y la piedra, en silencio. Se ha quedado a gusto.") : t("La piedra es azul por dentro. Por fuera disimula. Hay tres vetas, y da tiempo a una.")}</Say>
    {done ? <Back ms={back}>{t("La veta de esta semana ya está abierta.")}</Back> : VEINS.map((v) => (
      <div key={v.id} className="evcard"><div className="ev-head"><span className="npc">{v.emoji}</span><div><b>{v.label}: {v.blue} 🔷</b><small>{v.text}</small></div></div><button className="btn primary" data-vein={v.id} onClick={() => pickVein(v.id)}>{t("⛏️ Picar aquí")}</button></div>
    ))}
    <Row emoji="🔷" title={t("Mineral azul: tenéis {0}", [couple.inventory?.azurite || 0])}>{t("En la fragua, uno templa una pieza: queda lista en el acto.")}</Row>
    <small className="hint">{t("Una veta por semana para toda la casita. El mineral azul no sale en ningún otro sitio.")}</small>
  </>);
}

function Refugio({ couple, uid, site, done, back }) {
  const n = notesRead(couple, uid), wood = couple.inventory?.wood || 0, mate = mateAt(site);
  return (<>
    <Say>{done ? t("La lumbre habla bajito. Al fondo hay dos tazas; una, sin estrenar.") : t("La leña está cortada y ordenada por tamaños. Quien vivía aquí pensaba volver esa misma tarde.")}</Say>
    {done ? <Back ms={back}>{t("Hoy ya te has calentado las manos.")}</Back> : <button className="btn primary" disabled={wood < HEARTH.wood} onClick={lightHearth}>{t("🔥 Encender la lumbre · 1 {0} · +{1} ⚡", [ITEMS.wood.emoji, HEARTH.energy])}</button>}
    {!done && wood < HEARTH.wood && <p className="sub">{t("Falta leña: 1 {0}", [ITEMS.wood.emoji])}</p>}
    {!done && mate && <p className="sub">{t("🔥 {0} también está aquí: +{1} ⚡ más.", [mate.name || t("Otra persona"), HEARTH.mate])}</p>}
    {n > 0 && <div className="site-notes">{NOTES.slice(0, n).map((x, i) => <p key={i} className="site-part" data-note={i}>{x}</p>)}</div>}
    {n >= NOTES.length && <Say>{couple.nooks?.notas ? t("Marta ya lo sabe. Escuchó las cinco sin quitarse el delantal. «Tortilla sí que había —dijo—. Me la comí yo.»") : ''}</Say>}
    <small className="hint">{n < NOTES.length ? t("Una vez al día por persona. Notas de Anselmo: {0} de {1}.", [n, NOTES.length]) : t("Una vez al día por persona.")}</small>
  </>);
}

function Munecos({ st, site, day, done, back }) {
  const p = gazeSpot(st, day);
  return (<>
    <Say>{done ? t("Siguen mirando el hoyo. Uno parece orgulloso. Los demás, un poco menos.") : t("Seis muñecos, seis caras y una sola opinión: todos miran al mismo sitio. Ayer miraban a otro.")}</Say>
    {p ? <Row emoji="👀" title={t("Miran {0}", [bearing(site, p).dir])}>{done ? t("Ahí ya no queda nada.") : t("Sigue su mirada unos pasos: la nieve removida solo se ve de cerca. Tócala para cavar.")}</Row> : <Row emoji="👀" title={t("Hoy se miran entre sí")}>{t("Todo lo de alrededor está ocupado.")}</Row>}
    {done && <Back ms={back}>{t("Lo de hoy ya está fuera.")}</Back>}
    {done && <p className="sub">{t("🔎 El más pequeño lleva una bufanda nueva. En la etiqueta pone «Escuela del Valle». Alrededor, seis botas diminutas. Lo de girar cada noche, eso no lo han sabido explicar.")}</p>}
    <small className="hint">{t("Una vez al día para toda la casita: monedas y, a veces, una pieza para el álbum.")}</small>
  </>);
}

function Pasadizo({ couple }) {
  const ready = !!couple.nooks?.pasadizo, inv = couple.inventory || {}, open = tunnelOpen(couple);
  return (<>
    <Say>{ready ? t("Los puntales crujen lo justo para hacer compañía. Al fondo se ve una luz, y es la de la mina.") : t("Un cartel de peligro, tres tablas y una corriente de aire tibio. Alguien entraba por aquí y salía muy lejos.")}</Say>
    {!open ? <Row emoji="⛰️" title={t("Al otro lado hay un derrumbe")}>{t("Sale en las Colinas del Sureste, junto a la mina. Hay que tener antes esas tierras.")}</Row>
      : ready ? <button className="btn primary" onClick={() => crossTunnel()}>{t("🔦 Cruzar hasta la mina")}</button> : (<>
        <Row emoji="🪵" title={t("Apuntalar el pasadizo")}>{t("Una sola vez. Después se cruza gratis, siempre que quieras.")}</Row>
        <Cost cost={SHORE} inv={inv} />
        <button className="btn primary" disabled={!canAfford(inv, SHORE)} onClick={shoreTunnel}>{canAfford(inv, SHORE) ? t("🔨 Apuntalar") : t("Faltan recursos")}</button>
      </>)}
    <small className="hint">{t("Se vuelve desde la ventana de la mina. La montura también pasa.")}</small>
  </>);
}

function Puerta({ st, couple, now, env, site, done, back }) {
  const s = seasonNo(now, couple.startedAt), k = keyOut(couple, s), lost = k && covered(st, k.x, k.z), got = hasKey(couple, s), b = k && !lost && bearing(site, k), crop = CROPS[couple.nooks?.puerta?.crop];
  return (<>
    <Say>{done ? t("Has cruzado, has dado tres pasos y has vuelto con tierra tibia en los bolsillos. Aquí no ha pasado ni un segundo.") : got ? t("La llave entra sola. Del otro lado llega olor a otra época del año.") : t("Una puerta sin casa. Por la rendija sale luz de un día que aquí no es.")}</Say>
    {done ? <Back ms={back}>{t("Has traído {0} semillas: {1} {2}.", [DOOR_SEEDS, crop?.emoji, crop?.label])}</Back>
      : got ? <button className="btn primary" onClick={openDoor}>{t("🗝️ Abrir la puerta")}</button>
        : b ? <Row emoji="🗝️" title={t("«La llave, {0} pasos {1}.»", [b.steps, b.dir])}>{t("Rumbo según el mapa. Brilla, pero solo se ve de cerca.")}</Row>
          : <button className="btn primary" onClick={peekKeyhole}>{lost ? t("👁️ Algo tapa la llave: volver a mirar") : t("👁️ Mirar por la cerradura")}</button>}
    <small className="hint">{t("Una vez por estación para toda la casita: {0} semillas de un cultivo que no es de {1}. En el invernadero crecen igual.", [DOOR_SEEDS, `${SEASONS[env.season].emoji} ${SEASONS[env.season].label}`])}</small>
  </>);
}

function Nieve({ couple, now, env, day }) {
  const m = Math.floor(now / 15000) * 15000, [cm, next] = useMemo(() => [snowFallen(m, couple.startedAt, couple.seed), nextSnow(m, couple.startedAt, couple.seed)], [m, couple.startedAt, couple.seed]), [hint, full] = daily(SNOW_PARTS, couple.seed, day);
  return (<>
    <Say>{cm ? t("«Nieve caída en el valle en los dos últimos días: {0} cm. Medida con regla y con paciencia.»", [cm]) : t("«Nieve caída en el valle en los dos últimos días: ninguna. La regla está seca y algo ofendida.»")}</Say>
    <div data-snow={cm}><Row emoji="❄️" title={next === 0 ? t("Ahora nieva en el valle") : next ? t("Nevará en {0}", [fmtDuration(next)]) : t("No consta nieve en los próximos 48 minutos")}>{env.season === 3 || next != null ? t("La nieve no riega: el huerto sigue siendo cosa vuestra.") : t("En el valle solo nieva en invierno. En el Pico hay nieve todo el año.")}</Row></div>
    <Cast now={now} couple={couple} cls={(w) => w === 'snow'} />
    <Part open={partsOpen(couple)} hint={hint} full={full} />
  </>);
}

export const WILD = { tronco: Tronco, bebedero: Bebedero, vivero: Vivero, niebla: Niebla, cantera: Cantera, refugio: Refugio, munecos: Munecos, pasadizo: Pasadizo, puerta: Puerta, nieve: Nieve };
