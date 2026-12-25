// Guion narrado del Libro II («La casa del revés»): dos personas que ya no se esperan, viven juntas.
// Mismo formato que scenes.js. El hilo: una maleta con dos etiquetas que nadie abre. Traducciones en en-libro2.js.
// Los textos valen tanto si vivís juntos como si no: nada afirma dónde está cada uno.
import { t } from '../../i18n';

export const SCENES2 = {
  "d1.intro": { mood: "day", pages: [
    { who: "narrator", text: t("Esta mañana, en la bahía del sur, ha aparecido un barco que nadie esperaba. Y, en el muelle, una maleta que nadie reclama.") },
    { who: "remedios", text: t("«No me miren así, yo solo firmo los albaranes. Es una maleta con dos etiquetas: en una pone {tuCiudad} y en la otra, {suCiudad}. Y pesa. Pesa como pesan las cosas que no se dicen.»") },
    { who: "funcionario", text: t("«El Negociado de Estaciones ha cerrado. Me han trasladado al Negociado de Mudanzas. Es lo mismo, pero con más cinta adhesiva.»") },
    { who: "remedios", text: t("«La línea de barcos lleva parada desde que hay memoria. Si me ayudan con el muelle, zarpa. Al otro lado, dicen, las estaciones van del revés y la gente también.»") },
    { who: "narrator", text: t("Hablad con Doña Remedios. Y la maleta… de momento, mejor no abrirla.") },
  ] },
  "d1.a": { mood: "day", pages: [
    { who: "remedios", text: t("«Los vi llegar cuando se hablaban a deshora y contaban los días. Ahora cuentan los calcetines. Enhorabuena: es mucho más difícil.»") },
  ] },
  "d1.b": { mood: "day", pages: [
    { who: "inigo", text: t("«He clavado cada tabla dos veces, por si una se arrepiente. Tic, tac: el muelle también tiene ritmo cuando lo pisan cuatro pies.»") },
  ] },
  "d1.c": { mood: "dusk", pages: [
    { who: "narrator", text: t("Los dos en la punta del muelle. El barco se llama «Los Dos». Alguien lo pintó con tiempo, o con fe.") },
  ] },
  "d1.outro": { mood: "dusk", pages: [
    { who: "funcionario", text: t("«Billete expedido, formulario 27-D. En “motivo del viaje” no sabía qué escribir. He puesto: “ya no es una visita”.»") },
    { who: "remedios", text: t("«La maleta se queda aquí. Se la guardo yo. Cuando sepan qué lleva dentro, vuelvan a por ella.»") },
    { who: "narrator", text: t("La sirena suena una vez. En la isla, a esa hora, alguien con sombrero levanta la vista y pone a calentar dos tazas de más.") },
  ] },
  "d2.intro": { mood: "day", pages: [
    { who: "narrator", text: t("Todo está donde no toca. El invierno cae en julio, la Navidad huele a protector solar y las estrellas han cambiado los muebles de sitio.") },
    { who: "matilda", text: t("«Soy Matilda. Cuido animales que se han perdido y, de vez en cuando, personas. Se os nota: miráis el reloj y le restáis horas.»") },
    { who: "matilda", text: t("«Primera lección: no intentéis que esto se parezca a lo de antes. Dad una vuelta. Aprended tres sitios. Con tres sitios ya se puede empezar a vivir.»") },
    { who: "narrator", text: t("Cruzad en el transbordador, hablad con Matilda y descubrid la isla.") },
  ] },
  "d2.a": { mood: "day", pages: [
    { who: "matilda", text: t("«Llevo veinte años aquí y me queda una caja sin abrir. Me he mudado tantas veces que ya no sé si guarda cosas o si es ella la que me guarda a mí.»") },
  ] },
  "d2.b": { mood: "day", pages: [
    { who: "narrator", text: t("Tres sitios. El primero os sorprende, el segundo os gusta y al tercero le habéis puesto un nombre que solo entendéis vosotros. Así empieza un barrio.") },
  ] },
  "d2.c": { mood: "day", pages: [
    { who: "matilda", text: t("«¿Veis? La tierra roja también da de comer. Solo pide que le habléis en su estación, no en la vuestra.»") },
  ] },
  "d2.outro": { mood: "dusk", pages: [
    { who: "matilda", text: t("«Mirad la roca. A esta hora arde. Mucha gente la cuidó y la contó antes que yo; yo solo le hago compañía a ratos. Vivir en un sitio es eso: llegar y no creerse el primero.»") },
    { who: "narrator", text: t("Volvéis andando sin mirar el mapa. En el chiringuito, dos voces discuten muy bajito, que es como discuten quienes se quieren mucho y tienen clientes.") },
  ] },
  "d3.intro": { mood: "day", pages: [
    { who: "narrator", text: t("Hay preguntas que ninguna canción de amor contesta. Esta es una: si uno cocina, ¿quién friega?") },
    { who: "wes", text: t("«Soy Wes. Theo está ahí dentro, fregando con mucho énfasis. Hoy hemos discutido por una sartén. La sartén está bien, gracias.»") },
    { who: "theo", text: t("«¡No era por la sartén, Wesley!»") },
    { who: "wes", text: t("«Nunca es por la sartén. Traedme una pavlova, que es nuestra bandera blanca: fuera cruje, dentro es blanda y se rompe si la mueves con prisa.»") },
    { who: "narrator", text: t("Hablad con Wes, cocinad una pavlova y encontraos los dos en la playa.") },
  ] },
  "d3.a": { mood: "day", pages: [
    { who: "wes", text: t("«Antes nos veíamos un mes al año y era todo perfecto. Claro: nadie ve los calcetines en un mes. Lo bonito vino después, con los calcetines.»") },
  ] },
  "d3.b": { mood: "day", pages: [
    { who: "theo", text: t("«Vale. Está buenísima. Que conste que sigo teniendo razón… pero la tengo con la boca llena.»") },
  ] },
  "d3.c": { mood: "dusk", pages: [
    { who: "narrator", text: t("La orilla. Cuatro pies en el agua. No hace falta decir nada importante: por fin hay tiempo de decir tonterías.") },
  ] },
  "d3.outro": { mood: "dusk", pages: [
    { who: "wes", text: t("«Nuestro acuerdo, para que lo copiéis: quien cocina no friega, quien friega elige la música y nadie se va a dormir sin decir “mañana más”.»") },
    { who: "funcionario", text: t("«Consta en acta el Tratado de la Sartén. Es el primer documento de mi carrera que alguien ha leído entero.»") },
    { who: "narrator", text: t("Reís. Luego se hace de noche y, sin avisar, a uno de los dos se le queda la risa a medio camino. Aquí a eso no le tienen miedo. Le ponen una silla.") },
  ] },
  "d4.intro": { mood: "night", pages: [
    { who: "narrator", text: t("Hay una noche en todas las mudanzas. No ocurre nada. Solo suena una canción, o huele a una sopa, y de repente echas de menos una cocina que está muy lejos.") },
    { who: "matilda", text: t("«No es tristeza. Es que habéis querido bien un sitio. Escribid: a la gente, a vosotros. Guardad un recuerdo. Y cuando sea de noche, subid los dos al mirador.»") },
    { who: "narrator", text: t("Escribíos dos cartas, guardad un recuerdo y mirad las estrellas juntos.") },
  ] },
  "d4.a": { mood: "night", pages: [
    { who: "tomas", text: t("«He llevado sus dos cartas de una habitación a la de al lado. Es el reparto más corto de mi vida. Y, no se lo digan a nadie, el que más me ha gustado.»") },
  ] },
  "d4.b": { mood: "night", pages: [
    { who: "luna", text: t("«Lo he pintado con los dos colores: el de lo que se deja y el de lo que se encuentra. ¿Sabéis qué sale al mezclarlos? Un salón.»") },
  ] },
  "d4.c": { mood: "night", pages: [
    { who: "narrator", text: t("Cuatro estrellas en cruz. En el banco hay una manta que solo tapa a dos si se acercan. Quien la tejió sabía lo que hacía.") },
  ] },
  "d4.outro": { mood: "night", pages: [
    { who: "matilda", text: t("«La Cruz del Sur no señala vuestra casa. Señala el sur, y ya está. La casa la señaláis vosotros, y por lo que veo la tenéis sentada al lado.»") },
    { who: "narrator", text: t("Esa noche dormís con la ventana abierta. En el Valle, muy lejos, la maleta del muelle hace un ruidito. Como quien se acomoda.") },
    { who: "narrator", text: t("De madrugada llaman a la puerta. Matilda viene sin sombrero, que en ella es como venir descalza.") },
  ] },
  "d5.intro": { mood: "dawn", pages: [
    { who: "matilda", text: t("«Una cría de canguro. Sola, en el camino. No quiero que os asustéis: quiero que me ayudéis. Que os vean los demás animales, que se acostumbren a vosotros.»") },
    { who: "matilda", text: t("«Necesito leña y arcilla para el cobertizo, y zanahorias. Y necesito que nadie corra: a los pequeños se les cuida despacio, aunque haya prisa.»") },
    { who: "narrator", text: t("Saludad a los animales, recoged material y llevad zanahorias al refugio. Entre dos se llega antes.") },
  ] },
  "d5.a": { mood: "day", pages: [
    { who: "matilda", text: t("«Ya no se van cuando llegáis. En su idioma eso significa que sois paisaje. Es el mayor cumplido que hacen.»") },
  ] },
  "d5.b": { mood: "day", pages: [
    { who: "narrator", text: t("Uno carga, el otro sujeta. Luego cambiáis sin hablarlo. Ninguno de los dos se da cuenta, y Matilda, que sí, se guarda la sonrisa.") },
  ] },
  "d5.c": { mood: "dusk", pages: [
    { who: "matilda", text: t("«Come. ¡Come! Perdonad, se me ha metido tierra en el ojo. Tierra roja. Muy traicionera.»") },
  ] },
  "d5.outro": { mood: "dusk", pages: [
    { who: "matilda", text: t("«Le he puesto nombre: Mañana. Porque a todo lo demás le decimos “mañana más”, y ella ha venido antes.»") },
    { who: "matilda", text: t("«Y otra cosa. Anoche abrí mi caja. ¿Sabéis qué había? Dos tazas. Veinte años guardando la segunda.»") },
    { who: "narrator", text: t("En el barco de vuelta nadie habla durante un rato. Los dos estáis pensando en lo mismo: hay una maleta en un muelle y ya sabéis de quién es.") },
  ] },
  "d6.intro": { mood: "dawn", pages: [
    { who: "remedios", text: t("«Ahí sigue. No la he tocado. Bueno, le he quitado el polvo y le he hablado un poco. Escucha muy bien.»") },
    { who: "remedios", text: t("«Pero estas cosas se abren en casa. Preparen el día: unos pedidos, un par de abrazos y, cuando estén los dos, llévensela a la puerta.»") },
    { who: "narrator", text: t("Entregad pedidos, abrazaos y encontraos los dos en casa. Es la hora de la maleta.") },
  ] },
  "d6.a": { mood: "day", pages: [
    { who: "rosa", text: t("«Les mando pan de las dos mitades. Ya no lo parto: ustedes se sientan a la misma mesa. Ahora la gracia es ver quién se queda el cuscurro.»") },
  ] },
  "d6.b": { mood: "day", pages: [
    { who: "funcionario", text: t("«Abrazo registrado. Motivo: ninguno. Es la primera vez que apruebo un expediente sin motivo. Me ha gustado.»") },
  ] },
  "d6.c": { mood: "dusk", pages: [
    { who: "narrator", text: t("La puerta de casa. La maleta entre los dos. Una mano en cada cierre. A la de tres.") },
  ] },
  "d6.outro": { mood: "dusk", pages: [
    { who: "narrator", text: t("Clic. Clic. Dentro no hay ropa. Hay un paraguas, un pañuelo planchado, dos horarios distintos escritos a mano… y, en el fondo, un billete de vuelta sin fecha.") },
    { who: "valle", text: t("«Queridos forasteros: la hicieron ustedes, aquel primer invierno. En la etiqueta del billete pone “por si acaso”. Se quiere mucho y, aun así, se guarda un por si acaso. No pasa nada. Lo hace todo el mundo.»") },
    { who: "remedios", text: t("«Yo también tuve uno. Lo guardé tantos años que caducó, y ese día dormí de un tirón.»") },
    { who: "funcionario", text: t("«Pregunta el Negociado qué hacemos con el billete. Las casillas son: “usar”, “romper” y “otros”.»") },
    { who: "narrator", text: t("Lo miráis un rato. Y marcáis «otros». Desde hoy es el billete del transbordador: vale para ir y para volver, siempre, las veces que queráis. Con una condición, escrita al dorso con dos letras distintas: «siempre los dos».") },
    { who: "matilda", text: t("«Me lo ha contado el del barco. Os he mandado una planta para la maleta. Una maleta vacía es un viaje; con tierra, es una maceta.»") },
    { who: "narrator", text: t("La maleta se queda abierta junto a la puerta, llena de flores. Ya no es de quien se va. Fin del Libro II.") },
  ] },
};
