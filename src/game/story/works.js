// «Obras del Valle»: crafteo ligado a la historia. Cada capítulo tiene una obra que se monta con piezas del Taller.
// Algunas piezas llevan otras piezas (cadenas cortas). Montar la obra cuenta como un paso del capítulo actual
// (nunca los de estar juntos, el atardecer o hablar con alguien) y da recompensa; +💗 si las piezas las hicisteis entre los dos.
// Estado: couple.works.<id> = { done, at, makers: { uid: true } }. Piezas en el inventario con ids `wp_*` (nuevos).
import { t } from '../../i18n';

const P = (id, label, emoji, inn, dur) => ({ id, label, emoji, in: inn, dur });

export const WORKS = [
  { id: 'w_spout', chapter: 'c1', label: t("Caño florido de la fuente"), emoji: '⛲', npc: 'remedios',
    blurb: t("Remedios dice que la fuente «canta» mejor con un caño nuevo. El Negociado lo aprueba si lleva flores."),
    parts: [P('wp_pipe', t("Caño de piedra"), '🪨', { stone: 4, clay: 2 }, 30), P('wp_seal', t("Junta de arcilla"), '🧱', { clay: 3, flower: 1 }, 25),
      P('wp_garland', t("Guirnalda de pétalos"), '🌸', { flower: 4, cloth: 1 }, 30)],
    need: { wp_pipe: 1, wp_seal: 1, wp_garland: 1 }, reward: { coins: 80, hearts: 8 } },
  { id: 'w_oven', chapter: 'c2', label: t("Horno de las dos mitades"), emoji: '🥖', npc: 'rosa',
    blurb: t("La receta de la abuela de Rosa pide un horno que hornee a la vez para dos. Hacen falta pala, masa madre y cesta."),
    parts: [P('wp_peel', t("Pala de horno"), '🪵', { wood: 5 }, 30), P('wp_starter', t("Masa madre"), '🫓', { carrot: 2, egg: 2 }, 45),
      P('wp_basket', t("Cesta para el pan"), '🧺', { wood: 2, cloth: 2 }, 35)],
    need: { wp_peel: 1, wp_starter: 2, wp_basket: 1 }, reward: { coins: 110, hearts: 10 } },
  { id: 'w_mailbox', chapter: 'c3', label: t("Buzón del pueblo"), emoji: '📮', npc: 'tomas',
    blurb: t("214 cartas esperan en el cajón de Tomás. Un buzón de verdad, con sobres y lacre, las pondrá en camino."),
    parts: [P('wp_envelope', t("Sobres"), '✉️', { cloth: 2, flower: 1 }, 25), P('wp_wax', t("Sello de lacre"), '🔴', { clay: 2, crystal: 1 }, 40),
      P('wp_box', t("Caja del buzón"), '📦', { wood: 6, wp_envelope: 1, wp_wax: 1 }, 60)],
    need: { wp_box: 1, wp_envelope: 2 }, reward: { coins: 130, hearts: 12 } },
  { id: 'w_swing', chapter: 'c4', label: t("Columpio doble"), emoji: '🪢', npc: 'celia',
    blurb: t("Los alumnos de Celia quieren un columpio donde quepan dos: «para no columpiarse a solas», dicen."),
    parts: [P('wp_rope', t("Cuerda trenzada"), '🪢', { cloth: 3 }, 30), P('wp_seat', t("Asiento de tablones"), '🪑', { wood: 6 }, 40),
      P('wp_frame', t("Armazón"), '🏗️', { wood: 4, stone: 4, wp_rope: 1 }, 60)],
    need: { wp_frame: 1, wp_seat: 1, wp_rope: 1 }, reward: { coins: 150, hearts: 14 } },
  { id: 'w_easel', chapter: 'c5', label: t("Caballete de los colores perdidos"), emoji: '🎨', npc: 'luna',
    blurb: t("Luna quiere pintar «lo que se echa de menos». Necesita pigmentos del valle y un caballete firme."),
    parts: [P('wp_pigment', t("Pigmento de flores"), '🎨', { flower: 3, sunflower: 1 }, 35), P('wp_fishoil', t("Aceite de pez"), '🫙', { trout: 1, carp: 1 }, 40),
      P('wp_canvas', t("Lienzo"), '🖼️', { cloth: 3, wood: 2, wp_fishoil: 1 }, 60)],
    need: { wp_canvas: 1, wp_pigment: 2 }, reward: { coins: 170, hearts: 16 } },
  { id: 'w_spring', chapter: 'c6', label: t("Muelle del corazón"), emoji: '💗', npc: 'inigo',
    blurb: t("Íñigo no sabe hacer otro muelle… pero con cristal templado, un engranaje y mucha paciencia, quizá en la casita sí."),
    parts: [P('wp_glass', t("Cristal templado"), '💎', { crystal: 2, stone: 2 }, 50), P('wp_gear', t("Engranaje"), '⚙️', { stone: 5, clay: 2 }, 50),
      P('wp_coil', t("Espiral"), '🌀', { wp_glass: 1, wp_gear: 1, cloth: 1 }, 75)],
    need: { wp_coil: 1, wp_gear: 1 }, reward: { coins: 200, hearts: 18 } },
  { id: 'w_lanterns', chapter: 'c7', label: t("Farolillos de la Hora de las Cartas"), emoji: '🏮', npc: 'remedios',
    blurb: t("Un farolillo por cada carta que nunca llegó. Remedios guarda la primera para el final."),
    parts: [P('wp_paper', t("Papel de seda"), '📜', { cloth: 2, flower: 2 }, 30), P('wp_wick', t("Mecha"), '🕯️', { cloth: 1, egg: 1 }, 30),
      P('wp_lantern', t("Farolillo"), '🏮', { wp_paper: 1, wp_wick: 1, wood: 1 }, 45)],
    need: { wp_lantern: 4 }, reward: { coins: 250, hearts: 25 } },
];
export const WORK_BY_ID = Object.fromEntries(WORKS.map((w) => [w.id, w]));
/** Ítems de inventario de las piezas (ids nuevos `wp_*`). */
export const WORK_ITEMS = Object.fromEntries(WORKS.flatMap((w) => w.parts.map((p) => [p.id, { label: p.label, emoji: p.emoji }])));
/** Recetas de las piezas para el Taller (mesa de trabajo, sin estaciones; `work` = obra a la que pertenecen). */
export const WORK_RECIPES = Object.fromEntries(WORKS.flatMap((w) => w.parts.map((p) => ['r_' + p.id, {
  station: 'bench', simple: true, in: p.in, out: { [p.id]: 1 }, dur: p.dur, label: p.label, emoji: p.emoji, work: w.id,
  desc: t("Pieza para «{0}».", [w.label]),
}])));

/** Pasos que una obra NO puede saltarse: los de estar juntos, el atardecer y las charlas. */
export const UNSKIPPABLE = ['together', 'dusk', 'talk', 'talks'];

/** ¿Está abierta la obra? (vuestro capítulo actual ha llegado a su capítulo o ya lo pasó) */
export function workOpen(story, work, chapters) {
  const i = chapters.findIndex((c) => c.id === work.chapter);
  return i >= 0 && (story?.chapter || 1) >= i + 1;
}
/** Estado de una obra para la interfaz. */
export function workStatus(couple, work, chapters) {
  const st = couple?.works?.[work.id] || {};
  const inv = couple?.inventory || {};
  const need = Object.entries(work.need).map(([id, n]) => ({ id, n, have: Math.min(n, inv[id] || 0) }));
  const makers = Object.keys(st.makers || {});
  return { open: workOpen(couple?.story, work, chapters), done: !!st.done, need, ready: need.every((x) => x.have >= x.n), makers, together: makers.length >= 2 };
}
