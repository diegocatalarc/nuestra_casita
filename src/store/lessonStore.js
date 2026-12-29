// Lección en marcha (solo en este dispositivo). Qué paso toca se calcula en game/lessons.js; aquí, cuál está abierta y si se apunta en la casita.
import { create } from 'zustand';
import { GAP, lessonData, lessonOf, mayAuto } from '../game/lessons';
import { useScene } from '../game/story/director';
import { commit } from '../game/actions/core';
import { useGame } from './gameStore';

const START = { id: null, note: false, made: false, placing: false, next: null };
export const useLesson = create(() => ({
  ...START, // id: 'mesa' | 'olla' · note: se apunta en la casita (la primera vez, no al repetirla) · made: taburete hecho en esta lección
  // placing: se está eligiendo sitio para el taburete · next: la que se ha pedido desde Ajustes y empieza al llegar
}));
const last = { id: null, at: -Infinity, skipped: false }; // la última que salió sola en esta visita: si se saltó, la otra espera un rato
export const resetLesson = () => { useLesson.setState(START); Object.assign(last, { id: null, at: -Infinity, skipped: false }); };

const G = useGame.getState, uid = () => G().user?.uid;
const quiet = () => { try { return localStorage.getItem('nc_nolessons') === '1'; } catch { return false; } }; // pruebas
export const record = (id, how) => { if (lessonOf(G().couple, uid(), id) !== how) commit([{ op: 'patch', data: lessonData(uid(), id, how) }]); };

/** ¿Está esperando a que esta persona se acerque? (el 🎓 del letrero) */
export const waiting = (s, id) => !quiet() && mayAuto(s.couple, s.user?.uid, id, s.crafts);
/** Empieza una lección. Sin `ask`, solo si toca: ni en medio de una escena, ni dos seguidas en la misma visita. Devuelve si ha empezado. */
export function startLesson(id, { ask = false } = {}) {
  const s = G(), due = mayAuto(s.couple, uid(), id, s.crafts), asked = ask || useLesson.getState().next === id, sc = useScene.getState();
  if (useLesson.getState().id === id) return true;
  if (!asked && (!due || quiet() || sc.cur || sc.queue.length || s.play || s.duo || (last.skipped && last.id !== id && performance.now() - last.at < GAP))) return false;
  if (!asked) Object.assign(last, { id, at: performance.now(), skipped: false });
  useLesson.setState({ ...START, id, note: due });
  return true;
}
/** Acaba: 'done', 'skip', o sin nada (a medias: la próxima vez vuelve a salir). */
export function endLesson(how) {
  const { id, note } = useLesson.getState();
  if (how && id && (note || lessonOf(G().couple, uid(), id) === 'made')) record(id, how);
  if (how && last.id === id) Object.assign(last, { at: performance.now(), skipped: how === 'skip' });
  useLesson.setState(START);
}
