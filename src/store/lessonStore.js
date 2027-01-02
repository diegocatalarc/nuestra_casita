// Lección en marcha (solo en este dispositivo). Qué paso toca se calcula en game/lessons.js; aquí, cuál está abierta y si se apunta en la casita.
import { create } from 'zustand';
import { GAP, lessonData, lessonOf, mayAuto } from '../game/lessons';
import { useScene } from '../game/story/director';
import { commit } from '../game/actions/core';
import { me } from '../game/runtime';
import { useGame } from './gameStore';

const START = { id: null, note: false, made: false, placing: false, next: null, data: {}, mark: null };
export const useLesson = create(() => ({
  ...START, // id: una de LESSONS · note: se apunta en la casita (la primera vez, no al repetirla) · made: taburete hecho en esta lección
  // placing: se está eligiendo sitio para el taburete · next: la que se ha pedido desde Ajustes y empieza al llegar
  // data: lo que recuerda la lección del jardín en marcha (la parcela, lo pescado…) · mark: lo que se señala en el suelo (scene/LessonMarks.jsx)
}));
const ONCE = new Set(['tierra', 'semillas']), left = new Set(); // dejadas a medias en esta visita: no insisten hasta la próxima
let byHand = false; // la ha pedido la persona
const last = { id: null, at: -Infinity, skipped: false }; // la última que salió sola en esta visita: si se saltó, la otra espera un rato
export const resetLesson = () => { useLesson.setState(START); left.clear(); Object.assign(last, { id: null, at: -Infinity, skipped: false }); };

const G = useGame.getState, uid = () => G().user?.uid;
const quiet = () => { try { return localStorage.getItem('nc_nolessons') === '1'; } catch { return false; } }; // pruebas
export const record = (id, how) => { if (lessonOf(G().couple, uid(), id) !== how) commit([{ op: 'patch', data: lessonData(uid(), id, how) }]); };

/** ¿Está esperando a que esta persona se acerque? (el 🎓 del letrero) */
export const waiting = (s, id) => !quiet() && mayAuto(s.couple, s.user?.uid, id, s.crafts, s.buildings);
/** Empieza una lección. Sin `ask`, solo si toca: ni en medio de una escena, ni dos seguidas en la misma visita. Devuelve si ha empezado. */
export function startLesson(id, { ask = false, data = {} } = {}) {
  const s = G(), due = mayAuto(s.couple, uid(), id, s.crafts, s.buildings), asked = ask || useLesson.getState().next === id, sc = useScene.getState(), cur = useLesson.getState().id;
  if (cur === id) return true;
  if (!asked && (!due || quiet() || sc.cur || sc.queue.length || s.play || s.duo || cur || left.has(id) || s.photoMode || (id !== 'pesca' && s.fishState !== 'idle') || (last.skipped && last.id !== id && performance.now() - last.at < GAP))) return false;
  if (!asked) Object.assign(last, { id, at: performance.now(), skipped: false });
  byHand = asked; useLesson.setState({ ...START, id, note: due, data });
  return true;
}
/** Acaba: 'done', 'skip', o sin nada (a medias: la próxima vez vuelve a salir). */
export function endLesson(how) {
  const { id, note } = useLesson.getState();
  if (id === 'pesca' && me.fish?.state === 'bite') me.fish.missAt = performance.now() + (me.fish.win || 1) * 1000; // se acabe como se acabe, el pez que esperaba tiene su tiempo de siempre
  if (how && id && (note || lessonOf(G().couple, uid(), id) === 'made')) record(id, how);
  if (!how && !byHand && ONCE.has(id)) left.add(id);
  if (how && last.id === id) Object.assign(last, { at: performance.now(), skipped: how === 'skip' });
  useLesson.setState(START);
}

// ---------- Lo que avisan las acciones (game/actions) a la lección que se está dando ----------
const giving = (id) => useLesson.getState().id === id;
const tell = (id, data, how) => { if (!giving(id)) return; useLesson.setState((s) => ({ data: { ...s.data, ...data } })); if (how && useLesson.getState().note) record(id, how); };
/** Se ha tocado o cosechado una parcela y queda cansada: si toca, lo cuenta Celia. Devuelve si la lección está en marcha. */
export const tiredPlot = (key, crop, from, since) => startLesson('tierra', { data: { key, crop, from, since } }) && useLesson.getState().data.key === key;
/** ¿Espera el pez? Solo el primero de la lección. */
export const fishing = () => giving('pesca') && !useLesson.getState().data.got;
/** Vuelve a lanzar con la tarjeta final delante: ya sabe. */
export const fishCast = () => { if (giving('pesca') && useLesson.getState().data.got) endLesson('done'); };
/** En la lección, tirar antes de tiempo solo lo avisa. */
export const fishEarly = () => tell('pesca', { early: (useLesson.getState().data.early || 0) + 1 });
export const fishGot = (got) => tell('pesca', { got }, 'done');
export const seedKept = (type) => tell('semillas', { kept: type }, 'done');
export const seedCrossed = () => { if (giving('semillas')) endLesson('done'); };
/** Ha construido: con la silueta o donde haya querido, ya sabe. */
export const didBuild = () => { if (giving('construir')) endLesson('done'); };
