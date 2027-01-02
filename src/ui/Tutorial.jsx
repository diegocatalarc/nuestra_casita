import { useEffect, useMemo, useRef, useState } from 'react';
import { useGame } from '../store/gameStore';
import { me } from '../game/runtime';
import { SPAWN } from '../game/constants';
import { isTouchDevice } from './TouchControls';
import { isUnlocked, progressiveMode } from '../game/unlocks';
import { Hand } from './Lesson';
import { t } from '../i18n';

/**
 * Pasos del tutorial. `done` se calcula del estado del mundo: no escribe nada. Fabricar y cocinar no están: los enseñan sus lecciones (ui/Lesson.jsx).
 * `later`: lo que se abre en capítulos posteriores. Espera a su momento: sale cuando la función aparece, aunque lo de antes ya estuviera cerrado.
 */
const STEPS = [
  { id: 'move', hl: null, title: t("Muévete"), text: isTouchDevice() ? t("Toca el suelo para caminar. Pellizca para acercar o alejar, y gira dos dedos para mover la cámara.") : t("Usa WASD o haz clic en el suelo para caminar. Q/E giran la cámara y la rueda hace zoom."), done: (s, ctx) => ctx.moved },
  { id: 'plant', hl: 'plant', title: t("Siembra algo"), text: t("Pulsa Plantar, elige una semilla de la mochila y toca la tierra marrón del huerto. Cuando se acaben, se compran."), done: (s) => Object.values(s.crops).some((c) => c.by === s.user.uid) },
  { id: 'water', hl: 'hand', title: t("Riega tu cultivo"), text: t("Vuelve a Mano y toca la planta para regarla. Si la riegas también mientras crece, saldrá más cosecha ⭐."), done: (s) => Object.values(s.crops).some((c) => c.wateredAt) },
  { id: 'gather', hl: 'hand', title: t("Recoge recursos"), text: t("Toca un árbol o una roca: tu personaje irá solo y los recogerá."), done: (s) => Object.keys(s.nodes).length > 0 },
  { id: 'order', hl: 'orders', title: t("Completa un pedido"), text: t("Entrega lo que piden los vecinos en Diario › Pedidos: pagan más que el Mercado y dan 🌟 renombre a la casita. El renombre no se gasta: sube de nivel y abre ventajas (míralas en Diario › Renombre)."), done: (s) => Object.values(s.couple?.orders || {}).some((day) => Object.values(day || {}).includes(s.user.uid)) },
  { id: 'build', later: true, hl: 'build', title: t("Construye"), text: t("Pulsa Construir y levanta tu primera habitación (la Terraza es barata)."), done: (s) => Object.values(s.buildings).some((b) => b.type !== 'house') },
  { id: 'eat', later: true, hl: 'food', title: t("Come algo"), text: t("Toca la barra del pan, arriba, o Mochila › Comer. Con hambre, la ⚡ energía se gasta el doble; con poca, andas más lento."), done: (s) => !!s.couple?.players?.[s.user.uid]?.lastEatAt },
  { id: 'sell', later: true, hl: 'market', title: t("Vende tu cosecha"), text: t("Vende tu cosecha en Valle › Mercado. Las 🪙 monedas compran semillas, mejoras y terreno."), done: (s) => Object.values(s.couple?.stats || {}).some((w) => (w?.sell || 0) > 0) },
  { id: 'fish', later: true, hl: 'fish', title: t("Pesca un pez"), text: t("Pesca en el agua con Valle › Pesca. Cada especie queda anotada en el diario."), done: (s) => Object.keys(s.couple?.fishLog || {}).length > 0 },
];
// Función del juego que exige cada paso: en el modo progresivo (game/unlocks.js) solo se enseña lo ya desbloqueado.
const STEP_FEATURE = { plant: 'plant', water: 'hand', gather: 'hand', build: 'build', sell: 'market', order: 'orders', fish: 'fish', eat: 'food' };
export const tutorialSteps = (s) => STEPS.filter((st) => !STEP_FEATURE[st.id] || isUnlocked(s.couple, STEP_FEATURE[st.id]));
export const currentTutorialStep = (s, moved) => tutorialSteps(s).find((st) => !st.done(s, { moved }));
/** Con el tutorial ya cerrado: lo que se ha abierto después y falta por probar. Solo donde las funciones llegan poco a poco. */
export const lateStep = (s, dropped = []) => (progressiveMode(s.couple) ? tutorialSteps(s).find((st) => st.later && !dropped.includes(st.id) && !st.done(s, {})) : undefined);

const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, v); } catch { /* noop */ } };

/** La mano sobre el botón que toca (en el huerto la pone scene/PlotHand.jsx). */
function ButtonHand({ step }) {
  const el = useRef(), menu = useGame((s) => s.panel);
  useEffect(() => {
    const put = () => {
      const b = document.querySelector('.menu-pop .mrow.hl') || document.querySelector('.toolbar .tb.hl'), r = b?.getBoundingClientRect(), box = b?.closest('.toolbar, .menu-pop')?.getBoundingClientRect(), e = el.current; if (!e) return;
      const see = r && !document.querySelector('.overlay, .story-scene, .modebar') && r.x + r.width / 2 > box.x && r.x + r.width / 2 < box.right; // en el móvil la barra se desliza: solo si se ve
      e.style.display = see ? '' : 'none'; if (see) e.style.transform = `translate(${r.x + r.width * 0.62}px, ${r.y + r.height * 0.52}px)`;
    };
    put(); const id = setInterval(put, 200); return () => clearInterval(id);
  }, [step, menu]);
  return <div className="les-tut" ref={el} style={{ display: 'none' }}><Hand /></div>;
}

export default function Tutorial() {
  const s = useGame();
  const uid = s.user.uid, KEY = `nc_tut_${uid}`; // '1': hecho · 'skip': no quiere tutorial, tampoco lo que llegue después
  const [moved, setMoved] = useState(false);
  const [skip, setSkip] = useState(() => read(KEY)), [dropped, setDropped] = useState(() => (read(`${KEY}_no`) || '').split(','));
  const closing = useRef(false);

  useEffect(() => {
    const id = setInterval(() => { if (Math.hypot(me.x - SPAWN.x, me.z - SPAWN.z) > 4) setMoved(true); }, 500);
    return () => clearInterval(id);
  }, []);
  useEffect(() => { if (!s.tutorialSkip) return; closing.current = false; setSkip(null); }, [s.tutorialSkip]);

  const late = skip === '1' ? lateStep(s, dropped) : null;
  const step = useMemo(() => (skip ? late : currentTutorialStep(s, moved)), [s.crops, s.nodes, s.buildings, s.couple, s.crafts, moved, s.uiTick, skip, late]);
  const list = tutorialSteps(s);
  const idx = step ? list.indexOf(step) : list.length;
  useEffect(() => { useGame.setState({ tutorialHl: step?.hl || null, tutorialStep: step?.id || null }); }, [step]);
  useEffect(() => { if (!step && !skip && !closing.current) { closing.current = true; setTimeout(() => { write(KEY, '1'); setSkip('1'); }, 6000); } }, [step, skip, uid]);

  if ((skip && !late) || !s.couple?.players?.[uid]?.avatar) return null;
  if (late) {
    const drop = () => { const l = [...dropped, late.id]; write(`${KEY}_no`, l.join()); setDropped(l); };
    return <><div className="tutorial" data-late={late.id}><h4>🆕 {late.title}</h4><p>{late.text}</p><button className="link" onClick={drop}>{t("Ahora no")}</button></div><ButtonHand step={late.id} /></>;
  }
  const close = () => { write(KEY, step ? 'skip' : '1'); setSkip(step ? 'skip' : '1'); };
  return (<>
    <div className="tutorial">
      <div className="t-dots">{list.map((st, i) => <i key={st.id} className={i < idx ? 'done' : i === idx ? 'cur' : ''} />)}</div>
      {step ? (<><h4>{idx + 1}/{list.length} · {step.title}</h4><p>{step.text}</p></>) : (<><h4>{t("🎉 ¡Ya sabes lo básico!")}</h4><p>{t("En Diario › Hoy tienes lo pendiente del día, y en 🎯 Metas, las de la semana.")}</p></>)}
      <button className="link" onClick={close}>{step ? t("Saltar tutorial") : t("Cerrar")}</button>
    </div>
    <ButtonHand step={step?.id} />
  </>);
}
