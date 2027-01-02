// «Libro I — El Valle Atrasado» (7 capítulos) y «Libro II — La casa del revés» (6, con `book: 2`): cada uno una Carta con 3 pasos y su recompensa (ver docs/historia.md).
// Las condiciones son declarativas: las evalúa el motor (story/conditions.js); aquí solo se describen.
//   stat {metric,n} · deliver {item,n} · talk {npc} · friend {npc,level} · project {id} · letter {n} (retirada: solo en `legacy`)
//   talks {npcs} (hablar con varios) · gesture {n} (gestos de cariño distintos cerca de alguien)
//   together {what:'plaza'|'bench'|'chat'|'clock'|'dock'|'beach'|'stars'|'home'} · dusk (en la plaza o la torre) · flag {id} · discover {n} (rincones de la isla)
// `host`: vecino que acompaña si no hay nadie más conectado · `legacy`: lo que pedía el paso antes (quien ya lo cumplía lo tiene hecho).
// Recompensa: { coins, hearts, items:{item:n}, unlock:'cosmético o flag', piece:1 } + opcionales `flag` (desbloqueo extra) y `title` (título honorífico) + `zone` (abre un terreno; si ya lo habían comprado, devuelve sus monedas).
// Ids de proyecto que se mencionan: fountain, bakery, store, school_garden, cafe, clock (los define el chat de Proyectos).
import { t } from '../../i18n';

export const CONDITION_TYPES = ['stat', 'deliver', 'talk', 'friend', 'project', 'letter', 'talks', 'gesture', 'together', 'dusk', 'flag', 'discover'];
export const STAT_METRICS = ['harvest', 'sell', 'order', 'fish', 'gather', 'feed', 'hug', 'memory', 'quest', 'build', 'date', 'wild'];

export const CHAPTERS = [
  {
    id: 'c1', title: t("La primavera que no llegó"), from: 'remedios', project: 'fountain',
    letter: t("Carta para la casita: la primavera lleva once años en trámite. Hace falta presentarse en el Ayuntamiento, plantar, cosechar y entregar un pedido; el Negociado de Estaciones exige papeleo hasta para florecer. Y el reloj no se toca. Todavía. —Remedios"),
    steps: [
      { id: 'a', text: t("Presentarse a Doña Remedios en el Ayuntamiento (sin tocar el reloj)."), cond: { type: 'talk', npc: 'remedios' } },
      { id: 'b', text: t("Plantar y cosechar 3 cultivos: la primavera pide pruebas de que esto va en serio."), cond: { type: 'stat', metric: 'harvest', n: 3 } },
      { id: 'c', text: t("Entregar el primer pedido del Tablón para que el Negociado lo registre."), cond: { type: 'stat', metric: 'order', n: 1 } },
    ],
    reward: { coins: 100, hearts: 10, items: { wood: 10, egg: 2 }, unlock: 'village:lamps' },
  },
  {
    id: 'c2', title: t("Expediente de verano"), from: 'rosa', project: 'bakery',
    letter: t("Hola. Soy Rosa. Mi horno solo hornea lo que ya se ha comido. Me hacen falta zanahorias y un plato casero para estrenar el calor: así habrá pan de hoy. —Rosa"),
    steps: [
      { id: 'a', text: t("Conocer a Rosa en la panadería: hornea solo lo que ya se comió."), cond: { type: 'talk', npc: 'rosa' } },
      { id: 'b', text: t("Llevar 4 zanahorias a Rosa para su masa dulce."), cond: { type: 'deliver', item: 'carrot', n: 4 } },
      { id: 'c', text: t("Cocinar una tortilla y entregársela a Rosa para estrenar el horno."), cond: { type: 'deliver', item: 'omelette', n: 1 } },
    ],
    reward: { coins: 150, hearts: 12, items: { pie: 1 }, unlock: 'shop:bakery', piece: 1 },
  },
  {
    id: 'c3', title: t("Otoño, pendiente de firma"), from: 'tomas', project: 'store',
    letter: t("Buenas. Tomás. Guardo 214 cartas en un cajón y ninguna es para quien parece. Hoy lo he abierto. Habría que preguntar a Marta, a Pablo y a Íñigo si esperan alguna, venderme algo y repartirlas en la plaza. —Tomás"),
    steps: [
      { id: 'a', text: t("Preguntar a Marta, Pablo e Íñigo si esperan alguna carta del cajón de Tomás (de noche no abren)."), cond: { type: 'talks', npcs: ['marta', 'pablo', 'inigo'], legacy: { type: 'letter', n: 3 } } },
      { id: 'b', text: t("Vender 6 cosechas para animar la caja de Tomás."), cond: { type: 'stat', metric: 'sell', n: 6 } },
      { id: 'c', text: t("Repartir las cartas en la plaza (a solas, ayuda Tomás)."), cond: { type: 'together', what: 'plaza', host: 'tomas' } },
    ],
    reward: { coins: 180, hearts: 15, items: { crystal: 1 }, unlock: 'shop:store', piece: 1 },
  },
  {
    id: 'c4', title: t("El invierno inquilino"), from: 'celia', project: 'school_garden',
    letter: t("Hola, casita: soy Celia. Mis alumnos quieren un huerto de cosas que crecen rápido, con nieve y todo. Toca enseñarles a cosechar y traer lechugas y zanahorias. —Celia"),
    steps: [
      { id: 'a', text: t("Cosechar 5 cultivos para enseñar a los niños cómo se hace."), cond: { type: 'stat', metric: 'harvest', n: 5 } },
      { id: 'b', text: t("Llevar 3 lechugas al huerto de la escuela."), cond: { type: 'deliver', item: 'lettuce', n: 3 } },
      { id: 'c', text: t("Llevar 3 zanahorias al huerto de la escuela."), cond: { type: 'deliver', item: 'carrot', n: 3 } },
    ],
    reward: { coins: 200, hearts: 15, items: { sunflower: 2 }, unlock: 'school:swings', piece: 1 },
  },
  {
    id: 'c5', title: t("El color de todos los tiempos"), from: 'luna', project: 'cafe',
    letter: t("Hola otra vez. Me falta un color: el de todos los tiempos juntos. Necesito recuerdos de la casita y un poco de río. Pablo presta la caña. —Luna"),
    steps: [
      { id: 'a', text: t("Guardar 2 recuerdos en el álbum para que Luna los pinte."), cond: { type: 'stat', metric: 'memory', n: 2 } },
      { id: 'b', text: t("Pescar 4 peces en el río (Pablo sabe dónde pican)."), cond: { type: 'stat', metric: 'fish', n: 4 } },
      { id: 'c', text: t("Entregar 2 pedidos del Tablón para dejar caja en el café."), cond: { type: 'stat', metric: 'order', n: 2 } },
    ],
    reward: { coins: 250, hearts: 20, items: { crystal: 2 }, unlock: 'cafe:art', piece: 1 },
  },
  {
    id: 'c6', title: t("La hora de las 6:10"), from: 'inigo', project: 'clock',
    letter: t("A quien corresponda en la casita: yo rompí el reloj. Perdí el muelle. Necesito latón, aceite fino y averiguar qué fue de él. Luego, que alguien venga a la torre: no quiero colocarlo a solas. —Íñigo"),
    steps: [
      { id: 'a', text: t("Entregar 3 pedidos del Tablón: Íñigo necesita latón y aceite fino."), cond: { type: 'stat', metric: 'order', n: 3 } },
      { id: 'b', text: t("Ganarse la confianza de Tomás (amistad nivel 3) y preguntarle qué guarda en su cajón."), cond: { type: 'friend', npc: 'tomas', level: 3 } },
      { id: 'c', text: t("Colocar el muelle en la torre del reloj (a solas, ayuda Íñigo)."), cond: { type: 'together', what: 'clock', host: 'inigo' } },
    ],
    reward: { coins: 300, hearts: 25, items: { crystal: 3 }, unlock: 'clock:spring', piece: 1 },
  },
  {
    id: 'c7', title: t("La estación que falta"), from: 'remedios', project: 'clock',
    letter: t("Gente de la casita: esta tarde hay cita en la plaza. Debo una confesión y el Funcionario debe un expediente. Conviene traer paraguas. —Remedios"),
    steps: [
      { id: 'a', text: t("Terminar la reparación de la torre del reloj con las cinco piezas."), cond: { type: 'project', id: 'clock' } },
      { id: 'b', text: t("Entregar 3 pedidos del Tablón para preparar la fiesta."), cond: { type: 'stat', metric: 'order', n: 3 } },
      { id: 'c', text: t("Dar cuerda al reloj en la plaza, al atardecer (a solas, Remedios coge la segunda llave)."), cond: { type: 'dusk', host: 'remedios' } },
    ],
    reward: { coins: 500, hearts: 40, items: { crystal: 5, rose: 3 }, unlock: 'decor:valleylanterns', flag: 'event:market', title: t("Guardianes de la Estación que Falta") },
  },

  // ---------- Libro II: La casa del revés ----------
  {
    id: 'd1', book: 2, title: t("Dos maletas y una llave"), from: 'remedios',
    letter: t("Gente de la casita: ha llegado un barco y una maleta con dos etiquetas. El muelle necesita madera, y el barco, alguien que suba. La maleta, de momento, cerrada. —Remedios"),
    steps: [
      { id: 'a', text: t("Preguntar a Doña Remedios por el barco y la maleta."), cond: { type: 'talk', npc: 'remedios' } },
      { id: 'b', text: t("Llevar 15 de madera a Remedios para arreglar el muelle."), cond: { type: 'deliver', item: 'wood', n: 15 } },
      { id: 'c', text: t("Estrenar el muelle del transbordador (a solas, espera Remedios)."), cond: { type: 'together', what: 'dock', host: 'remedios' } },
    ],
    reward: { coins: 250, hearts: 20, items: { strawberry: 2 }, unlock: 'line:austral', zone: 'austral' },
  },
  {
    id: 'd2', book: 2, title: t("Aquí el verano es en diciembre"), from: 'matilda',
    letter: t("Hola. Soy Matilda, la del sombrero. Aquí todo va al revés y nadie se queja. Queda pendiente una visita, una vuelta por la isla y plantar algo que en el Valle no crezca ahora. —Matilda"),
    steps: [
      { id: 'a', text: t("Cruzar en el transbordador y hablar con Matilda en su refugio."), cond: { type: 'talk', npc: 'matilda' } },
      { id: 'b', text: t("Descubrir 3 rincones de la isla."), cond: { type: 'discover', n: 3 } },
      { id: 'c', text: t("Cosechar 4 cultivos. En la isla crecen los de la estación contraria."), cond: { type: 'stat', metric: 'harvest', n: 4 } },
    ],
    reward: { coins: 250, hearts: 20, items: { crystal: 2, egg: 2 } },
  },
  {
    id: 'd3', book: 2, title: t("Quién friega"), from: 'wes',
    letter: t("¡Eh, vecindario! Soy Wes, el del chiringuito. Theo y yo necesitamos una pavlova con urgencia diplomática. A cambio, presto la playa entera. —Wes"),
    steps: [
      { id: 'a', text: t("Hablar con Wes en el chiringuito de la playa."), cond: { type: 'talk', npc: 'wes' } },
      { id: 'b', text: t("Cocinar una pavlova (2 huevos y 1 fresa) y llevársela a Wes."), cond: { type: 'deliver', item: 'pavlova', n: 1 } },
      { id: 'c', text: t("Meter los pies en el agua en la playa del chiringuito (a solas, con Wes y Theo)."), cond: { type: 'together', what: 'beach', host: 'wes' } },
    ],
    reward: { coins: 300, hearts: 25, items: { lamington: 2 } },
  },
  {
    id: 'd4', book: 2, title: t("La noche que echas de menos"), from: 'matilda',
    letter: t("Buenas noches. No pasa nada malo. Es solo la noche que llega en todas las mudanzas. Lo mejor es una sopa que sepa a casa, guardar algo bonito y subir al mirador cuando oscurezca. —Matilda"),
    steps: [
      { id: 'a', text: t("Cocinar una sopa de zanahoria que sepa a casa (2 zanahorias) y llevársela a Matilda."), cond: { type: 'deliver', item: 'carrotsoup', n: 1, legacy: { type: 'letter', n: 2 } } },
      { id: 'b', text: t("Guardar 1 recuerdo en el álbum."), cond: { type: 'stat', metric: 'memory', n: 1 } },
      { id: 'c', text: t("Mirar las estrellas, de noche, en el Mirador de la Cruz del Sur (a solas, con Matilda)."), cond: { type: 'together', what: 'stars', host: 'matilda' } },
    ],
    reward: { coins: 300, hearts: 30, items: { lavender: 3 } },
  },
  {
    id: 'd5', book: 2, title: t("Un animal con prisa"), from: 'matilda',
    letter: t("Es urgente, pero sin correr. Hay una cría sola en el camino. Hacen falta material, zanahorias y que los animales se fíen de la casita. —Matilda"),
    steps: [
      { id: 'a', text: t("Saludar a 3 especies de animales de la isla."), cond: { type: 'stat', metric: 'wild', n: 3 } },
      { id: 'b', text: t("Recoger material 10 veces (árboles, rocas, arcilla…)."), cond: { type: 'stat', metric: 'gather', n: 10 } },
      { id: 'c', text: t("Llevar 4 zanahorias a Matilda para la cría."), cond: { type: 'deliver', item: 'carrot', n: 4 } },
    ],
    reward: { coins: 350, hearts: 30, items: { crystal: 3 } },
  },
  {
    id: 'd6', book: 2, title: t("La maleta"), from: 'remedios',
    letter: t("Gente de la casita: la maleta sigue en el muelle. Creo que ya se sabe de quién es. Toca preparar el día, despedirse con cariño y abrirla en casa. —Remedios"),
    steps: [
      { id: 'a', text: t("Entregar 3 pedidos del Tablón para dejar el día libre."), cond: { type: 'stat', metric: 'order', n: 3 } },
      { id: 'b', text: t("Despedirse con 2 gestos distintos cerca de alguien: saludo, abrazo, baile… (medalla de gestos; vale un vecino)."), cond: { type: 'gesture', n: 2 } },
      { id: 'c', text: t("Abrir la maleta en casa (a solas, viene Remedios)."), cond: { type: 'together', what: 'home', host: 'remedios' } },
    ],
    reward: { coins: 500, hearts: 40, items: { crystal: 5, rose: 3 }, unlock: 'home:suitcase', title: t("Quienes Marcaron «Otros»") },
  },
];

/** Capítulos del Libro I: al terminarlo, todas las funciones quedan abiertas (unlocks.js). */
export const BOOK1 = CHAPTERS.filter((c) => !c.book).length;
export const bookOf = (ch) => ch?.book || 1;
export const BOOK_TITLES = { 1: t("El Valle Atrasado"), 2: t("La casa del revés") };
/** Número del capítulo dentro de su libro. */
export const chapterNo = (ch) => CHAPTERS.filter((c) => bookOf(c) === bookOf(ch)).indexOf(ch) + 1;
/** «Capítulo 3» o «Libro II · Capítulo 3». */
export const chapterLabel = (ch) => (bookOf(ch) === 2 ? t("Libro II · Capítulo {0}", [chapterNo(ch)]) : t("Capítulo {0}", [chapterNo(ch)]));

export const CHAPTER_BY_ID = Object.fromEntries(CHAPTERS.map((c) => [c.id, c]));
/** Capítulo por número (1-based, como `couple.story.chapter`). */
export const chapterAt = (n) => CHAPTERS[n - 1] || null;
