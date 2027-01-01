// Las cartas mal archivadas del Ayuntamiento (215 a 218), una por expediente de estación cerrado, y el cierre de las cuatro. También la escena de apertura.
// BORRADOR: los textos de las cartas y del cierre están pendientes de visto bueno. Mientras LETTERS_READY sea false, los seis sellos entregan
// sus monedas y su pendón y Remedios dice que sigue descifrando el sobre. Al ponerlo a true no hay que migrar nada: las cartas se deducen de los
// expedientes cerrados (`veces`), así que quien ya los tuviera las recibe todas.
import { t } from '../../i18n';

export const LETTERS_READY = false;
/** Lo que consulta el juego; las pruebas lo cambian para ver los dos estados. */
export const CARTAS = { ready: LETTERS_READY };

const R = 'remedios', F = 'funcionario', N = 'narrator';
/** Por estación: dónde estaba archivada (Remedios), la carta y quién la recibe. */
export const LETTERS = [
  {
    no: 215, to: 'Nuri', mood: 'dawn',
    intro: t("Carta 215. Estaba archivada en “Plazos”. Alguien leyó la fecha y no leyó el resto."),
    body: [
      t("Nuri:"),
      t("Me preguntas cómo es esto. Empiezo por lo que se ve desde la ventana, como me enseñaste: una grúa, un trozo de mar y una paloma que se cree la dueña."),
      t("Termino cuando florezcan los cerezos. Aquí no hay ninguno, así que tendrás que avisarme tú."),
      t("Me llegan todas tus cartas. Tu último dibujo lo tengo en la pared. Todo el mundo me pregunta quién lo ha hecho y yo tardo muchísimo en contestar, a propósito."),
      t("Guárdame sitio en la ventana."),
    ],
    sign: t("Papá"),
    after: t("Nuri lee la fecha tres veces. Luego va a mirar el cerezo de la plaza, muy de cerca, por si hay que darle prisa."),
  },
  {
    no: 216, to: 'Rosa', mood: 'day',
    intro: t("Carta 216. Estaba en “Combustibles”. Huele a pan. No se abrió ninguna investigación."),
    body: [
      t("A quien encienda este horno después de mí:"),
      t("Tira de la puerta hacia arriba, que se atasca. En agosto, amasa de noche. Si se quema la primera hornada, no la escondas: cómetela con alguien, que quemada une mucho."),
      t("No dejo escrita la receta. La busqué para apuntarla y resulta que no la sé: la saben las manos, y solo cuando piensan en otra persona."),
      t("Si eres Rosa, ponte el delantal, que te estoy viendo."),
    ],
    sign: t("Tu abuela"),
    after: t("Rosa se mira el vestido, lleno de harina. Va a por el delantal. Vuelve con un pan partido en dos."),
  },
  {
    no: 217, to: 'Tomás', mood: 'dusk',
    intro: t("Carta 217. Estaba en “Personal, bajas”. El remitente se jubiló y nadie le dijo adiós por escrito."),
    body: [
      t("Tomás:"),
      t("Me jubilo mañana. Te dejo las cartas que no he sabido repartir. No es un descuido: llevo cuarenta años viéndote guardar cordeles, tapones y botones sueltos. Tú no has tirado nada en tu vida."),
      t("No te pido que las entregues. Te pido que no se pierdan, que es la mitad del trabajo."),
      t("La otra mitad llama a la puerta tarde o temprano. Cuando llame, abre, aunque estés a punto de cerrar."),
      t("Y come algo que no venga en lata."),
    ],
    sign: t("El cartero"),
    after: t("Tomás la lee de pie, detrás del mostrador. «Diez años con vergüenza —dice—, y resulta que lo estaba haciendo bien.»"),
  },
  {
    no: 218, to: 'Remedios', mood: 'night',
    intro: t("Carta 218. Estaba en “Nieve, quejas por”. La letra la conozco. Un momento, por favor."),
    body: [
      t("Reme:"),
      t("Llevo aquí tres semanas y hoy ha nevado. He salido corriendo a contárselo a alguien y no tenía a quién, así que te lo cuento a ti."),
      t("¿Ahí también nieva? Me gusta pensar que es la misma nube, que pasa primero por tu tejado y luego por el mío."),
      t("Son las seis y diez. Aquí ya es de noche. Dime qué hora es ahí, aunque no haga falta."),
      t("Abrígate. Y no me hables solo del tiempo, que te conozco."),
    ],
    sign: t("Pilar"),
    after: t("«Es la primera que me escribió —dice Remedios—. Ha tardado más que ella en llegar.» Mira el reloj de la plaza, coge una hoja y empieza: «Aquí también»."),
  },
];
export const letterTitle = (k) => t("Carta {0}, para {1}", [LETTERS[k].no, LETTERS[k].to]);

export const LETTER_SCENES = {
  'exp.abierto': {
    mood: 'day', title: t("Una mesa en la plaza"),
    pages: [
      { who: N, text: t("Junto a la escalinata del Ayuntamiento hay una mesa nueva. Encima, cuatro carpetas y un sello. Debajo, una caja de sobres devueltos.") },
      { who: F, text: t("Consta que el clima era de la casita. No consta en ningún impreso. Sin impreso, una estación no ha pasado: solo ha hecho tiempo.") },
      { who: R, text: t("Así que habrá un expediente por estación: seis encargos en el tablón, de los de cada día. Cosechar, cocinar, pescar, pasear. Con cuatro basta.") },
      { who: R, text: t("No hay que entregar nada: se hace, se cuenta solo y aquí se estampa. Lo del sello es importante. El Funcionario duerme mejor.") },
    ],
  },
  ...Object.fromEntries(LETTERS.map((l, k) => [`exp.carta${k}`, {
    mood: l.mood, title: letterTitle(k),
    pages: [{ who: R, text: l.intro }, { who: N, text: l.body.join('\n'), letter: l }, { who: N, text: l.after }],
  }])),
  'exp.cierre': {
    mood: 'dusk', title: t("Las cuatro estaciones"),
    pages: [
      { who: F, text: t("Cuatro estaciones, cuatro expedientes, cuatro cartas. Falta la firma de la autoridad competente. He buscado en todos los cajones y no consta ninguna autoridad. Constan vecinos.") },
      { who: F, text: t("Firmo como testigo. Es un cargo que no existe. Lo he inventado esta mañana y me queda bien.") },
      { who: R, text: t("Pues que conste: las estaciones son de quien las cuenta a otra persona.") },
    ],
  },
};

/** ¿Hay un sobre de esta estación ganado? ¿Y se puede leer ya? */
export const envelopeWon = (couple, k) => couple?.expediente?.[k]?.veces > 0;
export const letterReady = (couple, k) => CARTAS.ready && envelopeWon(couple, k);
/** Escenas del expediente que corresponden a esta partida, en orden. No se escribe nada: lo visto se recuerda por persona y dispositivo (director.js). */
export function letterScenes(couple) {
  if (!couple?.story?.claimed?.c5) return [];
  const out = ['exp.abierto', ...[0, 1, 2, 3].filter((k) => letterReady(couple, k)).map((k) => `exp.carta${k}`)];
  if (CARTAS.ready && couple.expediente?.cierre) out.push('exp.cierre');
  return out;
}
