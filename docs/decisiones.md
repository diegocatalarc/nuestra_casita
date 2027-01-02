# Bitácora de decisiones

Formato: qué elegimos / qué descartamos / por qué. Lo que no se pudo confirmar va como **[POR CONFIRMAR]**. Más reciente abajo dentro de cada bloque.

## Arquitectura

## Backend intercambiable (Firebase / local)
- **Elegimos:** una interfaz única (`getBackend()`: auth, couple, `write(ops)`, subscribe, presencia) con dos implementaciones: `firebaseBackend` y `localBackend` (localStorage + BroadcastChannel).
- **Por qué:** se puede jugar y testear con dos pestañas sin proyecto Firebase ni red. Mantener las dos con la misma semántica de ops (`set/del/inc/patch`).
- **Cuidado:** si cambias una, cambia la otra.

## Sin servidor de juego: simulación perezosa + cliente "tonto"
- **Elegimos:** estado en Firestore + una `seed`; crecimiento, hambre, producción y reaparición de recursos se calculan al leer con marcas de tiempo. Presencia de alta frecuencia en Realtime DB (efímera).
- **Descartamos:** Cloud Functions / ticks de servidor (coste y complejidad; sigue en la hoja de ruta, ver `docs/estado.md`).
- **Consecuencia conocida:** todas las reglas (monedas, corazones, límites diarios `HEART_RULES`) corren en el cliente → se pueden manipular. Aceptado de momento por ser un juego de pareja.

## Mundo determinista por semilla y día UTC
- **Elegimos:** terreno, POIs, pedidos, eventos, excavaciones, cofre semanal, rivales del concurso… salen de `seed + día UTC` (`mulberry32(hashStr(...))`). Las dos personas ven lo mismo sin sincronizar nada.
- **Descartamos:** guardar esos datos en Firestore (más escrituras, riesgo de divergencia).
- **No repetir:** no usar `Math.random()` para nada que ambos deban ver igual.

## Ampliación del mundo sin romper partidas
- **Elegimos:** `MAP=80`, `MAP_BASE=50`; la generación base 50×50 queda intacta y las ampliaciones vienen de `expandZone`/`withFree`. `TILE.VOID` marca zonas bloqueadas.
- **Por qué:** las partidas guardadas dependen del terreno exacto de la semilla.
- **Zonas:** este y sur son `free:true` (sin comprar; la persona usuaria pidió más espacio gratis); sureste cuesta 900 monedas + 8 cristales (`ZONES` en `constants.js`).

## Modelos procedurales en vez de assets
- **Elegimos:** objetos/edificios/POIs como listas de piezas `[forma,pos,tamaño,color,opts]` (`PartsModel`), con AO horneado en vértices (`rbGeo`), sombras de contacto y materiales nocturnos compartidos (`scene/nightmats.js`).
- **Por qué:** cero descargas, estética coherente low-poly, fácil de añadir y de animar. Los únicos assets externos son modelos Kenney (licencia en `public/models/LICENSE-Kenney.md`).
- **Descartamos:** una sala de pruebas ad hoc por objeto → se creó `?showroom` para revisarlos aislados.

## Colecciones nuevas
- **Elegimos:** una subcolección por sistema (gifts, crafts, soil…). El comodín de reglas `/{collection}/{docId}` evita tocar reglas. Receta de alta en AGENTS.md → Zonas sensibles.
- **Chat:** consulta `orderBy('at') + limitToLast(150)`.

## Niebla de exploración compartida
- **Elegimos:** celdas de 4×4 casillas, estado en `couple.explored` como cadena de 400 caracteres `0/1` (mezcla con `mergeStr`, nunca pierde lo local), escritura limitada a 1 cada 3,5 s. Las nubes son un `InstancedMesh` (4 puñados por celda) que se encogen al descubrir.
- **Por qué:** pocas escrituras y un solo documento; descubrir es cosa de la pareja, no individual. (Motivo exacto frente a alternativas **[POR CONFIRMAR]**; no se probó otra.)
- **Petición del usuario que originó esto:** "pueblo más grande, mapa que se descubre al avanzar, cosas en el camino" → pueblo al este (`TOWN`), 15 POIs, mapa 🧭.

## Niebla: rendimiento (2 intentos)
- **Problema (usuario, dos veces):** la niebla hacía el juego ir a tirones; sin ella iba mucho más fluido.
- **Intento 1 (insuficiente):** seguían siendo ~1.200 nubes 3D instanciadas; se les quitó la iluminación, se hizo culling y se descubrió a 5 Hz. Mejoró (≈ +50 % → +6 % en swiftshader) pero el usuario seguía notándolo en su dispositivo real.
- **Elegimos (versión actual, `scene/Fog.jsx`):** 1 plano (calidad baja) o 2 (calidad alta) con shader. Una textura diminuta CH×CH guarda qué celdas están sin descubrir (se sube solo cuando cambia); el contorno se deforma con ruido y se suaviza en el shader; cada plano muestrea la máscara en el punto del suelo que tapa (`uF`, dirección de cámara) para corregir la perspectiva isométrica; si todo está descubierto no se dibuja. Coste fijo, sin objetos 3D por celda.
- **Aspecto:** la textura de ruido lleva en el canal G cúpulas tipo Worley; el shader las ilumina con 3 tonos (sombra azulada, medio, luz) para que los bordes y el relieve parezcan lóbulos de nube dibujados, no una bruma plana. Se compara con las nubes 3D de la primera versión: más plano, mismo carácter. El usuario aclaró que le gustaba el aspecto de las nubes pero no su coste.
- **Cuidado:** el material es un `ShaderMaterial` con `#include <tonemapping_fragment>` y `<colorspace_fragment>` para verse igual con y sin postproceso. Los colores se mantienen por debajo del umbral del Bloom (0,82) para que la niebla no brille.
- **Medición:** swiftshader, caminata de 9 s: con niebla 768–783 ms/imagen, sin niebla 769 (calidad baja); 1212 vs 1194 (calidad alta). Dentro del ruido. **[POR CONFIRMAR en el dispositivo del usuario]**.
- **Posible fuente de tirones restante:** al descubrir un lugar se montan de golpe sus mallas (pueblo, POIs) y se suben a la GPU; no se ha medido. Si persiste, precargar los lugares antes de que se despeje la niebla.

## Props del pueblo viejo vs. terreno del jugador
- **Problema (usuario):** una fuente apareció encima de un invernadero ya construido. El pueblo viejo (`VILLAGE`) está sobre terreno construible y `validateBuilding` no sabía de sus props.
- **Elegimos:** `game/villageProps.js` con huellas de fuente/bancos/puesto/adoquines: (a) `validateBuilding` rechaza obras nuevas encima (fuente, bancos, puesto); (b) en partidas ya existentes el prop se oculta y deja de colisionar si hay un edificio del jugador encima. Las casas de los vecinos no se ocultan **[POR CONFIRMAR si también se solapan casos reales]**.

## Cosechar muchas veces (carrera entre clic y snapshot)
- **Bug (usuario):** se podía cosechar un cultivo casi infinitamente y tardaba en desaparecer.
- **Causa:** las acciones comprueban el store ("¿está listo?"), escriben a la nube y el store solo cambiaba cuando volvía el snapshot. Durante esa latencia el cultivo seguía "listo" y cada clic cobraba otra vez (también valía para recursos y animales).
- **Elegimos:** `commit()` aplica al instante en el store las operaciones `set` sobre `crops`, `nodes` y `animals` (actualización optimista) y las deshace si la escritura falla (`game/actions/core.js`).
- **Descartamos:** un bloqueo por clave con temporizador (no refleja el estado real) y transacciones (más caras; siguen siendo una opción para la carrera *entre las dos personas*).
- **Sigue abierto:** si ambas personas cosechan la misma planta en el mismo instante, los `inc` de ambas se suman. **[POR CONFIRMAR si importa]**
- **Probado:** con 3 s de latencia simulada y 6 clics en 1,5 s: 1 escritura de cosecha y +1 lechuga.

## Chat fuera del menú y menús con descripciones
- **Petición del usuario:** el menú no era intuitivo y el chat debía estar fuera y a mano.
- **Elegimos:** botón flotante fijo (`ChatFab`) con vista previa del último mensaje sin leer y atajo Enter; menús como lista con una línea de descripción por opción; "Ayuda" deja de ser grupo (queda el ⚙️ en el rincón junto a sonido/efectos). Se renombró "Casita" a "Hogar" y se movió Eventos y Mapa dentro de Mundo.
- **Descartamos:** dejar el chat en "Pareja" con un badge (seguía a dos clics).

## Detalle visual y rendimiento
- **Textura de grano del terreno:** con `anisotropy = 4` costaba ≈ +20 % de tiempo por imagen en la prueba con swiftshader; con `anisotropy = 1` el coste desaparece en la medición (ruido ≈ ±5 %). **No volver a subir la anisotropía sin medir** (`?nofog` y `bench` en una sesión de pruebas; el script de medición no está en el repo).
- Todo lo añadido usa instancias o una textura; no se añadieron mallas sueltas.

## Controles táctiles (iPad)
- **Problema:** una de las dos personas juega en iPad sin teclado; la cámara solo giraba con Q/E y hacía zoom con la rueda (ver `docs/auditoria-sistemas.md`).
- **Elegimos:** pellizco = zoom y giro de dos dedos = girar cámara (listeners de puntero en el canvas, `scene/CameraRig.jsx`); botones en pantalla ＋ － ↺ ↻ (`ui/TouchControls.jsx`, solo en pantallas táctiles); estado de cámara compartido en `game/cameraControl.js`; Abrazar y Saludar pasaron al menú Pareja. Tras un gesto de dos dedos se ignoran 350 ms los toques sueltos para no caminar al soltar.
- **Probado:** emulación táctil en Chromium (CDP): botón ＋, pellizco, giro; el jugador no se mueve. **[POR CONFIRMAR en un iPad real / Safari]**: rendimiento, gestos y conflicto con los gestos del sistema.

## Fallos de iPad reportados por la persona usuaria (v14)
- **«Solo me muevo si toco algo, no el suelo» y «no puedo plantar»:** el toque en el suelo se ignoraba mientras `gesture.until` estuviera en el futuro. Se contaban los dedos con eventos de puntero; un `pointerup` perdido dejaba dedos «fantasma» y el gesto quedaba activo hasta 60 s. Los objetos (gallina) no pasaban por esa comprobación, por eso sí respondían. **Arreglo:** eventos `touch` (`e.touches` refleja los dedos reales) y la ventana del gesto caduca sola (≤ 400 ms tras la última actividad). No volver a contar dedos a mano ni usar ventanas largas.
- **«Mi personaje va muy lento»:** el movimiento usaba `dt = min(dt, 0.05)`: por debajo de 20 fps el juego iba a cámara lenta. Ahora el movimiento usa el tiempo real (hasta 0,5 s) en subpasos de ≤ 50 ms. Además, en pantallas táctiles los efectos (postproceso) empiezan apagados y el `dpr` máximo es 1,5; se activan con ✨.
- **Mover la cámara por el mapa:** un dedo arrastrando (solo con Mano/Plantar/Pesca, no en Construir/Decorar) o dos dedos; la cámara vuelve sola al caminar y el botón 🎯 la recentra. Estado en `camTarget.px/pz`.
- **Pruebas:** `tests/e2e/touch.mjs` ahora comprueba toque en el suelo, toque tras un gesto, arrastre y plantar. **[POR CONFIRMAR en iPad real]**.

## Niebla retirada definitivamente (v16)
- **Decisión de la persona usuaria:** «quitaría la niebla definitivamente». Se eliminaron `scene/Fog.jsx`, `game/fog.js`, la escritura de `couple.explored`, `fogVer` y los tests de niebla. El Mapa ya no se cubre; los lugares secretos se siguen descubriendo al acercarse (`discovered.*`). `Reveal` se conserva como envoltorio que siempre dibuja.
- **Coste:** el pueblo y los rincones ahora siempre se montan (~+10 % de tiempo por fotograma en el banco de pruebas por software). Las secciones anteriores sobre la niebla quedan como historia: no repetir el intento.
- **Datos antiguos:** el campo `explored` de partidas guardadas queda sin uso (inofensivo).

## Producto y diseño

## Cada función nueva lleva aviso en el juego
- **Regla fija pedida por el usuario:** modal "Novedades" (`ui/news.js`) + badges 🆕, y entrega con zip nuevo para Netlify. Ver AGENTS.md.

## Barra de herramientas agrupada en menús
- **Elegimos:** menús (Casita, Pareja, Mundo, Comercio, Ayuda) en `HUD.jsx`. El usuario dijo "sí" a agruparlos cuando la barra se llenó de botones.

## Pueblo "con poco espacio" fue rechazado
- **Qué pasó:** una primera versión del pueblo (`VILLAGE=[39,9,50,23]`, junto a la casa) pareció pequeña al usuario.
- **Decisión:** se mantiene el pueblo viejo (tras `Reveal`), y se añade un pueblo grande al este (`TOWN=[51,7,79,33]`) más la niebla. No volver a acotar el pueblo a un recinto pequeño.

## Crafteo y estética
- **El usuario eligió** el sistema de crafteo ("me interesa un sistema de crafteo") y luego pidió pulido estético tomándose el tiempo necesario. Los surcos del huerto se rehicieron: las primeras crestas parecían tablones de madera; quedaron como montículos de tierra alargados, uno por fila y casilla.

## Idiomas
- **Elegimos:** el texto en español es la clave de `t()`; inglés en `en.js` + `en-extra.js`; cambiar idioma **recarga la página** (el contenido se evalúa al cargar). Detecta el idioma del dispositivo.
- **Deuda:** claves frágiles (ver `docs/estado.md`). Una codemod histórica en `tools/i18n-*.cjs` envolvió los textos en `t()`.

## Despliegue y entornos

## Artifact de Claude = solo demo
- La versión publicada como Artifact no puede usar Firebase (CSP). Se compila con `vite build --base=./` y se genera `dist/page.html` a mano. **No sirve para probar multijugador real.** El proceso de publicación lo hacía el asistente con la herramienta Artifact (no está scripteado en el repo).
- **Netlify:** el usuario sube `dist` (zip sin `page.html`, build con base `/`). **[POR CONFIRMAR: dominio, y si Firebase está configurado allí]**.
- **No verificado:** nunca se probó contra un Firebase real desde estas sesiones; el multijugador solo se probó con dos pestañas en modo demo.

## Errores cometidos y qué no repetir
- **`t is not a function` al crear terraza:** una variable local `const t` tapaba la función i18n `t`. Usa otro nombre (`tl`).
- **`PRICES` no definido (TDZ) en `constants.js`:** bloques que usaban `PRICES` antes de definirlo. Mantener el orden (COLLECT antes del bloque Economía; entradas de PRICES añadidas después de `PRICES`).
- **Doble `onClick`** en `DecorItem`: fusionar los manejadores (cama + estación).
- **Editor de decoración:** (a) el listener de arrastre se registraba tras un render y perdía clics rápidos → ahora un `pointerup` permanente; (b) el `onClick` del plano deseleccionaba justo tras soltar → guarda `lastDrop`.
- **Vista previa "corrupta" al cambiar de tipo:** rotaciones viejas en `PartsModel` → `key={tipo}`.
- **`</Suspense>` duplicado** al insertar `<Fog />` en `GameCanvas.jsx`.
- **Cofre semanal se renovaba en domingo** (`weekIdx` con offset de 3 días en vez de 4): detectado por el primer test de Vitest; corregido (puede dejar abrir un cofre extra en la transición).
- **División de `actions.js` con script:** el análisis de nombres ignoró `...NOMBRE` (spread) y faltó un import (`DISCOVERIES_FIXED`) → pantalla en blanco en runtime aunque `vite build` pasaba. **Por eso existe `npm run lint` (no-undef): ejecutarlo siempre tras mover código.** `vite build` NO detecta nombres sin definir.
- **`constants.js` solo se partió en `exploreData.js`:** los demás bloques se referencian entre sí y el orden de evaluación importa.
- **Capturas engañosas** ("láminas" en vez de modelos) eran fotos a medio cambio de tipo: esperar ~1700 ms antes de capturar.

## Pruebas (cómo se verificó lo visual)
- Playwright + Chromium con swiftshader contra `vite --port 5173` (a veces el servidor se cae: relanzar con `nohup npx vite --port 5173 &`). Es lento: `nc_fx='0'`, viewport pequeño, espera por polling dentro de `evaluate`. Con dos páginas WebGL se arrastra. Los scripts de Playwright **no están en el repo** (vivían en el scratchpad de las sesiones).
- Hooks de test: `?debug=1` → `window.__nc.runtime.me.x/z` para teletransportar al jugador, `window.__camTarget.zoom`, `useGame.getState()`.
- Atajo del entorno del asistente: `sleep` suelto bloqueado; no usar `pkill -f` con patrones que casen con la propia shell.

## Ideas descartadas o aplazadas
- **Aplazadas (el usuario aún no las eligió):** minijuego cooperativo de cocina, aniversarios/cápsula del tiempo, mover/eliminar edificios (decoración sí se puede), notificaciones push con la app cerrada (hoy solo con la pestaña abierta).

## Pedidos 2.0 (pedido semanal)
- La estación puede cambiar a mitad de semana (`SEASON_MS`), pero el pedido grande se guarda (`orders.w<N>.need`) en el primer aporte para que no cambie bajo los pies de la pareja; mientras nadie aporta se recalcula con la estación actual.
- El progreso vive en `couple.orders` con clave `w<weekIdx>` (no choca con las claves de día ni activa el paso de tutorial «completa un pedido», que busca un uid como valor directo).
- `TodayPanel.jsx` (no tocado) sigue llamando `dailyOrders(seed, day)` sin estación: solo cuenta huecos entregados, así que el contador es correcto; conviene pasarle `env.season` y el bonus cuando se integre.

## Taller sencillo (crafteo demasiado complejo)
- **Problema (usuario):** el crafteo (estaciones + cadenas de materiales + nivel + esperas) era tan complejo que no se usaba.
- **Elegimos:** `SIMPLE_RECIPES` aparte (ids `s_*`, `simple: true`) que producen objetos/prendas ya existentes con recursos crudos, y `ALL_RECIPES` para resolver trabajos guardados. `RECIPES` queda intacto; `craftDur` no acorta las `simple`. Las prendas ya conseguidas se marcan «Ya la tienes».
- **Recogida:** `autoCollectCrafts` (tick de 1 s) solo recoge trabajos `simple` propios; un `Set` evita doble cobro durante la latencia (misma carrera que en «Cosechar muchas veces»).
- **Descartamos:** mutar `RECIPES` (rompería el test de datos originales y la vista avanzada) y recetas con friend/lv (la progresión se saltaría).
- **Balance [POR CONFIRMAR]:** orejas de gato/conejo y gafas de corazón también se compran con monedas (120-150 🪙); ahora hay vía alternativa barata en materiales.

## Historia: giro del muelle y arco de Remedios
- **Decidido:** el muelle del reloj lo guardó **Tomás** en su cajón de cartas sin entregar (Íñigo, en shock, se lo dio sin recordarlo; Remedios lo intuía). El «alguien lejano» de Remedios es su hermana **Pilar**, y sus respuestas estaban en ese mismo cajón (se entregan en la última historia de amistad de Remedios).
- Cap. 6 no usa `project`: el proyecto `clocktower` se completa en el cap. 7 (paso a), con las 5 piezas; el cap. 6 da la 5.ª pieza (el muelle) al colocarlo los dos juntos (`together clock`).
- `deliver omelette` en el cap. 2 (no hay harina en ITEMS): «cocinar» se mide entregando un plato.
## Vecinos vivos: agenda por hora en vez de simulación
- **Problema:** «el pueblo se siente muerto»; los 3 vecinos estaban quietos y los paseantes eran solo decorado.
- **Elegimos:** agenda declarativa (`SCHEDULES` en `game/story/routines.js`) → línea temporal de tramos «quieto/caminando» calculada con `findPath` una vez por mundo; posición = función pura de la hora. Así es idéntico para las dos personas sin guardar nada ni sincronizar, y barato (un `useFrame`, sin pathfinding por fotograma).
- **Lluvia:** la agenda alternativa se genera igual (puesto → portal de casa, resto → dentro). Si el clima cambia, el vecino aparece/desaparece (salto >3 casillas) o corre hacia su sitio (≤3): no se intenta caminar «en directo» hacia el refugio.
- **Descartamos:** guardar posiciones en Firestore (escrituras constantes, riesgo de desincronía); pathfinding por fotograma; vagabundeo aleatorio (rompe el determinismo entre jugadores).
- **Detalle:** el embarcadero de Pablo está sobre casillas de agua (bloqueadas): ahora pesca en la orilla. Las horas de salida están calculadas con margen (la caminata más larga ≈ 12 s reales); `tests/routines.test.js` falla si una caminata no llega antes de la siguiente salida.

## Niebla eliminada del todo (v19)
- Se quitaron: `<fog>` de la escena y su interpolación (`GameCanvas.jsx`, `Lighting.jsx`, `game/lighting.js`), los bancos de bruma a ras de suelo de `Ambient.jsx` (salían también en días despejados al amanecer) y el clima `fog` (`game/time.js` ya no lo genera). Quedan referencias inertes a `'fog'` en audio, LightPool y diálogos (por si se fuerza `?weather=fog`).
- Se quitó el botón ✨ de efectos (esquina inferior izquierda, `App.jsx`). El postproceso sigue activo según `quality` (por defecto apagado en táctil).

## Pantalla de carga (v19)
- `ui/LoadingScreen.jsx` cubre el juego hasta que: (1) `useProgress` de drei termina (modelos/texturas), (2) `ctx.ready` (mundo y colisiones) y (3) hay 30 fotogramas seguidos < 45 ms (`scene/BootProbe.jsx` → `game/boot.js`). Entonces pide pulsar «Entrar al valle» (también arranca el audio, que el navegador bloquea sin gesto). Tope de 15 s: entra igualmente con aviso de que puede ir lento. Las escenas de la historia esperan a que se pulse.
- Pruebas automáticas: `localStorage.nc_noboot='1'` la salta (el harness lo hace; `npm run scenes` la activa con `boot: true`). Es [POR CONFIRMAR] que el umbral de 45 ms sea adecuado en iPad real.

## Rendimiento: bloques, sombras ajustadas y carga diferida (rama feature/rendimiento)
- Medido con `npm run perf` (ver `docs/rendimiento.md`): el 55-65 % del trabajo de dibujo era la pasada de sombras y las capas instanciadas/terreno se dibujaban enteras. **Elegimos:** terreno y vegetación en bloques espaciales con descarte, volumen de sombras centrado en la vista y ajustado al zoom (12-26 u), precalentamiento de geometrías/shaders tras la carga, piezas por datos fusionadas, diccionario inglés y paneles diferidos.
- **Descartado:** horneado genérico de mallas estáticas en `Buildings`/`Props` (rompe raycasting de grupos con `onClick` y animaciones por `ref`); el recorte de draw calls queda en −12 %/−21 %, no −30 %.
- **Cuidado:** `main.jsx` espera `loadDictionary()` antes de importar `App` (los módulos llaman a `t()` al evaluarse); los tests que comprueban inglés deben llamarlo. `GameCanvas` está memoizado: no pasarle props que cambien cada segundo.
- Cajas redondeadas con 2 segmentos (`scene/rb.js`) y mapa de sombras 1536² (1024² táctil): no volver a subirlos sin medir con `npm run perf`.

## Descubrimiento progresivo (v23)
- **Decisiones de la persona responsable:** desbloqueo **por capítulos de la historia**; las partidas existentes **mantienen todo visible**; lo que más abrumaba: barra inferior, chips/avisos y pestañas dentro de los paneles.
- `game/unlocks.js` (puro): `FEATURE_CHAPTER` (qué capítulo abre cada función), `isUnlocked(couple, id)`. «Partida existente» = `couple.startedAt < LEGACY_BEFORE` (22/11/2026 UTC): sin migraciones ni campos nuevos en la nube. Interruptor por dispositivo `nc_showall`; `?progressive`/`nc_progressive=1` fuerzan el modo (pruebas). Afecta a: menús y barra (HUD.jsx), chips, barras de energía/hambre, recursos (solo desde que se desbloquea Construir, cap. 2), Mochila (cap. 2), emotes, el tutorial (solo enseña lo desbloqueado), pestañas de Mercado (Tienda c4, Mejoras c5) y Exploración (Diario c6).
- **Cuidado al cambiar la historia:** si un capítulo pide una acción, su función debe desbloquearse en ese capítulo o antes (hay un test: `tests/unlocks.test.js`). Cocinar (c2) exige construir la cocina → Construir y Comer se abren en c2.
- **[POR CONFIRMAR]** el reparto por capítulos, y si conviene también que las funciones tengan una escena/aviso más narrativo al abrirse.

### Atasco de los huevos (hallado en revisión, corregido en v24)
- La tortilla del capítulo 2 necesita 2 huevos y la partida nueva trae justo 2 (se podían gastar en un pedido, comer o aportar a la panadería); las gallinas estaban ocultas hasta el capítulo 4. Corrección: `animals` se abre en el capítulo 2 (gallina: 15 💗 corazones, sin granero), el capítulo 1 recompensa con 2 huevos y `tests/unlocks.test.js` comprueba ahora la **procedencia** de cada objeto que la historia pide entregar (`ITEM_SOURCE`). Al añadir un `deliver` nuevo, registrar su fuente allí.

## Empezar una casita nueva y pantalla limpia para partidas existentes (v25)
- **Empezar una casita nueva** (Ajustes): `startOver()` en App.jsx → `leaveHouse(user, coupleId, { clearUser: true })` (lote atómico: quita al usuario de `members`/`players` Y borra su puntero `users/<uid>`; sin lo segundo, tras recargar se intentaba abrir la casita vieja sin permiso y la pantalla se quedaba en «Preparando…»; hallado en revisión). `subscribe` pasa `onError`: con `permission-denied` se vuelve a la pantalla de crear/unirse. **No se borra nada del servidor**, pero si la persona era la única miembro la casita queda inaccesible (las reglas exigen ser miembro para leer y `join` exige 1 miembro): el aviso lo dice. `switchHouse` NO usa `clearUser` (ahí `join` ya reescribe el puntero). No hay test de reglas de esta escritura (requiere emulador con Java).
- **Pantalla limpia opcional en partidas existentes** (`nc_progressive='1'`, por dispositivo): `evidenceFeatures` deduce lo que ya se usa (animales, hijos/plan de bebé, construcciones, decoración, ventas, pesca, recuerdos, misiones, cartas, abrazos, citas, exploración, terreno de pago…) y NUNCA se oculta; además una partida anterior a LEGACY_BEFORE conserva siempre Hoy, Mochila, barras, Vestidor, Comer y Dormir. `couple.zones` solo guarda zonas de pago (cualquiera ⇒ Terreno). El aviso «Desbloqueado» espera a que las colecciones estén cargadas.
- Pendiente [POR CONFIRMAR]: que `evidenceFeatures` cubra todo lo que usáis de verdad; si algo queda oculto, se puede quitar la pantalla limpia desde el mismo botón.

## Métricas semanales y agente (v26+)
Decidido: frecuencia semanal, informe en Notion, solo `nuestra_casita`. El flujo de GitHub publica en la rama `metrics-data` (no en `casita-sync`) para no ensuciar el historial del código. El agente de Claude solo lee y propone. Rojo a propósito mientras las reglas de Firestore no estén desplegadas.

## Obras del Valle (dic. 2026)
- **Problema:** se pidió un crafteo «más sofisticado que permita avanzar en la historia», pero el avanzado ya fracasó por complejo.
- **Elegimos:** profundidad con objetivo claro (una obra por capítulo, cadenas de 2 niveles visibles en una tarjeta) sobre el Taller sencillo, sin estaciones ni nivel. Montarla salta un paso del capítulo, nunca los de estar juntos ni charlas, para no romper el ritmo de la historia.

## Mapa 120×120 (dic. 2026)
- **Problema:** agrandar el mapa sin tocar el terreno guardado. `idx` depende de `MAP` y la generación vieja usaba `MAP - 2` como borde y `MAP - 4` para los POI.
- **Elegimos:** `MAP_V1 = 80` congelado para lo antiguo y huella de prueba del 80×80. Zonas nuevas solo hacia +x/+z (no hay coordenadas negativas sin mover todo lo guardado). 120 y no 140 porque la malla del suelo es única y crece con MAP² (iPad).
- **Ojo:** el campo `gate` de `ZONES` lo usa la generación base (quita nodos en la puerta); una zona nueva con `gate` alteraría partidas guardadas → usar `door`.

## Godot en el juego (dic. 2026)
- **Petición:** «incluir Godot». **Elegimos (con la persona usuaria):** minijuegos Godot exportados a web dentro del juego actual, no portar todo (semanas de trabajo y riesgo para la partida guardada).
- **Intentos:** con sombras dinámicas y luz del cielo la escena salía casi blanca en Compatibility/web → sin sombras reales, luz ambiente de color baja y sombras de disco. El iframe se recargaba al guardar el récord porque la URL dependía de él → la URL se fija al pulsar «Jugar». La ventana quedaba bajo el chat (el modal crea su contexto de apilado) → `createPortal` a `body`.
- **Coste:** `index.wasm` pesa 44 MB (≈9 MB comprimido) y va en el repo; solo se descarga al abrir un minijuego.

- **Carga del mapa por zonas (dic. 2026):** se descartó cargar zonas con pantalla de carga: separaría a la pareja, rompería montura/postes/niebla y las instancias ya se descartan por bloques de 10×10 (`scene/chunks.jsx`). Si el iPad va justo, la alternativa es trocear suelo/hierba y cargarlos al acercarse, sin pantalla.
- **Límites antiguos escritos a mano:** `leaveBoat` tenía `48` fijo (mapa 50×50) y nadie lo vio al crecer el mapa. Al ampliar el mapa, buscar números fijos (`grep -n '> 48'`).

- **Álbum dentro de `memories` (dic. 2026):** no se creó colección ni Firebase Storage. Coste: las imágenes viajan enteras al abrir la casita, de ahí el tope de 60. Si se queda corto, el paso siguiente es Storage (o cargar las fotos bajo demanda), no subir el tope.
- **Fin de una animación de pareja:** si cada uno usa su propio reloj, quien aceptó acaba antes y el otro se queda sin premio. Manda el reloj de quien propone y el otro espera a que suelte.
- **Platos con estrellas (dic. 2026):** no se crearon objetos nuevos por calidad (habría que tratarlos en pedidos, historia, regalos y mercado). Se cuenta aparte cuántos tienen estrellas y ese número nunca supera los que hay en la mochila.
- **Remar: simula solo quien invita.** Simular en las dos pantallas se desincroniza con el retraso de la red. El invitado ve su remada al momento y el bote se corrige con suavidad.
- **Novedades v39 en el sitio equivocado:** un script insertó la entrada en el `return []` de `seenTabs` y nadie la habría visto. `tests/news.test.js` comprueba ahora que todo bloque `v:` del fichero está en `NEWS`.
- **Lomas solo con luz:** subir y bajar el terreno de verdad obligaría a corregir la altura de personajes, objetos y edificios, y se notaría en partidas guardadas. Se finge con normales y tono.
- **Formas hechas a mano y caras del revés:** el buzón y el toldo salieron huecos y las capturas de lejos no lo enseñaban. `tests/props.test.js` lanza rayos desde fuera y falla si se ve el interior.
- **Semillas y ⭐ como contadores, no como objetos (dic. 2026):** `couple.seeds` y `couple.premium` van aparte del inventario para no tocar pedidos, regalos, recetas ni historia. Al leer, las ⭐ se limitan a lo que hay en la mochila.
- **El riesgo de una planta se sortea al plantar y se guarda:** así los dos ven lo mismo y no hace falta servidor. Perderla devuelve la semilla: quien planta y se desconecta no debe sentirse castigado.
- **Corazones sin gasto:** sustituye a la decisión anterior de crear sumideros (decoración del corazón). Se usa `heartsTotal` porque las reglas ya impiden bajarlo y las partidas guardadas conservan su cariño. Las monedas pasan a ser la única moneda.
- **La paga de los pedidos crecía a la vez en cantidad y en precio** (hasta 1.800 🪙 al día): ahora crece casi solo en cantidad (408 → 942 🪙 al día).
- **La isla austral va dentro del mismo mundo, lejos del Valle:** una escena aparte habría obligado a rehacer movimiento, colisión, huerto y presencia. Se ensanchó la rejilla (`GRID`) sin tocar la generación base; `tests/austral.test.js` guarda la huella de la isla y comprueba que el Valle sale idéntico.
- **Fauna sin guardar nada:** cada animal recorre puntos fijos en función de la hora. Evita escrituras y sincronización, a cambio de que no huyan ni sigan a nadie.
- **El Libro II no dice dónde vive cada uno:** hay parejas juntas y parejas a distancia. Los textos hablan de lo que se siente al convivir y usan las mismas marcas de ciudad que el Libro I; los cuatro encuentros en pareja solo piden coincidir en el juego.
- **Capítulos del Libro II añadidos al final de la misma lista:** el motor ya avanzaba por número. Las funciones se abren con el Libro I (`BOOK1`), así que nadie con el primer libro terminado pierde botones.
- **Animales generados con un script de Blender, no a mano:** `pip install bpy` permite ejecutar Blender sin ventana, así el modelo se puede rehacer, comparar en git y corregir desde un chat. A cambio, si alguien retoca un `.glb` a mano, volver a ejecutar el script lo sobrescribe.
- **La piel se calcula con un campo de distancias, no uniendo piezas:** los volúmenes se funden en una malla continua y las articulaciones doblan sin grietas. El remallado de Blender dejaba aristas en cada unión.
- **Las mascotas se acercan solo en el dibujo:** su sitio sigue saliendo de la hora (`animalPos`) y el desvío es de 1,5 m como mucho. Así no se escribe nada en la nube y no cambia dónde se las toca. La fauna austral no se acerca: solo mira.
- **Un árbol, una malla:** tronco, copa y detalles van juntos y el atributo `aTint` separa lo que se tiñe. Antes eran cuatro capas (tronco y tres bolas). Con cuatro formas de copa el coste no sube porque cada zona de 10×10 usa solo tres.
- **Las copas son un bulto con hojas encima, no solo hojas:** la primera versión, casi sin hojas, parecía de plastilina; solo con hojas se veía a través y costaba el doble. Las hojas heredan la normal de la copa para que la luz sea suave.
- **`emotes` falla a veces si hay varios navegadores a la vez** (el baile acaba antes de que la otra pestaña lo lea). Repetir sola antes de buscar un error.
- **Lugares con giro fijo:** los de Blender tienen frente (puerta, torii), así que `PLACES` les da un giro que lo enseña a la cámara. Antes el giro salía de la posición y a veces quedaban de espaldas.
- **El haz del faro suma luz (`AdditiveBlending`) al 30 %.** Al 100 % tapaba la bahía entera. No es niebla: solo se dibuja de noche.
- **Los edificios comparten un material por fichero:** cada fachada son 2–5 mallas (cuerpo, cristales, farol, abierto/cerrado) en vez de una docena. Los triángulos no bajan mucho: el gasto se fue a tejas, hiedra y molduras.
- **Nombres de pieza con dos puntos (`house.techo.luz`):** three quita todos los puntos al cargar; `clean()` quitaba solo el primero y las ventanas del tejado desaparecían sin ningún error. Se vio mirando de noche: comprobar siempre las piezas que solo se encienden.
- **El suelo de la casita lleva un fondo bajo las juntas:** se añade después de podar las caras ocultas; antes la poda se lo llevaba y entre las tablas se veía la hierba.
- **El capítulo 1 podía quedar bloqueado en invierno:** los pedidos de temporada solo tenían lechuga y champiñón, y el jugador nuevo no puede construir, pescar ni cocinar. Al añadir una regla de temporada o de desbloqueo, comprobar que el capítulo 1 sigue siendo posible en las cuatro estaciones (`tests/orders.test.js`, `npm run mission1`).
- **Las setas del bosque no son nodos de `worldGen`:** añadirlas allí cambiaría el sorteo del mundo guardado y dejaría casillas donde ya no se podría plantar.
- **Las montañas solo están al norte y al oeste:** la cámara gira ±30° sobre la vista base, así que esos lados quedan siempre al fondo y nunca tapan. Si algún día se deja girar más, habrá que ocultarlas según el ángulo.
- **Las mallas instanciadas nacen en el origen a tamaño 1:** las chispas de sembrar no se escondían hasta usarse y dejaban una mancha blanca en la esquina (0, 0). Colocarlas o esconderlas en el primer fotograma.

## Portada en vivo (v48)
- El vuelo va encima de `CameraRig` y mezcla los dos encuadres: no toca `cam`, `camTarget` ni el zoom guardado, así que no hay nada que restaurar al entrar.
- La duración sale del reloj, no de los fotogramas: en un aparato lento se ve a saltos, pero no se alarga.
- La interfaz se esconde con `opacity`, no con `visibility`: algunos hijos fijan la suya y se veían encima de la portada.
- `camFocus` (centro del mapa de sombras) es ahora un punto propio; durante la portada sigue a la casita.

## Interiores (v49)
- **No se pueden ocultar con el tejado puesto:** la fachada es abierta y desde fuera se vería la casa vacía. Se probó y se quitó.
- El detalle de cojines y piedras lo dan las normales de la superelipse; con un 25 % menos de segmentos no se nota.

## Personajes con esqueleto (v50)
- **Una malla por conjunto, no una por prenda:** se funden al elegir la ropa. Con prendas sueltas serían 8–10 dibujos por persona, más sus contornos.
- **Modelar con los brazos caídos falló:** la capa de ropa unía manga y costado, y al levantar los brazos salían «alas». Por eso se modela con ellos abiertos.
- **Animaciones por código, no grabadas:** los gestos ya existían como fórmulas y hay más de 40; así se conservan los nombres que viajan por la red.
- R3F usa el contenedor como clave de los portales: dos portales al mismo hueso dan clave repetida. Todo lo de un hueso va en uno.

## Minijuegos con vuestros personajes (v51)
- **La página manda la malla ya vestida a Godot** en vez de repetir allí pelo, sombreros y ropa: un solo sitio que mantener, y sale idéntico.
- Los corazones de la carrera no gastan energía en la casita: perder no castiga la partida.

## La Sierra: alturas sin física 3D (v52)
- El movimiento sigue en 2D y la altura se lee de una tabla (`groundY`). Así no cambian colisiones, presencia en red ni partidas guardadas; lo demasiado empinado es casilla cerrada.
- Zona aparte con fundido, no pegada al mapa: el Valle tiene que seguir plano e idéntico, y la montaña solo se dibuja estando en ella.
- El terreno es fijo, no por semilla: puente, escalas y cueva necesitan sitios exactos.
- La cuerda está en el refugio y el farol en el mirador, y las escalas solo se echan desde arriba: así ningún atajo se salta el puente.
- `Obra.tri` solo admite 3 o 4 puntos. Con más, el resto desaparece sin avisar (las bocas de túnel salían sin fondo): usar un abanico.

## La Laguna Espejo (v53)
- **El regalo de las 10 piedras se escribe con `patch` (= 1), no con `inc`:** si los dos llegan a la vez, escriben lo mismo y sigue siendo uno. `sierra.gift` evita que vuelva a salir.
- **Cada persona escribe solo su `hito.<uid>` y su `bath.<uid>`:** no se pisan aunque coincidan. El total se suma al leer; si ninguno vio el 10, lo entrega el siguiente toque.
- **El trineo viaja en `anim`,** no en un campo nuevo: la presencia ya lo lleva y una versión antigua del juego solo ve a alguien deslizarse.
- **Cada pantalla lleva su propio trineo:** en pareja, el otro se dibuja pegado al tuyo. Seguir su posición por la red daba tirones y dependía de su conexión.
- **Las piedras se colocan de arriba abajo:** así con tres ya parece un hito. Al crecer, las de abajo se recolocan un poco.
- Las piedras y el farolillo no proyectan sombra: el zoom lejano no tenía triángulos de sobra.

## La Laguna Espejo: lo que corrigió la revisión (v53)
- Al cambiar de casita o empezar otra se vuelve siempre a la puerta (`goHome` en `App.jsx`). Antes se conservaba la posición y se podía quedar alguien encerrado en el circo sin farol; por si acaso, `rescueSpot` también lo saca al túnel.
- Un minijuego para los fotogramas del mundo: al abrirlo, quien vaya en trineo se baja en la meta y quien espere se levanta.
- **Lo que solo puede pasar una vez entre los dos** no usa `commit`, sino `once` (`actions/core.js`) o su atajo para pagar, `payOnce`: una transacción que decide con lo que hay en el servidor (`services/backend/transact.js`, probada en `npm run test:rules`; en la demo, un cerrojo entre pestañas).
  - **Pagan una vez:** puente, compuerta, trineo, postes de viaje, bote, terrenos, monturas, mejoras, desbloqueos con monedas, puesto e inversión.
  - **Dan una vez:** pedidos y su bonus, pedido grande semanal, caja del puesto, inversión, ventas, metas, capítulos de la historia y de los vecinos, obras, Taller, álbum, explorador, descubrimientos, excavaciones, cofre, baúl y flores de la Sierra, animales salvajes, mascotas y concurso, festival, visitante, regalos escondidos, reembolso de adornos, cena, estrellas, dormir y comer juntos, primera foto del día. Si depende de un documento suelto (trabajo, regalo, adorno…), se pasa en `at`.
  - También evita **perder** premios: el pedido grande, el deseo y el extra de la misión diaria se calculaban con lo que veía cada pantalla y, si coincidíais, nadie los cobraba.
  - **Conexión:** cobrar y recoger la necesitan (sin ella avisan y no cambia nada). Con `keep: true` (un pez, lo de la mina, lo que salta solo al pasar) se guarda con `commit` y se envía al volver.
  - **Siguen con `commit` a propósito:** cosechar, recolectar y los productos de los animales. Son lo más frecuente: con transacciones se harían lentas, fallarían sin conexión y chocarían entre sí sobre el mismo documento. Lo peor que pasa si coincidís en la misma planta es una unidad de más.
  - **Decidir con lo guardado puede ir por detrás de la pantalla.** En Firebase la transacción no ve las escrituras propias aún en camino: antes se espera a `waitForPendingWrites` (4 s como mucho). En la demo, cada pestaña guarda su copia entera y puede pisar la de la otra: se espera a que llegue el último `transact` (número de orden en localStorage) y se decide con la copia propia; mirar lo guardado hacía fallar el cobro de un capítulo.
  - Prueba: `tests/once.test.js` hace cada acción con las dos personas a la vez. Una recompensa nueva se añade ahí.

## Recursos de la Sierra: nodos fuera de `world.nodes` (v54)
- **Elegimos:** `sierraWoods(tiles)` saca los nodos de la lista `TREES` ya congelada y los dibuja `Sierra.jsx`; se guardan en `nodes` como cualquier otro (`tree_x_z`, `rock_x_z`).
- **Descartado:** añadirlos en `expandSierra`: cambiaría la lista del mundo que comprueban las pruebas, y `Nature.jsx` los dibujaría por segunda vez.
- **Cuidado:** al talar, la casilla sigue cerrada. Abrirla crearía atajos por donde hoy hay que usar puente, escala o cueva.

## Materiales de la Sierra y muebles de montaña (v56)
- **Los materiales van en `SIERRA_RES`, no en `RESOURCES`, y sin precio.** Mercado, pedidos y demanda salen de `PRICES` o de listas fijas, así que no pueden aparecer ahí. Solo hubo que excluirlos de los regalos a vecinos.
- **El tipo del nodo cambia y su clave no:** lo ya talado en una partida guardada sigue talado hasta su hora.
- **Banco:** el lado depende de quién fundó la casita (`stoneOf`), no de quién llega antes. Repartirlo por orden de llegada falla si los dos tocan a la vez.
- **Té:** `once` mira `tea.<uid>` en el servidor, uno para todas las mesitas. La energía se escribe en la misma operación.
- **Estufa:** también con `once`. Con `commit`, tocarla justo cuando la otra persona la quita volvía a crear un documento a medias.
- **El botón 🎨 no sale** en adornos de un solo color.

## Aspecto alpino de la Sierra: recolorear en el sombreador (v55)
- **Elegimos:** dejar `sierra.glb` congelado y reconocer cada superficie por la proporción de su color pintado (`scene/alpine.js`). Manchas y liquen salen de una textura pequeña de ruido, no de cálculos por píxel.
- **Descartado:** volver a generar el terreno con otros colores (movería las flores de nieve ya guardadas) y teñir todo con un color (cabaña, muebles y farolas salían grises).
- **Fallo que se repite fácil:** en llano, la mezcla de senda con grava o nieve tiene el mismo tono que la roca; si se trata como roca sale un ribete blanco. Por eso el terreno solo es roca en lo empinado.
- **Florecillas:** colocarlas por casilla las ponía sobre la nieve de la pista y al borde de la senda. Se colocan por triángulo de prado.

## Copia de seguridad: abrir aparte, no restaurar encima (27-12-2026)
Restaurar sobre la partida real borra lo que haya hecho la otra persona desde la copia y choca con las reglas (chat, buzón y regalos no se reescriben; `heartsTotal` nunca baja). Por eso el archivo solo se abre como partida de prueba. Fallo encontrado al probarlo: al salir, un último guardado volvía a escribir la partida de prueba mientras recargaba; `practice.closed` lo corta. Dentro del Artifact las descargas normales están bloqueadas: `saveFile` usa la vía de la página (capacidad `downloads`, hay que declararla).

## Renombre del Valle en lugar de nivel de pareja (27-12-2026)
- **Elegimos:** el mismo campo `heartsTotal`, con los mismos umbrales, ventajas e ids de escena. Solo cambian nombre, textos y de dónde sale. Así una partida guardada abre con su nivel sin migrar nada.
- **Fuentes** (`RENOWN` en `game/love.js`): pedido +6, los cuatro del día +12, pedido grande de la semana +30, festival 4/8/15 (27 por persona), proyecto del pueblo +40 la primera vez, obra = lo que da su capítulo +6, capítulos 10–40 como antes.
- **Ritmo:** una casita activa a solas saca 7 × 36 + 30 + 27 = 309 por semana, unos 44 al día. Antes, dos personas activas sacaban 45–50 (misiones 24, cena 20, citas 12, gestos). Es una estimación, no hay telemetría.
- **Dan monedas, no renombre:** metas de la semana, cuidar a los peques, estrellas (60 al día) y deseos (20, y 45 más si coinciden dos). Los gestos no dan nada.
- **Metas:** ids nuevos. Los retirados (`quest7`, `hug3`, `sleep2`, `date2`, `gift2`, `letter5`) siguen en `goalsClaimed` de partidas antiguas: no reutilizarlos.
- **No se borra nada guardado:** `mailbox`, `questLog`, `date`, `datesDone` y `family` se quedan. `datesTick` solo cierra una cita que quedó a medias.
- **Familia:** solo sale con hijos, uno en camino o una propuesta pendiente (`hasFamily`).
- **Escenas de nivel:** `game/renownScenes.js` tapa las de `story/loveScenes.js` con el mismo id, así que quien ya las vio no las repite.
- **Descartado:** un paso propio de renombre en el tutorial. Se empieza con 20 puntos y se saltaría solo; se explica en el de pedidos.

## Mesa de 3×3 sobre el tablero (27-12-2026)
Se enseñaron dos muestras y se eligió fabricar sobre el propio tablero en lugar de un panel. **Un toque en el libro coloca la receta:** el crafteo avanzado ya falló antes por pesado, así que la forma solo hay que acertarla una vez. Recetas de más de 9 unidades: cada casilla gasta varias (`amountsFor`). La mesa se abre en el capítulo 1 porque hay Obras desde entonces.

## Tierra viva en la parcela, no en `soil` (28-12-2026)
`soil/` solo tiene la tierra arada a mano, y crear ahí un documento para el huerto original lo haría parecer arado (se podría «quitar»). El estado va en `crops/`, que ya conserva el último cultivo tras cosechar. La tierra buena funciona exactamente como antes, así que nadie sale perdiendo al actualizar. Cambiar de cultivo no gasta nada: quien solo quiera alternar no necesita el compost.

## Estrellas de la cocina: las mismas que a dúo (28-12-2026)
Se reutilizan las ⭐⭐/⭐⭐⭐ de cocinar a dúo en lugar de crear otra escala: un solo número que entender y ningún dato nuevo en las partidas. La cosecha ⭐ se usa por defecto y una casilla permite guardarla, porque venderla vale un 50 % más y la elección es parte del juego.

## Las tiendas y las historias del pueblo (v61)
- **Los cinco vecinos del pueblo no se añaden a `NEIGHBORS`:** esa lista dibuja casas, bloquea casillas y firma pedidos. La lista de amistad es `FRIENDS` (`story/friendship.js`).
- **Las tiendas abren con `projectDone`,** no con las banderas `shop:*`: así valen también las partidas que ya tenían la obra hecha.
- **Todo cabe en campos opcionales** (`couple.services`, `friends.<id>.chDay`): sin migración ni cambios de reglas.
- **El café nunca pide el producto con demanda del día,** para que siempre pague más que el Mercado.
- **Precios sin telemetría:** pan 15 🪙, semilla −30 %, café ×1,25/1,6/2. Las 25 historias reparten monedas con las mismas cantidades que las tres antiguas. Revisar al acabar la fase.
- **Dos textos hacían falta retocar por sonar a pareja a distancia** (Rosa 4, Celia 4) y uno porque contradecía jugar a solas (Íñigo 4, ahora «La segunda llave», que enlaza con el capítulo 7).

## El huerto se dibuja por montones (28-12-2026)
- **Una llamada por cultivo y fase,** no por planta: `useBatches` reparte las parcelas y `Batch` las pinta con instancias. El viento, el salto al crecer y los destellos se escriben por instancia en cada fotograma.
- **El toque lo recibe una caja invisible por parcela,** no la malla de la planta: la misma zona para todas y sin recorrer miles de triángulos.
- **Una planta nueva = un `add(...)` más** en `useBatches`; no volver a poner mallas sueltas dentro de un `map`.

## Semillas y variedades (28-12-2026)
- **Las variedades no están en `CROPS`:** serían ids nuevos en mochila, pedidos, recetas y precios. Son su cultivo madre con una marca en la parcela.
- **La marca lleva la hora de siembra** (`vr.at === plantedAt`): las escrituras se mezclan con lo que había, y alguien con la versión anterior abierta podría sembrar encima sin borrarla.
- **Cosechar pasa por `once()`,** no por `commit()`. Si no, una persona podía cosechar y otra guardar la semilla de la misma planta. Con `keep`: sin conexión se cosecha igual y se envía al volver. Guardar semilla, cruzar y plantar una variedad sí necesitan conexión.
- **`at` admite una lista de documentos** en `once` y `transact`: cruzar lee y escribe las dos parcelas en la misma transacción, así que se gastan las dos o ninguna. Con un solo par funciona como antes.
- **Lo que queda abierto:** una cosecha hecha sin conexión se envía sin volver a mirar. Si mientras tanto otra persona usó esa planta, se cobra dos veces. Es lo que ya pasaba con cualquier cosecha.
- **«Regada» es haberla regado mientras crecía** (`waters`), no solo al sembrar: toda planta madura ha tenido el primer riego.
- **`usePlaces` puede empezar en null y pasar a un fichero:** antes se quedaba en «cargado» y no descargaba nada.

## Los diez rincones de la Costa y el Lago (29-12-2026)
- **No tocan `generateWorld`:** `openWorld` (`game/sites.js`) llama a la generación de siempre y después busca hueco. Solo mira el terreno base de su propia zona, así que sale igual en los dos dispositivos y no cambia al comprar otra zona ni al construir.
- **Dónde:** la casilla válida más cercana a su ancla. Cada sitio pide su suelo (arena, orilla a un lado, agua libre bajo el muelle y la barca, sin árboles delante de la cámara en el koi) y tiene que poder alcanzarse andando desde el poste de viaje, sin talar y sin dejar nada encerrado. En 200 semillas salen los diez en todas (`node tools/sitios.mjs 200 4`). Si en alguna no hubiera hueco, ese sitio no sale y lo demás sigue igual.
- **Cambiar anclas, huellas o reglas mueve los sitios de partidas en marcha.** A partir de ahora, tocarlas solo con motivo.
- **Lo que quita:** árboles, rocas, arcilla y flores de la huella y su borde. Sus claves no se reutilizan, así que las recogidas guardadas no se rompen; tampoco se excava ni salen setas ahí.
- **Manda lo de la gente:** si en la huella ya hay un edificio, un objeto, tierra arada, una planta o un regalo escondido, el sitio no se dibuja, no cierra el paso y no se puede encontrar. Aparece solo cuando queda libre. Se decide con los datos compartidos, igual para las dos personas. El hueco natural se despeja también en ese caso.
- **Quien estaba de pie en la huella** sale a la casilla de entrada al recalcular las colisiones.
- **El muelle se pisa:** sus tablas abren el paso sobre el agua y `groundY` devuelve su altura. El bote no lo atraviesa, ni la barca amarrada.
- **Encontrarlos** se guarda en `couple.sites.<id>` (campo opcional, con `once`). No van en `world.pois` ni en `couple.discovered`: el mapa los enseñaría con ❔ y contarían para el premio de explorar.
- **Pendiente:** no dan nada todavía. Las actividades, la novedad y `docs/03` van en la siguiente entrega.

## Actividades de los rincones de Costa y Lago (v63)
- **`couple.nooks`, aparte de `couple.sites`:** `sites.<id>` lo escribe quien lo encuentra; mezclar ahí lo diario daba dos escrituras sobre el mismo objeto.
- **La sal no va en `PRICES`:** el producto del día se elige entre las claves de `PRICES`; una más cambiaría el de todas las partidas.
- **Los cisnes dan tela, no plumas:** una pluma no tendría ningún uso y la tela sí.
- **La carta y el tesoro se fijan al cogerlos** (`mail.to`, `bottle.x/z`): su destino depende de lo encontrado y de lo construido, que cambia durante la semana. Si algo tapa el rincón, la carta se deja en la caseta; si tapa la cruz, se vuelve a leer el mensaje.
- **Quien merienda solo se ve allí si estás a menos de 26 casillas:** así nadie falta del pueblo para la historia, los regalos o las tiendas. Nunca es quien pide el paso actual de la historia.
- **Marea en horas de juego:** dos ventanas de cuatro horas cada 24 minutos. Con horas reales, mucha gente no coincidiría nunca.
- **La barca lleva a la hoya del koi, encontrada o no:** es lo aprobado y una forma de descubrirla. El botón dice «cruzar», no adónde.
- **Bote y monturas tapados:** se recolocan al mirar, sin migrar la partida.
- **Economía (estimación):** a diario, por persona, dos conchas (~40 🪙 si se venden) y un koi (90 🪙); por casita y semana, unos 160 🪙 y una pieza (~35 🪙). Una persona que lo haga todo saca unos 160 🪙 al día; dos, unos 290. Los pedidos dan 408-942 al día.

## Dormir (v64)
- **Rápido:** de 5 min a 4 s para llenar la energía. A cambio, las comidas y el pan pesan menos como fuente de ⚡; si se nota, el ajuste natural es que la siesta no llene del todo.
- **El reloj no se adelanta al dormir:** sale de `startedAt` y lo comparten todas las personas de la casita; saltarlo le cambiaría la hora a quien esté jugando.
- **Fin del día desde las 18:00:** antes salía a cualquier hora, incluso recién pasada la medianoche, y daba por cerrado un día que acababa de empezar.

## Olla y fragua con gesto (v65)
- **La fragua adelanta entre un 25 y un 50 %:** es lo que decía la propuesta aprobada. De memoria da el 35 %, lo mismo que un gesto con tres golpes: jugarlo entero sigue compensando.
- **La olla no reserva sitio:** su lugar se calcula de lo construido (`potSpot`) y no se guarda, así que todas las personas la ven igual y nunca impide construir. Se atraviesa andando.
- **De cerca no hay un modelo más grande:** es el mismo del jardín con más zum. Una fragua a tamaño real se habría metido en lo que hubiera al lado.
- **Sin sitio en el mundo** (olla tapada, o cocinar lejos de casa) se dibuja 16 casillas por encima, sobre un suelo de cocina: la misma escena sin obligar a caminar.
- **El gesto corre con un máximo de 50 ms por fotograma:** si el aparato se atasca, el arco se frena en vez de saltarse la zona.
- **Fallar no gasta el intento de la fragua:** se puede repetir mientras la pieza no esté lista. Lo que solo pasa una vez es adelantar el trabajo.
- **Echar una mano (`assistCraft`) pasa por `once`:** las dos cosas cambian `end`, y con la hora antigua una borraba la otra.

## Paisaje de los bordes sur y este (v65)
- **Todo por debajo del suelo:** la cámara mira desde el sureste, así que lo de fuera va en y < 0 y no puede tapar la partida (salvo las esquinas, donde baja la sierra).
- **Neblina de lo no comprado:** terminaba en línea recta contra el paisaje. `Rim.jsx` lee la misma textura (`MIST_U`, de `Land.jsx`) y la continúa por fuera; se mezcla después del tono para que el color coincida. El plano lleva un faldón a 0,04 casillas de la pared de tierra: pegado a ella parpadeaba.
- **Contornos sobre la neblina (media y alta):** salen de la profundidad y dibujaban los árboles ocultos. Donde hay neblina se aplana la profundidad hacia y = -0,3; el río queda fuera porque asomaba sobre su orilla.
- **Luz:** al tapar el cielo rosado, el amanecer junto al borde quedaba oscuro. `edgeGlow` sube solo la luz ambiente, solo cerca de ese borde y con el sol bajo.

## Rincones del Bosque Hondo y del Pico (v66)
- **La niebla no existía como clima** (solo con `?weather=fog`). No se inventó: la garita habla de «niebla baja», que es del amanecer y de la lluvia, dos cosas que el juego sí calcula.
- **El paso entre árboles se decide mirando solo la zona propia.** Con todas las zonas compradas, cerca de la mitad de los casos ya tenían rodeo por la vecina. Contarlo haría que comprar una zona devolviera árboles a un sitio donde quizá ya se ha construido.
- **El pasadizo pide las Colinas del Sureste antes de cobrar:** sin ellas la mina no existe y sería un salto a tierra sin comprar.
- **El vivero no regala una variedad desconocida:** da semillas de sus dos cultivos y la pista, para no quitarle el sitio al cruce.
- **El mineral azul se gasta en la fragua,** no en una receta nueva: así no hay ids nuevos en `crafts` ni un objeto que solo tenga quien encontró la cantera.
- **La llave de la puerta se fija al mirar** (`nooks.llave.x/z`): su sitio depende de lo construido. Si algo la tapa, se mira otra vez.
- **Nieve del Pico azulada, por encima de 1 en azul:** el sol de primavera a otoño es cálido y volvía beige cualquier blanco. El grano fino no puede pasar por HSL ahí: recorta por encima de 1 y quitaba el azul.
- **Coste de abrir el mundo:** el primer cálculo de los veinte sitios costaba unos 100 ms de mediana. Con el terreno pisable en un `Uint8Array` compartido, unos 50 (antes de los diez nuevos, 28).

## Pistas para el jugador (v67)
- **Función pura (`game/hints.js`).** Lo ya visto se guarda en localStorage por casita y persona, sin colecciones nuevas.
- **Los fallos se detectan por el texto del aviso;** una prueba comprueba que esos textos siguen existiendo en el juego. Si se cambia un aviso, hay que cambiarlo también en `FAILS`.
- **El scroll de la tarjeta va en una lista interior sin fondo:** con fondo opaco, Chromium dejaba sin pintar parte del lienzo.
- **Olla desde lejos:** el suelo de cocina se dibuja antes que el modelo; si no, mientras carga la cámara enseñaba el tejado de debajo.

## Lecciones guiadas y seguir una receta (v68)
- **La olla reserva hueco a la tarjeta de la lección** (`fogonFrame(…, lesson)`) en vez de ponerla encima: así nunca tapa el medidor.
- **El orden del libro se congela por visita a la mesa:** reordenar al gastar material movía las recetas bajo el dedo.
- **Lo que está en zonas cerradas se dice sin botón,** para no ofrecer un camino que no existe.
- **Las pruebas de navegador apagan las lecciones automáticas** con `nc_nolessons=1` (`tests/e2e/harness.mjs`), salvo `lecciones`.

## Expediente, cartas y servicios (v69)
- **Nada de `once(…, { keep: true })` para escribir un objeto entero:** guardado sin conexión, pisaba lo que la otra persona hubiera hecho mientras tanto y dejaba cobrar dos veces. La hoja nueva espera a tener conexión.
- **Las cartas atrasadas salen de una en una por visita;** la recién ganada, siempre. En un aparato nuevo salían seis escenas seguidas.
- **La apertura del expediente no dice que el clima era de la casita:** se abre tras el capítulo 5 y eso se descubre en el 7.
- **Sobre la mesa y los servicios no se construye ni se ara** (`touchesDesk`). Si una partida antigua ya tenía algo delante, el panel se abre sin llegar andando.
- **«Mejorar parcelas con compost» en vez de «recuperar parcelas cansadas»,** para no castigar a quien ya rota bien.

## Lecciones de fragua, tierra, semillas, pesca y construir (v70)
- **Saber forjar ya no cuenta como saber cocinar, ni al revés:** cada lección mira solo sus propios datos.
- **La pesca no regala un pez:** solo se quita el límite de tiempo del primer tirón. Puede salir una bota, con su propio texto.
- **Celia no dice que cambiar de cultivo cure la tierra:** solo deja de cansarla. Curan las flores, el descanso y el compost.
- **Tierra y semillas, si se dejan a medias, no vuelven solas en la misma visita.**
- **La caña se recogía sola al llegar andando al agua** cuando el fotograma siguiente aún marcaba movimiento. `castLine` deja de moverse antes de lanzar.
- **En el móvil tumbado, durante la lección se esconde la barra de menús:** no caben las dos barras y la tarjeta. La de semillas pasa a una fila que se desliza, en todos los tamaños.
- **Tras la revisión:** solo espera el primer pez. La tarjeta final se cierra, y cuenta como hecha, al volver a lanzar o al coger otra herramienta. Si la pieza de la fragua ya estaba lista o no se pudo apuntar, sale el texto de siempre y nadie felicita.
- **Tocar el suelo mientras se espera, durante la lección, recoge la caña y camina;** solo tocar el agua avisa de que es pronto.
- **Pistas:** la ayuda por tres fallos sustituye al globo de quietud que esté a la vista. Antes esperaba detrás y caducaba a los 12 s. En las pruebas, borrar `nc_hints_*` de localStorage no basta: la memoria también está en `store/hintStore.js`.

## Separar los edificios del pueblo (v71)
- **Elegimos:** los datos (`TOWN_BUILDINGS`, `NEIGHBORS`, `SPOT`…) llevan el sitio nuevo y `townOf(st)` dice dónde está cada uno en esa partida. Se decide como los rincones (`siteTaken`): manda lo que haya puesto la gente. Sale del estado compartido, así que las dos personas ven lo mismo sin guardar nada.
- **No leer `b.x` de esas listas para dibujar, chocar o ir andando:** pedirlo a `townOf(st)`, `serviceSpot`, `stopAt` o `withTown`.
- **Cada edificio se mueve con lo suyo** (`WAS` es la diferencia con el sitio de antes). Si uno que se queda chocaría con otro ya mudado, ese se queda también (`CLASH`).
- **Todo lo que haría quedarse a un edificio está reservado** (`touchesTown`, `touchesDesk`, `touchesService`): si no, arar una casilla o poner una lámpara mudaría una casa en plena partida. La primera versión solo lo cumplía con casillas enteras: `touchesService` miraba los rectángulos sin hierba y no las casillas de `SPOT.block`, y cabía una lámpara en 65, 16. El test prueba ahora también los objetos, cada media casilla y con todos los tamaños.
- **Los adornos no reservan sitio** (`game/townProps.js`: huerto de Marta, árboles, tendal, secadero, caballete, gato y manzanos nuevos): si hay algo de la partida debajo, no se dibujan. Los manzanos nuevos se saltan además los recursos del terreno.
- **Respecto a la maqueta:** Marta un paso al este (sus tejas tapaban el mirador), Ayuntamiento dos al oeste y torre y escuela uno al este (la torre tapaba la esquina), y la casita del sur una más abajo (pisaba el santuario).
- **Árboles, rocas y flores de los solares, los caminos, el huerto de Marta, su árbol rosa y el caballete de Luna se quitan en `openWorld`,** no en `generateWorld`. Es una lista fija (`TOWN_CLEAR`): en una partida donde Marta o Luna sigan en su sitio de antes, esas casillas también se quedan sin recursos. No entran en `world.cleared`, que también decide dónde se excava.
- **Los tejadillos del tablón y del cobertizo del molino medían vez y media más** y salían hacia la izquierda: `slope` va de −1 a 1 y se le pasaba de 0 a 1. Con los edificios pegados no se notaba.

## El menú de madera (v72)
- **Iconos como objetos de Blender y marcos como imagen de borde:** la primera maqueta, con tarjetas lisas, parecía ajena al juego.
- **Sombras con `box-shadow`, no con `filter`, y avisos que laten solo con `transform`:** el filtro se recalcula con cada fotograma del juego que hay debajo.
- **Solo sube de capa la barra con un tablón abierto.** Si sube siempre, tapa los botones de las ventanas.
- **En pantallas estrechas, las medallas se esconden con las semillas a la vista:** no caben las dos cosas.
- **Salir y silenciar pasan a Ajustes:** sueltos, chocaban con las medallas.
- **En el móvil se esconden el zoom y el giro (quedan los dos dedos), los materiales, el renombre y quién está en casa;** por debajo de 410 px, también el tiempo que hace, que sale en Hoy.
- **Los textos nombran el camino entero («Valle › Mercado»), sin el emoji de antes.** `tests/menu.test.js` lo vigila.
- **Las semillas van en una fila baja** (se desliza en el móvil): en varias filas tapaban medio huerto. Al plantar, el tutorial sube arriba a la izquierda.

## Reparto de subagentes (02-01-2027)
- **Fallo:** un agente pasó 37 pruebas de navegador (unos 105 min) mientras el chat principal cambiaba el mismo menú. Repitió parte y siguió con una copia antigua después de guardar la versión final. Además compartía la máquina con el agente del pueblo.
- **Desde ahora:** la regla «Subagentes que no se topen ni se esperen» de `AGENTS.md`.
