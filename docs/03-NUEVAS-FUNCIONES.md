# Nuevas funciones: vida diaria, familia, granero y hongos

## Necesidades (por persona)
- **⚡ Energía:** baja 1 punto cada 3 min despierta (el doble si tienes hambre) y cada tarea cuesta un poco. Durmiendo sube 1 cada 3 s. Con < 12 caminas más lento.
- **🍽️ Saciedad:** baja 1 punto cada 2 min. Con < 15 la energía se gasta el doble de rápido. Nada es punitivo: no hay muerte ni pérdida de progreso.
- Ambas se **derivan de marcas de tiempo** (`players.{uid}.energy/energyAt/full/fullAt/sleepSince`): funcionan aunque la persona esté desconectada.

## Dormir 😴
Clic en una cama (la de la casita, las del Dormitorio o las que coloquéis) o botón *Dormir*. El personaje se tumba, la pareja lo ve dormir (animación sincronizada) y aparece una pantalla nocturna con *Despertar*. Si **las dos dormís a la vez durante 60 s**: +8 💗 (1 vez al día).

## Comer y cocinar 🍽️
- Los cultivos, huevos, leche y hongos se pueden comer crudos.
- La **Cocina** permite 7 recetas (ensalada, sopa, tortilla, mermelada, guiso de setas, tarta de calabaza, queso). Los platos saben un 20 % mejor sentado a una mesa o dentro de casa.
- **Comer juntos** (a menos de 4 casillas y en menos de 90 s): +5 💗 (cada 20 min).

## Familia 👶
Requisitos: Dormitorio + Cuna (decoración) + 150 💗 acumulados + 40 💗 disponibles + máximo 3 peques. **Una persona propone y la otra acepta.** Embarazo de 8 h reales (visible con cuenta atrás). El bebé nace como documento `children/{id}` con rasgos mezclados de ambos; se le pone nombre en *Familia*. Crece por edad real: Bebé (< 1 día, duerme en la cuna) → Gateando (< 3 d) → Peque (< 10 d) → Joven. Se le alimenta (leche o comida) y se juega con él: +2 💗 por cuidado (máx. 12/día).

## Animales y Granero 🛖
- Gallinas, perros y gatos como antes; nuevos: **🐑 oveja** (lana) y **🐄 vaca** (leche), que requieren **Granero**.
- Capacidad: 4 animales + 6 por Granero.
- **Alimentación automática:** el granero da de comer a los animales hambrientos con la comida de la mochila (la ejecuta solo una de las dos personas, para evitar duplicados).

## Invernadero y hongos 🍄
- **Invernadero**: cultivos ×1.5, sin penalización de estación (ya existía).
- **Hongos** (champiñón, shiitake, seta rosa): se plantan en el **suelo del bosque** o dentro del **Cobertizo de hongos** (×1.6). No crecen en tierra labrada.

## Guía de prueba con tu pareja
1. Una persona crea la casita y envía el código; la otra se une. Abrid ⚙️ **Ayuda** → *Probar ahora*: debe salir ✅ en Firestore y Realtime Database.
2. Comprobad que os veis moverse (⚙️ muestra «Pareja en línea»). Si no, copiad el informe y enviadlo.
3. Uno construye o planta algo; el otro lo debe ver aparecer.
4. Dejaos una carta en el 📬 buzón (la bandera del buzón del mapa sube cuando hay correo).
5. Salid y volved a entrar al día siguiente: aparece **«Mientras no estabas…»**.

## Tutorial, metas y avisos
- **Tutorial** de 6 pasos (se completa solo al hacer cada cosa; el botón de la barra parpadea).
- **Metas semanales:** 3 por semana (cambian cada lunes), progreso compartido, recompensa en 💗.
- **Mientras no estabas:** se basa en `activity/*` y `players.{uid}.lastSeenAt`.
- **Buzón:** `mailbox/{id}`; leer una carta da +2 💗 (máx. 10/día).
- **Avisos:** Notification API con la pestaña en segundo plano (carta nueva, pareja en línea, propuesta). Con la app cerrada harían falta FCM + Cloud Functions (plan Blaze).

## Idiomas (español / inglés)
- Al abrir el juego se **detecta el idioma del dispositivo** (`navigator.languages`): si es español se usa español, si es inglés se usa inglés, y en cualquier otro caso inglés. La elección manual (botones **ES | EN** en la pantalla de inicio y en ⚙️ Ayuda) se recuerda y recarga la página.
- Todos los textos pasan por `t('texto en español', [valores])` (`src/i18n/index.js`). La clave es el texto en español y las traducciones están en `src/i18n/en.js` (volcado automático) y `src/i18n/en-extra.js` (frases añadidas a mano). Los `{0}`, `{1}`… son huecos para valores.
- Para añadir un idioma nuevo: crear su diccionario, añadirlo a `LANGS` y a `t()`. Para detectar textos sin traducir en inglés, abre la consola y mira `window.__i18nMissing`.
- Los recuerdos, cartas y nombres que escribe cada persona se guardan tal cual en el idioma en que se escribieron.

## Chat 💬
- Ventana flotante (botón **💬 Chat**) que no tapa el juego. Mensajes en `couples/{cid}/chat/{id}` (`from`, `text`, `at`); solo se descargan los **últimos 150** (`orderBy('at') + limitToLast`).
- Atajos con emojis (❤️ 😘 🤗…), día/hora, **«visto ✓✓»** (`players.{uid}.chatSeen`) y contador en el botón y en la pestaña.
- Cada mensaje aparece como **globo sobre la cabeza** del personaje durante 7 s (un emoji solo se ve grande).
- Aviso + sonido + notificación del navegador cuando llega un mensaje con el chat cerrado o la pestaña oculta.
- Las reglas de Firestore ya cubren la subcolección (`/{collection}/{docId}`): no hace falta republicarlas.

## Vestidor 👗
- Botón **👗 Vestidor** (o tocar el **armario** dentro de la casita/dormitorio). Pestañas: Cuerpo (piel 8, ojos 4, boca 3, mejillas/pecas), Pelo (10 peinados · 14 colores), Ropa (camiseta, vestido, sudadera, peto, chaqueta · pantalón, falda, shorts · colores · zapatos), Extras (10 gorros/orejas/coronas, 4 gafas, 5 de cuello, 4 de espalda: mochila, alas, capa) y **Conjuntos** (hasta 4 looks guardados). Botón 🎲 *Sorpréndeme*.
- Los avatares antiguos (campo `acc`) se convierten solos (`normAvatar`).

## Pesca 🎣 y bote ⛵
- **Pescar:** botón 🎣 → *Empezar a pescar* (o simplemente pulsa el agua). Se lanza la caña, aparece ❗ al picar y hay **2,4 s** para tirar (clic, Espacio o botón «¡Tira!»). Si te mueves o llegas tarde, se escapa.
- 8 especies (pececillo, gamba, carpa, trucha, siluro, cangrejo, pez dorado, koi). Más probabilidad según **hora, estación y lluvia**; el amanecer y la lluvia aceleran las picadas. También salen botas viejas (tela) y, con suerte, cristales.
- Recompensas: corazones (máx. 8/día), **+3 💗 por especie nueva**, bonus por raros; meta semanal «Pescad 6 peces»; diario de pesca con récord de tamaño (`fishLog`, `fishBest` en la raíz de la casita).
- Los peces se comen crudos o se cocinan: sopa de pescado, trucha asada, sushi y arroz con cangrejo.
- **Bote:** 25 🪵 + 6 🧶, amarrado junto al puente (`couple.boat`). Clic en el bote para subir; navega solo por el **río** (también bajo el puente); *Bajar del bote* (⚓ / tecla F) en la orilla. Si tu pareja ya navega, te subes de **pasajera/o** y vais juntos. Se puede pescar desde el bote. La posición se guarda en la nube.

## Encargos, mercado y habilidades 🪙
- **Monedas** (`couple.coins`, junto a los 💗). Se ganan vendiendo y entregando pedidos.
- **📋 Tablón de pedidos** (botón o el tablón del mapa junto al camino): 4 pedidos al día (vecinos Marta, Pablo, Luna + un **visitante** con premio mayor y, a veces, una **prenda exclusiva** para el Vestidor). Se generan de forma determinista por `seed + día UTC` (`dailyOrders`), así que son idénticos para los dos. Se entregan con la mochila compartida y quedan marcados en `orders.{día}.{slot}`.
- **🏪 Mercado:** *Vender* (cosecha, peces, huevos, leche, platos; cada día un producto «de moda» paga ×1,5), *Tienda* (semillas raras: girasol, lavanda, melón; ropa del Vestidor) y *Mejoras*.
- **Habilidades** (pesca, cultivo, cocina; `skills.*` en XP, nivel máx. 10) y **herramientas** (caña, regadera, sartén; 2 niveles con monedas, `upgrades.*`): menos espera y más tiempo al pescar, cosecha doble, platos que alimentan más y doble ración.
- Desbloqueos en `unlocks.*` (`crop_melon`, `hat_7`…). Lo que ya lleva puesto cada persona se respeta aunque ahora sea de pago.
- Metas semanales nuevas: «Completad 4 pedidos» y «Vended 30 productos».

## Avisos de novedades 🆕
- Al entrar tras una actualización aparece un **modal de novedades** (una vez por persona; se recuerda en el navegador). Se puede reabrir en ⚙️ Ayuda → *Novedades*. Los botones nuevos de la barra llevan una etiqueta 🆕 hasta que se abren.
- Para anunciar algo en el futuro: añadir una entrada a `NEWS` en `src/ui/news.js` (con `v` mayor) y, si es un botón nuevo, su id a `NEW_TABS`.

## Eventos 🎪
Todo se deriva de `seed + día UTC` (`eventsFor` en `logic.js`), así que los dos ven lo mismo sin escribir nada en la nube hasta que alguien participa. Estado en `couple.events.{día}`.
- **Festival** cada sábado (UTC); el tema depende de la estación (flores, estrellas, cosecha, nieve). Puesto con banderines en la plaza. Minijuego de 25 s (3 intentos por persona y día); cuenta el **mejor resultado de cada uno y se suman** (40 / 80 / 120 pts → monedas, corazones y, al final, una **prenda exclusiva de festival**).
- **Visitante sorpresa** (≈50 % de los días sin festival): aparece en la plaza de 7:00 a 21:00 con un regalo (monedas, materiales o semillas raras), uno por día para la pareja.
- **Lluvia de estrellas** (≈30 % de las noches, 21:00–5:00): estrellas fugaces en el cielo y botón «Pedir un deseo» (+3 💗); si los dos piden en menos de 10 min, +10 💗 extra.
- Botón **🎪 Eventos**: evento de hoy, premios y calendario de la semana; chip amarillo en pantalla y aviso al entrar el primer día.

## Editor de decoración ✏️
En 🛋️ *Decorar* (sin elegir objeto nuevo): **toca un objeto para seleccionarlo** (anillo amarillo) y usa los botones: **↺ ↻ Rotar** (en el sitio, comprobando que cabe), **🎨 Color**, **✋ Mover** (toca el sitio nuevo) y **🗑️ Eliminar** (50 % de reembolso). También se puede **arrastrar** directamente. Atajos: R / Mayús+R, C, X o Supr. Funciona igual con toques en el móvil.

## Ampliaciones de terreno 🗺️
- El mapa pasa de 50×50 a **80×80** (`MAP`). El terreno inicial no cambia (se genera igual que antes); lo demás es niebla hasta comprarlo. Tres ampliaciones (`ZONES` en `constants.js`): **Pradera del Este** (600 🪙 + 30 madera; estanque), **Valle del Sur** (800 🪙 + 30 piedra; lago grande) y **Colinas del Sureste** (1500 🪙 + 8 cristales; exige Este o Sur).
- Se entra por dos **puertas con camino** (este, junto al puente; sur, bajo la casita), marcadas con un cartel 🗺️. Estado en `couple.zones.{id}`; el mundo se regenera de forma determinista (`generateWorld(seed, zones)`), así que las dos personas ven lo mismo.
- **Arar tierra** (`soil/{x_z}`): en 🌱 Plantar elige ⛏️ *Arar* para convertir hierba o pradera en huerto en cualquier parte (↩️ *Quitar* lo deshace). Se dibuja encima del terreno sin reconstruirlo.
- Nuevo botón **🗺️ Terreno** con el mapa de zonas y la compra.

## Citas 💞 y regalos escondidos 🎁
- **Citas** (botón 💞): picnic, noche de estrellas, paseo en bote, pesca a dúo y cena romántica. Una persona invita y la otra acepta (`couple.date`). La cita se cumple **estando juntos haciendo algo**; el contador sube mientras se cumple la condición y lo lleva la persona que invitó. Al completarla: +12 💗, +60 🪙 y un **recuerdo automático** en la sala (`kind: 'date'`). Máx. 3 al día.
- **Regalos escondidos** (`gifts/{id}`): escondes monedas u objetos donde estás, con una nota y una pista. Tu pareja ve un chip **«frío / caliente»**, destellos al acercarse y lo encuentra al pasar por encima (+6 💗); tú recibes un aviso cuando lo encuentra. Máx. 3 sin encontrar a la vez; se pueden recoger de nuevo.
- Metas semanales nuevas: «Tened 2 citas» y «Encontrad 2 regalos escondidos».

## Exploración 🧭
- **El río sigue hacia el sur** al comprar el *Valle del Sur* y se abre en una **bahía con islas** (`BAY`, `ISLAND` en `worldGen.js`). Se llega en bote; en la isla mayor hay un **cofre del tesoro semanal** (monedas + pieza rara, `couple.chestWeek`).
- **Excavación diaria:** 7 destellos ✨ en la arena (`digSpots`, deterministas por semilla + día UTC). Salen conchas, fósiles, monedas y piezas raras (`digs.{día}.{n}`).
- **Álbum** (`found.{id}`, `albumClaimed`): conchas (8), fósiles (6), minerales (6) y peces (8). Cada pieza nueva da +2 💗 y completar una página da un premio. Los coleccionables entran en la mochila y se pueden vender.
- **La mina** (Colinas del Sureste): cuadrícula de rocas, 12 golpes, 5 pisos con escaleras ⬇️ y minerales mejores abajo; cuesta 10 de energía.

## Pueblo 🏘️
- Tres **casas de vecinos** al otro lado del puente (Marta, Pablo, Luna) con sus vecinos en la puerta. Botón **🧭 Explorar → Vecinos**.
- **Amistad** (`friends.{id}.pts`): charla diaria (+2), regalo diario (+6 si le gusta, +2 si no). Cada nivel (6/18/36/60 pts) desbloquea un **capítulo de su historia** con recompensa; el 3.º da una prenda exclusiva para el Vestidor.
- **Mascotas con carácter:** cada una tiene un rasgo (curiosa, perezosa, juguetona, glotona, valiente) y un **vínculo** (`bond`) que sube al acariciar, alimentar y **jugar** (cada 4 h). Desde el nivel 2 pueden **ayudar una vez al día** (rastrear, pescar, recoger flores…) y los domingos hay **concurso** contra rivales deterministas.

## Territorio principal ampliado y pueblo con vida
- La **Pradera del Este** y el **Valle del Sur** (con la bahía y la isla del tesoro) pasan a ser **territorio principal gratuito** (`free: true` en `ZONES`): 5 500 casillas en lugar de 2 500. Los árboles del borde se despejan para que el terreno sea continuo. Solo las **Colinas del Sureste** (mina) siguen en venta, ahora por 900 🪙. Los mundos guardados no cambian: lo ya construido sigue donde estaba.
- **Pueblo** (`scene/Village.jsx`): plaza empedrada con fuente, calles, farolas (iluminan de noche, igual que las ventanas), mercadillo, banco, huerto vallado de Marta con tendedero, muelle de Pablo con su caña en el río y secadero de pescado, caballete de Luna con un gato en el porche, arco de entrada y árboles. Los vecinos **trabajan** (Marta riega, Pablo pesca, Luna pinta) y **se juntan en la plaza** de 12 a 14 h y de 18 a 21 h; fuera de su horario están en casa.

## Crafteo 🛠️
- **Taller** (menú 🏡 Casita → 🛠️ Taller, o tocando una estación colocada): **mesa de trabajo** siempre disponible y **4 estaciones** que se colocan con 🛋️ Decorar con recursos: Banco de carpintero, Telar, Fragua y Horno de cristal. 35 recetas en `RECIPES` (`constants.js`).
- **Materiales intermedios** (`CRAFT_ITEMS`): tablón, ladrillo, hilo, cuerda, pintura, tela fina, lingote y vidrio; se pueden vender. Con ellos se fabrican **19 objetos de decoración** (se dibujan con la lista `parts` de su definición, así que añadir uno nuevo es solo datos), **prendas para el Vestidor** y **mejoras** (bote +25 % de velocidad, pico +4 golpes en la mina, anzuelo con más peces raros).
- **Trabajos con tiempo real** (`crafts/{id}`, hasta 4 a la vez para la pareja). La otra persona puede **ayudar** una vez por trabajo (−30 % del tiempo restante, +1 💗) y también **pedir** un objeto (`state: 'request'`, además llega un mensaje al chat). La **Artesanía** (`skills.craft`) acorta los tiempos y abre recetas con nivel; otras se abren con amistad con un vecino o con una página del álbum.
- Los objetos fabricados se guardan en la mochila (`d_*`) y se colocan con Decorar; al quitarlos vuelven enteros a la mochila.

## Pulido estético de objetos
- **Sombreado horneado** en todas las cajas redondeadas (`scene/rb.js`): más claro arriba y más oscuro abajo, como una oclusión ambiental falsa que da volumen a muebles, edificios y props sin coste de rendimiento.
- **Sombras de contacto** suaves bajo los objetos decorativos, los props y el pueblo (`scene/shadow.jsx`), para que se asienten en el suelo.
- **Objetos fabricados y estaciones rehechos** (`game/craftParts.js`): cada uno con muchas más piezas y detalle (libros variados, mantel a cuadros, cuerdas, remaches, flecos…), **cristal translúcido** de verdad (vitrina, terrario, acuario) y **animaciones**: cortinas y estandarte que ondean, peces que nadan, cristales que brillan, veleta que gira, brasas que parpadean. `PartsModel` admite formas caja, cilindro, elipsoide, cono, toro, octaedro y cristal, colores derivados del color elegido y giros por pieza.
- **Huerto con surcos** (también la tierra arada), **puente de tablas** individuales con vigas, remates y bolas en los postes, y **plantas, cultivos y hojas** que se balancean suavemente.
- **Sala de pruebas** para revisar un objeto aislado con la luz del juego: abre `/?showroom&obj=d_hammock` y, desde la consola, `__show('sofa', variante, giro)`.

## Mundo por descubrir (niebla, pueblo grande y rincones)
- **Niebla de exploración**: el mapa 80×80 está cubierto de nubes que se despejan al caminar (celdas de 4×4, compartido por la pareja en `couple.explored`).
- **15 rincones secretos (POIs)** y 10 edificios/plazas del pueblo grande (este, `TOWN`) con premios al acercarse (`couple.discovered`). Definidos en `constants.js` (`POIS`, `TOWN_BUILDINGS`, `TOWN_LANDMARKS`); modelos en `worldParts.js`.
- **Mapa del mundo** (botón 🧭): minimapa con niebla, descubrimientos y puntos de ambos; hitos de explorador (6/12/20 lugares).

## Calidad y mantenimiento
- **Tests** (`npm test`, Vitest en `tests/`): mundo determinista, pedidos/eventos/misiones diarias, economía, niebla y contenido. Detectaron un fallo real: el cofre semanal se renovaba en domingo en vez de lunes (`weekIdx`).
- **Lint** (`npm run lint`): detecta identificadores sin definir (imports que faltan al mover código).
- **`game/actions/`** ya no es un fichero de 1.500 líneas: está dividido por dominio (`core`, `base`, `vitals`, `family`, `mailbox`, `chat`, `fishing`, `economy`, `events`, `land`, `dates`, `gifts`, `explore`, `neighbors`, `craft`). Se sigue importando desde `game/actions`.
- Datos de exploración en `game/exploreData.js` (reexportado por `constants.js`).
- **CI** de GitHub (`.github/workflows/ci.yml`): lint + tests + build en cada push.

## Chat a mano, menús claros y más detalle visual
- **Chat siempre visible:** botón flotante 💬 abajo a la derecha (`ui/ChatFab.jsx`) con contador, punto de conexión de la pareja, vista previa del último mensaje sin leer y atajo **Enter**. Ya no está dentro de un menú.
- **Menús:** la barra separa herramientas (Mano, Plantar, Construir, Decorar) de menús (Hogar, Pareja, Mundo, Comercio). Cada menú es una lista con una descripción por opción. Ajustes y novedades pasaron al ⚙️ (abajo a la izquierda).
- **Detalle del mapa sin coste de rendimiento:** textura de grano repetida sobre el terreno (una sola muestra de textura), florecillas silvestres y segunda copa en árboles redondos (instancias), surcos continuos en el huerto y travesaños laterales en la valla.

## Pedidos 2.0
- **De temporada:** `dailyOrders(seed, day, season)` (season opcional): los cultivos pedidos se pueden sembrar en la estación actual (en invierno: lechuga y champiñón). Sin `season` se comporta como antes.
- **Pedido grande semanal** (📦 arriba en el Tablón): ~3 ingredientes (2 cultivos de temporada ×6–10 + 1 de huevo/pescado/flor ×4–7). Se entrega entre los dos con botones «Aportar»; al completarse paga monedas (valor×1,8) + 12 💗. Progreso en `couple.orders.w<weekIdx>` (`{<uid>:{item:n}, need, claimed}`).
- **Bonus diario:** completar los 4 pedidos del día da +50 🪙 +5 💗 (`couple.orders.<día>.bonus`); barra n/4 en el Tablón.
- **Pistas** junto a lo que falta («🌱 Sembrar…», «🎣 Pescar…», «🍳 Cocinar…»).
## El Taller entra en el bucle del jugador
- **Hoy → 🛠️ Taller:** tarjeta que sugiere una receta fabricable con lo que hay en la mochila (`game/today.js`, `craftSuggestion`). Si no hay ninguna, indica la más cercana y el material que falta, o «Nada que fabricar hoy». El botón abre el Taller.
- **Tutorial:** paso final opcional «Fabrica algo» (resalta 🛠️ Taller del menú Hogar). Se da por hecho al empezar o completar una fabricación propia.
- **Taller:** arriba una línea «¿Para qué sirve?»; las recetas que se pueden fabricar ahora van primero y el resto, en «Más recetas» (colapsado si hay más de 6). Solo cambia el orden y la presentación.

## Taller sencillo
- El 🛠️ Taller abre con **10 recetas básicas** (`SIMPLE_RECIPES` en `constants.js`, ids `s_*`): taburete, cerca, estantería, alfombra, peluche, lámpara de cristal, terrario y 3 prendas (orejas de gato, orejas de conejo, gafas de corazón). Solo usan madera, piedra, tela, flores y cristales; se hacen en la mesa de trabajo (sin colocar estaciones), sin nivel de Artesanía y en 20-60 s.
- Un solo botón grande «Fabricar». Al terminar, el objeto llega **solo a la mochila** (`autoCollectCrafts`, cada segundo, solo los trabajos propios).
- Estaciones, materiales intermedios, Artesanía y ayuda de la pareja siguen en «Mostrar recetas avanzadas» (apagado por defecto, se recuerda en `nc_craft_adv`). Los trabajos en curso y los objetos ya fabricados no cambian.
- Hoy → Taller y el último paso del tutorial sugieren recetas sencillas.

## La historia, contada (v18)
- Escenas narradas a pantalla completa: prólogo, introducción de cada capítulo, reacción al cumplir cada paso y cierre con recompensa. Toca para avanzar; «Saltar» salta al final.
- Guía siempre visible arriba (qué toca hacer, flecha y distancia); el vecino objetivo lleva 📍. Al hablar con él te pide lo que necesita y se le entrega ahí mismo.
- El Diario del Valle permite revivir cualquier escena.

## Un mundo más vivo y dibujado (v22)
- **Contorno global** (postproceso por profundidad, ver `docs/visual.md`): línea fina marrón cálida en las siluetas de todo el mundo y realce de nitidez ligero; ya no hay efecto «maqueta» (TiltShift).
- **Calidad gráfica** (⚙️ Ayuda → «Calidad gráfica»: Normal / Alta, se guarda en `nc_fx`). Escritorio = Alta (bloom, color, contorno). Tablet = Normal (contorno solo en personajes) hasta que se active Alta, que usa una versión barata de un solo pase.
- Mariposas, libélulas y pajarillos junto a la casa; hierba y flores extra; humo de chimenea más vivo; «pop» al sembrar, regar y cosechar.

## Funciones poco a poco (v23)
- Descubrimiento progresivo: las parejas **nuevas** empiezan con Mano, Plantar, Pedidos, Mochila, Diario y Ajustes; el resto se desbloquea por capítulos de la historia con un aviso 🆕 «Desbloqueado». Las parejas anteriores al 22/11/2026 conservan todo. Ajustes → «Pantalla limpia» → «Mostrar todas las funciones» (por dispositivo). Tabla en `src/game/unlocks.js`.

## Instálalo como app (v24)
- En iPad (Safari, fuera del modo app) el juego muestra una vez la tarjeta «Para Bri 💗» con los pasos de Compartir → «Añadir a pantalla de inicio». «Entendido» la pospone 14 días; «No volver a mostrar» la silencia. También en Ajustes → «Cómo instalarlo». Lógica en `src/game/install.js`; `?ipad` en la URL la fuerza (pruebas).

## Mover edificios y guía compacta (v26)
- **Cambiar un edificio de sitio:** 🔨 Construir → «Cambiar un edificio de sitio» → elegir el edificio → tocar el lugar nuevo (verde = válido). Gratis; la casa y los edificios fijos no se mueven. Acción `moveBuilding` (`game/actions/base.js`); `validateBuilding(..., ignoreId)` ignora el propio edificio. Test: `tests/buildings-move.test.js`, e2e `npm run buildmove`.
- **Guía de misión en pantallas estrechas (≤900 px):** compacta, a la izquierda bajo el estado de la pareja, 2 líneas, para no tapar recursos ni vitales.

## Mejora gráfica: «El valle, más bonito» (Novedades v27)
Hierba animada que se aparta al pasar, suelo con matices y sombras de nubes; árboles de tres tipos, matorral en la linde y flores con pétalos; río con corriente y reflejos; gradación de luz por hora y clima (también en iPad «Normal»); cámara que se adelanta al caminar y se acerca en las acciones; sombrero de paja modelado con Sculta. Detalle técnico en `docs/visual.md`.

## Fin del día con resumen (Novedades v28)
Al dormir desde las 18:00 (a los 2 s en la cama; v64) o, si no se duerme, al llegar la medianoche del juego (el día dura 24 min reales), sale «🌙 Fin del día N»: estrellas (0–3), corazones y monedas ganados, contadores del día (cosechas, peces, recursos, crafteo, pedidos…), reparto «Tú / Pareja» y hasta 6 momentos destacados del registro `activity`.
- Sin datos nuevos en la partida: `game/daySummary.js` compara `stats.<semana>`, `coins` y `heartsTotal` con una foto del inicio del día guardada en localStorage (`nc_daysum_<pareja>_<uid>`). Al volver otro día no sale (para eso está «mientras no estabais»).
- UI: `ui/DaySummaryModal.jsx` (montado en `HUD.jsx`); espera a que no haya panel abierto. Test: `tests/daySummary.test.js` y `npm run daysum` (e2e).

## Monturas y viaje rápido (Novedades v29)
- **Burro** (150 🪙, ×1,45) y **caballo** (450 🪙, desde 200 💗 acumulados, ×1,95): 🐾 Animales → Monturas → Comprar, Montar o 🎵 Silbar (la montura viene a tu lado). En el mundo se toca la montura para subir; si tu pareja ya va montada, subes detrás (como en el bote). Botón «Bajar» en la barra de acciones; la montura se queda donde la dejes. No se entra en edificios a caballo; al dormir se baja sola.
- **Postes de viaje 🪧**: uno por zona vuestra (Casita, Pradera del Este, Valle del Sur, Colinas del Sureste). Se activan una vez para los dos (🪨 8, 🪵 6, 💎 1, +3 💗) y desde uno activo se viaja a otro con un fundido; la montura viaja contigo.
- Datos: campos nuevos en el documento de la pareja `mounts.<tipo> = {x,z,rot,at}` y `waystones.<id> = fecha` (sin colección nueva; las reglas actuales lo permiten). Presencia: `mount` y `mountRole` (1 lleva, 2 detrás).
- Código: `game/actions/mounts.js`, `game/travel.js` (sitio de cada poste: casilla de tierra más cercana al ancla, solo depende del terreno), `scene/Mount.jsx`, `ui/TravelModal.jsx`; poses `ride`/`rideStop` en `Avatar.jsx`. Tests: `tests/travel.test.js` y `npm run mounts` (e2e). Pendiente de probar: dos jugadores a la vez en la misma montura.

## Economía dinámica (Novedades v30)
Todo en `game/market.js` (puro y determinista por semilla + día UTC) y `game/actions/economy.js`.
- **Precios:** base × tendencia (ola semanal suave por producto, 0,78–1,34, más ruido diario) × 1,5 si es el producto del día × saturación (cada unidad vendida hoy de ese producto baja un 3,5 %, hasta el 55 %). Ventas del día en `market.<día>.<id>`. Flechas ▲▼ frente a ayer en el Mercado.
- **Gastos:** 3 🪙/edificio, 2/animal, 4 burro, 8 caballo al día (`upkeepTick` en el tick de App). Cobra solo `members[0]` para no cobrar dos veces; máximo 3 días acumulados; nunca deja por debajo de 50 🪙. Campos `upkeepDay`, `upkeepLog.<día>`. El primer día solo apunta la fecha.
- **Pedidos:** nivel 0–4 según semanas desde `startedAt` (estable dentro del día): ×(1+0,25·nivel) cantidad, ×(1+0,3·nivel) paga, +nivel 💗. Racha de días con los 4 pedidos (`orderStreak`): el bonus del día sube un 25 % por día de racha (máx. ×3).
- **Inversiones** (pestaña 📈 del Mercado): puesto propio (600 🪙, rinde 45 × ánimo del día 0,5–1,8, guarda hasta 5 días; `stall`) y cooperativa semanal (50–500 🪙; al lunes siguiente ×1,05–1,55, o ×0,75–0,95 una de cada cuatro semanas; `invest`, `lastInvest`).
- Herramientas: 4 niveles (150/400/900/1800; sartén 200/500/1100/2200).
- Tests: `tests/market.test.js`, `npm run economy` (e2e). Balance sin telemetría: revisar con la partida real.

## Obras del Valle: crafteo ligado a la historia (Novedades v31)
- Taller → «📜 Obras del Valle»: una obra por capítulo (`game/story/works.js`: caño de la fuente, horno de las dos mitades, buzón, columpio doble, caballete, muelle del corazón, farolillos). Cada obra = 3 piezas fabricables en la mesa de trabajo (recetas `r_wp_*`, `simple: true`, se recogen solas); algunas piezas llevan otras piezas (p. ej. Caja del buzón = madera + Sobres + Sello).
- Montar la obra (`assembleWork`): consume las piezas, da monedas y 💗 y, si su capítulo es el actual, **marca como hecho el primer paso pendiente** que no sea de estar juntos, atardecer o charla (`UNSKIPPABLE`). Si los dos fabricasteis piezas (`works.<id>.makers`), +6 💗 «a cuatro manos».
- Se abre al llegar al capítulo (`workOpen`); las piezas de capítulos futuros no se pueden fabricar.
- Datos: `couple.works.<id> = {done, at, by, makers}`; ítems nuevos `wp_*` en el inventario (no se venden). `ALL_RECIPES` incluye `WORK_RECIPES` (test de `craft-simple` actualizado).
- Decisión: el crafteo avanzado se simplificó porque no se usaba (ver `docs/decisiones.md`); las obras añaden profundidad (cadenas cortas y objetivo de historia) sin estaciones ni niveles. Tests: `tests/works.test.js`, `npm run works` (e2e).

## Un valle mucho más grande (Novedades v32)
- `MAP` pasa de 80 a **120** (14 400 casillas). 4 ampliaciones nuevas en 🗺️ Terreno, que se compran en cadena: **Costa de las Gaviotas** (este del pueblo, 1200 🪙 + 20 madera; dunas, playa y mar), **Bosque Hondo** (1500 🪙 + 15 piedra; bosque cerrado con claros, estanque y más cristales), **Lago de los Sauces** (sur, 1200 🪙 + 10 arcilla; el río baja hasta un gran lago) y **Pico Nevado** (2000 🪙 + 10 cristales; nieve todo el año, rocas y cristales).
- Cada una tiene puerta abierta en el antiguo borde de árboles, camino, poste de viaje (`WAYSTONES`) y un descubrimiento (muelle, corro de setas, sauce de los enamorados, cima).
- Generación en `expandZoneV2` (semilla `zone2`+zona). **El terreno antiguo no cambia:** la generación anterior usa `MAP_V1 = 80` para sus bordes y los POI antiguos se buscan con ese límite; `tests/world-golden.test.js` compara una huella del 80×80 (casillas, nodos, matas, POI) con la de antes. Las zonas nuevas usan `door` y no `gate`, porque `gate` lo lee la generación base.
- La nieve del pico es solo aspecto (`snowAt` en el suelo; sin hierba encima). Rendimiento: las zonas sin comprar son VOID (sin árboles ni hierba); el coste fijo es la malla del suelo (480² segmentos en vez de 320²). **[POR CONFIRMAR en iPad]**.
- Tests: `tests/world-v2.test.js` (se llega a pie a los 4 postes), `npm run bigmap` (e2e).

## Minijuegos con Godot (Novedades v33)
- 🌍 Mundo → 🎮 **Minijuegos**. Primero: **Carrera del burro** (o a caballo si tenéis caballo): 60 s por un camino 3D recogiendo zanahorias, saltando vallas y rocas y esquivando fardos. Tropezar solo resta 3 zanahorias (sin «game over»).
- La pista es la misma para los dos cada día (semilla de la pareja + día). Récord de la pareja guardado (+3 💗 al batirlo). Las 3 primeras partidas del día de cada persona dan monedas (2 por zanahoria, máx. 60) y hasta 4 zanahorias reales.
- Hecho en Godot 4.4.1 (`godot/`), exportado a web en `public/minijuegos/` y abierto en un iframe; ver `docs/godot.md`. Teclado, deslizar o tocar los lados en el móvil; se adapta a vertical.
- Tests: `tests/minigames.test.js`, `npm run minigame` (e2e con piloto automático).

## Bordes del valle (v34)
- **Cerca de madera** (`EdgeFence` en `src/scene/Land.jsx`) en cada lado de casilla entre vuestra tierra y lo no comprado o el final del mapa; deja hueco en las puertas de las zonas. Dos `InstancedMesh` (postes y travesaños).
- **Neblina** (`EdgeMist`): una sola malla con textura calculada desde `voidDistance(tiles)` (distancia a vuestra tierra). Casi transparente junto a la cerca y densa a ~8 casillas, con algo de ruido. Sustituye al plano blanco que había sobre cada zona sin comprar; el suelo no comprado ya no es gris, es prado apagado.
- **Arreglo del bote:** `leaveBoat` buscaba orilla solo hasta la casilla 48 (resto del mapa de 50×50); ahora usa todo `MAP` y no deja bajar en terreno no comprado.
- e2e: `npm run edges` (capturas de bordes, `SHOTS`, `SPOTS`) y `npm run boatisland`.

## Más gestos y animaciones (v35)
- **8 emotes nuevos** en `src/game/emotes.js` (beso, celebrar, triste, pensar, estirarse, reverencia, ¡mira!, enfado). Cada uno puede llevar `ms` (duración propia: `emoteMs(anim)`, que usa también el globo) y `face` (con la pareja a menos de 4 casillas, `faceNearestPartner()` gira el avatar hacia ella; también saludo, abrazo, corazón y aplauso).
- **Avatar** (`src/scene/Avatar.jsx`): nueva articulación de cabeza (`headX` asentir, `headY` mirar a los lados, `headZ` ladear) y `turn` (giro del cuerpo, p. ej. el giro al celebrar). Ojo con el signo de `armLz`/`armRz`: positivo en el brazo izquierdo (y negativo en el derecho) lo lleva HACIA DENTRO/por encima de la cabeza; para abrir los brazos hacia fuera, al revés.
- **Gestos en reposo** (`idleFidget`): quieto, cada ~11 s el personaje mira alrededor, bosteza, golpea el suelo con el pie, se rasca la cabeza o mira al suelo. Solo visual y local (no viaja por la red).
- e2e de revisión visual: `npm run poses` (capturas cerca, `SHOTS`, `ANIMS`).

## Animaciones de pareja, cámara y álbum de fotos (v36)
**Animaciones para dos** (🤝 de la mano, 🤗 abrazo, 💋 beso, 🙌 chocar manos, 💃 baile): botones en el menú 😊 y en la cámara; `H` y «Abrazar» proponen el abrazo.
- Datos y geometría puros en `src/game/duo.js`; acciones en `src/game/actions/duo.js`; interfaz en `src/ui/Duo.jsx`; poses `duo_*` en `scene/Avatar.jsx`.
- **Protocolo por presencia** (campo `duo` = `estado:tipo:id`, sin escrituras en la base): A publica `ask` (caduca a los 25 s) → B responde `no`, o `go` mientras camina hasta A y `on` al llegar → A pasa a `on`. Si uno deja de publicar ese id, el otro termina. Quien propone (`a`) lleva la posición y el reloj; quien acepta (`b`) se coloca con `duoSlot`. Si los dos proponen lo mismo a la vez, manda el id menor.
- **Sin retraso de red al ir de la mano:** en la pantalla de quien lleva, la pareja se dibuja respecto a su posición local (`followSlot`), no con la recibida. Si a su lado hay un obstáculo, pasa detrás.
- Cara a cara se ponen **de perfil a la cámara** (`duoFacing`); de frente, una cabeza tapa a la otra.
- Premio al terminar, solo lo escribe `a`: abrazo +3 💗 cada 30 min (regla de siempre, pero ahora hay que aceptar y completarlo); el resto y la primera foto juntos, +2 💗 una vez al día por tipo (`couple.duoDay.<tipo>` = día UTC).

**Cámara y álbum** (💞 Pareja → 📷 / 📸):
- `scene/PhotoCapture.jsx` copia el recorte del lienzo en `addAfterEffect` (justo tras dibujar), así no hace falta `preserveDrawingBuffer`. `frameRect` (`game/photo.js`) sirve para el marco en pantalla y para el recorte. Foto de 720×540 en JPEG (~50-140 KB).
- Las fotos son `memories` normales (`kind: 'photo'`) con `cam: true`, más `both`, `day`, `season` y `hung`: **sin colección nueva ni cambios de reglas**. En la sala solo salen si están enmarcadas (`hung`).
- Tope de 60 fotos (20 en la demo, por el límite de localStorage): se descargan todas al entrar.
- La pareja ve el aviso y la cuenta atrás (campo `cam` de la presencia).
- e2e: `npm run duo` (dos jugadores; `PART=corta|larga|fotos` para lanzarlo por partes a la vez, `SHOTS=carpeta`).

## Actividades para dos en directo: remar y cocinar a dúo (v37)
**Sesión común** (`src/game/play.js`, `src/game/actions/play.js`, `src/ui/Play.jsx`): viaja por la presencia, campo `play` = JSON `{id, k: tipo, s: ask|on|no, a: argumento, d: datos en vivo}`, sin escrituras en la base ni reglas nuevas. `proposePlay` → la pareja ve el aviso → `acceptPlay`; `sendPlay(d)` publica mis datos (cada 100 ms) y `onPlayData(cb)` recibe los suyos. Si uno sale, al otro se le cierra (salvo tras `donePlay`). No hace falta estar cerca en el mapa. Para añadir otra actividad: tipo en `PLAY_KINDS` y ventana en `Play.jsx`.

**🚣 Remar juntos** (🎮 Minijuegos; Godot, `godot/remo/remo.gd`): 70 s río abajo. Quien invita lleva el remo izquierdo, simula y manda el estado; quien acepta lleva el derecho y manda su contador de remadas. Un remo solo gira el bote; los dos en menos de 0,45 s = recto y rápido. El río sale de la misma semilla en las dos pantallas. Premio (lo escribe solo quien invita, 3 partidas al día entre los dos): monedas, flores y +3 💗; récord de la pareja aparte.

**👩‍🍳 Cocinar a dúo** (🍽️ → Cocinar → 💞 A dúo; `src/game/cookDuo.js`, `src/ui/CookDuo.jsx`): partitura de ~19 s derivada de la id de la sesión y reloj común (`serverNow`). Quien invita corta (toques), quien acepta remueve (mantener). Media de los dos: ≥ 80 % ⭐⭐⭐ (+15 ⚡ al comerlo), ≥ 50 % ⭐⭐ (+8 ⚡), si no, plato normal. Los ingredientes se gastan al terminar; salir a medias no gasta nada. +3 💗 en el primer plato con estrellas del día.
- Las estrellas se guardan en `couple.dishStars.<plato> = {s2, s3}` (cuántos de los que hay en la mochila); se comen primero los mejores.
- e2e: `npm run play2` (`PART=remo|cocina`, `SHOTS=carpeta`).

## Mejora gráfica (v38)
Tejados de tejas, nieve posada en invierno, prado sin briznas negras, plazas sin hierba, y paleta nueva de otoño, noche, atardecer y agua. Vale para todas las calidades. Detalle y ajustes en `docs/visual.md` («Mejora gráfica v38»).

## Modelado de personajes y entorno (v39)
Mismo estilo, piezas mejor modeladas, todo por código. Detalle y ajustes en `docs/visual.md` («Modelado de personajes y entorno»). No cambia ningún dato guardado: peinados, ropa y colores conservan su índice.
- **Vecinos:** cada uno (y cada visitante) tiene complexión y objetos propios (`src/scene/kitGeo.js`, prop `kit` de `Avatar`). La alcaldesa, el relojero y la capitana cambian orejas y gorro por sombrerito, bombín y tricornio.
- **Casas:** formas modeladas `'m'` (`src/scene/shapes.js`) fundidas con el edificio; cada casa y edificio del pueblo tiene su combinación.
- **Flores, arbustos y rocas:** cuatro especies de flor, copas y arbustos con hojas, rocas facetadas con musgo (`src/scene/plants.js`).
- **Objetos cercanos:** puesto, pozo, barriles, buzón, farolas, fuente, bancos y espantapájaros modelados (`src/scene/propShapes.js`).
- **Terreno:** lomas dibujadas con la luz, piedrecitas en los caminos y orillas irregulares. Solo aspecto: no cambia `worldGen` ni la colisión.

## Huerto con decisiones (v40)
Lógica pura en `src/game/garden.js`; dibujo en `src/scene/Crops.jsx` (`Trouble`).
- **Semillas de pago:** `couple.seeds.<cultivo>`. Precio = 36 % de la cosecha (`SEED_RATIO`). Si no quedan, se compran al plantar; en 🏪 Mercado → 🌱 Semillas hay saquitos de 10 con un 10 % de descuento. Se empieza con 12 semillas y 40 🪙. Sin semillas ni dinero, Tomás regala 3 lechugas (una vez al día).
- **Calidad ⭐:** `couple.premium.<cultivo>`. Regar durante el crecimiento (hasta 3 veces), la habilidad y cosechar juntos suben la probabilidad. Se venden un 50 % más caras y salen primero al vender.
- **Plagas (12 %) y heladas (35 %, invierno y fuera de temporada):** se sortean al plantar y se guardan en el cultivo (`risk`, `cured`). Salen al 35 % del crecimiento; tocar la planta las cura. Si madura sin curar, no hay cosecha, pero se recupera la semilla. En invernadero y cobertizo no ocurren.
- **Mejoras nuevas:** 🧤 Protección del huerto (300 → 2600 🪙, 4 niveles, al máximo ninguna plaga) y ⛲ Riego automático (2500 🪙).
- **Pedidos** (`ORDER_PAY`): 1,2× el valor (antes 1,5), visitantes 1,5× (antes 2,2) y +5 % por semana jugada (antes 30 %).
- **Con monedas:** animales (60–600 🪙), adornos grandes (400–2500 🪙) y familia (800 🪙). Los gastos diarios se doblan: 6 por edificio y 4 por animal.
- **Partidas de antes** (`economyUpdate`, una sola vez, `couple.econV = 2`): 30 semillas de regalo y los 💗 sin gastar pasan a monedas (tope 600). Se conserva todo lo comprado.
- e2e: `npm run garden` (`SHOTS=carpeta`).

## Nivel de pareja (v41)
`src/game/love.js` (niveles y ventajas), `src/ui/LovePanel.jsx` (tocar el 💗 de arriba), `src/game/story/loveScenes.js`.
- Los corazones **no se gastan** y solo se ganan con cosas de los dos: abrazos y gestos, citas, cena, cocinar, comer y dormir juntos, estrellas, fotos de pareja, cartas, regalos, misiones, ayudaros en el Taller, cuidar de los peques, y festival, pedido grande y obras si participáis los dos. Los capítulos de la historia también dan.
- Lo que se hace a solas (cosechar, pescar, explorar, concursos, metas del huerto, entrar cada día) da monedas o nada.
- Diez niveles sobre `heartsTotal`, que nunca baja: gestos `spin` (nivel 4) y `brow` (nivel 7), cuatro escenas, familia (nivel 3) y ventajas: más ⭐ al cosechar juntos, semillas −15 %, mitad de cansancio al trabajar cerca, −30 % de plagas y +5 % al vender.
- El campo `hearts` queda en desuso (no se borra). e2e: `PART=nivel npm run duo`.

## Tierra Austral (v42)
`src/game/austral.js` (datos y reglas puras), `src/game/actions/austral.js`, `src/scene/Austral.jsx` + `australGeo.js`, `src/ui/FerryModal.jsx`.
- **Dónde está:** casillas 200–247 × 60–107, fuera del mapa principal (`MAP` = 120). Las listas de casillas miden ahora `GRID` = 256 de ancho: usar siempre `idx(x, z)`. El terreno del Valle no cambia.
- **Llegar:** transbordador en la bahía del sur (`valleyDock`, calculado para cada semilla). La zona `austral` cuesta 1800 🪙 o la abre el Libro II. El viaje es gratis. También hay mojón.
- **Estaciones al revés** (`seasonAt`, `localEnv`): luz, cultivos, plagas y barra de arriba usan la estación del sitio donde se está. En la isla no nieva.
- **Fauna** (`wildAt`): posición calculada con la hora, así los dos ven lo mismo sin escribir en la nube. Saludar se cuenta una vez al día por especie (`couple.wild.<especie>`) y da 40 🪙 la primera vez.
- **Vecinos** `ISLE_CAST` (Matilda y Wes): tienen diálogos y amistad, pero no agenda en el pueblo.
- No se construyen edificios. La isla solo se modela y se dibuja al estar en ella (`store.region`): en el Valle solo cuesta el muelle.

## Libro II: La casa del revés (v43)
Capítulos `d1`–`d6` en `chapters.js` (`book: 2`), escenas en `scenes2.js`, traducción en `en-libro2.js`. Trata de vivir juntos: mudarse, repartirse las tareas, echar de menos, cuidar de alguien.
- **Empieza solo** al terminar el Libro I, también en partidas que ya lo habían acabado (`story.chapter` = 8). No hay migración.
- **Capítulo 1** abre la isla gratis (`reward.zone`); si ya la habían comprado, devuelve las monedas.
- **Condiciones nuevas:** `discover` (rincones de la isla) y los sitios `dock`, `beach`, `stars` (solo de noche) y `home` para `together`. Métrica nueva `wild`.
- **La flecha** apunta al transbordador si el objetivo está al otro lado del mar (`guidePos`).
- **Lo que cambia en el mundo:** la maleta espera en el muelle y al final queda abierta y con flores junto a la puerta; la cría, Mañana, vive en el refugio desde el capítulo 5.
- **Platos:** pavlova y lamington.
- **Corregido:** los vecinos tenían frases según el capítulo que nunca salían, porque el diálogo no recibía el capítulo ni el nombre de la pareja.

## Animales vivos (v44)
Doce animales con huesos hechos en Blender: gallina, conejo, gato, perro, oveja, vaca, burro, caballo, canguro, koala, quokka y wombat. Cómo se generan y se retocan: `docs/blender.md`.
- **Animaciones** (todas las especies): `idle`, `walk`, `eat`, `sleep`, `scratch` y `happy`.
- **Qué hacen** (`game/beasts.js`, `restClip`): cada rato quieto le toca una según su especie; sale del identificador y la hora, así los dos ven lo mismo. De noche (21–6 h) duerme el 85 %.
- **Se acercan** gallinas, conejos, gatos y perros si hay alguien a menos de 3,6 m (`approach`). Los demás solo giran la cabeza.
- **Lo celebran** al subir su vínculo (mimo, comida o recogida, de cualquiera de los dos) y al saludar a la fauna.
- **Dibujo** (`scene/Beast.jsx`): dos mallas por animal. Cada especie es un fichero que se pide solo cuando aparece. Mientras carga se ve una bolita de su color.

## Un bosque nuevo (v45)
Árboles de copa (`roble`, `olmo`, `alamo`, `frutal`), pinos (`pino1`–`3`), tocón, matas y rocas en `src/assets/nature/flora.glb`. Se cargan con `scene/flora.js` y se dibujan en `scene/Nature.jsx`.
- **Estaciones:** cada árbol de copa suma flores en primavera, fruta en verano (el frutal) y hojas caídas en otoño; en invierno usa otra malla, sin hojas.
- **Qué forma le toca a cada árbol** sale de su clave y de su zona: los dos veis el mismo bosque, y las posiciones no han cambiado.
- La isla austral conserva sus eucaliptos.

## Lugares con historia (v46)
Árbol abuelo, faro, santuario, barco encallado, molino y la Roca que Cambia de Color, en `src/assets/places/lugares.glb`. Se cargan con `scene/placeGeo.js` y se dibujan en `scene/Places.jsx` (la roca, en `Austral.jsx`).
- **De noche** se encienden ventanas y faroles, y el faro gira su haz (`BEAM`): solo se dibuja a oscuras.
- **Se mueven** las aspas del molino (más deprisa con tormenta), la vela rota y la copa del árbol.
- **El árbol abuelo** cambia con la estación: flores, hojas caídas o ramas desnudas.
- Posiciones, premios y pistas no cambian. El Muelle de las gaviotas usa el mismo barco, como antes.

## Fachadas nuevas (v47)
Los 9 edificios del pueblo, las 3 casas de los vecinos y los 11 edificios que se construyen, hechos en Blender: `src/assets/places/pueblo.glb` y `casita.glb`.
- **Abierto o cerrado:** cada edificio del pueblo tiene piezas `.ok` (toldo, género, flores) y `.mal` (tablones, telarañas, tejas caídas). `<Facade k open />` elige según el proyecto esté terminado.
- **De noche** se encienden ventanas (`.luz`) y faroles (`.lam`).
- **La casita** sigue abierta por delante y el tejado se desvanece al entrar. Lo que cuelga del tejado (dinteles, hastiales) va con él para no tapar el interior.
- Posiciones, casillas, colisiones y precios no cambian. La capilla no es un proyecto: se ve siempre arreglada.

## Primera misión y setas del bosque (v48)
- **Pedido fácil:** en el capítulo 1, el primer pedido del día pide 1–2 cultivos de huerto de temporada (2–3 de cada). `ordersFor()` es el único sitio que lo decide.
- **Setas:** las del bosque se recogen con un toque (1–2 champiñones, vuelven a las 3 h). Las coloca `scatterMushrooms` y las dibuja `scene/Mushrooms.jsx`.

## Un valle más grande que el mapa (v48)
- **Paisaje** (`scene/Valley.jsx`): acantilados, montañas y cascada al norte y al oeste. No se pisa ni se toca. En esos lados ya no hay cerca; al sur y al este sigue.
- **Río:** puente de piedra, rocas de orilla, muelle de adorno y barca con remos que se mueven. El muelle busca un hueco libre (`dockSpot`) y se aparta si construís ahí.

## Plantas del huerto (v48)
Cada cultivo tiene cuatro mallas (`cropPhase`: brote hasta el 10 %, joven hasta el 50 %, con flor o fruto verde hasta el 100 %, maduro). Medido en calidad normal con 40 plantas maduras: 558 → 758 llamadas de dibujo y 623k → 739k triángulos respecto al huerto vacío (5 por casilla, con tierra y sombra). Tiempos, precios y plagas no cambian.

## Entrada al atardecer (v48)
- `src/assets/portada.jpg` (una captura del propio juego) es el fondo de la entrada y de la carga. Se rehace con `npm run portada`.
- Cuando el juego está listo se retira la imagen y se ve el valle de verdad: la cámara baja del valle a la casita (6,5 s) con luz de atardecer y espera a «Entrar al valle». Al pulsar, sigue hasta el personaje (2,6 s) y la luz pasa a la hora real.
- `game/intro.js` tiene el reloj y los encuadres, `duskMix` (`game/lighting.js`) la luz y `body.cover` esconde interfaz y carteles. Con «reducir movimiento» no hay vuelo; si el personaje está a más de 60 casillas de la casita, se entra con un corte.

## Interiores nuevos (v49)
Los muebles de la casita y la cocina se hacen en Blender (`src/assets/places/interior.glb`, 0,9 MB) y van en una sola malla por edificio, más la lámpara y el fuego. La cama y el armario siguen en el mismo sitio: dormir y cambiarse de ropa funcionan igual. Como antes, dentro de la casita los muebles no bloquean el paso. Los demás edificios conservan sus muebles.

## Personajes con esqueleto (v50)
Cuerpo más alto (opción 2 de la muestra), con codos, rodillas y espalda que se doblan, y toda la ropa rehecha en Blender. Lo guardado no cambia: mismas prendas, colores y peinados. Caminar y correr son pasos distintos según la velocidad; al sentarse y montar, las piernas se doblan. Los vecinos y visitantes usan el mismo cuerpo con sus objetos.

## Carrera con corazones y minijuegos nuevos (v51)
La carrera tiene 3 corazones, obstáculos nuevos (troncos, charcos, pasos estrechos), curvas y una meta con la casita. Corre tu personaje, con su ropa. «Remar juntos» comparte modelos y luz, con los dos en la barca. Premios y récords no cambian. Reglas en `docs/godot.md`.

## La Sierra (v52)
Primer tramo de una zona de montaña con alturas de verdad, al norte de la plaza. Hay que arreglar un puente, encontrar una cuerda y un farol, y con ellos se abren dos escalas y una cueva que acortan el camino. Mirador, refugio, cascadas y ocho flores de nieve. Reglas y datos en `docs/sierra.md`.

## La Laguna Espejo (v53)
Segundo tramo de la Sierra. Con el farol del mirador se cruza un túnel hasta una laguna entre montañas. Al abrir la compuerta, el agua baja y aparece un camino a la isla, donde cada uno deja una piedra al día aunque no coincidan; con 10, 30 y 60 piedras el hito va cambiando y hay un adorno para la casita. Además: termas (energía una vez al día), una escala de atajo y un trineo que baja solo desde lo más alto hasta el prado, a solas o juntos. Reglas en `docs/sierra.md`.

## Talar y picar en la Sierra (v54)
Los árboles y las piedras de la Sierra que quedan a mano dan madera y piedra, con las mismas cantidades y el mismo tiempo de espera que en el Valle. Los del borde lejano, los arbustos y los tocones son decorado.

## La Sierra, alta montaña (v55)
La Sierra deja de parecerse al Valle: prado azulado con manchas de brezo y florecillas, granito gris con liquen, sendas de grava clara, abetos azulados y árboles dorados, en los dos tramos. Cambia con la estación: más verde y con el brezo en flor en verano, ocre en otoño, nevada y sin florecillas en invierno. El Valle no cambia. Cómo está hecho, en `docs/sierra.md`.

## Materiales y muebles de montaña (v56)
En la Sierra se recogen tres materiales que no salen en ningún otro sitio: alerce (pinos dorados de la laguna), pizarra (piedras azuladas de la laguna) y brezo (matas de toda la Sierra). No se venden. En 🛠️ Taller sirven para hacer una estufa que se enciende y se apaga, un banco en el que os sentáis los dos y una mesita con un té al día para cada uno (+10 de energía). Costes en `docs/sierra.md`.

## Copia de seguridad y partida de prueba (v57)
En ⚙️ se guarda la partida entera en un archivo (`game/backup.js`, `game/saveFile.js`, `ui/BackupSection.jsx`). No lleva el código de invitación; del chat van los últimos 150 mensajes. La copia, o la partida de ahora mismo, se abre como **partida de prueba**: va en una clave aparte del navegador, solo en esa pestaña, y se borra al salir. Prueba: `npm run backup`.
**No hay restauración automática sobre la casita en línea:** habría que hacerla a mano desde el archivo, con cuidado de las reglas de Firestore.

## El Valle es para cualquiera (v57)
- **Renombre del Valle** en lugar de corazones (`game/love.js`, `game/renownScenes.js`): mismo campo `heartsTotal`, mismos niveles y ventajas. Sube con pedidos, obras, proyectos, capítulos y festivales.
- **Menú «Juntos»:** gestos, regalos escondidos, cámara, álbum, metas. Ya no hay citas, cartas nuevas ni misiones de pareja. Las cartas antiguas se leen; Familia solo sale en partidas que ya la tienen.
- **Historia en solitario:** los pasos que pedían estar juntos los acompaña un vecino si no hay nadie más conectado (`presenceWho`, `company`). Ver `docs/historia.md`.
- Pruebas: `npm run solo`, `npm run juntos`, `tests/historia-solo.test.js`, `tests/juntos.test.js`.

## La mesa de trabajo de 3×3 (v58)
- **Reglas:** `game/patterns.js` da a cada receta una forma; ingredientes y cantidades siguen en `constants.js`. Vale en cualquier hueco y en espejo. Toda receta nueva necesita su forma (`tests/mesa.test.js` lo exige).
- **Libro:** `couple.recipes.<id>`. Se saben desde el principio las básicas y las piezas de obras abiertas; el resto se descubre probando. Una partida sin ese campo es anterior y las conoce todas.
- **Sitio:** `couple.mesa` (`game/mesaSite.js`): el primer hueco libre de una lista fija; solo cambia si algo queda encima.
- **Pantalla:** `scene/Mesa.jsx` (3D), `ui/MesaUI.jsx`, `MesaBook.jsx`, `MesaJobs.jsx`, `game/mesaView.js` (encuadres). Se abre siempre con `openMesa()`. En la mochila, `ui/MiniMesa.jsx` (2×2).
- `CraftPanel` y `WorksSection` ya no existen. Las estaciones siguen siendo muebles y se piden para sus recetas.
- Piezas 3D: `python tools/blender/mesa.py` (`pz.<id>`); sin pieza, sale el emoji. Prueba: `npm run mesa`.

## Tierra viva y compost (v59)
- **Estado:** `crops/<x_z>.land` (0-100) y `landAt`. Sin esos campos la parcela vale 70 (buena): tierra sin estrenar y partidas anteriores. Reglas y números en `game/soil.js`.
- **Al sembrar:** repetir el cultivo resta 25; cambiar no gasta (solo la parte «rica», 15); una flor suma 10. Vacía, recupera 5 por hora hasta 70. Los hongos no participan.
- **Niveles:** cansada (<40) crece a 0,75 y da la mitad de ⭐; buena funciona como siempre; rica (≥80) crece a 1,15, suma 20 % de ⭐ y 20 % de una unidad de más. Ninguna planta muere por la tierra.
- **Restos:** 1 por cosecha, 2 por planta perdida (`inventory.scraps`). Ni los restos ni el compost se venden o se regalan.
- **Compostador:** mueble `d_composter`, receta `s_composter`. El contenido es de la casita (`couple.compost`), aunque se coloquen varios. Se tapa con 3-12 cosas, tarda 90 min y cada remover quita 12; con tres, una ración de más. Todo pasa por `once()`.
- **Esparcir:** desde Plantar, en parcela vacía o sembrada (+40). Prueba: `npm run tierra`.

## Calidad en la cocina (v60)
- **Regla:** cada cosecha ⭐ que entra en un plato le suma una estrella, hasta ⭐⭐⭐. Se suma a las de cocinar a dúo. Nunca se gastan más ⭐ de las necesarias. Lógica pura en `cookPlan` (`game/cookDuo.js`).
- **Efecto:** +8 ⚡ con ⭐⭐ y +15 ⚡ con ⭐⭐⭐ (`STAR_ENERGY`, los mismos valores que a dúo). Se come primero el mejor.
- **Elección:** la casilla de Comer › Cocinar (`cookBest`, no se guarda) reserva la cosecha ⭐ para venderla. Si no queda cosecha normal se usa la ⭐, y cuenta.
- **Datos:** usa `premium.<cultivo>` y `dishStars.<plato>`, que ya existían. Tortilla, queso y trucha asada no llevan huerto y solo ganan estrellas a dúo.
- `cook()` pasa por `once()` y devuelve las estrellas del plato (0 si no se cocinó). Prueba: `npm run cocina`.

## El pueblo cumple (v61)
- **Historias:** Remedios, Rosa, Íñigo, Celia y Tomás tienen cinco capítulos cada uno (`story/friendship.js`). Se escuchan en la conversación («📖 Escuchar») o en 🧭 Explorar › Vecinos, uno al día por vecino. Piden 6, 18, 36 y 60 ♥; el quinto, además, el Libro I terminado. Algunos esperan a su momento de la trama; si la trama ya ha pasado, salen como «Recuerdo de entonces».
- **Regalos:** ahora también a esos cinco vecinos (uno al día).
- **Panadería** (obra terminada): 1 huevo y 15 🪙 por 25 ⚡, una vez al día por persona.
- **Tienda:** una semilla del día un 30 % más barata, hasta 10 al día entre toda la casita.
- **Café:** compra un plato del día a ×1,25, ×1,6 o ×2 según sus estrellas.
- **Dónde:** tocando el edificio (cartel «Abierto» mientras quede algo hoy), hablando con quien lo lleva o desde ☀️ Hoy.

## Semillas y variedades (v62)
- **Guardar semilla:** 🌱 Plantar › 🫙 Semillas y tocar una planta madura que alguien regara mientras crecía (`waters` ≥ 1) y que no se haya perdido. En lugar de cosecha da 2 semillas de lo mismo y los restos de siempre.
- **Cruzar:** desde la misma ventana, con una vecina de los cuatro lados en iguales condiciones. Se gastan las dos plantas y dan 2 semillas de la variedad. Sin sorteos. Una variedad cuenta como su cultivo madre, también para cruzar.

| Variedad (`id`) | Cruce | Cuenta como | Efecto |
|---|---|---|---|
| Zanahoria Miel (`miel`) | zanahoria + fresa | zanahoria | +25 puntos de probabilidad de ⭐ (tope 95 %) |
| Tomate Farol (`farol`) | tomate + calabaza | tomate | un tomate más; brilla de noche |
| Fresa de Nieve (`nieve`) | fresa + lechuga | fresa | el invierno es su estación y no se hiela |
| Lechuga Rosada (`rosada`) | lechuga + rosa | lechuga | además, una flor |

- **Datos (opcionales):** `crops/<x_z>.vr` = `{ id, at }`, válido solo si `at === plantedAt`; `couple.varSeeds.<id>`; `couple.varBook.<id>` = `{ at, by, name? }`. Reglas y planes en `game/varieties.js`; acciones en `game/actions/seeds.js`.
- **Plantar:** las semillas de variedad salen en la barra cuando las hay (`seedSel` `'vr:<id>'`). No se compran. Si la planta se pierde, se recupera su semilla.
- **Cuaderno 📔:** silueta y pista de las que faltan; nombre, efecto, padres y semillas de las descubiertas. El nombre (20 letras) se pide la primera vez y se cambia ahí.
- **Dibujo:** `semillas.glb` (`python tools/blender/semillas.py`), solo las dos últimas fases; antes se ve la planta madre. Se descarga con la primera variedad plantada o al abrir un retrato del cuaderno.
- Prueba: `npm run semillas`.

## Rincones secretos de la Costa y el Lago (v63)
Se abren tocándolos (`ui/SitePanel.jsx`, `store.siteId`). Dónde están: `game/sites.js`. Qué dan y cuándo vuelven: `game/nooks.js` (puro). Acciones: `game/actions/nooks.js`, todas por `once()`.

| Rincón (`id`) | Qué se hace | Vuelve | Da |
|---|---|---|---|
| Pozas (`pozas`) | elegir una de tres charcas con marea baja (5:00-9:00 y 17:00-21:00) | cada día, por persona | 2 conchas del álbum; en un 12 %, una rara |
| Salinas (`salinas`) | rastrillar | cada día, casita | 3 🧂 |
| Loma (`cometas`) | mantener pulsado 2,2 s | cada día, por persona | 10 ⚡; días que faltan para la estación siguiente; un parte manuscrito |
| Caseta (`cartero`) | llevar una carta por sus señas a un vecino o a otro rincón **ya encontrado** | cada semana, casita | 60 🪙 y amistad: +6 con el vecino, o +4 con Tomás si es un rincón |
| Cala (`botellas`) | leer pasos y rumbo, y cavar la cruz | cada semana, casita | 80-120 🪙 y una pieza del álbum (30 %, rara) |
| Garita (`lluvia`) | leer el pronóstico de los próximos 48 min | siempre | el tiempo real (`computeEnv` en el futuro) y otro parte |
| Embarcadero (`barquero`) | arreglar la barca una vez (15 🪵 y 2 🧶) y cruzar | siempre | atajo a la otra orilla, de ida y de vuelta |
| Merendero (`merendero`) | compartir un plato con quien haya bajado (9:00-21:00) | cada día, por persona | +4 de amistad, +5 con ⭐⭐, +7 con ⭐⭐⭐ |
| Cisnes (`cisnes`) | darles una lechuga, zanahoria o fresa | cada día, casita | 1 🧶; en primavera, 2 |
| Hoya (`koi`) | pescar de 5:00 a 9:00 con la pesca de siempre | cada día, por persona | 1 koi; la primera vez, +6 con Pablo y su reacción |

- **Horas:** son horas de juego (una hora, un minuto real). Los días y semanas, en UTC, como todo lo demás.
- **Sal (`salt`):** en `FARM_RES`: sin precio, ni se vende, ni se pide, ni se regala. La casilla de Comer › Cocinar (`cookSalt`) gasta una por cocinado; ese plato da +4 ⚡ al comerlo (`dishSalt.<plato>`). No cambia las ⭐. No sale en la mochila hasta encontrar las salinas.
- **Partes manuscritos** (loma y garita): insinúan hasta terminar el Libro I; después se leen enteros.
- **Lo no encontrado no se nombra** en ningún sitio: ni en Hoy, ni en las señas de las cartas, ni en la mochila.
- **Dos personas:** solo un detalle, una segunda cometa en la loma.
- **Datos (opcionales):** `couple.nooks` (forma en la cabecera de `game/nooks.js`) y `couple.dishSalt`.
- **Bote y monturas:** si estaban donde sale un rincón, se ven y se cogen en la casilla libre más cercana (`parkedAt` en `game/movement.js`). La posición guardada no cambia hasta usarlos.
- Prueba: `npm run rincones`.

## Dormir en un momento (v64)
La energía se llena en 4 s como mucho y el personaje se levanta solo (`VITALS.sleepGainMs`, `sleepMinMs`). El resumen «Fin del día» solo sale si se acuesta desde las 18:00 (`canEndDay`); se despierta al cerrarlo. Antes de esa hora, también después de medianoche, es una siesta y el día sigue. El reloj del Valle no salta: es el mismo para toda la casita.

## La olla y la fragua (v65)
Gestos opcionales de unos diez segundos, con el dedo, el ratón o el teclado (Espacio o Intro). Reglas en `game/fogones.js` (puro), acciones en `game/actions/fogones.js`, dibujo en `scene/Fogones.jsx`, pantalla en `ui/FogonUI.jsx`.

| | Olla | Fragua |
|---|---|---|
| Se abre | tocándola, o en Comer › Cocinar › «En la olla» | tocándola con algo de Herrería en marcha (si no, abre la mesa, como siempre), o en la pizarra de la mesa › «Forjar» |
| Primero | mantener para remover y soltar entre el 70 y el 90 % (4,2 s hasta arriba) | mantener el fuelle y soltar entre el 70 y el 90 % (3,7 s hasta arriba) |
| Después | tocar mientras el vapor es dorado (sale entre 1,3 y 2,5 s después y dura 1,1 s) | cuatro golpes al cerrarse el aro (uno cada 1,25 s, ±0,18 s) |
| Sale bien | el plato parte de ⭐⭐ (`cookPlan` con base 2): con una cosecha ⭐, ⭐⭐⭐. La sal cuenta igual | el tiempo que quedaba baja un 25 % (2 golpes), un 35 % (3) o un 50 % (4), una vez por trabajo |
| Sale mal | el plato de siempre | el tiempo de siempre |
| De memoria | tras tres buenos de esa receta: ⭐⭐ con un toque | tras tres con 3 o 4 golpes: −35 % con un toque |

- **Soltar antes de la zona** no estropea nada: se enfría y se puede seguir. Pasar del 90 % sí.
- **Más fácil** (zona del 60 al 93 %, vapor dorado 2,6 s, aro ±0,38 s) con movimiento reducido o si se juega con el teclado.
- **Ingredientes:** se gastan al servir; salir antes no gasta nada.
- **Sitio de la olla:** junto a la primera Cocina que tenga un lado libre. No reserva casillas ni choca: si algo la tapa, cambia de lado; si no cabe, no se dibuja y se cocina igual desde el panel.
- **Fragua:** mismo id, huella y colores que la de siempre; el modelo nuevo va encogido a su huella y se ve grande solo de cerca.
- **Datos (opcionales):** `couple.knack.<uid>.<receta>` (0-3) y `crafts.<id>.forged` (0,25-0,5).
- Prueba: `npm run fogones`.

## Paisaje al sur y al este (v65)
Más allá de la cerca hay prados, cortados, un río y colinas (`scene/Rim.jsx`, `game/rim.js`). Es solo paisaje: no se puede pisar y se descarga al acercarse al borde.

## Rincones del Bosque Hondo y del Pico (v66)
Diez más, en el mismo sistema que los de Costa y Lago. Reglas en `game/nooksWild.js` (puro), acciones en `game/actions/nooks.js` (todas por `once()`), ventanas en `ui/SiteWild.jsx`, modelos en `assets/places/bosque.glb` (se descarga al acercarse).

| Rincón (`id`) | Qué se hace | Vuelve | Da |
|---|---|---|---|
| Tronco del trueque (`tronco`) | dejar 1 🪵, 🪨, 🧱, 🧶, 💎 o 🌸 y recoger al día siguiente | cada día, casita | 2-3 de otra cosa (de 💎, 1); al tercer trueque se sabe quién viene y +6 con Celia |
| Bebedero (`bebedero`) | mantener pulsado, de 5:00 a 9:00 y de 17:00 a 21:00; con la montura al lado no se acercan | cada día, por persona | 5 ⚡; cada animal nuevo de los seis, 20 🪙 una vez por casita; el cuaderno entero, 200 🪙 |
| Vivero (`vivero`) | mantener pulsado para desenredar la planta madre | cada semana, casita | 2 semillas de la variedad si ya se conoce; si no, 1 de cada cultivo del que sale |
| Garita de la niebla (`niebla`) | leer | siempre | si hay niebla baja, cuándo cambia, el pronóstico y un parte |
| Cantera (`cantera`) | elegir una de tres vetas | cada semana, casita | 3 🔷; 2 🔷 y 1 💎; o 1 🔷 y un mineral del álbum |
| Refugio (`refugio`) | encender la lumbre (1 🪵) | cada día, por persona | 12 ⚡ (+4 si hay otra persona cerca) y una nota de Anselmo; con las cinco, +8 con Marta una vez |
| Muñecos (`munecos`) | cavar donde miran, a 5-10 casillas | cada día, casita | 30-60 🪙 y, a veces, un mineral o fósil del álbum |
| Pasadizo (`pasadizo`) | apuntalarlo una vez (20 🪵 y 10 🪨) y cruzar | siempre | atajo a la mina; se vuelve desde la ventana de la mina |
| Puerta (`puerta`) | mirar por la cerradura, buscar la llave (6-13 casillas) y abrir | cada estación, casita | 2 semillas de un cultivo que no es de la estación |
| Garita de la nieve (`nieve`) | leer | siempre | lo nevado en el valle en los últimos dos días de juego, la próxima nevada y un parte |

- **Mineral azul (`azurite`):** en `FARM_RES`, sin precio: ni se vende ni se regala. En la fragua, «🔷 Templar» gasta uno y la pieza queda lista en el acto. No sale en la mochila hasta encontrar la cantera.
- **Niebla baja:** el juego nunca genera el clima «niebla». Aquí es de 5:00 a 9:00 y siempre que llueve o hay tormenta (`misty`); los jirones del suelo siguen la misma regla que el parte.
- **Paso entre árboles:** `openTrails` (`game/sites.js`) quita los árboles que cierran el Corro de setas y la Cima, solo si no se llega, y al abrir el mundo. No toca `generateWorld` ni la partida guardada.
- **Suelo del Pico:** nieve todo el año (`peakSnow`, `scene/ground.js`), solo aspecto.
- **Datos (opcionales):** en `couple.nooks` (forma en la cabecera de `game/nooksWild.js`) y `couple.inventory.azurite`.
- Pruebas: `npm run bosque`, `tests/bosque.test.js` y `node tools/sitios.mjs 200 4`.

## Pistas: «¿Qué hago ahora?» (v67)
- **💡 junto al objetivo:** propone de una a tres cosas posibles ahora, la historia primero (`game/hints.js`), con un botón que lleva o abre lo que toca.
- **Globo solo:** tras 75 s sin avanzar o tres fallos iguales en 2 minutos. Dura 22 s, hay al menos 4 minutos entre globos y calla con paneles, conversaciones y minijuegos. Tras tres descartes seguidos no vuelve a salir hasta pulsar 💡.
- **Historia:** cada paso del Diario dice dónde, cómo y qué falta (`game/story/stepHints.js`).
- **Rincones secretos:** solo un rumor con la zona; ni nombre, ni camino.
- **Ajuste por dispositivo:** Sí / Solo si las pido (⚙️ Ajustes → Pistas).
- Pruebas: `npm run ayudas` y `tests/hints.test.js`.

## Lecciones guiadas y seguir una receta (v68)
- **Lecciones:** Íñigo enseña la mesa (cinco pasos, hasta poner el taburete en el jardín, ya en el capítulo 1) y Rosa la olla. Reglas puras en `game/lessons.js`, estado en `store/lessonStore.js`, tarjetas en `ui/Lesson.jsx` y `ui/lessons.css`. El paso sale de lo que hay en la mesa o en la olla.
- **Cuándo:** la primera vez de cada persona; nunca sola en una casita que ya fabricaba o cocinaba, ni durante una escena, ni dos distintas en 5 minutos. Se repite con 🎓 o en ⚙️ Ajustes → Lecciones.
- **Datos (opcional):** `couple.lessons.<uid>.<oficio>` = `made`, `done` o `skip`.
- **Repetir:** en la olla y la fragua, un gesto fallido dice qué hacer y se repite sin gasto.
- **Seguir una receta (📌):** una cosa a la vez, guardada en el dispositivo por casita (`nc_pin_<casita>_<uid>`). Lógica en `game/pinned.js`, estado en `store/pinStore.js`, tarjeta en `ui/Pinned.jsx`, marcas en `scene/PinMarks.jsx`. Se quita sola al fabricar, cocinar o construir.
- **Libro de la mesa:** «Con lo que llevas» y «Falta poco» primero (`bookSections`), con el hueco de cada receta fijo mientras la mesa está abierta (`holdOrder`).
- **Tutorial:** se queda en moverse, sembrar, regar, recoger y pedido; construir, comer, vender y pescar salen al desbloquearse.
- Pruebas: `npm run lecciones`, `npm run seguir`, `tests/lessons.test.js` y `tests/pinned.test.js`.

## Expediente de estación y cartas 215–218 (v69)
- **Qué es:** tablón y mesa junto al Ayuntamiento, abiertos al terminar el capítulo 5. Seis encargos por estación (24 en total) que se cuentan solos; con 4 sellos, bola y 80 🪙; con 6, pendón, carta y 120 🪙; con las cuatro estaciones, vitrina y cierre. Lo que no dé tiempo sigue al año siguiente (28 días).
- **Dónde está:** lógica en `game/expediente.js` (el sitio, en `game/expedienteSite.js`), acciones en `game/actions/expediente.js`, cartas en `game/story/letters.js`, escena en `scene/Expediente.jsx`, panel en `ui/ExpedientePanel.jsx`.
- **Cómo cuenta:** cada acción añade `...nota(couple, tipo, id, n)` a sus operaciones. Lo que pide cosas distintas se guarda por clave, así que repetir no suma.
- **Datos (opcionales):** `couple.expediente.<0-3>` = `{ n, ok, s4, s6, veces, bola, oro }` y `couple.expediente.cierre`.
- Pruebas: `npm run expediente` y `tests/expediente.test.js`.

## Escuela, molino y torre (v69)
| Sitio | Cuándo | Pide | Da | Con buen gesto |
|---|---|---|---|---|
| Escuela (Celia) | tras su obra, cada semana | 3 cosechas ⭐ distintas | 6 de compost | +1 de compost |
| Molino (Tomás) | tras la tienda, cada día | 1 resto o cosecha por animal (de 3 a 8) | comen todos | +1 de cariño a cada uno |
| Torre (Íñigo) | tras su obra, cada semana | 2 de alerce, 2 de pizarra o 3 cristales | 5 fabricaciones en la mitad de tiempo | la primera, en un tercio |

- Salen en ☀️ Hoy y en 💡 cuando se pueden hacer. «Sin gesto» da el premio principal entero; tras tres buenos sale de memoria.
- **Dónde está:** `game/services.js`, `game/actions/services.js`, `scene/Services.jsx`, `ui/ServiceUI.jsx`.
- **Datos (opcionales):** `couple.services.{school,mill,tower}` y `knack.<uid>.{school,mill,tower}`; los trabajos hechos con la torre llevan `tower: true`.
- Pruebas: `npm run servicios` y `tests/services.test.js`.

## Lecciones de fragua, tierra, semillas, pesca y construir (v70)
| Lección | Cuándo sale sola | Qué hace | Queda hecha |
|---|---|---|---|
| Fragua (Íñigo) | al abrir el gesto de la fragua | fuelle y cuatro golpes; el primero espera con el aro cerrado | al forjar bien |
| Tierra (Celia) | al cosechar o tocar una parcela cansada | enseña las grietas y deja elegida otra semilla de la mochila, compost o descanso | al ver cómo mejora |
| Semillas (Celia) | al elegir 🫙 con una planta madura | guardar la primera semilla y qué vecinas le van bien (no dice la variedad) | al guardar o cruzar |
| Pesca (Pablo) | al coger la caña | lanzar, esperar y tirar; el pez no se escapa y tirar antes solo avisa | con lo primero que salga |
| Construir | al elegir el primer edificio | silueta ya colocada y «Construir aquí»; tocar otro sitio construye allí, como siempre | al construir |

- **A quién no le sale:** a quien ya lo ha hecho según la partida (`mayAuto` en `game/lessons.js`), con `nc_nolessons=1`, o con otra lección, el modo foto o la caña echada.
- **No cambia nada más:** mismos precios, recompensas y probabilidades de pesca. Dato opcional de siempre: `couple.lessons.<uid>.<oficio>`.
- **Repasar:** 🎓 en la barra de cada herramienta, en la fragua y en ⚙️ Ajustes → Lecciones (la de la fragua necesita una pieza en marcha).
- **Dónde está:** reglas en `game/lessons.js`, estado en `store/lessonStore.js`, tarjetas del jardín en `ui/FieldLesson.jsx`, fragua en `ui/Lesson.jsx`, marcas del suelo en `scene/LessonMarks.jsx`.
- Pruebas: `ONLY=6..10 npm run lecciones` y `tests/lessons.test.js`.

## El pueblo, con sitio entre edificios (v71)
| Edificio | Esquina (x, z) | Antes |
|---|---|---|
| Panadería · Capilla | 52, 17 · 70, 8 | igual |
| Ayuntamiento, con la mesa del expediente | 55, 9 | 57, 12 |
| Torre del reloj, con el banco de Íñigo | 67, 16 | 65, 16 |
| Escuela, con los bancales y el parque (ahora detrás) | 73, 16 | 68, 16 |
| Tienda · Café | 50, 27 · 58, 27 | 52, 26 · 58, 26 |
| Casitas de campo | 65, 27 · 49, 40 | 63, 26 · 67, 26 |
| Molino, con el cobertizo al lado | 75, 28 | 73, 27 |
| Marta · Pablo · Luna | 48, 10 · 40, 12 · 42, 28 | 40, 13 · 45, 13 · 46, 19 |

- **Hay al menos cuatro casillas libres entre cada dos.** El mirador, el santuario y los demás puntos de interés no se han movido.
- **Partidas antiguas:** si en el sitio nuevo de un edificio hay algo de la partida (edificio, objeto, tierra arada, planta, mesa o regalo escondido), ese edificio se queda donde estaba, con su mesa, su servicio, su vecino y su camino. Cuando el sitio queda libre, se muda. No se guarda nada.
- **Ya no se puede construir, decorar, arar ni plantar** encima de un edificio del pueblo, de una casa de un vecino, de su puerta ni del parque. Lo que ya hubiera se respeta.
- **El cartel «Cerrado»** solo sale al acercarse (7 casillas).
- **Dónde está:** `game/townLayout.js` (qué va en cada sitio), `game/townPaths.js` (caminos), `game/serviceSites.js` (medidas de los servicios), `scene/paving.js` (losas).
- Pruebas: `tests/pueblo.test.js` (200 semillas).

## El menú de madera (v72)
Seis botones fijos, con objetos hechos en Blender, en vez de los grupos con emojis.

| Botón | Qué hay dentro |
|---|---|
| Mano · Plantar | herramientas directas |
| Construir | Edificios, Decorar, Terreno (con una sola opción, se abre directa) |
| Mochila | Mis cosas, Comer, Dormir, Vestidor |
| Diario | Hoy, Historia, Pedidos, Metas, Renombre, Recuerdos, Álbum, Cartas guardadas |
| Valle | Mapa y vecinos, Mercado, Animales, Pesca, Eventos, Minijuegos, Familia |
| Medalla de gestos | Cámara, Regalos, gestos y lo que se hace entre dos |

- Cada opción aparece en el mismo capítulo que antes (`game/unlocks.js`). Un sello rojo avisa de cartas, historia o metas por recoger; «Nuevo», de lo recién abierto.
- Tocar la barra de energía lleva a dormir; la del pan, a comer. El sonido está en Ajustes.
- **Dónde está:** reparto en `game/menu.js`, barra y tableros en `ui/Menu.jsx`, aspecto en `ui/menu.css`, iconos y marcos en `assets/menu/` (`python tools/blender/menu.py [nombres…]`).
- Pruebas: `npm run menu` (seis pantallas; `ONLY=movil,pc` por partes, `SHOTS=carpeta` con fotos) y `tests/menu.test.js`.
