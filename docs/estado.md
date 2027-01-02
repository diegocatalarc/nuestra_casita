# Estado del proyecto

**Plan vigente: `docs/plan-fases.md`** (aprobado el 27-12-2026).

Última actualización: 2026-11-18 (fin de la sesión en la que se creó este documento). Actualizar al final de cada sesión.

## Qué funciona (verificado en navegador con 2 pestañas en modo demo, salvo indicación)
- Login (Google en modo Firebase / modo demo), crear/unirse a casita por código de 6 caracteres, cambio de casita.
- Mundo 80×80 determinista: casa, río con puente, huerto (arado con surcos), animales y granero, invernadero/hongos, recolección, comer/cocinar/dormir, familia (hijos), buzón, metas semanales, misiones de pareja, recuerdos.
- Chat con globos y ✓✓, Vestidor (muchas opciones y conjuntos), pesca + bote (con pasajera/o), economía (pedidos diarios, mercado, habilidades y mejoras), eventos (festival, visitante, estrellas fugaces), editor de decoración (rotar, recolorear, mover, eliminar), ampliaciones de terreno (este/sur gratis), citas y regalos escondidos, exploración (excavar, cofre semanal, álbum, mina), vecinos y mascotas, crafteo (taller + 4 estaciones, >35 recetas).
- Mundo por descubrir: niebla compartida, pueblo grande al este con vecinos paseando, 15 POIs con premios, mapa 🧭 con hitos de explorador (6/12/20).
- Bilingüe ES/EN; "Novedades" hasta la versión 8 (`ui/news.js`).
- Calidad: 23 tests Vitest pasan, `npm run lint` sin errores (12 avisos de directivas eslint-disable sin uso), build OK, test de humo manual con Playwright OK en la última sesión.
- `game/actions/` dividido por dominio; datos de exploración en `game/exploreData.js`.

## Menú de madera (v72, 02-01-2027)
Aspecto aprobado por la persona dueña sobre maqueta. Probado en modo demo en seis tamaños de pantalla (`npm run menu`). Falta: iPad y móvil de verdad. Siguen con emojis las fichas de dentro de las ventanas, las semillas y los gestos.

## Lecciones de fragua, tierra, semillas, pesca y construir (v70, 02-01-2027)
Tercera y última entrega de la sesión 6. Probado en modo demo con pantallas de ordenador, iPad y móvil (`npm run lecciones`). Falta: iPad de verdad, dos personas a la vez, Firebase real, y llevarlo al artifact y al zip.

## Caña de Pablo y pueblo apretado (02-01-2027)
Avisos de la persona dueña. **Arreglado:** el hilo y el flotador de Pablo se dibujaban siempre; ahora solo mientras pesca (`PabloLine` en `scene/Village.jsx`, lee `npcPos.pablo.anim`). Falta llevarlo al artifact y al zip. **Pendiente de su visto bueno:** separar los edificios del pueblo. Huecos actuales: 1 casilla (reloj–escuela, las dos casitas), 2 (Marta–Pablo, panadería–ayuntamiento, tienda–café, café–casita) y 3 (Pablo–Luna, Luna–panadería); hay prado vacío al norte (z < 11) y al sur (z > 30).

## Expediente, cartas, escuela, molino y torre (v69, 01-01-2027)
Segunda entrega de la sesión 6, con los textos de las cartas aprobados. Probado en modo demo con pantallas de ordenador, iPad y móvil; las partidas creadas con la versión del 13-12-2026 se abren bien. Falta: iPad de verdad y Firebase real. **Sigue:** tercera entrega (lecciones de fragua, tierra, semillas, pesca y construir).

## Lecciones y seguir una receta (v68, 29-12-2026)
Primera entrega de «Aprender con las manos»: arreglos del comienzo, lecciones de la mesa y la olla, 📌 y libro reordenado. Probado en modo demo con pantallas de ordenador, iPad y móvil. Falta: iPad de verdad, dos personas a la vez y Firebase real. **Sigue:** segunda entrega (expediente, escuela, molino y torre); los textos de las cartas 215–218 se enseñan antes de añadirlas.

## Pistas para el jugador (v67, 29-12-2026)
Petición de la persona dueña: ayuda cuando no se sabe qué hacer. 💡, globo de atasco y pasos del Diario explicados. Probado en modo demo (`npm run ayudas`). Falta el iPad de verdad y ver con el uso si los globos salen demasiado o poco.

## Rincones del Bosque Hondo y del Pico (v66, 29-12-2026)
Fase 2, sesión 5: los diez rincones con su actividad, el paso entre árboles y la nieve del Pico (tabla en `docs/03-NUEVAS-FUNCIONES.md`). Probado en modo demo (`npm run bosque`). Falta verlo en el iPad, con dos personas a la vez en un rincón y con Firebase real. **Sigue:** sesión 6, expediente de estación, escuela, molino y torre.

## Olla y fragua con gesto (v65, 29-12-2026)
Fase 2, sesión 4: la olla junto a la Cocina y la fragua nueva, con gesto, sin él y de memoria (tabla en `docs/03-NUEVAS-FUNCIONES.md`). Probado en modo demo (`npm run fogones`), también con pantallas de móvil e iPad. Falta el iPad de verdad, dos personas a la vez y Firebase real.

## Bordes sur y este (v65, 29-12-2026)
Paisaje fuera del mapa, con carga diferida. Queda: algún trazo de contorno donde se corta la neblina en calidad media y alta, y pinos de fuera más verdes en invierno. Sin probar en un iPad real.

## Dormir en un momento (v64, 29-12-2026)
Petición de la persona dueña: dormir pasa en 4 s y no cierra el día antes de las 18:00. Probado en modo demo (`npm run daysum`).

## Rincones de la Costa y el Lago (v63, 29-12-2026)
Fase 2, sesión 3: los diez rincones, colocados y con su actividad (tabla en `docs/03-NUEVAS-FUNCIONES.md`). Probado en modo demo (`npm run costa` y `npm run rincones`). Falta verlo en el iPad, con dos personas a la vez en un rincón y con Firebase real. **Sigue:** sesión 4, olla y fragua con gesto.

## Semillas y variedades (v62, 28-12-2026)
Fase 2, sesión 2: guardar semilla, cruzar cultivos vecinos y las cuatro variedades (Zanahoria Miel, Tomate Farol, Fresa de Nieve y Lechuga Rosada), con cuaderno y nombre propio. Desde ahora cosechar también pasa por `once()`. Probado en modo demo (`npm run semillas`); la escritura de dos plantas a la vez, contra el emulador de Firestore. Falta verlo en el iPad y con Firebase real.

**Fallo anterior, sin tocar:** en `npm run test:rules` falla «recoger algo que es un documento…» con `permission-denied` (ya fallaba en la v61).

## El pueblo cumple (v61, 28-12-2026)
Fase 2, sesión 1: las 25 historias de los cinco vecinos del pueblo y tres tiendas que sirven para algo. Probado en modo demo (`npm run pueblo`). Falta verlo en el iPad y con Firebase real.

## La casita ya no es «de una pareja» (27-12-2026)
Renombre del Valle en lugar de corazones, menú «Juntos», sin buzón, citas, misiones de pareja, besos ni ir de la mano (cifras en `docs/decisiones.md`). Probado en modo demo (`npm run juntos`).

**Queda:** textos de `App.jsx`, `HelpPanel.jsx` y `services/`; las ventajas de los niveles 2 y 6 solo sirven con alguien cerca.

## Materiales y muebles de montaña (v56)
Alerce, pizarra y brezo, y con ellos la estufa de pizarra, el banco de alerce para dos y la mesita del té (`docs/sierra.md`). Probado en modo demo con dos jugadores (`npm run monte`). Falta verlo en el iPad y con Firebase real.

**Propuesto, sin aprobar:** tercer tramo de la Sierra, Las Galerías y la Cumbre de las Dos Horas (`docs/propuesta-sierra-3.md`).

## La Sierra, alta montaña (v55)
Aspecto propio aprobado con una muestra y metido en el juego: prado con brezo, granito, grava, florecillas y cuatro estaciones, en los dos tramos (`scene/alpine.js`, `docs/sierra.md`). Solo cambia el dibujo: ni casillas ni modelos. Falta verlo en el iPad.

## La Sierra se trabaja (v54)
Árboles y piedras de la Sierra se talan y se pican. Pendiente de que la persona responsable decida si hay tercer tramo.

Los árboles y piedras a los que no se llega andando (unos 116, en repisas y laderas) son decorado y dejan pasar el clic.

## Recompensas y pagos una sola vez (27-12-2026)
Todo lo que se cobra o se recoge entre los dos usa `once`/`payOnce` (ver `docs/decisiones.md`). Falta probarlo con la partida real de Firebase y en el iPad. Queda con el sistema antiguo, a propósito, cosechar, recolectar y los productos de los animales.

## En marcha (dic. 2026)
Aprobado por la persona responsable: interiores (hecho, v49), personajes con esqueleto (hecho, v50), carrera y bote de Godot con corazones y modelos de Blender (hecho, v51) y una muestra de una sierra con relieve. El relieve no se mete en el juego hasta que apruebe la muestra.

## Valle, río, huerto y entrada (v48)
Hecho y probado en modo demo: la primera misión se puede completar en cualquier estación y las setas se recogen; paisaje de montañas y acantilados, río con puente de piedra, muelle y barca nueva (`valle.py`); cada cultivo con su planta en cuatro fases (`huerto.py`); entrada al atardecer con vuelo de cámara (`game/intro.js`). Falta verlo en el iPad y con Firebase real. Propuesto y no aprobado todavía: personajes con esqueleto de Blender e interiores.

## Mapa con Blender (v45)
Plan de cuatro partes, solo de aspecto (ni el terreno ni las casillas cambian): **1 árboles, arbustos y rocas (hecho, v45)** · **2 lugares especiales: faro, barco, árbol abuelo, santuario, molino y roca roja (hecho, v46)** · 3 relieve en los bordes que no se pisan · 4 fachadas del pueblo y la casita (hecho, v47: llamadas 821 → 551 en la casa, 1815 → 955 en el pueblo; triángulos 610k → 533k y 1072k → 1044k; medido con el v46 en la misma máquina). Queda solo el 3. Falta ver las fachadas en el iPad. Coste en calidad normal, sin subir (llamadas / triángulos): casa 674 → 614 / 684k → 595k; bosque 394 → 387 / 541k → 507k. Las cifras son orientativas: cada medida genera un mundo distinto. Lugares (v46): árbol 243 → 264 / 451k → 464k; faro 246 → 256 / 335k → 358k; molino 490 → 488 / 702k → 696k. Falta verlo en el iPad.

## Animales de Blender (v44)
Los doce animales tienen modelo y seis animaciones propias, generados con `tools/blender/animales.py` (ver `docs/blender.md`). Granja con 10 animales y 2 monturas en calidad normal: 1230 → 626 llamadas de dibujo, mismos triángulos. Falta verlos en el iPad. Siguiente en el plan: personajes con esqueleto, con el mismo método.

## Tierra Austral (v42) y Libro II
Isla y Libro II (seis capítulos) hechos y probados en modo demo, el libro con dos jugadores (`npm run austral`, `npm run libro2`). Falta verlos en el iPad y con Firebase real. Siguiente en el plan: tareas para dos en el mismo sofá.

## Economía y corazones (v40 y v41)
Hecho en la rama: semillas de pago, calidad, plagas y heladas, pedidos más bajos, animales y adornos con monedas, y nivel de pareja con gestos, escenas y ventajas. Precios aprobados por la persona responsable (25-12-2026). Falta desplegar en el sitio real. Sin probar con Firebase real ni en el iPad. Siguientes puntos del plan (sin empezar): Libro II «juntos», tareas a cuatro manos, misiones con decisiones, música, recortar menús.

## Modelado de personajes y entorno (v39)
Terminado, ocho puntos; cada uno lo revisó un agente sin contexto antes de subirlo. Hecho: 1 pelo, 2 cara, 3 cuerpo y ropa, 4 vecinos, 5 casas, 6 flores y rocas, 7 objetos, 8 terreno. Coste frente a v38 en calidad normal (llamadas / triángulos): casa 950 → 682 / 772k → 742k; pueblo 1853 → 1136 / 1149k → 1222k. Pendiente: verlo en el iPad.

## Mejora gráfica (v38)
Hecho: hierba sin briznas negras, tejados de tejas, nieve posada, plazas sin hierba, paleta de otoño, noche, atardecer y agua (`docs/visual.md`). Revisado con capturas en calidad normal y alta. Pendiente: verlo en el iPad.

## Pedidos 2.0 (rama feature/pedidos-2)
Hecho: pedidos de temporada, pedido grande semanal cooperativo, bonus diario con barra n/4 y pistas de origen. Verificado en demo (entrega, aporte, bonus). Pendiente: pasar `env.season` en TodayPanel, entrada en `news.js`, probar con Firebase real el `inc` anidado `orders.w<N>.<uid>.<item>`.

## A medio hacer / sin verificar
- **Firebase real nunca probado desde estas sesiones** (auth Google, reglas desplegadas, latencia, RTDB). Solo `localBackend`. **[POR CONFIRMAR si la persona usuaria lo probó por su cuenta con `bri-game`.]**
- CI de GitHub (`.github/workflows/ci.yml`) escrito pero **no ejecutado**; además el directorio no es un repo git.
- Revisión visual de los 15 POIs y del pueblo: se miraron 3-4 POIs y el pueblo; **[POR CONFIRMAR]** el resto (cabaña, faro, barco, gruta, etc.) y cómo se ven los marcadores Html (❔ de regalos, etiquetas de zona) bajo la niebla.
- Niebla: **retirada** (v16, petición de la persona usuaria).
- `constants.js` sigue siendo un fichero grande (~600 líneas) con bloques interdependientes.
- Rendimiento no medido en móviles reales (solo swiftshader).

## Bugs y deudas conocidas
- **Claves de i18n = texto español:** cualquier retoque de un texto rompe su traducción sin aviso (la comprobación es `node tools/i18n-missing.cjs`, manual). `en.js` y `en-extra.js` son dos catálogos por acumulación.
- **Lógica de economía en el cliente:** monedas/corazones/límites diarios manipulables. Reglas de Firestore solo validan pertenencia a la pareja, no los valores.
- **Un único documento raíz de pareja** acumula inventario, habilidades, niebla, descubrimientos…: riesgo de límite de 1 MB / ~1 escritura/s con uso intenso. Cada acción hace `commit` inmediato (sin agrupar).
- **Sin migraciones:** `SCHEMA_VERSION = 1` se escribe en la pareja pero no hay código que lo use.
- Acciones tipo "gastar y construir" no usan transacciones: dos clics simultáneos podrían dejar inventario negativo. **[POR CONFIRMAR: reproducir]**
- `commit` solo muestra un toast ante error; sin reintentos ni cola offline.
- `tools/i18n-*.cjs` dependen de `@babel/parser`/`traverse` (solo transitivas) y de `tools/keys.frozen.json`: herramienta histórica, no mantenida.
- Fichero `nuestra-casita-web.zip` en la raíz es un artefacto de despliegue (ya en `.gitignore`).
- Credenciales: ver sección Seguridad más abajo.
- Notificaciones solo funcionan con la pestaña abierta.
- `docs/02-ARQUITECTURA.md` §12 (hoja de ruta) está desactualizada (lista "tests unitarios" como pendiente) y no refleja las ~15 colecciones nuevas.

## Seguridad / secretos (revisado)
- `.gitignore` excluye `node_modules`, `dist`, `.env*` (salvo `.env.example`), `.firebase/`, logs, `*.zip`.
- Existe `.env.local` local con una **clave de API web de Firebase** (proyecto `bri-game`). No está versionada (no hay `.git`; no se pudo revisar historial). Las claves web de Firebase no son secretas por diseño (se incrustan en el bundle: aparecen en `dist/` y en el zip ya entregado), pero la protección real son las reglas de Firestore/RTDB y los dominios autorizados de Auth. **[POR CONFIRMAR: restringir la clave por dominio en Google Cloud y revisar dominios autorizados.]**
- No hay otros secretos en `src/`.

## Historia del Valle (integrada, 2026-11-20)
Integrado y probado en `casita-sync`: motor de misiones, contenido (7 capítulos, diálogos, 5 historias de amistad nuevas sin conectar), proyectos del pueblo (rotos/arreglados), Diario del Valle, tarjeta en Hoy, vecinos con rutinas y diálogo (el ❗ indica a quién hablar), plaza viva y emotes. Pruebas: 179 unitarias + e2e `smoke`, `story`, `emotes`.
**Pendiente de la historia:** conectar la amistad/regalos de los 5 vecinos nuevos (hoy solo Marta, Pablo y Luna), probar el Festival (dos conectados al atardecer) con dos jugadores reales, «sentarse juntos» en un banco, balance de recompensas jugando. **No probado en iPad real ni con Firebase real.**

## Próximos pasos (por prioridad)
0b. **Reglas de Firestore endurecidas** (rama integrada, `docs/seguridad.md`): 38/38 pruebas con emulador. **Falta:** probar con Firebase real y desplegar con `firebase deploy --only firestore:rules` (decisión de la persona responsable).
0. **Auditoría de sistemas** (`docs/auditoria-sistemas.md`): decidir la tabla de recortes. Hecho: controles táctiles (v10). Hecho también: panel «Hoy» (v12), tutorial ampliado (11 pasos), corazones con sumidero real (decoración del corazón, v11) y Mapa dentro de Explorar. En curso: pulido de modelos `feature/pulir-love-parts`.
1. **Inicializar/recuperar el repo git** y dejar CI funcionando (rama `main` protegida, trabajo en `feature/*`).
2. **Probar con Firebase real** (dos cuentas, dos dispositivos) y desplegar reglas; anotar fallos aquí.
3. **Reglas de Firestore con validación de campos** (rangos de `coins`/`hearts`, tamaños) y/o Cloud Functions para recompensas.
4. **Claves de i18n estables** (`explore.map.title`) + un solo catálogo por idioma + comprobación automática en CI.
5. **Rendimiento:** `React.lazy` para paneles poco usados (Crafteo, Citas, Mapa, Showroom), `InstancedMesh` para árboles/props, selectores `useGame` más finos, culling por distancia; medir en móvil.
6. **Escrituras:** agrupar/debounce de `inc` frecuentes; transacciones donde se gasta y crea; reintentos y aviso de "sin conexión".
7. **Notificaciones push** con la app cerrada (FCM + Functions).
8. Migraciones de esquema usando `SCHEMA_VERSION`.
9. Nuevas funciones aplazadas: cocina cooperativa, aniversarios/cápsula del tiempo, mover/eliminar edificios.
10. Accesibilidad (ARIA, teclado en paneles, contraste).

## Tareas aptas para delegar a un modelo más barato
Cada una: acotada, bajo riesgo, criterio de "listo" comprobable.
1. **Tests de `logic.js`:** añadir casos a `tests/logic.test.js` para `cropInfo`, `validateBuilding`, `validateDecor`, `rollCatch` (pasando `rnd` determinista), `recipeStatus`, `craftDur`, `animalStats`. *Listo:* `npm test` verde y ≥15 tests nuevos, sin tocar `src/`.
2. **Limpiar los 12 avisos de lint** (`npx eslint src --fix` solo para "Unused eslint-disable directive"). *Listo:* `npm run lint` sin avisos y `npm run build` OK; diff solo elimina comentarios.
3. **Test de integridad de contenido:** que todo item de `RECIPES`, `DECOR`, `COLLECT`, `PRICES`, `STATIONS` referencia ids existentes en `ITEMS`/`CROPS`. *Listo:* test en `tests/` que falla si se rompe una referencia.
4. **Test de i18n:** que `node tools/i18n-missing.cjs` devuelva vacío, como test Vitest (reimplementando la lógica en `tests/`). *Listo:* test verde ahora y rojo si se añade un `t("x")` sin traducir.
5. **Actualizar `docs/02-ARQUITECTURA.md`:** lista real de colecciones (`COLLECTIONS` en `initialState.js`), estructura `game/actions/`, hoja de ruta §12. *Listo:* cada ruta/archivo citado existe.
6. **Unificar `en.js` y `en-extra.js`** en un solo catálogo ordenado alfabéticamente sin perder claves. *Listo:* mismo número de claves, `node tools/i18n-missing.cjs` vacío, build OK.
7. **Script `npm run smoke`** con Playwright (instalar como devDependency) que arranca el dev server, crea partida demo y falla ante cualquier `pageerror`/`console.error`. *Listo:* `npm run smoke` verde; documentar en AGENTS.md.
8. **Revisión visual POIs:** con `?debug=1`, teletransportar a cada POI de `world.pois` y guardar una captura; listar los que se vean mal. *Listo:* informe en este fichero, sin cambiar código.

## No delegar (requiere criterio o permiso)
Cambios en `worldGen.js`, reglas de Firebase, esquema de datos, balance de economía, claves de i18n existentes.

## Historia del Valle: contenido del Libro I (rama feature/historia-contenido)
- Hecho: `story/chapters.js` (7 capítulos × 3 pasos, recompensas, cartas), `story/dialogue.js` (≥14 líneas por vecino según hora/clima/estación/capítulo/amistad, `lineFor`, `GREETINGS`, `firstMeeting`, `STORIES_NEW` con 5 historias × 5 vecinos), `characters.js` enriquecido (bio, likesText, quirk, likes), `en-historia.js` completo, `tests/story-content.test.js`.
- Para el motor/integración: fusionar `STORIES_NEW` con `STORIES`; ids de proyecto: fountain, bakery, store, schoolgarden, cafe, clocktower; flags de recompensa: village:lamps, shop:bakery, shop:store, school:swings, cafe:art, clock:spring, event:market.
- Falta: validar con el motor real `together`/`dusk` y las recompensas extra (`flag`, `title`); revisar el tono en pantalla.

## Taller sencillo (rama feature/crafteo-simple)
- Hecho: 10 recetas básicas por defecto, recogida automática, modo Avanzado plegado, Hoy y tutorial actualizados, tests/craft-simple.test.js, en-crafteo-simple.js. Probado en navegador (demo): taburete de principio a fin, trabajo antiguo (Tablón) con Recoger, interruptor avanzado.
- Falta: aviso en Novedades (`news.js`, lo toca el chat principal); probar en iPad real; decidir balance de las prendas.

## Motor de misiones de la historia (rama feature/historia-motor)
- **Hecho:** `src/game/story/conditions.js` (los 9 tipos de condición, puros; `presenceMet` para together/dusk), `engine.js` (`currentChapter`, `chapterStatus`, `canClaim`, `nextStep`…), `src/game/actions/story.js` (`startStory`, `completeStep`, `storyTalk`, `claimStoryChapter`, `tickStory`), `src/ui/StoryPanel.jsx` (panel `'story'`, «Diario del Valle»), `tests/story-engine.test.js` (+ fixtures), `src/i18n/en-motor-historia.js`. `tickStory()` ya se llama en el tick de 1 s de `App.jsx`. `src/game/story/chapters.js` es un placeholder vacío (`CHAPTERS = []`): lo reemplaza el chat de contenido.
- **Decisiones:** (1) la acción se llama `claimStoryChapter` porque `claimChapter` ya existe en `neighbors.js` (amistad) y chocaba en `actions/index.js`. (2) Los pasos se guardan anidados (`story.steps.<cap>.<paso>`), porque en una ruta con puntos no cabe la clave plana «cap.paso» de la biblia; el motor lee ambas formas. (3) `tickStory` arranca la historia sola (con la base de contadores) cuando `CHAPTERS` no está vacío. (4) Presencia: `plaza` = ambas a ≤9 casillas de (60,19.5), `clock` ≤6 de (65,16), `bench` junto a los bancos del pueblo viejo, `chat` = pareja conectada y chat abierto, `dusk` = hora 18-21 y pareja conectada **[POR CONFIRMAR coordenadas y qué significa `chat`]**.
- **Falta:** montar `StoryPanel` en `HUD.jsx` (`panel === 'story'`, botón de menú) y entrada en `news.js` + `docs/03-NUEVAS-FUNCIONES.md` (chat principal); que el diálogo llame a `storyTalk(npcId)`. Limitación: si las dos personas reclaman a la vez desde dos dispositivos no hay transacción y podría pagarse dos veces (el doble clic en un mismo dispositivo sí está protegido).
## Vecinos vivos (rama feature/vecinos-vivos)
- **Hecho:** los 8 vecinos de `CAST` siguen una agenda diaria por hora de juego (`game/story/routines.js`): salen de casa, caminan hasta su puesto, charlan en la plaza (💬), pasean por la Calle Mayor, comen en casa, se sientan en los bancos y se retiran por la noche. Con lluvia/tormenta se quedan en el portal o dentro. Se dibujan en `scene/Npcs.jsx` (sustituye al `Neighbor` estático de `Village.jsx`). Tocar a un vecino → la persona camina hasta él (`goAndDo`) y se abre `ui/DialogueModal.jsx` (charlar cuenta amistad una vez al día vía `talkNeighbor`; «Regalar» abre el panel de vecinos solo para Marta, Pablo y Luna).
- **Todo se calcula desde la hora** (sin guardar posiciones): ambas personas ven a cada vecino en el mismo sitio. Rutas precalculadas una vez por mundo con `findPath`; luego solo se interpola.
- **Tests:** `tests/routines.test.js` (rutas sobre mundos de 4 semillas: puntos transitables, nadie pisa casillas bloqueadas, charlas con interlocutor cerca, determinismo, lluvia).
- **Punto movido:** el puesto de Pablo (38.4, 17.5) caía en agua (el embarcadero está sobre casillas bloqueadas): ahora pesca desde (39.5, 17.5), en la orilla. Los `stops` de characters.js de los 5 vecinos nuevos ya eran transitables.
- **Diálogo provisional:** `game/story/dialogueStub.js` (no es contenido final). `DialogueModal` usa solo `lineFor` de `game/story/dialogue.js` en cuanto exista y lo exporte (`import.meta.glob`); para forzar el stub: `FORCE_STUB = true`.
- **❗ sobre el vecino:** `hasNews(npcId, state)` en `routines.js`: cartas en `couple.story.pending` (array de ids u objeto `{id:true}`) o capítulo de amistad por reclamar (Marta/Pablo/Luna). El motor de misiones debe conectar aquí (una función).
- **Pendiente / sin verificar:** rendimiento en iPad real (solo swiftshader); que `couple.npc.<id>.{met,talkedDay}` del contrato lo escriba el motor al abrir el diálogo (aquí solo se usa `friends.<id>.talkDay`); entrada en `news.js` y sección en `03-NUEVAS-FUNCIONES.md` (las lleva el chat principal); los vecinos no se esquivan entre sí; si cambia el mundo en caliente (nodos que rebrotan) las rutas no se recalculan hasta cambiar de casita.
- **Hooks de prueba:** `?debug` expone `window.__npcs`; `window.__npcHour = <hora>` fija la hora de los vecinos (para capturas).
## Historia narrada (v18)
- **Hecho:** escenas narradas, director, guía de objetivo con flecha y 📍, misión dentro del diálogo, repetir escenas desde el Diario. Ver «Escenas narradas» en `docs/historia.md`. Tests: `tests/story-scenes.test.js` (guion completo, director, objetivo) y `npm run scenes` (e2e).
- **Por verificar a mano:** lectura cómoda en iPad (tamaño de texto), que el banner de objetivo no tape otros elementos en pantallas estrechas, escenas con las dos personas conectadas.
## Sin niebla del todo + pantalla de carga (v19)
- Quitados `<fog>`, bruma de suelo, clima `fog` y botón ✨. Añadida pantalla de carga con botón «Entrar al valle». Tests: `tests/boot.test.js`; el e2e `npm run scenes` comprueba la pantalla de carga.

- Mejora gráfica (rama `claude/magical-hypatia-0ge0v2`): fases 1–6 del `plan-graficos/PLAN.md` hechas (detalle en `docs/visual.md`). Pendiente: medir en iPad real (hierba, gradación HTML), decidir si «Media» por defecto en iPad, SSAO/rayos de sol en «Alta».

- Peticiones nuevas (dic. 2026), en este orden: 1) resumen del día ✅; 2) transporte: caballo/burro ✅ y postes de viaje rápido ✅; quedan tándem y carro; 3) crafteo ligado a la historia ✅ (Obras del Valle); 4) mapa mucho mayor ✅ (120×120, 4 zonas nuevas, v32; rendimiento en iPad por confirmar); 5) Godot: minijuegos ✅ (Carrera del burro, v33; ver docs/godot.md). Ideas de más minijuegos: pesca de farolillos, juego a dos en tiempo real.

- Economía dinámica hecha (v30, ver `docs/03-NUEVAS-FUNCIONES.md`). **Balance por confirmar con la partida real** (gastos, saturación, cooperativa).

- **Dic. 2026 · v34 Bordes del valle:** cerca de madera + neblina en lugar del blanco en zonas sin comprar y en el final del mapa; arreglado bajar del bote en islas lejanas (límite 48 heredado). La persona prefirió NO cargar el mapa por zonas con pantallas de carga (ya se descarta por bloques lo que no se ve).
- **Dic. 2026 · v35 Más animaciones:** 8 emotes nuevos (16 en total), cabeza articulada, gestos en reposo, mirar a la pareja al hacer gestos cariñosos. Pendiente posible: animaciones de pareja sincronizadas (darse la mano, chocar los cinco).
- **Dic. 2026 · v36 Animaciones de pareja + cámara y álbum:** ver docs/03. Sin probar en iPad ni con dos dispositivos reales por Firebase (solo dos pestañas demo). Siguiente idea acordada como posible: mapa del tesoro partido en dos.
- **Dic. 2026 · v37 Remar juntos (Godot) y cocinar a dúo:** ver docs/03. Probado con dos pestañas demo; falta con dos dispositivos reales (el margen de 0,45 s para «a la vez» puede necesitar ajuste según el retraso) y en iPad.

## La Sierra (v52, primer tramo)
Hecho el primer tramo de la zona con alturas (aprobado por la persona responsable): `npm run sierra` lo recorre entero. Detalle en `docs/sierra.md`. **Falta:** probarlo en un iPad de verdad y con dos personas por Firebase.

## La Laguna Espejo (v53, segundo tramo de la Sierra)
Hecha y probada en modo demo con dos pestañas (`npm run laguna`): túnel, compuerta, hito diario, termas, trineo y escala tercera. Detalle en `docs/sierra.md`. **Falta:** verla en un iPad y con dos personas por Firebase, sobre todo cómo se ve bajar en trineo a la pareja con retraso de red. Para un tercer tramo habría que recortar triángulos antes. Si los dos pagan la compuerta o el trineo en el mismo instante se cobra dos veces, como en el puente: `commit` no tiene transacciones.

## El Valle es para cualquiera (v57, fase 1 del plan)
Hecho: Renombre en lugar de corazones, menú «Juntos», historia en solitario, copia de seguridad y partida de prueba (ver docs/03). **Sin probar:** iPad y Firebase real. **Queda:** las historias de Marta, Pablo y Luna y las novedades antiguas (v1–v56) no se han reescrito; la cuna sigue en Decorar; los premios del festival se calcularon para dos personas; «Para Bri 💗» del aviso de instalación se deja hasta que decida la persona dueña. Lo siguiente es la mesa de 3×3, con imagen de muestra antes de construirla.

## Mesa de trabajo (v58, fase 1 del plan)
Hecha; ver docs/03. **Sin probar:** iPad real (fluidez y arrastre con el dedo) y Firebase real. Al abrir una página del libro se ve un momento el emoji antes del dibujo. Sigue en la fase 1: tierra viva, rotación, compost y calidad en la cocina.

## Tierra viva y compost (v59, fase 1 del plan)
Hecho; ver docs/03. **Sin probar:** iPad real y Firebase real. Los números (cansancio, compost) son estimaciones: ajustar en `game/soil.js` según cómo se note al jugar. Para cerrar la fase 1 falta la calidad en la cocina.

## Calidad en la cocina (v60, cierra la fase 1 del plan)
Hecha; ver docs/03. **Sin probar:** iPad real y Firebase real. La fase 1 queda completa; sigue la fase 2 (proponer antes de construir). Posible ampliación: huevos y leche ⭐ según el cariño a los animales.

## El pueblo, con sitio (v71)
Hecho en `feature/pueblo`; ver docs/03. Cada edificio se aparta de los demás. Si una partida tiene algo en un sitio nuevo, ese edificio se queda en el de antes, y también los que chocarían con él. **Sin probar:** iPad real, Firebase real y la partida de verdad: puede que algún edificio se quede en su sitio de antes si ya hay algo en el nuevo. El fallo intermitente de `npm run solo` en «c3.c: la escena cuenta que ha venido Tomás» era de la prueba: pasaba de página aunque no hubiera leído el texto.
