// Guion narrado del Libro II («La casa del revés»): una casa compartida (amigos, familia o una sola persona) que deja de ser provisional.
// Mismo formato que scenes.js. El hilo: una maleta con dos etiquetas que nadie abre. Traducciones en en-libro2.js.
// Nada afirma dónde vive cada persona ni qué son entre sí.
import { t } from '../../i18n';

export const SCENES2 = {
  "d1.intro": { mood: "day", pages: [
    { who: "narrator", text: t("Esta mañana, en la bahía del sur, ha aparecido un barco que nadie esperaba. Y, en el muelle, una maleta que nadie reclama.") },
    { who: "remedios", text: t("«A mí que nadie me mire así, yo solo firmo los albaranes. Es una maleta con dos etiquetas: en una pone “{tuCiudad}” y en la otra, “casa”. Y pesa. Pesa como pesan las cosas que no se dicen.»") },
    { who: "funcionario", text: t("«El Negociado de Estaciones ha cerrado. Me han trasladado al Negociado de Mudanzas. Es lo mismo, pero con más cinta adhesiva.»") },
    { who: "remedios", text: t("«La línea de barcos lleva parada desde que hay memoria. Con un poco de ayuda en el muelle, zarpa. Al otro lado, dicen, las estaciones van del revés y la gente también.»") },
    { who: "narrator", text: t("Toca hablar con Doña Remedios. Y la maleta… de momento, mejor no abrirla.") },
  ] },
  "d1.a": { mood: "day", pages: [
    { who: "remedios", text: t("«Cuando se abrió la casita, allí se contaban los días. Ahora se cuentan los calcetines. Enhorabuena: es mucho más difícil.»") },
  ] },
  "d1.b": { mood: "day", pages: [
    { who: "inigo", text: t("«He clavado cada tabla dos veces, por si una se arrepiente. Tic, tac: el muelle también tiene ritmo cuando alguien lo pisa.»") },
  ] },
  "d1.c": { mood: "dusk", pages: [
    { who: "narrator", text: t("La punta del muelle. El barco se llama «Por Si Acaso». Alguien lo pintó con tiempo, o con fe.") },
    { who: "narrator", duo: true, text: t("Unos cuantos pies colgando sobre el agua y ninguna prisa. El barco, por educación, hace como que no escucha.") },
    { who: "remedios", solo: true, text: t("«No iba a dejar que el muelle se estrenara sin público. Yo no subo, que me mareo en la bañera. Pero despedir, despido como nadie.»") },
  ] },
  "d1.outro": { mood: "dusk", pages: [
    { who: "funcionario", text: t("«Billete expedido, formulario 27-D. En “motivo del viaje” no sabía qué escribir. He puesto: “ya no es una visita”.»") },
    { who: "remedios", text: t("«La maleta se queda aquí. La guardo yo. Cuando se sepa qué lleva dentro, aquí estará.»") },
    { who: "narrator", text: t("La sirena suena una vez. En la isla, a esa hora, alguien con sombrero levanta la vista y pone a calentar agua de más.") },
  ] },
  "d2.intro": { mood: "day", pages: [
    { who: "narrator", text: t("Todo está donde no toca. El invierno cae en julio, la Navidad huele a protector solar y las estrellas han cambiado los muebles de sitio.") },
    { who: "matilda", text: t("«Soy Matilda. Cuido animales que se han perdido y, de vez en cuando, personas. Se nota enseguida: miran el reloj y le restan horas.»") },
    { who: "matilda", text: t("«Primera lección: no intentar que esto se parezca a lo de antes. Una vuelta y tres sitios aprendidos. Con tres sitios ya se puede empezar a vivir.»") },
    { who: "narrator", text: t("Toca cruzar en el transbordador, hablar con Matilda y descubrir la isla.") },
  ] },
  "d2.a": { mood: "day", pages: [
    { who: "matilda", text: t("«Llevo veinte años aquí y me queda una caja sin abrir. Me he mudado tantas veces que ya no sé si guarda cosas o si es ella la que me guarda a mí.»") },
  ] },
  "d2.b": { mood: "day", pages: [
    { who: "narrator", text: t("Tres sitios. El primero sorprende, el segundo gusta y el tercero ya tiene un nombre que solo se entiende en casa. Así empieza un barrio.") },
  ] },
  "d2.c": { mood: "day", pages: [
    { who: "matilda", text: t("«Ahí está. La tierra roja también da de comer. Solo pide que le hablen en su estación, no en la de antes.»") },
  ] },
  "d2.outro": { mood: "dusk", pages: [
    { who: "matilda", text: t("«Ahora, la roca. A esta hora arde. Mucha gente la cuidó y la contó antes que yo; yo solo le hago compañía a ratos. Vivir en un sitio es eso: llegar y no creerse el primero.»") },
    { who: "narrator", text: t("La vuelta se hace andando y sin mirar el mapa. En el chiringuito, dos voces discuten muy bajito, que es como discuten quienes se quieren mucho y tienen clientes.") },
  ] },
  "d3.intro": { mood: "day", pages: [
    { who: "narrator", text: t("Hay preguntas que ninguna canción contesta. Esta es una: en una casa compartida, si alguien cocina, ¿quién friega?") },
    { who: "wes", text: t("«Soy Wes. Theo está ahí dentro, fregando con mucho énfasis. Hoy hemos discutido por una sartén. La sartén está bien, gracias.»") },
    { who: "theo", text: t("«¡No era por la sartén, Wesley!»") },
    { who: "wes", text: t("«Nunca es por la sartén. Hace falta una pavlova, que es nuestra bandera blanca: fuera cruje, dentro es blanda y se rompe si la mueves con prisa.»") },
    { who: "narrator", text: t("Toca hablar con Wes, cocinar una pavlova y bajar a la playa.") },
  ] },
  "d3.a": { mood: "day", pages: [
    { who: "wes", text: t("«Antes nos veíamos un mes al año y era todo perfecto. Claro: nadie ve los calcetines en un mes. Lo bonito vino después, con los calcetines.»") },
  ] },
  "d3.b": { mood: "day", pages: [
    { who: "theo", text: t("«Vale. Está buenísima. Que conste que sigo teniendo razón… pero la tengo con la boca llena.»") },
  ] },
  "d3.c": { mood: "dusk", pages: [
    { who: "narrator", text: t("La orilla. Los pies en el agua. No hace falta decir nada importante: por fin hay tiempo de decir tonterías.") },
    { who: "narrator", duo: true, text: t("Alguien salpica primero. Nunca se sabrá quién: hay dos versiones y las dos son firmes.") },
    { who: "wes", solo: true, text: t("«Aquí nadie se moja a solas, es norma de la casa. ¡Theo, deja el estropajo!»") },
    { who: "theo", solo: true, text: t("«¡Voy! Pero que conste que quedaba media sartén.»") },
  ] },
  "d3.outro": { mood: "dusk", pages: [
    { who: "wes", text: t("«Nuestro acuerdo, por si sirve en la casita: quien cocina no friega, quien friega elige la música y nadie se va a dormir sin decir “mañana más”.»") },
    { who: "funcionario", text: t("«Consta en acta el Tratado de la Sartén. Es el primer documento de mi carrera que alguien ha leído entero.»") },
    { who: "narrator", text: t("Hay risas. Luego se hace de noche y, sin avisar, una se queda a medio camino. Aquí a eso no le tienen miedo. Le ponen una silla.") },
  ] },
  "d4.intro": { mood: "night", pages: [
    { who: "narrator", text: t("Hay una noche en todas las mudanzas. No ocurre nada. Solo suena una canción, o huele a una sopa, y de repente echas de menos una cocina que está muy lejos.") },
    { who: "matilda", text: t("«No es tristeza. Es haber querido bien un sitio. Eso se trata con sopa, de la que sabe a casa aunque la casa quede lejos. Luego, guardar un recuerdo. Y cuando sea de noche, al mirador.»") },
    { who: "narrator", text: t("Toca cocinar una sopa y llevársela a Matilda, guardar un recuerdo y mirar las estrellas.") },
  ] },
  "d4.a": { mood: "night", pages: [
    { who: "tomas", text: t("«Zanahoria, sal y algo que no sé decir. Da igual de quién sea la cocina: las sopas que saben a casa saben todas a la misma. He repetido. La segunda vez, por educación.»") },
  ] },
  "d4.b": { mood: "night", pages: [
    { who: "luna", text: t("«Lo he pintado con dos colores: el de lo que se deja y el de lo que se encuentra. ¿Qué sale al mezclarlos? Un salón.»") },
  ] },
  "d4.c": { mood: "night", pages: [
    { who: "narrator", text: t("Cuatro estrellas en cruz. En el banco hay una manta demasiado grande para una sola persona. Quien la tejió sabía lo que hacía.") },
    { who: "narrator", duo: true, text: t("Cada cual señala una estrella distinta y jura que es la misma. Da igual: la manta llega.") },
    { who: "matilda", solo: true, text: t("«Hazme sitio. No hace falta hablar. La primera noche que subí aquí, alguien se sentó a mi lado y no dijo nada en dos horas. Es lo mejor que me han dicho nunca.»") },
  ] },
  "d4.outro": { mood: "night", pages: [
    { who: "matilda", text: t("«La Cruz del Sur no señala ninguna casa. Señala el sur, y ya está. La casa la señala cada cual. Y esta noche, por lo que veo, no queda lejos.»") },
    { who: "narrator", text: t("Esa noche se duerme con la ventana abierta. En el Valle, muy lejos, la maleta del muelle hace un ruidito. Como quien se acomoda.") },
    { who: "narrator", text: t("De madrugada llaman a la puerta. Matilda viene sin sombrero, que en ella es como venir descalza.") },
  ] },
  "d5.intro": { mood: "dawn", pages: [
    { who: "matilda", text: t("«Una cría de canguro. Sola, en el camino. No es para asustarse: es para ayudar. Primero, que los demás animales se acostumbren a la visita.»") },
    { who: "matilda", text: t("«Necesito leña y arcilla para el cobertizo, y zanahorias. Y necesito que nadie corra: a los pequeños se les cuida despacio, aunque haya prisa.»") },
    { who: "narrator", text: t("Toca saludar a los animales, recoger material y llevar zanahorias al refugio. Despacio, que así se llega antes.") },
  ] },
  "d5.a": { mood: "day", pages: [
    { who: "matilda", text: t("«Ya no se van cuando llega alguien de la casita. En su idioma eso significa ser paisaje. Es el mayor cumplido que hacen.»") },
  ] },
  "d5.b": { mood: "day", pages: [
    { who: "narrator", text: t("Leña, arcilla y más leña. A media tarde las manos ya van solas, sin que nadie dé instrucciones. Matilda se da cuenta y se guarda la sonrisa.") },
  ] },
  "d5.c": { mood: "dusk", pages: [
    { who: "matilda", text: t("«Come. ¡Come! Perdón, se me ha metido tierra en el ojo. Tierra roja. Muy traicionera.»") },
  ] },
  "d5.outro": { mood: "dusk", pages: [
    { who: "matilda", text: t("«Le he puesto nombre: Mañana. Porque a todo lo demás le decimos “mañana más”, y ella ha venido antes.»") },
    { who: "matilda", text: t("«Y otra cosa. Anoche abrí mi caja. ¿Y qué había? Dos tazas. Veinte años guardando la segunda.»") },
    { who: "narrator", text: t("En el barco de vuelta hay un rato largo de silencio. Hay una maleta en un muelle, y ya se sabe de quién es.") },
  ] },
  "d6.intro": { mood: "dawn", pages: [
    { who: "remedios", text: t("«Ahí sigue. No la he tocado. Bueno, le he quitado el polvo y le he hablado un poco. Escucha muy bien.»") },
    { who: "remedios", text: t("«Pero estas cosas se abren en casa. Antes, unos pedidos y una despedida como es debido, que un “por si acaso” también se despide. Con abrazo, con baile o con la mano, al gusto. Y luego, a la puerta.»") },
    { who: "narrator", text: t("Toca entregar pedidos, despedirse con un par de gestos de cariño y abrir la maleta en casa.") },
  ] },
  "d6.a": { mood: "day", pages: [
    { who: "rosa", text: t("«Mando pan de las dos mitades. Esta vez va sin partir: en esa mesa ya se sabe repartir. Ahora la gracia es ver quién se queda el cuscurro.»") },
  ] },
  "d6.b": { mood: "day", pages: [
    { who: "funcionario", text: t("«Gestos de cariño registrados: dos. Motivo: ninguno. Es la primera vez que apruebo un expediente sin motivo. Me ha gustado.»") },
  ] },
  "d6.c": { mood: "dusk", pages: [
    { who: "narrator", duo: true, text: t("Hay un debate breve sobre si se abre «a la de tres» o «después del tres». Dura más que algunos viajes.") },
    { who: "remedios", solo: true, text: t("«He traído pastas. Abrir un “por si acaso” con el estómago vacío es una imprudencia. Yo sujeto la maleta; los cierres no me corresponden.»") },
    { who: "narrator", text: t("La puerta de casa. La maleta en el suelo. Una mano en cada cierre. A la de tres.") },
  ] },
  "d6.outro": { mood: "dusk", pages: [
    { who: "narrator", text: t("Clic. Clic. Dentro no hay ropa. Hay un paraguas, un pañuelo planchado, dos horarios distintos escritos a mano… y, en el fondo, un billete de vuelta sin fecha.") },
    { who: "valle", text: t("«A quien vive en la casita: esta maleta se hizo aquel primer invierno. En la etiqueta del billete pone “por si acaso”. Se puede querer mucho un sitio y, aun así, guardar un por si acaso. No pasa nada. Lo hace todo el mundo.»") },
    { who: "remedios", text: t("«Yo también tuve uno. Lo guardé tantos años que caducó, y ese día dormí de un tirón.»") },
    { who: "funcionario", text: t("«Pregunta el Negociado qué hacemos con el billete. Las casillas son: “usar”, “romper” y “otros”.»") },
    { who: "narrator", text: t("Lo miras un rato. Y marcas «otros». Desde hoy es el billete del transbordador: vale para ir y para volver, siempre, las veces que haga falta. Con una condición, escrita al dorso con una letra que se parece a la tuya: «avisa al llegar».") },
    { who: "matilda", text: t("«Me lo ha contado el del barco. He mandado una planta para la maleta. Una maleta vacía es un viaje; con tierra, es una maceta.»") },
    { who: "narrator", text: t("La maleta se queda abierta junto a la puerta, llena de flores. Ya no es de quien se va. Fin del Libro II.") },
  ] },
};
