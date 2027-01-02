// Lecciones que se dan en el jardín: la tierra y las semillas (Celia), la pesca (Pablo) y construir (sin nadie: la silueta ya colocada).
// Ninguna para el juego: la tarjeta va encima de la barra, lo señalado lo dibuja scene/LessonMarks.jsx y se puede hacer otra cosa o saltarlas.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useGame } from '../store/gameStore';
import { endLesson, startLesson, useLesson } from '../store/lessonStore';
import { SEED_REACH, buildSpot, fishStep, landStep, matesOf, near, otherSeed, seedPlant } from '../game/lessons';
import { landNow, LAND } from '../game/soil';
import { BUILDINGS, CROPS, FISH } from '../game/constants';
import { crossesFor } from '../game/varieties';
import { rareCrop, validateBuilding } from '../game/logic';
import { compostCount, FLOWERS } from '../game/soil';
import { placeBuilding } from '../game/actions';
import { cam, me } from '../game/runtime';
import { serverNow } from '../game/time';
import { sfx } from '../game/audio';
import { Say, clear } from './Lesson';
import { isTouchDevice } from './TouchControls';
import { t } from '../i18n';

const G = useGame.getState, L = useLesson.getState;
const low = (id) => CROPS[id].label.toLowerCase();
const mark = (m) => { if (JSON.stringify(L().mark) !== JSON.stringify(m)) useLesson.setState({ mark: m }); };
const Done = ({ children }) => <button className="btn primary" data-act="ok" onClick={() => endLesson('done')}>{children || t("Entendido")}</button>;

/** Tarjeta en el jardín: encima de la barra que haya abajo, mida lo que mida. */
function Card(p) {
  const [bottom, set] = useState(null);
  useLayoutEffect(() => {
    const put = () => { const tops = [...document.querySelectorAll(`.hud .toolbar, .hud .modebar${window.innerHeight <= 480 ? ', .hud .actionbar' : ''}${p.id === 'pesca' && !p.last && window.innerWidth <= 520 ? ', .chatfab' : ''}`)].map((e) => e.getBoundingClientRect()).filter((r) => r.height).map((r) => r.top); set(tops.length ? Math.round(window.innerHeight - Math.min(...tops) + 8) : 10); };
    put(); const id = setInterval(put, 250); window.addEventListener('resize', put); return () => { clearInterval(id); window.removeEventListener('resize', put); };
  }, []);
  return <Say kind={`yard field${p.last ? ' last' : ''}`} style={bottom == null ? undefined : { bottom }} onSkip={p.last ? null : () => endLesson('skip')} {...p} />;
}

// ---------- Tierra ----------
/** La tierra, en una barra: cansada, buena, rica. */
function Meter({ from, v }) {
  const p = (x) => `${Math.max(2, Math.min(98, x))}%`;
  return (
    <div className="les-land" role="img" aria-label={t("Tierra: antes {0} de 100, ahora {1}.", [Math.round(from), Math.round(v)])}>
      <span><i style={{ width: `${LAND.tired}%` }} /><i style={{ width: `${LAND.rich - LAND.tired}%` }} /><i style={{ width: `${100 - LAND.rich}%` }} />{Math.round(v) !== Math.round(from) && <em className="was" style={{ left: p(from) }} />}<em style={{ left: p(v) }} /></span>
      <small style={{ width: `${LAND.tired}%` }}>{t("Cansada")}</small><small style={{ width: `${LAND.rich - LAND.tired}%` }}>{t("Buena")}</small><small style={{ width: `${100 - LAND.rich}%` }}>{t("Rica")}</small>
    </div>
  );
}
function Land() {
  const { key, crop, from = 0, since = 0 } = useLesson((s) => s.data), c = useGame((s) => s.crops[key]), tool = useGame((s) => s.tool), seed = useGame((s) => s.seedSel), couple = useGame((s) => s.couple), now = Math.max(useGame((s) => s.now), serverNow());
  const step = key ? landStep({ c, from, since, crop, tool, now }) : 'none', v = key ? landNow(c, now) : from, point = ['look', 'change', 'same'].includes(step), last = !['none', 'look', 'change'].includes(step);
  useEffect(() => { useLesson.setState((s) => (s.id === 'tierra' ? { data: { ...s.data, end: last } } : s)); }, [last]); // con la tarjeta final a la vista, irse a otra cosa ya es haberla hecho
  useEffect(() => { mark(point && step !== 'same' && c ? { kind: 'plot', x: c.x, z: c.z } : null); return () => mark(null); }, [point, step, key]);
  useEffect(() => { // se ha ido lejos: otro día
    if (!key || !c) return undefined; const id = setInterval(() => { if (Math.hypot(me.x - c.x, me.z - c.z) > 14) endLesson(['look', 'change'].includes(step) ? undefined : 'done'); }, 700); return () => clearInterval(id);
  }, [key, step, !c]);
  const other = otherSeed(couple?.seeds, crop, (k) => CROPS[k] && !CROPS[k].shade && rareCrop(couple, k)), compost = compostCount(couple) > 0;
  const plant = (seedSel) => { sfx('pop'); G().setTool('plant', { seedSel, panel: null }); };
  if (step === 'none') return <Card id="tierra" step={0} of={3} last text={t("«Ahora no hay ninguna parcela cansada, ¡qué bien! Pasa al repetir siempre la misma planta.»")} tip={t("Cambia de cultivo. Si se cansa, la curan el descanso, una flor o el compost.")}><button className="btn primary" data-act="ok" onClick={() => endLesson()}>{t("Entendido")}</button></Card>;
  if (step === 'look') return (
    <Card id="tierra" step={0} of={3} text={t("«¿Ves las grietas? De tanto repetir {0}, la tierra se ha cansado. Aquí todo crecerá más despacio.»", [low(crop)])} tip={other || compost ? null : t("Vacía, descansa sola. Y a la próxima, siembra otra cosa.")}>
      <Meter from={from} v={v} />
      {other && <button className="btn primary" data-act="other" onClick={() => plant(other)}>{CROPS[other].emoji} {t("Sembrar otra cosa")}</button>}
      {compost && <button className={`btn ${other ? 'ghost' : 'primary'}`} data-act="compost" onClick={() => plant('compost')}>🌿 {t("Echar compost")}</button>}
      <button className={`btn ${other || compost ? 'ghost' : 'primary'}`} data-act="rest" onClick={() => endLesson('done')}>{t("Dejarla descansar")}</button>
    </Card>
  );
  if (step === 'change') return (
    <Card id="tierra" step={1} of={3} text={seed === crop ? t("«Otra vez {0}, no: la cansaría todavía más.»", [low(crop)]) : seed === 'compost' ? t("«Compost: lo mejor que le puede pasar a una tierra cansada.»") : FLOWERS.includes(seed) ? t("«Una flor, muy bien. La tierra descansa mientras crece.»") : t("«Cualquier otra planta vale. Y si es una flor, además la cura un poco.»")}
      tip={seed === crop ? t("Elige otro cultivo en la barra.") : t("Toca la parcela señalada.")} />
  );
  const [text, tip] = {
    same: [t("«Otra vez {0}… No pasa nada, crecerá, pero más despacio. Cuando la recojas, cambia.»", [low(crop)]), null],
    flower: [t("«¿Lo ves? Ya está un poco mejor. Con flores y descanso, vuelve a ser buena tierra.»"), null],
    other: [t("«Así ya no se cansa más. Para que se cure del todo: un rato vacía, una flor o compost.»"), null],
    compost: [t("«¡Mira cómo sube! Con más compost llegaría a rica: crece antes y sale más ⭐.»"), null],
    rest: [t("«Ha descansado y vuelve a estar bien. A veces basta con dejarla en paz.»"), null],
  }[step];
  return <Card id="tierra" step={2} of={3} last text={text} tip={tip}><Meter from={from} v={v} /><Done /></Card>;
}

// ---------- Semillas ----------
function Seeds() {
  const kept = useLesson((s) => s.data.kept), crops = useGame((s) => s.crops), now = useGame((s) => s.now), panel = useGame((s) => s.panel), key = (seedPlant(crops, me, now, SEED_REACH) || seedPlant(crops, me, now))?.key, c = crops[key];
  useEffect(() => { mark(!kept && !panel && c ? { kind: 'plant', x: c.x, z: c.z } : null); return () => mark(null); }, [kept, panel, key]);
  if (kept) {
    const mates = matesOf(kept).map((k) => `${CROPS[k].emoji} ${low(k)}`);
    return (
      <Card id="semillas" step={2} of={3} last text={mates.length ? t("«Dos semillas, y sin pagar nada. Y ahora un secreto: a esta planta le sienta bien tener al lado {0}.»", [mates.join(t(" o "))]) : t("«Dos semillas, y sin pagar nada. Esta va por libre, pero otras se entienden con su vecina.»")}
        tip={mates.length ? t("Siémbralas pegadas, riégalas y, cuando maduren, toca una con 🫙: podrás cruzarlas.") : t("En 📔 Cuaderno hay pistas de quién se lleva con quién.")}>
        <Done /><button className="btn ghost" data-act="book" onClick={() => { endLesson('done'); G().set({ panel: 'seedbook', seedNew: null }); }}>📔 {t("Ver el cuaderno")}</button>
      </Card>
    );
  }
  if (!c) return <Card id="semillas" step={0} of={3} last text={t("«Ahora no hay ninguna planta lista para dar semilla.»")} tip={t("Riega una planta también a media crecida. Cuando madure, tócala con 🫙.")}><button className="btn primary" data-act="ok" onClick={() => endLesson()}>{t("Entendido")}</button></Card>;
  return <Card id="semillas" step={0} of={3} text={t("«Una planta madura guarda la siguiente. Se queda sin dar cosecha, pero te da dos semillas.»")} tip={near(c, me) ? t("Toca la planta señalada.") : t("Está en el huerto: ve hasta allí y toca la planta señalada.")} />;
}
/** Dentro de la ventana de 🫙: qué botón es y qué se gasta. */
export function SeedSay() {
  const on = useLesson((s) => s.id === 'semillas' && !s.data.kept), why = useGame((s) => !(s.crops[s.seedAt]?.waters > 0)), mate = useGame((s) => !!s.crops[s.seedAt] && crossesFor(s.crops, s.crops[s.seedAt], s.now).some((o) => !o.block));
  if (!on) return null;
  return <Say id="semillas" kind="inmodal" step={1} of={3} text={why ? t("«A esta le faltó agua mientras crecía, y así no da semilla. Prueba con otra que hayas regado a media crecida.»") : mate ? t("«Aquí está. Y mira, justo al lado tiene una vecina con la que se entiende: algún día podrías cruzarlas.»") : t("«Aquí está. Si tuviera al lado una vecina con la que se entiende, también podrías cruzarlas.»")} tip={why ? null : t("Toca «Guardar semilla».")} onSkip={() => endLesson('skip')} />;
}

// ---------- Pesca ----------
function Fish() {
  const got = useLesson((s) => s.data.got), early = useLesson((s) => s.data.early || 0), state = useGame((s) => s.fishState), step = fishStep({ state, got }), first = useRef(early);
  if (state === 'idle') first.current = early;
  const def = FISH[got];
  const [text, tip, n] = {
    cast: [t("«Al agua le da igual la prisa. Lanza donde quieras.»"), t("Toca el agua."), 0],
    wait: [early > first.current ? t("«Todavía no. Solo está mirando el anzuelo.»") : t("«Ahora, calma. Mira el flotador y no digas nada. Yo tampoco.»"), t("Espera al ❗, sin moverte."), 1],
    bite: [t("«¡Ahora! Tira.»"), isTouchDevice() ? t("Toca el agua o el botón «¡Tira!». Hoy te espera.") : t("Haz clic en el agua o pulsa Espacio. Hoy te espera."), 2],
    got: [def ? t("«{0}. Buen comienzo. El próximo no esperará tanto: al ❗, tira enseguida.»", [`${def.emoji} ${def.label}`]) : got === 'junk' ? t("«Una bota. También alguien tenía que sacarla. El próximo no esperará tanto: al ❗, tira enseguida.»") : t("«Un cristal. Diez años pescando y a mí nunca me ha salido. El próximo no esperará tanto: al ❗, tira enseguida.»"), t("Según la hora, la estación y la lluvia, pican peces distintos. Están en Valle › Pesca."), 3],
  }[step];
  return <Card id="pesca" step={n} of={4} last={step === 'got'} text={text} tip={tip}>{step === 'got' && <Done />}</Card>;
}

// ---------- Construir ----------
function Build() {
  const type = useGame((s) => s.buildSel);
  return type ? <Place key={type} type={type} /> : null; // al cancelar, el tipo se va un momento antes que la lección
}
function Place({ type }) {
  const world = useGame((s) => s.world), [spot, set] = useState(null), at = useRef(null);
  const find = () => { const s = G(), now = serverNow(); at.current = { x: me.x, z: me.z }; return buildSpot(s.world, s, type, me, now, cam.yaw); };
  useLayoutEffect(() => {
    set(find());
    const id = setInterval(() => set((p) => { // se queda quieta mientras valga y siga cerca
      const moved = Math.hypot(me.x - at.current.x, me.z - at.current.z), d = BUILDINGS[type];
      if (p ? validateBuilding(G().world, G(), type, p.x, p.z, serverNow()).ok && Math.hypot(p.x + d.w / 2 - me.x, p.z + d.d / 2 - me.z) < 14 : moved < 2) return p;
      return find();
    }), 600);
    return () => clearInterval(id);
  }, [type, world]);
  const d = BUILDINGS[type];
  useEffect(() => { mark(spot ? { kind: 'build', type, ...spot, w: d.w, d: d.d } : null); }, [spot, type]);
  useEffect(() => () => mark(null), []);
  return (
    <Card id="construir" step={0} of={1} text={spot ? t("{0} {1} cabe justo ahí: la silueta ya está puesta.", [d.emoji, d.label]) : t("Por aquí no hay sitio. Camina hasta un claro y la silueta aparecerá sola.")} tip={spot ? t("¿Otro sitio? Toca donde la quieras. Luego, moverla es gratis.") : null}>
      {spot && <button className="btn primary" data-act="here" onClick={() => placeBuilding(type, spot.x, spot.z)}>🔨 {t("Construir aquí")}</button>}
    </Card>
  );
}

const CARDS = { tierra: Land, semillas: Seeds, pesca: Fish, construir: Build };
/** Con qué herramienta en la mano tiene sentido cada una. */
const WITH = { tierra: ['interact', 'plant'], semillas: ['plant'], pesca: ['fish', 'interact'], construir: ['build'] };

/** Se entera de cuándo toca cada una, las enseña y las deja si se cambia de tarea. */
export function FieldLessons() {
  const id = useLesson((s) => (CARDS[s.id] ? s.id : null)), tool = useGame((s) => s.tool), [free, setFree] = useState(true);
  useEffect(() => useGame.subscribe((s, p) => {
    if (s.tool === 'fish' && p.tool !== 'fish') startLesson('pesca');
    if (s.fishState === 'wait' && p.fishState !== 'wait' && !me.fish?.land) startLesson('pesca');
    if (s.tool === 'build' && s.buildSel && !s.moveBuildId && s.buildSel !== p.buildSel) startLesson('construir');
    if ((s.seedSel !== p.seedSel || s.tool !== p.tool) && s.tool === 'plant' && s.seedSel === 'save' && seedPlant(s.crops, me, serverNow(), SEED_REACH)) startLesson('semillas');
    if (s.panel === 'seeds' && p.panel !== 'seeds' && s.crops[s.seedAt]?.waters > 0) startLesson('semillas');
  }), []);
  useEffect(() => { // dejada a medias: se suelta la caña, se cancela la silueta, se guarda el tarro…
    if (!id) return undefined;
    const look = () => {
      const s = G(), d = L().data; setFree(clear(true));
      if (d.got || d.kept || d.end) { if (!WITH[id].includes(s.tool)) endLesson('done'); return; } // la tarjeta final no se queda encima de la herramienta nueva
      if (!WITH[id].includes(s.tool) || (id === 'construir' && (!s.buildSel || s.moveBuildId)) || (id === 'pesca' && s.tool !== 'fish' && s.fishState === 'idle') || (id === 'semillas' && s.seedSel !== 'save' && s.panel !== 'seeds')) endLesson();
    };
    look(); const n = setInterval(look, 200); return () => clearInterval(n);
  }, [id, tool]);
  const Now = CARDS[id];
  return Now && free ? <Now /> : null;
}
