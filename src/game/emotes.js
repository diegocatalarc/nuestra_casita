// Emotes: gestos cortos que hace tu avatar y que ve la pareja (viajan por el canal de presencia, campo `anim`).
// Lógica pura: sin React. Los textos se traducen en src/ui/Emotes.jsx.
import { me, others, doAnim } from './runtime';

/** Duración del gesto y del globo flotante (ms). */
export const EMOTE_MS = 2000;

/** Prefijo de los gestos en el campo `anim` (no colisiona con 'wave', 'love', 'sleep'…). */
export const EMOTE_PREFIX = 'emo_';

export const EMOTES = [
  { id: 'wave', emoji: '👋', anim: 'emo_wave' },
  { id: 'dance', emoji: '💃', anim: 'emo_dance' },
  { id: 'clap', emoji: '👏', anim: 'emo_clap' },
  { id: 'hug', emoji: '🤗', anim: 'emo_hug' },
  { id: 'laugh', emoji: '😂', anim: 'emo_laugh' },
  { id: 'heart', emoji: '💗', anim: 'emo_heart' },
  { id: 'surprise', emoji: '❗', anim: 'emo_surprise' },
  { id: 'sleep', emoji: '😴', anim: 'emo_sleep' },
  // v35: más gestos (poses en src/scene/Avatar.jsx)
  { id: 'kiss', emoji: '😘', anim: 'emo_kiss', face: true },
  { id: 'cheer', emoji: '🥳', anim: 'emo_cheer', ms: 2400 },
  { id: 'sad', emoji: '😢', anim: 'emo_sad', ms: 2600 },
  { id: 'think', emoji: '🤔', anim: 'emo_think', ms: 2600 },
  { id: 'stretch', emoji: '🙆', anim: 'emo_stretch', ms: 2400 },
  { id: 'bow', emoji: '🙇', anim: 'emo_bow', ms: 2200, face: true },
  { id: 'point', emoji: '👀', anim: 'emo_point' },
  { id: 'angry', emoji: '😤', anim: 'emo_angry' },
];
// Gestos que, con la pareja cerca, se hacen mirándola
for (const e of EMOTES) if (['wave', 'hug', 'heart', 'clap'].includes(e.id)) e.face = true;

/** Duración de un gesto (ms). */
export const emoteMs = (anim) => EMOTES.find((e) => e.anim === anim)?.ms || EMOTE_MS;

/** Gira nuestro avatar hacia la pareja si está conectada y a menos de 4 casillas. Devuelve true si giró. */
export function faceNearestPartner() {
  let best = null;
  for (const o of Object.values(others)) {
    if (!o || !o.online || typeof o.x !== 'number') continue;
    const d = Math.hypot(o.x - me.x, o.z - me.z);
    if (d > 0.3 && d < 4 && (!best || d < best.d)) best = { o, d };
  }
  if (!best) return false;
  me.rot = Math.atan2(best.o.x - me.x, best.o.z - me.z);
  return true;
}

/** Emoji del gesto dado su valor de `anim`, o null si no es un gesto. */
export function emojiForAnim(anim) {
  if (typeof anim !== 'string' || !anim.startsWith(EMOTE_PREFIX)) return null;
  return EMOTES.find((e) => e.anim === anim)?.emoji || null;
}

/**
 * Hace el gesto `id` con nuestro avatar. Devuelve false si no existe o si ahora no toca
 * (pescando, en el bote o durmiendo). No necesita pareja: la otra persona lo verá al conectarse.
 */
export function playEmote(id, ms) {
  const e = EMOTES.find((x) => x.id === id);
  if (!e) return false;
  if (me.fish || me.boat || me.sleeping || me.sled || me.soak || me.bench) return false;
  if (e.face && !me.mount && !me.moving) faceNearestPartner();
  doAnim(e.anim, ms || e.ms || EMOTE_MS); // ms: la cámara de fotos mantiene la pose más tiempo
  return true;
}
