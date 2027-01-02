# Calidez visual (tanda 1, rama `feature/visual-tanda1`)

Objetivo: acercar el aspecto a la calidez de Stardew Valley (colores cálidos, luz dorada, vida, detalle) sin empeorar el presupuesto de `docs/rendimiento.md`. Sin niebla de escena ni bruma de suelo (no reintroducir).

## Qué hay y cómo ajustarlo

| Pieza | Fichero | Qué hace | Ajuste |
|---|---|---|---|
| Luz por hora y estación | `game/lighting.js` | Tabla `KEYS` (cenit, horizonte, sol, sombras): hora dorada (sol ámbar, sombras violetas a las 6:30 y 18:30), mediodía cálido, noche azul-violeta legible. `SEASON_SUN` tiñe el sol por estación; `SEASON_COLORS` (hierba/hojas) más cálidos y otoño naranja-rojizo. `L` gana `zenith`, `horizon`, `cloudCol` (`L.sky` sigue existiendo como media). | Editar `KEYS` y `SEASON_*`. Luz hemisférica con suelo cálido en `Lighting.jsx`. |
| Cielo | `scene/Sky.jsx` (`SkyDome`) | UN cuadro a pantalla completa en el plano lejano, dibujado al final de los opacos con prueba de profundidad (la GPU descarta los píxeles tapados por el terreno). Degradado cenit→horizonte, resplandor del sol, nubes lejanas pintadas desde una textura de ruido 128² horneada una vez. Uniformes copiados de `L` cada fotograma (unos números). Más cubierto y gris con lluvia/tormenta/nieve. | `cover` (cobertura), umbral/borde de nubes y `uGlow` en `SkyDome`. |
| Viento | `scene/wind.js`, `Nature.jsx`, `Details.jsx` | Desplazamiento de vértices en mundo por instancia (altura sobre el suelo × amplitud × racha), uniformes compartidos `uTime`/`uWind`; `WIND_BY_WEATHER` (despejado 1, nieve 0,7, lluvia 1,8, tormenta 3,6). Árboles, pinos, matas, flores y juncos. Funciona con los bloques (`chunks.jsx`) y el raycast (la CPU no ve el balanceo, que es de unos cm). Primavera: flores silvestres ×1,35; invierno: ninguna. | `amp` de cada `swayMaterial(...)` / `windMaterial(...)`, `WIND_BY_WEATHER`. |
| Agua | `scene/water.js`, `Terrain.jsx` | Shader sobre el plano de agua: color somero→profundo por una textura de alturas (201² 8 bits), espuma animada en la orilla (+ segundo frente en escritorio), reflejo falso del color del horizonte (`L.horizon`), ondas de normal y destellos del sol/luna. Sustituye las 120 chispas instanciadas (−1 llamada, −120 matrices por fotograma). | `FOAM`/`REFLECT`/`GLINT` (comentados en el GLSL), `uGlint` en `Terrain.jsx`. |
| Halos nocturnos | `scene/Halos.jsx` | Una malla instanciada (1 llamada) de cuadros aditivos orientados en el vertex shader sobre farolas, hogueras, faroles del pueblo y lámparas (las mismas fuentes que `LightPool`, vía `useLightSources`). Solo visible al oscurecer o con lluvia. Luciérnagas con textura de punto suave. | `HALO_MAX`, radio `0.9 + base*0.5`. |
| Contorno | `scene/toon.jsx` | El casco invertido de `<P>` (avatares, vecinos, animales, barca) pasa a grosor **constante en pantalla** (~1,6 px, escalado ligeramente con el zoom) empujando el casco por la normal en espacio de recorte; marrón cálido `#4a2f26`. Un material por grosor, un uniforme (`OutlineSync`). Mismo número de mallas que antes. | `OUTLINE_PX`, `OUTLINE_COLOR`, `out` de cada `<P>`. |

## Qué se apaga o simplifica en táctil (`pointer: coarse`)
- Agua: sin ondas de normal, sin segundo frente de espuma ni segundo destello (`WATER_SIMPLE`).
- Sin postproceso (ya era así): el brillo lo dan los halos aditivos, no el bloom.
- Cielo, viento, halos y contorno: igual que en escritorio (coste de un cuadro / un uniforme).

## Medidas (`npm run perf`, swiftshader; `perf-results/antes.json` y `despues.json`)

| Métrica | Antes | Después | Cambio |
|---|---|---|---|
| Draw calls quieta p50 escritorio / iPad | 982 / 1037 | 994 / 1050 | +1,2 % / +1,3 % |
| Draw calls moviéndose p50 escritorio / iPad | 980 / 1073 | 993 / 1077 | +1,3 % / +0,4 % |
| Triángulos quieta p50 escritorio / iPad | 606 000 / 663 912 | 603 634 / 661 626 | −0,4 % / −0,3 % |
| JS de entrada (gzip, chunk estático) | 272 585 B | 272 585 B | 0 |
| JS total (gzip) | 787 515 B | 791 863 B | +0,6 % |
| `useFrame` p95 (solo JS) quieta escritorio / iPad | 0,6 / 0,6 ms | 0,6 / 0,5 ms | = |
| Fugas (geometrías/texturas/programas) | 0 | 0 | = (el «leak=true» al caminar en iPad es la caché de geometrías y aparece igual en «antes») |
| Texturas | 23 / 5 | 25 / 7 | +2 (ruido de nubes, alturas del agua) |

## Capturas
`npm run shots -- --label despues` (todas) o `--set quick`; `--root <copia>` para el commit base. Salen en `shots/<label>/` (ignorado por git). Incluye escena de la casita (horas 6/12/18/22, estaciones, lluvia, nieve, tormenta), cámara arrastrada al borde del mapa (cielo/horizonte), vistas del agua y un iPad táctil emulado. Hora, estación y clima se cambian en caliente sobre `DEBUG` de `game/time.js` (solo servidor de desarrollo).

## No hecho / límites
- Contorno en edificios: se descartó; están escritos a mano en JSX (~190 piezas) y un casco por pieza duplicaría llamadas.
- Halos en ventanas y farolillos del festival: ya brillan por su material emisivo (y el bloom en escritorio); en táctil no tienen halo.
- El cielo solo se ve en los bordes del encuadre por defecto; se nota al arrastrar el mapa o alejar la cámara.


---

# Tanda 2: contorno global, nitidez, vida y pulido

## Contorno global (`scene/OutlineEffect.js`, `scene/Effects.jsx`)
- Efecto propio de `postprocessing` que usa SOLO la profundidad de la escena (sin `NormalPass`, sin segundo render). Un píxel es borde si, en 4 ejes y 2 radios (≈2 px de búfer), el par simétrico cumple `2d - d(+r) - d(-r) > uSil`: un plano inclinado (tejado, ladera) se cancela y un escalón de profundidad (silueta) no. El trazo sale por fuera del objeto, también contra el cielo y entre árboles. La fracción de muestras que acierta da antialiasing al trazo.
- No hay línea en el cielo (no escribe profundidad; las nubes son color) ni en el agua salvo, quizá, una línea en el borde del plano de agua contra el cielo al arrastrar la cámara al límite del mapa (el agua es transparente pero escribe profundidad: pendiente de valorar `depthWrite:false`), ni en lluvia, nieve, halos o partículas (sin escritura de profundidad). Funciona con chunks e instancias porque lee el z-buffer.
- Color `#33201a` antes de la etapa de color (sale ≈ `#4a2f26` tras ACES y brillo). Grosor constante en píxeles de pantalla (`1.7 × dpr`, ≈1,5-2 px), independiente del zoom.
- **Importante**: el efecto va el PRIMERO de la cadena: solo el primer `EffectPass` ve la profundidad de la escena (después los búferes se intercambian y el depth sale vacío).
- Se probó un segundo canal de «pliegues internos» (segunda diferencia de profundidad) y se descartó: dibuja bandas de cuantización sobre los tejados. Los bordes internos (tejado/pared) no tienen contorno; sí lo tienen las siluetas de todo.
- Con el contorno global activo los cascos invertidos de `toon.jsx` (personajes, animales, barca) se apagan (`setHullOutlines(false)`) para que no se vean dobles; con «Normal» siguen activos.
- Ajustes: `OutlineEffect` (`thick`, `sil` = salto de profundidad mínimo en unidades de mundo, `strength`, `sharp`, `color`) y el cálculo del grosor en `Effects.jsx`.

## Nitidez
- Se quitó el TiltShift (desenfocaba arriba y abajo). Realce ligero (unsharp de 4 muestras, `sharp`=0,35 escritorio / 0,2 táctil) con «coring» (ignora detalle < 0,03: sin él realzaba el grano de las sombras y dibujaba rayas en los tejados).
- Antialiasing: escritorio MSAA ×4 del composer (el depth se resuelve sin multisample, por eso el trazo se suaviza en el shader); táctil «Alta» sin multisampling. No se añadió SMAA/FXAA.

## Calidad gráfica (⚙️ Ayuda → «Calidad gráfica: Normal / Alta», `nc_fx`)
- Alta (`store.quality = true`): escritorio = bloom + color + viñeta + ACES + contorno global + nitidez (MSAA ×4). Táctil = versión barata: un solo `EffectPass` (contorno + nitidez + ACES), sin bloom/viñeta, sin multisampling.
- Normal: sin postproceso; contorno solo en personajes/animales (cascos). Por defecto: escritorio Alta, iPad Normal.
- Cómo medir en iPad: ⚙️ Ayuda → «⏱️ Medir fluidez (5 s)» con Normal y con Alta (misma vista, sin tocar nada) y comparar fps/p95; el informe copiado incluye `Calidad gráfica`. Con swiftshader el coste de GPU no es medible; `npm run perf` solo mide la ruta Normal en iPad.

## Vida (`scene/Life.jsx`, `Buildings.jsx`, `Crops.jsx`)
- Mariposas y libélulas: 1 malla instanciada con aleteo en el vertex shader (12 en escritorio, 6 táctil), van de flor en flor (nodos `flower` de la zona); más en primavera/verano de día, pocas en otoño, ninguna de noche/lluvia/nieve/invierno.
- Pajarillos (4 / 2 táctil): saltan por el suelo, picotean, a veces cruzan volando; se asustan si el personaje pasa cerca; solo de día y sin lluvia.
- Hierba alta (120/70 instancias) y flores extra (80/40) alrededor de la casa y los caminos, con el viento de `wind.js`; en invierno desaparecen las flores y la hierba toma el color de nieve, en primavera hay más flores.
- Chispas (`Sparks`): al sembrar (🌱), regar (💧) y cosechar (+N): se detectan en `store.fx`, sin tocar las acciones.
- Humo de chimenea: 7 bocanadas (antes 4) que se inclinan con el viento y se ensanchan al subir.
- «Pop» de escala del cultivo al plantarse (después de la carga inicial) y al pasar de fase.
- Apagar: quitar `<Life />` de `GameCanvas.jsx`; cantidades en las constantes `BUT_MAX`, `BIRD_MAX`, `GRASS_N`, `FLOWER_N` de `Life.jsx`.

## Pulido
- Sol: sprite con degradado suave y corona (aditivo, sin escribir profundidad), no un disco plano. La luna tampoco escribe profundidad (si no, el contorno la rodeaba).
- Sombras de nubes (`CloudShadows`): 5 en vez de 8, más pequeñas, y `shadow-intensity` 0,88 de la luz del sol (todas las sombras algo más suaves).
- Agua al atardecer: reflejo del cielo y destellos suben con el sol bajo (`uReflect`, `uGlint` en `Terrain.jsx`).

## Cifras tanda 2 (`npm run perf`, swiftshader; `perf-results/antes.json` = commit base original, `t1.json` = fin de tanda 1, `t2.json` = ahora)

| Métrica | Original | Tanda 1 | Tanda 2 |
|---|---|---|---|
| Draw calls quieta p50 escritorio / iPad (Normal) | 982 / 1037 | 994 / 1050 | 978 / 1056 |
| Draw calls moviéndose p50 escritorio / iPad | 980 / 1073 | 993 / 1077 | 975 / 1091 |
| Triángulos quieta escritorio / iPad | 606 k / 664 k | 604 k / 662 k | 604 k / 665 k |
| JS de entrada gzip | 272 585 | 272 585 | 272 610 |
| JS total gzip | 787 515 | 791 863 | 797 007 |
| `useFrame` p95 solo JS escritorio quieta / mov. | 0,6 / 1,0 | 0,6 / 0,7 | 0,6 / 0,9 |
| Fugas | 0 | 0 | 0 |

Escritorio queda por debajo del original (se quitó el TiltShift y el contorno entra en un pase existente). iPad Normal: +1,9 % quieta / +1,7 % moviéndose frente al original (límite +3 %): hierba, flores, insectos y pájaros suman ~20 llamadas. Con iPad «Alta» se añade un `EffectPass` y la pasada de composición: no medible aquí.

## Retoques tras la revisión independiente
- Chispas, mariposas y libélulas no escriben profundidad (el contorno global no las rodea). El «pop» inicial de un cultivo solo ocurre si se plantó hace < 8 s. Si falla la compilación de un shader, `quality` pasa a Normal automáticamente (`gl.debug.onShaderError`).
- Pendiente de GPU real: contorno con MSAA×4 y dpr 2; coste del pase de contorno en iPad «Alta» (21 lecturas/píxel; si pesa, bajar muestras en táctil); cielo algo distinto entre Normal y Alta (`toneMapped:false` en el domo); materiales de Life/Details/Halos sin `dispose` al cambiar de casita (sin urgencia).

## Calidad por escalones y regulador automático (v25)
- `store.qualityTier`: `normal` (sin postproceso) · `media` (contorno ligero = mitad de lecturas de profundidad, MSAA×2, sin bloom/viñeta) · `alta` (todo, MSAA×4). `nc_fx`: `0`/`m`/`1`. Resolución máxima por escalón en `game/quality.js` (`DPR_CAP`: 1,5 / 1,25 / 1,5; antes 2 en escritorio: en Retina eran 4× los píxeles).
- **Regulador** (`scene/QualityGovernor.jsx`): 3 s tras entrar en el juego mide 90 fotogramas; si la mediana pasa de 26 ms (< ~38 fps) baja un escalón, lo recuerda en este dispositivo (`nc_fx`) y avisa. No actúa si la persona eligió calidad a mano en la sesión, con `?debug` ni con `nc_nogov=1`.
- **No medido en GPU real** (solo swiftshader): los umbrales (26 ms, 90 fotogramas, 3 s) son estimaciones. Para ajustar: `SLOW_MS`, `MIN_SAMPLES`, `SETTLE_MS` en `game/quality.js`.

---

# Fase 2 del plan gráfico: suelo y hierba (`plan-graficos/PLAN.md`)

| Pieza | Fichero | Qué hace | Ajuste |
|---|---|---|---|
| Prado | `scene/Grass.jsx` | Matas de 5 briznas curvadas (25 triángulos) instanciadas por bloques (`chunks.jsx`): 4/casilla de hierba, 5 de prado, 2 de bosque (la mitad en táctil). Cada mata toma el color del suelo de debajo; la brizna va de raíz oscura a punta clara. Normales hacia arriba (se ilumina como el suelo) y las dos caras iguales. Olas de viento que cruzan el prado (`WIND` de `wind.js`) y la hierba se aparta al pasar el personaje. No escribe profundidad y se dibuja tras lo opaco (`renderOrder` 1): el contorno global no dibuja una línea por brizna. No hay hierba en invierno, ni en casa, edificios, decoración, tierra arada, rocas, arcilla y cristales. Sustituye los conos de `Nature.jsx` y `Life.jsx`. | `DENSITY`, `BLADES`, `HEIGHT`; amplitudes en el vertex shader. |
| Color del suelo | `scene/ground.js` (`sampleGround`) | Compartido por terreno y hierba. Paleta del prado por estación (`GROUND_PAL`: base, manchas jugosas, secas y trébol; otoño con ocre y rojizo). Camino con centro gastado y motas; ribete de tierra en el borde de caminos y huerto. Hash entero rápido (el dibujo del ruido cambió respecto a antes, igual para las dos personas). | `GROUND_PAL`, escalas de ruido en `grassColor`. |
| Oclusión horneada | `scene/ground.js` (`buildAO`) | Oscurece el suelo y la hierba bajo árboles, rocas, la casa y los edificios: los objetos se asientan. Se calcula al generar el mundo y solo se rehace si cambia la planta de algún edificio (`footprintKey`). La mancha de un árbol talado se queda (como la sombra del tocón). Vale en todas las calidades. | radios e intensidades en `buildAO`. |
| Huerto | `scene/Land.jsx` (`Furrows`) | 3 caballones por casilla hechos de terrones facetados con variación de alto, giro y tono. Antes no se veían: `updateMatrix()` había quedado dentro de un comentario. | colores y escalas en `Furrows`. |

Medidas (`npm run perf`, swiftshader; `perf-results/base.json` = `casita-sync` 1ef10b8, `f2.json`):

| Métrica | Antes | Después | Cambio |
|---|---|---|---|
| Draw calls quieta p50 escritorio / iPad | 944 / 1022 | 951 / 1030 | +0,7 % / +0,8 % |
| Draw calls moviéndose p50 escritorio / iPad | 948 / 1053 | 963 / 1058 | +1,6 % / +0,5 % |
| Triángulos quieta p50 escritorio / iPad | 597 k / 658 k | 715 k / 727 k | +20 % / +10 % |
| `useFrame` p95 solo JS quieta / moviéndose (escritorio) | 0,6 / 0,8 ms | 0,5 / 0,6 ms | = |
| JS total gzip | 805 305 B | 807 831 B | +0,3 % |

Pendiente de GPU real: el coste de la hierba en iPad (triángulos +10 %, relleno de píxeles de las briznas). Si pesa, bajar `DENS_K` en táctil. El terreno se reconstruye (≈100–300 ms) al construir o mover un edificio.

# Fase 1 del plan gráfico: arreglos rápidos

| Pieza | Fichero | Qué hace | Ajuste |
|---|---|---|---|
| Sombras de nube | `scene/clouds.js`, `Sky.jsx` (`CloudShadows`), `Terrain.jsx`, `Grass.jsx` | Sin mallas: el terreno y la hierba atenúan la luz directa del sol con ruido suave que avanza con el viento (`applyCloudShade`). Bordes difusos; más cobertura con cielo cubierto; nada de noche. Los objetos (casa, árboles) no se oscurecen bajo la nube. | escala y umbral en `CLOUD_GLSL`, `dark` en `stepClouds`. |
| Pétalos y hojas | `scene/Ambient.jsx` | Plaquitas texturizadas instanciadas (pétalo en primavera, hoja en otoño) que giran al caer y derivan con el viento; colores por instancia; se apagan de noche; no escriben profundidad. Sustituyen los puntos cuadrados. 150 / 75 táctil. | `sz`, `PET`. |
| Lluvia | `scene/Weather.jsx`, `Ambient.jsx` | Estrías finas translúcidas con inclinación por viento; anillos de salpicadura pequeños, azulados y translúcidos. | opacidades y longitudes en los mismos ficheros. |
| Bosque | `scene/Nature.jsx` | Desplazamiento determinista en la casilla (sin filas), escala y proporción variadas, tinte por instancia (otoño mezclado), bosque interior más oscuro. Tronco del pino marrón cálido detectado por UV del colormap (`vMapUv.x > 0.6`) en el shader. | `patchPineTrunk`, tintes en el efecto de árboles. |

Medidas (`perf-results/base.json` = `casita-sync` original, `f1.json` = fases 2 + 1):

| Métrica | Original | Ahora | Cambio |
|---|---|---|---|
| Draw calls quieta p50 escritorio / iPad | 944 / 1022 | 924 / 997 | −2,1 % / −2,4 % |
| Draw calls moviéndose p50 escritorio / iPad | 948 / 1053 | 932 / 1023 | −1,7 % / −2,8 % |
| Triángulos quieta p50 escritorio / iPad | 597 k / 658 k | 714 k / 726 k | +20 % / +10 % (la hierba) |
| Fugas | — | ninguna | |

# Fase 4 del plan gráfico: el río (`scene/water.js`)
- **Color propio** (no el del material): turquesa en lo somero → azul profundo (profundidad máx. ≈ 0,2, por eso el umbral es bajo); el reflejo del cielo pesa menos y toma algo del color del sol (antes, al atardecer, el horizonte lo volvía lila). Más opaco en lo somero (no se transparenta tanto la arena).
- **Corriente**: coordenadas a lo largo del cauce (`riverX`, el mismo trazado que `worldGen`); cintas claras que bajan con el agua (curvas de nivel de un ruido estirado), casi quietas en la bahía (z > 58). Ondas de normal también siguen la corriente.
- **Destellos dispersos** que viajan con el agua y parpadean, en vez de la rejilla regular de puntos.
- **Brillo propio** suave proporcional a la luz del cielo (de noche casi nada), para que al atardecer no quede gris.
- Táctil (`WATER_SIMPLE`): una sola capa de cintas, sin ondas de normal ni segundo frente de espuma.
- Coste: mismo número de llamadas; unas 4 lecturas de ruido por píxel de agua.
- Si cambia `riverX` en `worldGen.js`, actualizar `riverX` del GLSL (`RIVER.x0` y coeficientes).

## Fase 3: árboles, flores y bosque
- Árboles de hoja ancha (`Nature.jsx`): desde la v45 son cuatro formas de Blender, una malla por árbol y otra para el invierno (`scene/flora.js`, `docs/blender.md`).
- Matorral en la linde: casillas de bosque que tocan hierba o pradera llevan 1–2 arbustos desplazados hacia fuera (`groups.bush`, semilla `bush{x},{z}`). Van sobre casillas de bosque, así que no chocan con edificios.
- Flores (de nodo y silvestres): cabeza de 5 pétalos inclinados y centro amarillo (`makeFlowerGeo`, colores de vértice × tinte de instancia) en vez de icosaedros.
- Pendiente opcional: objetos nuevos con Sculta.

## Fase 5: luz y ambiente (gradación de color)
- `scene/Grade.jsx`: capa HTML sobre el lienzo con `mix-blend-mode: soft-light` y un color según hora y clima (`gradeColor`): cálido al amanecer y atardecer, azul de noche y gris frío con lluvia o tormenta. Se actualiza cada 400 ms sin rerender de React.
- Sin postproceso, así que la ven todos los escalones, también iPad «Normal». Viñeta HTML solo si no es «Alta» (que ya tiene la suya en `Effects.jsx`).
- Pendiente: medir en iPad real el coste de la mezcla a pantalla completa, y probar si «Media» aguanta 60 fps para ponerla por defecto. SSAO y rayos de sol en «Alta» quedan descartados de momento por presupuesto.

## Fase 6: personajes y cámara
- Ya existían: parpadeo, estirar y encoger al andar o saltar (`Avatar.jsx`) y hierba que se aparta al pasar (fase 2).
- `CameraRig.jsx`: la cámara se adelanta hasta ~1,2 casillas hacia donde camina el personaje (velocidad suavizada) y se acerca un 7 % durante las acciones (`ACT_ZOOM`: cosechar, regar, cavar, construir, amor, abrazo, pescar, comer). El acercamiento multiplica `c.zoom` sin tocar el zoom elegido.
- Zoom por defecto 46 → 50 (`cameraControl.js`, `runtime.js`, `GameCanvas.jsx`).

## Personajes con Sculta
- El sombrero de paja (`hats[1]`) ahora se modela con Sculta (`sculta-3d`, GPL-3.0, solo herramienta: no va en el bundle): perfil de revolución con ala curvada hacia arriba, copa con la parte de arriba hundida y cinta aparte.
- Fuentes en `tools/sculta/*.sculta`. Para regenerar: `npx sculta eval --out paja.obj paja.sculta` (ídem `cinta`) y `node tools/sculta/obj2js.cjs STRAW_HAT=paja.obj STRAW_BAND=cinta.obj > src/game/sculptModels.js`. El conversor pasa de Z arriba a Y arriba y triangula; las normales se calculan al cargar (`Avatar.jsx`, `sculptGeo`).
- ~20 KB de código y 560 triángulos más solo si se lleva el sombrero. Captura de prueba: `npm run shots -- --label x --only sombrero-h12`.

# Mejora gráfica v38
- **Hierba (`Grass.jsx`):** la mitad de las briznas salían casi negras. El parche que fuerza la normal hacia arriba buscaba un texto que está dentro de un `#include`, así que nunca se aplicaba; ahora se corrige después de `normal_fragment_begin`. Raíz más clara.
- **Losas (`paving.js`):** lista única de casillas pavimentadas de los dos pueblos; la usan quien las dibuja y la hierba (que las evita).
- **Tejados (`roof.js`):** `tiledRoof(medio ancho, medio fondo, altura)` da una sola geometría con hiladas, canto, tono por teja y cumbreras. La usan los edificios propios (`Buildings.jsx`, material por tejado porque se desvanece al entrar) y las casas de los vecinos.
- **Nieve posada (`snow.js`):** `applySnow(material, { lo, hi, minY, max })` pinta de blanco las caras que miran hacia arriba cuando es invierno. Sin geometría ni llamadas nuevas. En `Decor.jsx` lleva `minY: 1.6` porque los muebles de dentro comparten material con las casas del pueblo.
- **Árboles:** los pinos parten de un verde por estación (`PINE` en `Nature.jsx`) y `pineTint` lo varía de uno a otro (otoño: verdes con algún alerce dorado; invierno: verde azulado + nieve).
- **Luz (`lighting.js`):** atardecer menos naranja y con sombras violetas, noche más clara, ambiente azulado y más alto en invierno. **Agua:** más turquesa, y con más brillo propio para no quedar gris al atardecer (`Terrain.jsx` refleja menos el cielo bajo).
- **Coste (calidad normal, 1000×640, antes → ahora):** casa 1057 → 1023 llamadas de dibujo y 798k → 792k triángulos; pueblo 1846 → 1856 y 1161k → 1158k; casa en invierno 1045 → 1011 y 773k → 768k.

# Modelado de personajes y entorno (v39)
Capturas rápidas de personajes: `?showroom` y en la consola `__avatars([{ hair: 3, … }, …], 'walk', { turn: 1.2, zoom: 190 })`.

## 1. Pelo (`scene/hairGeo.js`, `scene/mesher.js`)
- `Mesher` junta piezas en una malla con color de vértice (multiplicador: sombra en la raíz, banda de brillo, puntas claras). `lock()` es el mechón: tubo aplanado que sigue una curva y acaba en punta. El color de pelo lo pone el material (`toonVC`), así cada peinado se modela una vez y vale para todos los tonos.
- Los 10 peinados conservan su índice (`AVATAR_OPTS.hairStyles`). `cap` es fijo; `tails` son las partes que cuelgan (melena, coletas, cola, trenza, ondas) y se balancean con retraso en `Avatar.jsx`.
- `hatFlattens(sombrero, pelo)`: con paja o gorro de lana, el pelo de arriba se comprime y el moño y la cola bajan a la nuca.
- `hairTint`: los tonos muy oscuros se aclaran un poco, si no los mechones no se ven.
- Coste: menos de 2.800 triángulos por peinado y de 1 a 3 mallas de pelo (con contorno y gomas, de 2 a 8 llamadas; antes, 6-12 o más).

## 2. Cara (`scene/Face.jsx`)
- `faceOf(anim, t, { talk, yawn })` decide la expresión (ojos abiertos, felices o cerrados; cejas; boca). Los rasgos del Vestidor son la cara en reposo; el gesto manda mientras dura. Para un gesto nuevo, añadir su `case`.
- `Face` expone una función por ref que mueve las piezas ya montadas: no hay render por fotograma.
- Hablan (`getTalk`): los vecinos con un diálogo abierto o charlando entre ellos (se turnan), y los jugadores unos segundos tras escribir en el chat.
- Con gafas de sol o de corazón no se dibujan los ojos (asomaban por detrás del cristal).
- Vista desde arriba, la curva de la cara levanta lo que queda hacia fuera: una pestaña recta parece ceño. Las exteriores van más bajas a propósito.
- La cabeza mira un poco hacia arriba (−0,11 rad) para que la cara se lea desde la cámara.

## 3. Cuerpo y ropa (`scene/personGeo.js`, `scene/personPose.js`; v50)
- El cuerpo y la ropa vienen de Blender (`persona.glb`, ver `docs/blender.md`). `outfit(ts, bs)` elige las prendas y `personGeometry` las tiñe y funde en UNA malla con huesos: dos dibujos por personaje (malla y contorno), con tope de 60 en memoria.
- Las poses van en dos pasos: `pose()` da el gesto en grueso y `limbs()` lo reparte entre codos, rodillas y espalda, y calcula la altura del cuerpo para que pise el suelo. Un gesto nuevo necesita los dos.
- **Lados:** en `pose()` «R» es el lado +x del modelo; en los huesos ese lado se llama «L» (es su izquierda).
- Paseo o carrera se decide por la velocidad real (`run.v`).
- Las distancias de pareja (`DUO[*].sep`, `game/duo.js`) están ajustadas a estos brazos: si cambia el cuerpo, hay que volver a mirarlas.
- Los objetos de los vecinos siguen modelados sobre el torso antiguo (`TORSO`, `bodyGeo.js`); `refit` los ajusta al nuevo y los cuelga de los huesos.

## 4. Vecinos (`scene/kitGeo.js`)
- `kitOf(id)` da la complexión (alto, ancho, cabeza) y las piezas propias de cada vecino o visitante, agrupadas por la parte del cuerpo que las mueve (torso, falda, brazos, cabeza): como mucho una malla más por parte.
- `Avatar` las recibe con `kit={id}`. Un vecino nuevo = una entrada en `KITS`; sin entrada, el avatar sale normal.

## 5. Casas (`scene/shapes.js`, `scene/shapeKit.js`)
- Forma nueva `'m'` en las listas de piezas: `['m', pos, [nombre, ...parámetros], color, { r }]`. `shape()` la modela una vez y se funde con el resto del edificio, así que no suma llamadas de dibujo.
- El color de la pieza **multiplica** los colores de la forma: pasar el color como parámetro de la forma y blanco en la pieza; darlo dos veces la oscurece.
- **Desde la v47 los edificios son de Blender** (`tools/blender/fachadas.py` y `casita.py`): `scene/Facades.jsx` dibuja pueblo y vecinos; `Shell` y `Roof` en `Buildings.jsx`, la casita. En `shapes.js` quedan solo `roof`, `gableRoof`, `gable` y `shrub`. Las formas acabadas en «oof» usan el material de tejado (con nieve).
- La nieve de los tejados es fina (`max: 0.76`): más, y se pierden las tejas.
- `BRICK` y `HALF_LEAF` no tienen caras traseras: solo para piezas pegadas a una pared.

## 6. Flores, arbustos y rocas (`scene/plants.js`)
- `plant(nombre)` da la geometría instanciable. El atributo `aTint` marca qué se tiñe con el color de la instancia (pétalos) y qué conserva el suyo (tallo, hoja, musgo); el material pasa por `tintMaterial()`.
- La especie sale de la posición (`flowerKind(x, z)`), en manchas: igual en los dos dispositivos.
- En láminas de dos caras, el orden de los vértices debe coincidir con la normal o el pétalo sale negro (lo comprueba `Plant.quad`).

## 7. Objetos cercanos (`scene/propShapes.js`)
- Formas para usar como pieza `'m'`: `barrel`, `fruitbox`, `crate`, `stall`, `well`, `mailbox`, `lamppost`, `fountain`, `bench`, `planter`, `breadstand`, `foliage`, `trunk`, `scarecrow`, `plank`…
- El cristal encendido, el agua y lo que se mueve siguen siendo piezas aparte. Tope de triángulos por pieza en `tests/props.test.js`.

## 8. Terreno (`scene/ground.js`, `scene/Details.jsx`)
- Las lomas son **solo luz**: `relief()` inclina las normales y aclara las crestas; la altura real no cambia, así que nadie flota ni se hunde. `reliefTone()` lo aplican el suelo **y la hierba**: solo en el suelo no se nota, porque la hierba lo tapa.
- La orilla se deforma unos 15 cm como mucho, solo en el dibujo: lo pisable y el mapa guardado no se tocan.
- El reparto está en `scene/scatter.js` (función pura). Piedrecitas en racimos en el borde de caminos y ríos, agrupadas por zonas (`ChunkLayer`); juncos, nenúfares y lotos en `plants.js`.
- El suelo no proyecta sombra (es casi plano): ahorra unos 100.000 triángulos por fotograma.

# Valle, huerto y entrada (v48)
Paisaje del borde y río en `docs/blender.md`; plantas del huerto y portada en `docs/03-NUEVAS-FUNCIONES.md`. La luz de la portada se ajusta en `DUSK` y `DUSK_DIR` (`game/lighting.js`); después de cambiarla, rehacer la imagen con `npm run portada`.

Medido en la plaza (v50, calidad normal, 1024×768): 609 llamadas y 860 k triángulos por fotograma; con los cuerpos anteriores, 797 y 762 k. Falta medirlo en un iPad real.
