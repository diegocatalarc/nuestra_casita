// Escenas del nivel de pareja (game/love.js · LOVE_LEVELS.scene): una por hito, con el mismo formato que scenes.js.
import { t } from '../../i18n';

export const LOVE_SCENES = {
  'love.2': { mood: 'day', pages: [
    { who: 'narrator', text: t("En el valle las noticias viajan despacio, menos las buenas: esas llegan antes de que ocurran.") },
    { who: 'remedios', text: t("«He tenido que abrir una carpeta nueva. Se titula “Esos dos”. De momento contiene un abrazo, dos meriendas y una mancha de tierra con forma de sonrisa.»") },
    { who: 'remedios', text: t("«No es una investigación, no se asusten. Es que hacía años que aquí no pasaba nada que mereciera archivarse.»") },
    { who: 'narrator', text: t("Desde hoy, cuando cosecháis cerca el uno del otro, la tierra se esmera un poco más. Presume de vosotros.") },
  ] },
  'love.5': { mood: 'dusk', pages: [
    { who: 'narrator', text: t("Rosa ha dejado una hogaza en vuestra puerta. Está partida en dos mitades exactas, y las dos son la grande.") },
    { who: 'rosa', text: t("«Llevo toda la vida partiendo pan y nunca me había salido. Siempre queda una mitad mejor. Con ustedes, no sé por qué, el cuchillo se pone de acuerdo.»") },
    { who: 'rosa', text: t("«Mi abuela decía que un equipo no es repartirse el trabajo. Es discutir quién se queda con lo más pesado, y que quieran ganar los dos.»") },
    { who: 'narrator', text: t("Tomás se ha enterado y, sin decir nada, ha cambiado el cartel de las semillas: «Precio de equipo».") },
  ] },
  'love.8': { mood: 'night', pages: [
    { who: 'narrator', text: t("Esta noche el huerto ha hecho un ruido pequeño, como de alguien que se acomoda en la cama.") },
    { who: 'valle', text: t("«Nota interna: se han detectado raíces en la parcela de la casita. No constan plantadas. Se recomienda no tocarlas: están sujetando cosas.»") },
    { who: 'valle', text: t("«Aclaración: no son de ninguna planta. Son de todas las veces que uno dijo “ya voy yo” y el otro contestó “vamos”.»") },
    { who: 'narrator', text: t("Desde hoy, las plagas y el frío se lo piensan mejor antes de entrar. Hay casas con las que no merece la pena meterse.") },
  ] },
  'love.10': { mood: 'dawn', pages: [
    { who: 'narrator', text: t("El Funcionario ha venido en persona. Trae el sello bueno, el que solo se usa para lo que no se puede deshacer.") },
    { who: 'funcionario', text: t("«Tras revisar el expediente completo, abrazos incluidos, este Negociado se declara incompetente. No existe formulario para lo suyo. Lo he buscado. Dos veces.»") },
    { who: 'funcionario', text: t("«Así que he hecho uno. Tiene una sola casilla, ya viene marcada y dice: “Para siempre”. Firmen donde quieran.»") },
    { who: 'remedios', text: t("«Yo ya he firmado de testigo. Y el pueblo entero. Y el gato, que ha puesto la pata sin que nadie se lo pidiera.»") },
    { who: 'narrator', text: t("Guardáis la hoja en la casita, entre las fotos y la primera lechuga que se os secó. Fuera amanece, y el valle, por una vez, llega puntual.") },
  ] },
};
