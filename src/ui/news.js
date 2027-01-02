import { t } from '../i18n';

// Novedades: cada entrada se muestra una vez a cada persona (se recuerda en el navegador).
export const NEWS = [
  {
    v: 1, title: t("Chat, Vestidor, Pesca y Bote"),
    items: [
      { emoji: '💬', text: t("Chat en vivo con tu pareja, con globos sobre la cabeza y «visto ✓✓».") },
      { emoji: '👗', text: t("Vestidor con muchísimas más opciones de pelo, ropa, caras y extras, y conjuntos guardados.") },
      { emoji: '🎣', text: t("Pesca: lanza la caña al agua, tira cuando salga ❗ y completa el diario de especies.") },
      { emoji: '⛵', text: t("Bote para navegar por el río, solos o con tu pareja de pasajera/o.") },
    ],
  },
  {
    v: 2, title: t("Encargos, Mercado y Habilidades"),
    items: [
      { emoji: '📋', text: t("Tablón de pedidos: cada día, 4 encargos de vecinos y visitantes. Pagan monedas, corazones y ropa exclusiva.") },
      { emoji: '🏪', text: t("Mercado: vended cosecha, peces y platos por 🪙. Cada día un producto se paga un 50 % más.") },
      { emoji: '🛍️', text: t("Con las monedas compráis semillas raras (girasol, lavanda, melón) y ropa nueva para el Vestidor.") },
      { emoji: '⬆️', text: t("Habilidades de pesca, cultivo y cocina que suben de nivel con el uso, y mejoras de caña, regadera y sartén.") },
    ],
  },
  {
    v: 3, title: t("Eventos y editor de decoración"),
    items: [
      { emoji: '🎪', text: t("Festival cada sábado con minijuego y premios (el tema cambia con la estación), visitantes sorpresa con regalos y noches de lluvia de estrellas para pedir deseos en pareja.") },
      { emoji: '🛋️', text: t("Decorar ahora permite tocar un objeto y rotarlo, cambiarle el color, moverlo o eliminarlo con botones en pantalla.") },
    ],
  },
  {
    v: 4, title: t("Más terreno y citas en pareja"),
    items: [
      { emoji: '🗺️', text: t("Ampliaciones de terreno: Pradera del Este, Valle del Sur y Colinas del Sureste, con estanque, lago y recursos nuevos. Se compran con monedas.") },
      { emoji: '⛏️', text: t("Arar tierra: en 🌱 Plantar elige «Arar» y convierte hierba o pradera en huerto donde queráis.") },
      { emoji: '💞', text: t("Citas en pareja (picnic, estrellas, paseo en bote, pesca a dúo, cena) que se guardan como recuerdo, y regalos escondidos con pistas «frío / caliente».") },
    ],
  },
  {
    v: 5, title: t("Exploración y vida en el pueblo"),
    items: [
      { emoji: '🏝️', text: t("El río del Valle del Sur se abre en una bahía con una isla del tesoro: navega en bote, baja a la isla y abre el cofre semanal.") },
      { emoji: '✨', text: t("Cada día aparecen destellos en la arena para excavar conchas, fósiles y minerales, y hay una mina por pisos en las Colinas del Sureste.") },
      { emoji: '📚', text: t("Álbum de coleccionables (conchas, fósiles, minerales y peces) con premios al completar cada página.") },
      { emoji: '🏘️', text: t("Pueblo con vecinos al otro lado del puente: charla, regalos, amistad y una historia de 4 capítulos con cada uno.") },
      { emoji: '🐾', text: t("Mascotas con carácter: juega con ellas para subir el vínculo, pídeles ayuda cada día y apúntalas al concurso de los domingos.") },
    ],
  },
  {
    v: 6, title: t("Territorio más grande y pueblo con vida"),
    items: [
      { emoji: '🗺️', text: t("¡Más terreno desde el principio! La Pradera del Este y el Valle del Sur (con la bahía y la isla) ya son parte de vuestro territorio, sin comprar nada. Solo las Colinas del Sureste siguen en venta (ahora por 900 🪙).") },
      { emoji: '🏘️', text: t("El pueblo ha cobrado vida: plaza con fuente, mercadillo, huerto, muelle, caballete, farolas y ventanas que se encienden de noche. Los vecinos trabajan en lo suyo y se juntan en la plaza al mediodía y por la tarde.") },
    ],
  },
  {
    v: 7, title: t("Sistema de crafteo"),
    items: [
      { emoji: '🛠️', text: t("Taller: una mesa de trabajo siempre disponible y cuatro estaciones (carpintería, telar, herrería y cristalería) que se colocan con Decorar. Más de 35 recetas.") },
      { emoji: '📏', text: t("Convierte madera, piedra, arcilla, tela y cristales en tablones, ladrillos, hilo, cuerda, pintura, tela fina, lingotes y vidrio, y con ellos fabrica muebles únicos, prendas para el Vestidor y mejoras (bote, pico, anzuelo).") },
      { emoji: '🤝', text: t("Fabricar lleva tiempo y la otra persona puede ayudar a acelerarlo o pediros un objeto. La Artesanía sube con el uso y abre recetas nuevas.") },
    ],
  },
  {
    v: 8, title: t("¡Un mundo por descubrir!"),
    items: [
      { emoji: '☁️', text: t("El valle esconde rincones secretos: ahora los encontraréis paseando juntos o por separado.") },
      { emoji: '🧭', text: t("Por el camino encontraréis 15 rincones secretos (círculo de piedras, faro, cabaña abandonada, cerezos en flor…) con premios, y un Mapa del mundo para seguir vuestro progreso.") },
      { emoji: '🏙️', text: t("¡Un pueblo mucho más grande al este! Plaza Mayor con fuente, ayuntamiento, torre del reloj, panadería, tienda, café, escuela, capilla, molino y vecinos paseando por la Calle Mayor.") },
    ],
  },
  {
    v: 9, title: t("Chat a mano y un mundo con más detalle"),
    items: [
      { emoji: '💬', text: t("El chat ya no está en un menú: tienes un botón siempre visible abajo a la derecha, con aviso de mensajes nuevos y vista previa. Pulsa Enter para abrirlo.") },
      { emoji: '🧭', text: t("Menús renovados: cada opción explica para qué sirve. Los ajustes están en el ⚙️ de abajo a la izquierda.") },
      { emoji: '🌿', text: t("Más detalle en el mapa: hierba con textura, florecillas silvestres, árboles con copas más ricas, surcos continuos en el huerto y valla completa.") },
    ],
  },
  {
    v: 10, title: t("Controles táctiles y más acciones en el menú"),
    items: [
      { emoji: '👆', text: t("En iPad y pantallas táctiles: pellizca para acercar o alejar, gira dos dedos para mover la cámara, o usa los botones ＋ － ↺ ↻ a la derecha.") },
      { emoji: '🤗', text: t("Abrazar y Saludar ya están en el menú 💞 Pareja, sin necesidad de teclado.") },
    ],
  },
  {
    v: 11, title: t("¡Ahora los corazones se gastan!"),
    items: [
      { emoji: '💞', text: t("Nueva decoración del corazón en 🛋️ Decorar: banco de dos, arco de flores, farolillos, árbol de los deseos, fuente del hogar y estatua de pareja. Se pagan con 💗 (al quitarlos se devuelve la mitad).") },
    ],
  },
  {
    v: 12, title: t("Hoy y un tutorial más completo"),
    items: [
      { emoji: '☀️', text: t("Nuevo botón ☀️ Hoy: misiones, meta semanal, pedidos y evento del día en un solo sitio, con botones para ir a cada uno.") },
      { emoji: '🎓', text: t("El tutorial ahora también enseña el Mercado, los pedidos, la pesca, comer y para qué sirven los corazones.") },
    ],
  },
  {
    v: 13, title: t("Pedidos más vivos y la casita en tu iPad"),
    items: [
      { emoji: '📦', text: t("Pedidos de temporada, un pedido grande cada semana que entregáis entre los dos, un bonus por completar los 4 del día y pistas de dónde conseguir lo que falta.") },
      { emoji: '🛠️', text: t("El Taller te sugiere en ☀️ Hoy qué puedes fabricar ahora, y el panel pone primero lo que ya puedes hacer.") },
      { emoji: '📲', text: t("En iPad puedes instalarla en la pantalla de inicio y jugar a pantalla completa (Compartir → Añadir a pantalla de inicio).") },
    ],
  },
  {
    v: 14, title: t("Arreglos para iPad y mover la cámara"),
    items: [
      { emoji: '🗺️', text: t("Arrastra con un dedo para mover la cámara por el mapa y toca 🎯 para volver a tu personaje. Además, tu personaje ya no se ralentiza en iPad y los toques en el suelo funcionan siempre.") },
    ],
  },
  {
    v: 15, title: t("Taller sencillo"),
    items: [
      { emoji: '🛠️', text: t("El Taller ahora es mucho más fácil: pocas recetas con materiales básicos, sin estaciones ni niveles y con un solo botón. Lo fabricado llega solo a la mochila. Lo de antes sigue disponible en «recetas avanzadas».") },
    ],
  },
  {
    v: 16, title: t("Sin niebla"),
    items: [
      { emoji: '🗺️', text: t("Quitamos la niebla: ahora ves todo el mapa y el pueblo desde el principio. Los lugares secretos siguen ahí, marcados con ❔ en el mapa, esperando a que los descubráis.") },
    ],
  },
  {
    v: 17, title: t("La historia del Valle"),
    items: [
      { emoji: '📖', text: t("Un pueblo dormido y una alcaldesa que os esperaba: abre el Diario del Valle (menú Mundo) y sigue las Cartas con Doña Remedios y sus vecinos. Reparad entre los dos la fuente, la panadería, la tienda, la escuela, el café y el reloj.") },
      { emoji: '🏘️', text: t("Los vecinos ahora viven su día: salen de casa, trabajan, pasean por la plaza y charlan. Tocadlos para hablar; el ❗ indica que tienen algo que contaros.") },
      { emoji: '😊', text: t("Nuevos emotes para saludar, bailar o aplaudir juntos, y una plaza con pájaros y campana.") },
    ],
  },
  {
    v: 18, title: t("La historia, contada"),
    items: [
      { emoji: '🎬', text: t("La historia del Valle ahora se cuenta con escenas: cada capítulo empieza con una carta narrada, tus avances tienen su reacción y al terminar recibes la recompensa en una pantalla de cierre.") },
      { emoji: '📍', text: t("Una guía siempre visible arriba te dice qué toca hacer, con una flecha y la distancia hasta el vecino o el lugar. El vecino al que debes ir lleva un 📍 sobre la cabeza.") },
      { emoji: '💬', text: t("Al hablar con un vecino te pide lo que necesita y puedes entregárselo ahí mismo. Puedes revivir cualquier escena desde el Diario del Valle.") },
    ],
  },
  {
    v: 19, title: t("Cielo despejado de verdad"),
    items: [
      { emoji: '☀️', text: t("Quitamos del todo la niebla: ya no hay bruma en el horizonte, ni bancos de niebla al amanecer, ni días de niebla. Y el botón ✨ de efectos desaparece de la esquina.") },
      { emoji: '⏳', text: t("Pantalla de carga: el juego espera a que todo vaya fluido y te pide pulsar «Entrar» (también activa el sonido).") },
    ],
  },
  {
    v: 20, title: t("Historia nueva: El Valle Atrasado"),
    items: [
      { emoji: '🌦️', text: t("Las estaciones del valle llevan años de retraso y un funcionario ficha cada mañana sin cobrar. Dos forasteros reciben una carta sin remitente… La historia empieza ahora con una escena nada más entrar, cada capítulo se abre con una pregunta y el clima del valle cambia con la trama (nieve fuera de temporada, sequía, tormentas). ¿Quién escribió esa carta?") },
    ],
  },
  {
    v: 21, title: t("Dos ciudades, dos horas"),
    items: [
      { emoji: '🕰️', text: t("La historia ahora conoce la ciudad y la hora de cada uno: la torre del reloj muestra las dos horas a la vez y los vecinos hablan de la diferencia que hay entre vosotros. Solo se guarda el nombre de la zona horaria de cada dispositivo (p. ej. «Santiago»), nunca la ubicación exacta.") },
    ],
  },
  {
    v: 22, title: t("Un mundo más vivo y dibujado"),
    items: [
      { emoji: '✏️', text: t("Contorno fino en todo el mundo (casa, árboles, vallas, vecinos), imagen más nítida, cielo con nubes y luz dorada al amanecer y al atardecer.") },
      { emoji: '🦋', text: t("Mariposas, libélulas y pajarillos junto a la casa, hierba y flores que se mecen con el viento y agua con espuma y destellos.") },
      { emoji: '⚙️', text: t("Nuevo ajuste «Calidad gráfica» (Normal / Alta) en ⚙️ Ayuda. En escritorio viene en Alta; en tablet, en Normal.") },
    ],
  },
  {
    v: 23, title: t("Funciones poco a poco"),
    items: [
      { emoji: '🌱', text: t("Las partidas nuevas empiezan con la pantalla limpia: sembrar, cosechar y los pedidos. El resto de funciones (construir, mercado, cartas, pesca, pueblo, citas…) aparece según avanza la historia, con un aviso de «Desbloqueado». Tu partida actual no cambia. Puedes verlo todo desde Ajustes → «Mostrar todas las funciones».") },
    ],
  },
  {
    v: 24, title: t("Instálalo como app"),
    items: [
      { emoji: '📲', text: t("En iPad, el juego te recuerda cómo instalarlo como app (Compartir → Añadir a pantalla de inicio) para abrirlo con un toque y a pantalla completa. También lo encuentras en Ajustes → «Cómo instalarlo».") },
    ],
  },
  {
    v: 25, title: t("Más fluido en cualquier equipo"),
    items: [
      { emoji: '⚡', text: t("Nueva calidad gráfica «Media» (contorno ligero, mucho más fluida) y un regulador automático: si la calidad Alta va a tirones, el juego baja solo un escalón y te lo avisa. Además limita la resolución en pantallas Retina, donde dibujar a doble resolución costaba cuatro veces más. Ajustes → Calidad gráfica.") },
    ],
  },
  {
    v: 26, title: t("Edificios que se mueven"),
    items: [
      { emoji: '✋', text: t("Ya puedes cambiar un edificio de sitio, gratis: 🔨 Construir → «Cambiar un edificio de sitio», y toca el lugar nuevo (verde = se puede). La casa no se mueve.") },
      { emoji: '🎯', text: t("En pantallas pequeñas (iPad en vertical) la guía de la misión ya no tapa la vista: ahora es más compacta y va en la esquina.") },
    ],
  },
  {
    v: 27, title: t("El valle, más bonito"),
    items: [
      { emoji: '🌿', text: t("Hierba de verdad que se mueve con el viento y se aparta al pasar, suelo con más matices y sombras de nubes.") },
      { emoji: '🌳', text: t("Árboles de varios tipos, matorral en el borde del bosque y flores con pétalos.") },
      { emoji: '🏞️', text: t("Río nuevo: más profundo, con corriente y reflejos del cielo.") },
      { emoji: '🌅', text: t("Luz que cambia con la hora y el tiempo: dorada al atardecer, azul de noche, gris con lluvia (también en iPad).") },
      { emoji: '👒', text: t("Cámara que acompaña al caminar y se acerca en los momentos especiales, y un sombrero de paja nuevo en el Vestidor.") },
    ],
  },
  {
    v: 28, title: t("Fin del día"),
    items: [
      { emoji: '🌙', text: t("Al dormir o al llegar la medianoche del juego, una pantalla resume vuestro día: cosechas, peces, monedas, corazones y los mejores momentos, con hasta 3 estrellas.") },
    ],
  },
  {
    v: 29, title: t("Monturas y viaje rápido"),
    items: [
      { emoji: '🐴', text: t("Burro y caballo (🐾 Animales → Monturas): van más rápido, caben los dos y vienen si los silbáis.") },
      { emoji: '🪧', text: t("Postes de viaje 🪧 en cada zona: activadlos con piedra, madera y un cristal y viajad entre ellos al instante.") },
    ],
  },
  {
    v: 30, title: t("Una economía con más vida"),
    items: [
      { emoji: '📊', text: t("Los precios del mercado cambian cada día (▲▼) y bajan si vendéis mucho de lo mismo: repartid las ventas.") },
      { emoji: '🧾', text: t("Gastos diarios de la casita (edificios, animales, monturas), sin bajar nunca de 50 🪙.") },
      { emoji: '📋', text: t("Pedidos que crecen con las semanas (más cantidad, más paga) y racha de días con los 4 pedidos: el bonus sube cada día.") },
      { emoji: '🏪', text: t("📈 Inversiones: puesto propio que rinde según el día y cooperativa semanal con riesgo. Las herramientas tienen 2 niveles más.") },
    ],
  },
  {
    v: 31, title: t("Obras del Valle"),
    items: [
      { emoji: '📜', text: t("Nuevo en el Taller: cada capítulo tiene una obra (caño de la fuente, horno, buzón, columpio…) hecha con piezas que llevan otras piezas. Montarla cuenta como un paso del capítulo.") },
      { emoji: '👫', text: t("Si los dos fabricáis piezas de la misma obra, recompensa extra de corazones 👫.") },
    ],
  },
  {
    v: 32, title: t("Un valle mucho más grande"),
    items: [
      { emoji: '🗺️', text: t("El mapa crece hasta 120×120 con 4 tierras nuevas en 🗺️ Terreno: Costa de las Gaviotas, Bosque Hondo, Lago de los Sauces y el Pico Nevado (nieve todo el año).") },
      { emoji: '🪧', text: t("Cada tierra nueva trae su poste de viaje, un descubrimiento escondido y recursos propios. Vuestra casita y lo construido siguen igual.") },
    ],
  },
  {
    v: 33, title: t("Minijuegos con Godot"),
    items: [
      { emoji: '🎮', text: t("Nuevo en 🌍 Mundo → 🎮 Minijuegos: la Carrera del burro, un minijuego 3D hecho con el motor Godot.") },
      { emoji: '🥕', text: t("Recoged zanahorias en 60 segundos. Cada día la pista es la misma para los dos: batid el récord de la pareja (+💗). Las 3 primeras partidas del día dan monedas y zanahorias.") },
    ],
  },
  {
    v: 34, title: t("Bordes del valle"),
    items: [
      { emoji: '🪵', text: t("Una cerca de madera marca el límite de vuestro terreno, y lo que aún no es vuestro se pierde en una neblina suave en vez de verse blanco.") },
      { emoji: '⛵', text: t("Arreglado: ya podéis bajar del bote en las islas y orillas lejanas.") },
    ],
  },
  {
    v: 35, title: t("Más gestos y animaciones"),
    items: [
      { emoji: '😘', text: t("8 gestos nuevos en el botón 😊: beso, celebrar, triste, pensar, estirarse, reverencia, ¡mira! y enfado.") },
      { emoji: '💞', text: t("Si tu pareja está cerca, el beso, el abrazo, el saludo, el corazón, el aplauso y la reverencia se hacen mirándola.") },
      { emoji: '🥱', text: t("Cuando os quedáis quietos, los personajes hacen cosas solos: miran alrededor, bostezan, golpean el suelo con el pie o se rascan la cabeza.") },
    ],
  },
  {
    v: 36, title: t("Juntos de verdad, y álbum de fotos"),
    items: [
      { emoji: '🤝', text: t("Animaciones para dos en el botón 😊: ir de la mano, abrazo, beso, chocar las manos y bailar. Uno lo propone y el otro acepta.") },
      { emoji: '📷', text: t("Nueva cámara en 💞 Pareja: elegid pose, usad el temporizador y haceos una foto. Tu pareja ve la cuenta atrás.") },
      { emoji: '📸', text: t("Las fotos van al álbum común, con fecha y una frase, y podéis enmarcarlas en casa.") },
    ],
  },
  {
    v: 37, title: t("Remar y cocinar a dúo"),
    items: [
      { emoji: '🚣', text: t("Remar juntos, en 🎮 Minijuegos: un bote y un remo para cada uno. Si remáis a la vez, va recto y rápido; si rema uno solo, gira. Recoged flores y esquivad las rocas.") },
      { emoji: '👩‍🍳', text: t("Cocinar a dúo, en 🍽️ Comer y cocinar: uno corta y el otro remueve al compás. Con ⭐⭐ o ⭐⭐⭐ el plato da más energía al comerlo.") },
      { emoji: '💌', text: t("Podéis invitaros estéis donde estéis del valle: a tu pareja le sale un aviso para aceptar.") },
    ],
  },
  {
    v: 38, title: t("Tejas, nieve y mejor luz"),
    items: [
      { emoji: '🏠', text: t("Los tejados ahora son de tejas de verdad, cada una con su tono.") },
      { emoji: '❄️', text: t("En invierno la nieve se posa en tejados, pinos y rocas.") },
      { emoji: '🌾', text: t("Prado más suave y luminoso, y plazas sin hierba entre las losas.") },
      { emoji: '🌇', text: t("Atardeceres con más color, noches más claras y un río más turquesa.") },
    ],
  },
  {
    v: 39, title: t("Personajes y pueblo con más detalle"),
    items: [
      { emoji: '💇', text: t("Los diez peinados tienen mechones y brillo, y las melenas, coletas y trenzas se mueven al andar.") },
      { emoji: '😄', text: t("Caras expresivas: ojos más vivos, cejas y boca que cambian con cada gesto, y todos mueven la boca al hablar.") },
      { emoji: '👕', text: t("Cuerpos y ropa con más detalle: hombros, manos con pulgar, cuellos, bolsillos, zapatillas y faldas que se mueven.") },
      { emoji: '🧑‍🌾', text: t("Cada vecino con su silueta y sus cosas: bastón, cesta, pinceles, rodillo, monóculo, libros… Se les reconoce de lejos.") },
      { emoji: '🏡', text: t("Casas con más encanto: zócalo de piedra, vigas, contraventanas, jardineras, enredaderas, buhardillas y chimeneas de ladrillo.") },
      { emoji: '🌷', text: t("Tulipanes, margaritas, lavandas y amapolas de verdad, copas con hojas y rocas con musgo.") },
      { emoji: '🧺', text: t("Puesto de fruta, pozo, barriles, buzón, farolas, fuente, bancos y espantapájaros, hechos con todo detalle.") },
      { emoji: '🌾', text: t("Prados con lomas suaves, caminos con piedrecitas y orillas con juncos, nenúfares y cantos rodados.") },
    ],
  },
  {
    v: 40, title: t("Un huerto con decisiones"),
    items: [
      { emoji: '🌱', text: t("Las semillas cuestan dinero: salen de vuestra mochila y, si se acaban, se compran al plantar o en saquitos en el 🏪 Mercado. Tenéis 30 de regalo.") },
      { emoji: '⭐', text: t("Regad mientras crece la planta: saldrán más cosechas ⭐, que se venden un 50 % más caras.") },
      { emoji: '🐛', text: t("A veces hay plagas y, en invierno, heladas: tocad la planta a tiempo. El invernadero y la nueva 🧤 Protección del huerto lo evitan.") },
      { emoji: '🪙', text: t("Animales y adornos grandes se compran con monedas. Los pedidos pagan algo menos y hay mejoras nuevas, como el ⛲ Riego automático. Conserváis todo lo que ya teníais.") },
    ],
  },
  {
    v: 41, title: t("Corazones que son cariño"),
    items: [
      { emoji: '💗', text: t("Los corazones ya no se gastan. Solo se ganan con cosas de los dos y suben vuestro nivel de pareja: tocad el 💗 de arriba para verlo.") },
      { emoji: '💞', text: t("Diez niveles que abren gestos nuevos, escenas y ventajas al trabajar cerca el uno del otro. Vuestro cariño de siempre ya cuenta.") },
    ],
  },
  {
    v: 42, title: t("La Tierra Austral"),
    items: [
      { emoji: '⛴️', text: t("Un transbordador amarrado en la bahía del sur os lleva a una isla nueva, con arrecife, eucaliptos y un desierto rojo. Se abre con monedas, o gratis con el Libro II.") },
      { emoji: '🦘', text: t("Canguros, koalas, quokkas y un wombat viven a su aire: acercaos y saludadlos. Matilda y Wes también tienen cosas que contar.") },
      { emoji: '☀️', text: t("Allí las estaciones van al revés: cuando en el Valle nieva, en la isla es verano y crecen los tomates.") },
    ],
  },
  {
    v: 43, title: t("Libro II: La casa del revés"),
    items: [
      { emoji: '📕', text: t("La historia sigue: seis capítulos nuevos sobre vivir juntos. Empieza sola al terminar el Libro I.") },
      { emoji: '🧳', text: t("Hay una maleta con dos etiquetas en el muelle. Nadie sabe qué lleva dentro.") },
      { emoji: '🍰', text: t("Dos platos nuevos en la cocina: pavlova y lamington. Y los vecinos ya comentan por dónde vais en la historia.") },
    ],
  },
  {
    v: 44, title: t("Animales vivos"),
    items: [
      { emoji: '🐾', text: t("Todos los animales son nuevos, modelados en Blender: gallinas, conejos, gatos, perros, ovejas, vacas, el burro, el caballo y la fauna austral.") },
      { emoji: '😴', text: t("Ahora pastan, picotean, se rascan, parpadean y duermen. De noche, casi todos se tumban.") },
      { emoji: '🐕', text: t("Las mascotas se acercan cuando estáis cerca, y todos os siguen con la mirada.") },
      { emoji: '💗', text: t("Si les dais un mimo o de comer, lo celebran. Lo veis los dos.") },
    ],
  },
  {
    v: 45, title: t("Un bosque nuevo"),
    items: [
      { emoji: '🌳', text: t("Árboles, arbustos y rocas nuevos en todo el Valle, modelados en Blender: robles, olmos, álamos, frutales y tres clases de pino.") },
      { emoji: '🍂', text: t("Cambian con la estación: flores en primavera, fruta en verano, hojas caídas en otoño y ramas desnudas con nieve en invierno.") },
      { emoji: '🪵', text: t("Al talar un árbol queda su tocón, con los anillos a la vista.") },
    ],
  },
  {
    v: 46, title: t("Lugares con historia"),
    items: [
      { emoji: '🌳', text: t("El árbol abuelo tiene por fin raíces, puertecita, columpio y casa de pájaros, y cambia con las estaciones.") },
      { emoji: '🗼', text: t("El faro, el santuario, el barco encallado y el molino son nuevos por completo. De noche se encienden sus ventanas y el faro barre la bahía con su luz.") },
      { emoji: '🪨', text: t("En la isla, la Roca que Cambia de Color luce paredes con canales, estratos y cuevas.") },
    ],
  },
  {
    v: 47, title: t("Fachadas nuevas"),
    items: [
      { emoji: '🏘️', text: t("Todas las casas del pueblo y de los vecinos son nuevas: escaparates, hiedra, toldos, carteles y tejados de tejas. Las que aún no habéis arreglado tienen tablones, telarañas y tejas caídas.") },
      { emoji: '🏡', text: t("Vuestra casita y todo lo que construís estrenan muros de entramado, cortinas, tejado, farol y cartel. El invernadero ya parece de cristal y el hongario tiene sombrero de seta.") },
      { emoji: '🕯️', text: t("De noche se encienden las ventanas, las buhardillas y los faroles de cada edificio.") },
    ],
  },
  {
    v: 48, title: t("Un valle más grande que el mapa"),
    items: [
      { emoji: '🍄', text: t("La primera misión ya se puede terminar en cualquier estación: el primer pedido pide cosas de vuestro huerto. Y las setas del bosque se recogen con un toque; vuelven a salir a las 3 horas.") },
      { emoji: '🏔️', text: t("Alrededor del mapa ya no hay vacío: acantilados con pinos, montañas nevadas y una cascada que alimenta el río.") },
      { emoji: '🌉', text: t("Puente de piedra con faroles, muelle, rocas en la orilla y una barca nueva que ya no hace agua.") },
      { emoji: '🌻', text: t("Cada cultivo tiene su propia planta y cambia al crecer: brote, planta joven, flor o fruto verde y, por fin, cosecha.") },
      { emoji: '🌇', text: t("Entrada nueva: la casita al atardecer. La cámara sobrevuela el valle y, al entrar, baja hasta tu personaje.") },
    ],
  },
  {
    v: 49, title: t("Hogar, dulce hogar"),
    items: [
      { emoji: '🏡', text: t("La casita por dentro, renovada: edredón de retales, chimenea de piedra encendida, mesa puesta para dos y un gato dormido en su cesta.") },
      { emoji: '🍳', text: t("Cocina nueva: muebles verdes, fogón rojo con campana de cobre, nevera menta e isla con taburetes.") },
    ],
  },
  {
    v: 50, title: t("Os habéis estirado"),
    items: [
      { emoji: '🧍', text: t("Personajes nuevos, más altos y con codos y rodillas: caminan, corren, se sientan y se abrazan de verdad. Vuestra ropa y peinado son los mismos.") },
      { emoji: '👕', text: t("Toda la ropa se ha vuelto a coser: sudadera con capucha, peto con hebillas, vestido con lazo y chaqueta con solapas.") },
      { emoji: '🏘️', text: t("Los vecinos también estrenan cuerpo, con sus delantales, bastones y cestas de siempre.") },
    ],
  },
  {
    v: 51, title: t("La carrera, de verdad"),
    items: [
      { emoji: '❤️', text: t("La carrera del burro tiene ahora 3 corazones: cada golpe quita uno y los del camino los devuelven. Sin corazones se acaba antes, pero lo recogido es tuyo.") },
      { emoji: '🏇', text: t("Quien corre eres tú, con tu ropa y tu peinado, por un camino con curvas, bosque y molinos al atardecer. La pista se complica: troncos, charcos y pasos estrechos.") },
      { emoji: '🚣', text: t("«Remar juntos» también estrena río, y en la barca vais los dos.") },
    ],
  },
  {
    v: 52, title: t("La Sierra"),
    items: [
      { emoji: '⛰️', text: t("Zona nueva con alturas de verdad: buscad el peñasco con túnel en el borde norte del valle, encima de la plaza. Está abierta desde el principio.") },
      { emoji: '🌉', text: t("El puente colgante está roto: arregladlo entre los dos y seguid subiendo hasta el mirador.") },
      { emoji: '🪢', text: t("En el refugio hay una cuerda y arriba del todo un farol: abren las escalas y la cueva, atajos para no dar toda la vuelta.") },
      { emoji: '🤍', text: t("Ocho flores de nieve escondidas por la montaña. Cada una da monedas y encontrar todas, un premio.") },
    ],
  },
  {
    v: 53, title: t("La Laguna Espejo"),
    items: [
      { emoji: '🏔️', text: t("La Sierra sigue: junto al camino del refugio hay un túnel. Con el farol del mirador se llega a una laguna escondida entre montañas.") },
      { emoji: '🎡', text: t("Abrid la compuerta y la laguna baja de verdad: aparece un camino de piedra hasta una islita.") },
      { emoji: '🪨', text: t("El hito de los dos: una piedra al día cada uno, de vuestro color, aunque no coincidáis. Al llegar a 10, 30 y 60 pasan cosas.") },
      { emoji: '♨️', text: t("Termas para descansar: un baño al día da energía.") },
      { emoji: '🛷', text: t("Arriba del todo hay un trineo. Arregladlo y bajad hasta el prado; si estáis los dos, cabéis juntos.") },
    ],
  },
  {
    v: 54, title: t("La Sierra se trabaja"),
    items: [
      { emoji: '🪓', text: t("En la Sierra ya se pueden talar los árboles y picar las piedras, como en el Valle. Queda el tocón y vuelven a crecer.") },
    ],
  },
  {
    v: 55, title: t("La Sierra, alta montaña"),
    items: [
      { emoji: '🏔️', text: t("La Sierra estrena aspecto: prado con brezo y florecillas, roca gris, abetos azulados y árboles dorados. Cambia con cada estación.") },
    ],
  },
  {
    v: 56, title: t("La Sierra tiene materiales propios"),
    items: [
      { emoji: '💜', text: t("Los pinos dorados y las piedras azuladas de la laguna dan alerce y pizarra, y las matas de la Sierra, brezo.") },
      { emoji: '🛠️', text: t("Con ellos se hacen tres muebles en 🛠️ Taller: una estufa que se enciende, un banco para los dos y una mesita con un té al día para cada uno.") },
    ],
  },
  {
    v: 57, title: t("El Valle es para cualquiera"),
    items: [
      { emoji: '🌟', text: t("Los corazones ahora son el Renombre del Valle. Conserváis nivel y ventajas, y sube con pedidos, obras, proyectos, capítulos y festivales.") },
      { emoji: '📖', text: t("La historia se puede terminar en solitario: si no hay nadie más conectado, alguien del valle te acompaña. Lo que ya estaba hecho sigue hecho.") },
      { emoji: '🫶', text: t("El menú Pareja pasa a llamarse Juntos: gestos, regalos escondidos, cámara y recuerdos. Las cartas antiguas siguen ahí para releerlas.") },
      { emoji: '🎯', text: t("Metas de la semana nuevas, y todas se pueden hacer a solas.") },
      { emoji: '💾', text: t("En ⚙️ puedes guardar una copia de la partida y abrirla como partida de prueba, sin arriesgar la de verdad.") },
    ],
  },
  {
    v: 58, title: t("La mesa de trabajo"),
    items: [
      { emoji: '🔨', text: t("Hay una mesa de trabajo junto a la casita. Tócala, pon los materiales en sus casillas y, si la forma es buena, aparece lo que vas a fabricar.") },
      { emoji: '📖', text: t("El libro coloca solo las recetas conocidas y da pistas de las que faltan. En las partidas de antes ya están todas.") },
      { emoji: '📜', text: t("Las Obras del Valle, las peticiones y los trabajos en marcha están ahora en la mesa. El Taller sale del menú.") },
      { emoji: '🎒', text: t("Lo pequeño, de 2×2 casillas, también se fabrica desde la mochila, estés donde estés.") },
    ],
  },
  {
    v: 59, title: t("Tierra viva y compost"),
    items: [
      { emoji: '🟫', text: t("La tierra está viva: repetir el mismo cultivo la cansa y crece más despacio. Alterna, siembra flores o déjala descansar y se recupera. Las plantas nunca mueren por esto.") },
      { emoji: '🍂', text: t("Al cosechar quedan restos. Con el compostador, que se fabrica en la mesa de trabajo, se convierten en compost. Tócalo para removerlo: acaba antes y da más.") },
      { emoji: '🌿', text: t("Esparce el compost desde 🌱 Plantar: en tierra rica todo crece más rápido y salen más ⭐ y más cosecha.") },
      { emoji: '👀', text: t("El color de la tierra dice cómo está, y al tocar una parcela vacía lo lees. La de vuestra partida empieza buena.") },
    ],
  },
  {
    v: 60, title: t("Cocina con calidad"),
    items: [
      { emoji: '⭐', text: t("La cosecha ⭐ mejora los platos: cada una les da una estrella más, hasta ⭐⭐⭐.") },
      { emoji: '⚡', text: t("Un plato con estrellas da más energía al comerlo: +{0} con ⭐⭐ y +{1} con ⭐⭐⭐.", [8, 15]) },
      { emoji: '👥', text: t("Las estrellas de cocinar a dúo se suman a las de la cosecha.") },
      { emoji: '🪙', text: t("Tú decides: en 🍽️ Comer › Cocinar puedes guardar la cosecha ⭐ para venderla más cara.") },
    ],
  },
  {
    v: 61, title: t("El pueblo cumple"),
    items: [
      { emoji: '📖', text: t("Remedios, Rosa, Íñigo, Celia y Tomás tienen historia propia: 25 capítulos nuevos. Charla con ellos y hazles un regalo al día; con ❗ hay algo que escuchar.") },
      { emoji: '🥖', text: t("La panadería de Rosa ya vende pan: un huevo y {0} 🪙 por {1} ⚡, una vez al día cada persona.", [15, 25]) },
      { emoji: '🏪', text: t("Tomás saca cada día una semilla un 30 % más barata, hasta 10.") },
      { emoji: '🍵', text: t("El Café del Puente compra el plato del día. Cuantas más ⭐, más paga: hasta el doble que en el Mercado.") },
      { emoji: '🔧', text: t("Cada tienda abre al terminar su obra. Si ya la tenías reparada, ya está abierta: toca el edificio.") },
    ],
  },
  {
    v: 62, title: t("Semillas y variedades"),
    items: [
      { emoji: '🫙', text: t("Guarda semilla: en 🌱 Plantar elige 🫙 Semillas y toca una planta madura que hayas regado mientras crecía. Da {0} semillas en lugar de cosecha.", [2]) },
      { emoji: '🌼', text: t("Cruza dos cultivos vecinos y maduros: si se entienden, sale una variedad nueva. Hay cuatro por descubrir.") },
      { emoji: '✏️', text: t("La primera vez que sale una variedad puedes ponerle nombre.") },
      { emoji: '📔', text: t("El cuaderno, en la misma barra, guarda las que has descubierto y da pistas de las demás.") },
      { emoji: '🎒', text: t("Las variedades cuentan como su cultivo de siempre en pedidos y recetas.") },
    ],
  },
  {
    v: 63, title: t("Rincones secretos"),
    items: [
      { emoji: '🤫', text: t("El valle guarda rincones que no salen en ningún mapa. Se encuentran paseando, y en cada uno hay algo que hacer: tócalo.") },
      { emoji: '☀️', text: t("Los que ya conozcáis salen en el mapa, y en ☀️ Hoy cuando tienen algo pendiente. Casi todos, una vez al día; alguno, una vez por semana.") },
      { emoji: '🧂', text: t("Un ingrediente nuevo: la sal. Con una pizca al cocinar, el plato da +{0} ⚡ más. No cambia sus ⭐.", [4]) },
      { emoji: '✉️', text: t("Puede que alguien os confíe una carta. Las señas no dicen el nombre: hay que pensar para quién es.") },
      { emoji: '🚶', text: t("Todo se puede hacer a solas.") },
    ],
  },
  {
    v: 64, title: t("Dormir en un momento"),
    items: [
      { emoji: '😴', text: t("Dormir ya no hace esperar: la energía se llena en unos segundos y te levantas sin tocar nada.") },
      { emoji: '🌙', text: t("El día solo termina si te acuestas a partir de las 18:00. Antes es una siesta y el día sigue.") },
    ],
  },
  {
    v: 65, title: t("La olla y la fragua"),
    items: [
      { emoji: '🍲', text: t("Junto a la Cocina hay una olla: remueve, suelta a tiempo y toca cuando el vapor se dore. Si sale bien, el plato gana una estrella.") },
      { emoji: '⚒️', text: t("La fragua se usa: fuelle y cuatro golpes, y la pieza termina entre un 25 y un 50 % antes. Tócala cuando tengas algo de Herrería en marcha.") },
      { emoji: '🧠', text: t("El gesto es opcional y fallar no cuesta nada. Tras tres buenos te lo sabes de memoria: un toque y listo.") },
      { emoji: '🏞️', text: t("Al sur y al este del Valle ya no se ve el corte del terreno: hay prados, un río y colinas a lo lejos.") },
    ],
  },
  {
    v: 66, title: t("Rincones del Bosque Hondo y del Pico"),
    items: [
      { emoji: '🌲', text: t("Diez rincones secretos más: cuatro en el Bosque Hondo y seis en el Pico Nevado. Tampoco salen en ningún mapa.") },
      { emoji: '🔷', text: t("Un material nuevo: el mineral azul. En la fragua, uno deja una pieza lista en el acto.") },
      { emoji: '🌾', text: t("Hay quien guarda semillas de otras estaciones, y quien sabe cuándo habrá niebla. Se encuentran paseando.") },
      { emoji: '❄️', text: t("La nieve del Pico ya parece nieve todo el año, y entre los árboles siempre queda paso hasta el Corro de setas y la Cima.") },
      { emoji: '🚶', text: t("Todo se puede hacer a solas.") },
    ],
  },
  {
    v: 67, title: t("Pistas cuando hacen falta"),
    items: [
      { emoji: '💡', text: t("💡 junto al objetivo: tócalo y te dice de una a tres cosas que puedes hacer ya, con un botón que te lleva o abre lo que toca.") },
      { emoji: '📖', text: t("Cada paso del Diario explica dónde es, cómo se hace y qué materiales faltan.") },
      { emoji: '🫧', text: t("Si pasa un rato sin avanzar, puede salir una pista pequeña. Se quita con un toque.") },
      { emoji: '⚙️', text: t("Puedes dejarlas solo para cuando las pidas en ⚙️ Ajustes → Pistas.") },
    ],
  },
  {
    v: 68, title: t("Aprender con las manos"),
    items: [
      { emoji: '🎓', text: t("La primera vez en la mesa de trabajo, Íñigo te enseña a hacer un taburete y a ponerlo en el jardín. En la olla enseña Rosa.") },
      { emoji: '🔁', text: t("Si ya sabías, no sale nada solo. Para repasar, toca 🎓 en la mesa o en la olla, o ve a ⚙️ Ajustes → Lecciones.") },
      { emoji: '📌', text: t("Toca 📌 en una receta, un plato o un edificio: verás en pantalla lo que falta, de dónde sale y un botón que te lleva.") },
      { emoji: '📖', text: t("El libro de la mesa empieza por lo que puedes hacer con lo que llevas, y el Taller dice qué cuesta cada estación.") },
      { emoji: '🍲', text: t("Si el gesto de la olla o de la fragua no sale bien, se te dice qué hacer y puedes repetir sin gastar nada.") },
    ],
  },
  {
    v: 69, title: t("El pueblo echa una mano"),
    items: [
      { emoji: '📮', text: t("Remedios ha puesto una mesa junto al Ayuntamiento: al terminar el capítulo 5, cada estación trae seis encargos que se cuentan solos mientras juegas.") },
      { emoji: '🔮', text: t("Con cuatro sellos te llevas una bola de la estación y 80 🪙. Con seis, un pendón en la plaza, 120 🪙 y una carta que llevaba años mal archivada.") },
      { emoji: '🍎', text: t("Escuela: cambia tres cosechas ⭐ distintas por 6 de compost, una vez por semana. Lo que lleves crece en los bancales.") },
      { emoji: '🌾', text: t("Molino: con restos o cosecha comen todos tus animales de una vez, cada día.") },
      { emoji: '🕰️', text: t("Torre del reloj: con alerce, pizarra o cristales, las cinco fabricaciones siguientes tardan la mitad. Una vez por semana.") },
      { emoji: '✋', text: t("Cada sitio tiene su gesto, que da un poco más. También puedes ir sin gesto, y a la cuarta ya te sale de memoria.") },
    ],
  },
  {
    v: 70, title: t("Cinco oficios, paso a paso"),
    items: [
      { emoji: '🔥', text: t("Fragua: Íñigo te acompaña con el fuelle y los cuatro golpes. El primero espera lo que haga falta.") },
      { emoji: '🌱', text: t("Tierra: la primera vez que cojas una cosecha de una parcela cansada, Celia te enseña a curarla.") },
      { emoji: '🫙', text: t("Semillas: guarda tu primera semilla con Celia y te dirá qué planta vecina le va bien.") },
      { emoji: '🎣', text: t("Pesca: con Pablo, el primer pez no se escapa.") },
      { emoji: '🔨', text: t("Construir: la primera vez, la silueta sale ya colocada, con un botón «Construir aquí».") },
      { emoji: '🎓', text: t("Si ya sabías hacerlo, no sale nada. Para repasar, 🎓 en cada sitio o en ⚙️ Ajustes.") },
      { emoji: '🪝', text: t("Arreglado: Pablo recoge el hilo al irse. Ya no pesca mientras duerme.") },
    ],
  },
  {
    v: 71, title: t("Un pueblo con más sitio"),
    items: [
      { emoji: '🏘️', text: t("Los edificios del pueblo y las casas de Marta, Pablo y Luna están más separados, con caminos hasta cada puerta.") },
      { emoji: '🛝', text: t("El parque infantil está ahora detrás de la escuela, y el cobertizo, pegado al molino.") },
      { emoji: '🌱', text: t("¿Ya había algo construido o plantado en el sitio nuevo de un edificio? Entonces ese edificio se queda donde estaba.") },
      { emoji: '🔨', text: t("Ya no se puede construir, decorar ni arar encima de un edificio del pueblo. Lo que ya estaba se respeta.") },
      { emoji: '✋', text: t("Los carteles de «Cerrado» solo salen de cerca.") },
    ],
  },
  {
    v: 72, title: t("Un menú de madera"),
    items: [
      { emoji: '🪵', text: t("Seis botones fijos abajo: Mano, Plantar, Construir, Mochila, Diario y Valle.") },
      { emoji: '📖', text: t("En el Diario están la historia, los pedidos, las metas y los recuerdos. En el Valle, el mapa, el mercado, la pesca y los eventos.") },
      { emoji: '🙂', text: t("Los gestos, la cámara y los regalos están juntos en la medalla de la carita.") },
      { emoji: '🔴', text: t("Un sello rojo avisa si hay una carta sin leer, una meta por recoger o un capítulo terminado.") },
      { emoji: '⚡', text: t("Toca la barra de energía para dormir y la del pan para comer. El sonido está en Ajustes.") },
    ],
  },
];
export const NEWS_VERSION = NEWS[NEWS.length - 1].v;

const KEY = 'nc_news', TABS = 'nc_newtabs';
export const newsSeen = () => { try { return +localStorage.getItem(KEY) || 0; } catch { return 0; } };
export const markNewsSeen = () => { try { localStorage.setItem(KEY, String(NEWS_VERSION)); } catch { /* noop */ } };

/** Botones de la barra marcados con 🆕 hasta que se abren por primera vez. */
const NEW_TABS = []; // ids de menú recién añadidos al juego; lo que abre la historia se marca aparte (ui/Menu.jsx, useNewMark)
const seenTabs = () => { try { return JSON.parse(localStorage.getItem(TABS) || '[]'); } catch { return []; } };
/** ¿Se abrió ya esta función (botón/entrada de menú)? Para el 🆕 de las funciones que se van desbloqueando. */
export const tabSeen = (id) => seenTabs().includes(id);
export const isNewTab = (id) => NEW_TABS.includes(id) && !seenTabs().includes(id);
export const markTab = (id) => { try { const a = seenTabs(); if (!a.includes(id)) localStorage.setItem(TABS, JSON.stringify([...a, id])); } catch { /* noop */ } };
