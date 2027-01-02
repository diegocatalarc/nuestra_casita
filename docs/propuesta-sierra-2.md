# La Sierra, segundo tramo: «La Laguna Espejo» (CONSTRUIDA, v53)

Aprobada por la persona dueña y hecha. Este texto es el diseño original; cómo funciona de verdad está en `docs/sierra.md`. **[C]** = comprobado antes de construir. **[S]** = supuesto de entonces.

**Diferencias con lo construido**
- Los colores de las piedras son fijos por persona (coral para quien creó la casita, azul para quien se unió), no los de la ropa: la ropa cambia.
- El baño da 15 de energía, lo mismo que el mejor plato, y no quita el hambre.
- El trineo espera hasta 7 s si la pareja está al lado, para bajar juntos en el mismo.
- El farolillo para la casita es un objeto nuevo de Decorar (`d_stonelantern`), uno para los dos.
- La compuerta y la cascada van unas 3 casillas más al este (ver el final).
- Si se recarga en plena bajada se aparece en la casita, no en la meta: el juego nunca guarda la posición. Al cambiar de casita sí se queda en la meta.
- Medido: 498 llamadas y 327 k triángulos como máximo, dentro del tope.

## La idea en cuatro frases
El primer tramo es **subir**: terrazas verdes, puente y mirador. El segundo es **rodear y bajar**: al otro lado de un túnel hay un circo de montaña cerrado, silencioso, con una laguna grande en medio.
Se abre una compuerta y la laguna **baja de verdad**: aparece una calzada de piedra hasta una islita. Arriba, un balcón de nieve; desde allí se vuelve **en trineo** hasta casi la puerta del Valle.
En la isla, cada uno deja una piedra al día, aunque el otro no esté conectado.

| | Tramo 1 | Tramo 2 |
|---|---|---|
| Verbo | Subir y cruzar | Rodear, vaciar y deslizarse |
| Forma | Zigzag con un ramal | Anillo alrededor del agua, con salida arriba y bajada larga |
| Color | Verde, roca arena | Pizarra azul, alerces dorados, agua oscura, nieve solo arriba |
| Orden | Fijo (puente → farol) | Libre: el Balcón y la isla se pueden hacer en cualquier orden |

## Dónde va
Coordenadas de juego (x, z). Las locales de `sierra.py` son x−40, z−180.
- **Rectángulo nuevo: x 106–158, z 180–240** (52 × 60), pegado al este del actual (x 40–106). La Sierra pasa a ser x 40–158.
- Rejilla `GRID = 256`: cabe (158 < 256, 240 < 256). **[C]**
- Valle: ocupa 0–120 en x y en z; la Sierra empieza en z 180. No se tocan. **[C]**
- Isla austral: x 200–248, z 60–108. No se pisan. **[C]**
- **Límite real: x < 160.** `onIsle(x)` da «isla» desde x = 160 (`ISLE.x0 − 40`) sin mirar z. Por eso acaba en 158: la última casilla queda cerrada y nadie llega a 160. Más al este habría que cambiar esa función. **[C]**
- **Borde de 30 casillas:** pasaría a x 10–188, z 150–270. Es solo dibujo, no ocupa casillas; queda a más de 40 casillas de la isla en z, y la isla solo se dibuja estando en ella. **[C]**
- El borde este actual (x 106–136) queda justo donde va el tramo nuevo: hay que sustituirlo por uno que rodee los dos.

## Ampliar la región o hacer otra: ampliar
Mismo `region === 'sierra'`, mismo fundido de entrada, mismo mapa. Desde la laguna se ven las montañas del primer tramo, y el trineo cruza de una parte a otra sin corte. Otra región ahorraría poco dibujo (lo que queda fuera de cámara no se pinta) y añadiría otra frontera.
El terreno nuevo sale de un fichero hermano (`sierra2.py`) para **no cambiar el primero**. En la costura x = 106, las alturas del prototipo coinciden con las actuales con 0,001 de diferencia. **[C]**

## Cómo se conecta
- **Túnel de la Umbría.** Boca en (101, 207), a 5,9 m, junto a la curva del camino al refugio. Ya hay allí una pared de unos 3 m mirando a cámara; solo hay que poner el arco y dejar de dibujar los árboles que estorban (hasta cuatro pinos, un tocón y dos matas). **[C]**
- Sale en (111, 201), a 9 m, dentro del circo. Usa el mismo salto corto que la cueva (0,45 s, sin carga).
- **Hace falta el farol**, que ya se consigue en el mirador. Así el primer tramo sigue teniendo sentido y la cueva actual deja a 27 casillas del túnel. Quien ya tenga el farol entra directamente.
- **Segunda unión, abajo:** el prado de (106, 227–232) queda al nivel del primer tramo (0 m) y se abre a pie. Desde el primer día se ve el final de la pista del trineo y una pared **seca** que será cascada. No se puede subir por ahí. **[C]**

## Recorrido
| Hito | (x, z) | Altura | Desde el anterior |
|---|---|---|---|
| 1. Salida del túnel | 111, 201 | 9 m | – |
| 2. Compuerta, orilla sur | 132, 220 | 9 m | 31 casillas · 7,3 s |
| 3. Isla del Hito (con la laguna baja) | 132, 208 | 8,7 m | 12 · 2,9 s |
| 4. Termas, orilla este | 148, 205 | 9,6 m | 28 · 6,6 s |
| 5. Balcón del Helero, tres rampas de nieve | 147, 184 | 16 m | 79 · 19,6 s |
| 6. Trineo hasta el prado | 102, 230 | 0 m | 91 casillas · unos 10 s **[S]** |
| 7. Puerta del Valle | 70, 235 | 0 m | 36 · 8,5 s |

**De dónde sale el tiempo [C]:** `SPEED = 4.3` casillas/s (`scene/Players.jsx`), multiplicado en cuesta por `1 / (1 + 0,8 × pendiente)` (`slopeSpeed`, `game/sierra.js`). Camino más corto sobre casillas, tiempo = Σ longitud / 4,3 × (1 + 0,8 × pendiente de subida). Sin cansancio, montura ni paradas.
- Del túnel al Balcón, sin abrir la compuerta: **130 casillas, 32 s** (el primer tramo, medido igual, da 105 y 27 s).
- Visitando la compuerta, la isla y las termas: **150 casillas, 36 s**.
- **Sierra completa**, de la puerta al Balcón por mirador y cueva: **313 casillas, 77 s**; con trineo y vuelta a la puerta, **unos 95 s sin parar**.

**Aviso honesto:** 4–5 minutos andando sin parar son unas 1.000–1.200 casillas. Con los dos tramos se llega a un tercio en tiempo (95 s). Harían falta otros tres o cuatro tramos así. Una primera visita, parando y juntando materiales, sí puede durar 4–5 minutos **[S]**.

## Qué se hace allí
1. **Abrir la compuerta** (una vez, para los dos): 🪵 10 y 🪨 8. La laguna baja unos 80 cm en 3 segundos, asoma la calzada y empieza a caer la cascada sobre el prado. Es permanente, para que nadie pueda dejar atrapado al otro.
2. **El hito de los dos** (isla): un montón de piedras. Cada persona pone **una al día** (🪨 1), de su color. Se ve si el otro ha pasado hoy. A las 10 piedras, un farolillo; a las 30, banderines; a las 60, se enciende de noche.
3. **Termas:** una poza caliente con vapor. Una vez al día por persona devuelve energía. Si coincidís los dos dentro, unos corazones extra; nunca hace falta.
4. **Trineo:** 🪵 8 y 🧶 2, una vez. Se toca y baja solo (cómodo en iPad); salta un puente de tablas sobre la cascada. Repetible y gratis. Si coincidís, bajáis juntos.

## Atajos
- **Calzada:** cruza la laguna de sur a norte. Del túnel al Balcón se pasa de 130 a 109 casillas.
- **Escala tercera** en x 137, de la orilla norte (9 m) a la segunda rampa (13,9 m) con descanso a mitad (11,4 m). Se echa desde arriba con la cuerda que ya tenéis. Desde su pie, unas 26 casillas al Balcón en vez de 60.
- **Trineo:** del Balcón a la puerta en unos 19 s; a pie son unos 40.
- Ya con farol, de la puerta al túnel hay 48 casillas (12 s): no hay que repetir el mirador.

## Recompensa y motivo para volver
- Primera vez: cinco descubrimientos con monedas (Túnel de la Umbría, Compuerta, Isla del Hito, Termas, Balcón), entre 40 y 100 como los de ahora, y un adorno para la casita: **farolillo de piedra** al llegar a 10 piedras **[S]**.
- Cada día: la piedra (¿ha pasado mi pareja?), el baño y otra bajada. De la puerta a la isla son unos 23 s y dos fundidos.
- Sin castigo por faltar: el hito no se cae ni pierde piedras.
- No propongo más flores coleccionables: sería repetir.

## Vínculo con la historia
Solo un eco, en el texto de la isla: antes de los farolillos de la plaza, quien tenía a alguien lejos subía una piedra hasta aquí. Encaja con la premisa (farolillos por quienes estaban lejos, `docs/historia.md`). No toca capítulos, vecinos, pasos ni escenas.

## Avance que se guarda
Todo dentro de `sierra`, en el documento de la pareja. Sin colecciones ni reglas nuevas; si falta, es «no hecho».
- `lake`, `sled`, `l2`: marca de tiempo (compuerta, trineo, escala tercera).
- `hito.<uid>`: `{ n, d }`, piedras de esa persona y último día. Cada uno escribe solo lo suyo, así que no se pisan.
- `bath.<uid>`: último día de baño.
- Día UTC, como el resto del juego. Las marcas de ahora (`bridge`, `rope`, `lamp`, `l0`, `l1`, `fl.N`) no cambian.

## Coste de dibujo
- Primer tramo: 219–243 llamadas y unos 200 k triángulos (`docs/sierra.md`). **[C]**
- Terreno nuevo con la misma malla de 0,4: unos 39 k triángulos, contra 50 k del primero. Mitad de árboles o menos: la laguna ocupa el centro. Agua: un plano y una cascada. El vapor, pocas láminas.
- Tope propuesto: no superar 243 llamadas y 200 k con zoom normal, ni 524 y 328 k con el más lejano. **[S] Hay que medirlo**, sobre todo en la costura, donde se ven los dos tramos.
- La descarga sí crece: `sierra.glb` pesa 2,4 MB y el nuevo rondaría 2 MB. Se pediría al acercarse al paso, como ahora. **[S]**

## Riesgos
1. **Mover las flores ya recogidas.** `sierra.py` usa un solo azar en cadena: tocar el terreno o el borde recoloca flores y recursos, y `fl.N` va por número. Solución: congelar `sierraData.js` y una prueba que compare que sigue idéntico.
2. **Trineo en red.** La altura del otro se lee del suelo, y la pista está sobre el suelo: se verá bien. Falta ver cómo decir «va en trineo» en la presencia y qué pasa si se cierra la app a mitad (guardar siempre la meta).
3. **Nieve en el borde.** No queréis bordes blancos: nieve solo en las rampas y picos; paredes y horizonte en pizarra y bosque.
4. **Se ve a través de la cámara fija:** paredes altas al norte y al oeste, lado bajo al sureste. Así la cámara por defecto mira dentro del circo.
5. Las tres rampas van juntas (unos 4 m entre ejes). Hay que probar que con el dedo no se pulse la de al lado.

El prototipo confirma que se llega a todo, que el circo y el prado no se comunican a pie y que las repisas de la escala existen; no incluye árboles. **[C]**

## Ficheros que se tocarían
- Nuevos: `tools/blender/sierra2.py`, `src/assets/places/sierra2.glb`, `src/game/sierra2Data.js`, `src/i18n/en-sierra2.js`, `tests/sierra2.test.js`.
- `src/game/sierra.js`: rectángulo, alturas unidas, sitios, casillas cerradas (calzada), descubrimientos.
- `src/game/actions/sierra.js`: túnel, compuerta, hito, termas, trineo. `src/scene/Sierra.jsx`: dibujo, agua que baja, borde nuevo.
- `src/scene/Players.jsx` (bajada en trineo), `src/ui/MapPanel.jsx` (mapa más ancho), `src/ui/news.js`, la prueba `sierra` de navegador y los documentos.
- No se tocan: generación del valle, semillas, reglas de Firebase, colecciones.

## Alternativa
**El Desfiladero**, al oeste (x 2–40), bajando desde el mirador por un cañón estrecho con pasarelas. Tiene 38 casillas de ancho, la cámara lo vería peor porque baja de espaldas a ella y se parece más a lo que ya hay.

## Para decidir
1. ¿Os gusta el cambio de tono: más calma y agua, menos puzle?
2. ¿La piedra diaria os apetece o suena a obligación?
3. ¿Entrar con el farol (hay que haber llegado al mirador) o abierto desde el principio?
4. ¿Los 4–5 minutos son andando sin parar (faltarían varios tramos) o de paseo con cosas que hacer?

## Corrección tras la imagen de muestra
La compuerta y la cascada van unas 3 casillas más al este de lo indicado arriba (x 135 en vez de 132): donde estaban, chocaban con la calzada.
