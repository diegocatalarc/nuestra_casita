# Animales con Blender

Los modelos de `src/assets/animals/*.glb` (malla, huesos y animaciones) los genera un script. No hay que modelar nada a mano para cambiarlos.

## Generarlos
```bash
python3.13 -m venv /tmp/bl && /tmp/bl/bin/pip install bpy      # Blender sin ventana (unos 430 MB, fuera del repo)
/tmp/bl/bin/python tools/blender/animales.py                   # los doce, unos 7 s
/tmp/bl/bin/python tools/blender/animales.py dog cat           # solo algunos
/tmp/bl/bin/python tools/blender/animales.py --blend ~/blend   # además, un .blend por animal
```
Con Blender instalado: `blender -b -P tools/blender/animales.py -- --blend ~/blend dog`.

| Fichero | Qué hace |
| --- | --- |
| `tools/blender/kit.py` | Convierte volúmenes en una piel continua, reparte colores y pesos, y crea huesos y acciones |
| `tools/blender/animales.py` | La forma, los colores y los movimientos de cada animal |
| `tools/blender/compacta.py` | Reduce el `.glb` a la mitad (giros en 16 bits, normales y pesos en 8) |

## Retocar uno a mano
1. Genera su `.blend` y ábrelo. Los colores están pintados en los vértices (atributo `Color`) y cada animación es una acción.
2. Retoca lo que quieras sin cambiar el nombre de las acciones ni el del hueso `head`: el juego los busca por nombre.
3. Exporta como glTF binario a `src/assets/animals/<nombre>.glb`: sin materiales, con colores de vértice, animaciones en modo *Actions* y sin *Always Sample Animations*.
4. `python tools/blender/compacta.py src/assets/animals/<nombre>.glb` y `npx vitest run tests/beasts.test.js`.

**Ojo:** volver a ejecutar `animales.py` con ese nombre sobrescribe el retoque.

## Reglas
- Coordenadas del juego: Y arriba, mirando a +Z, pies en y = 0, en metros.
- Las seis animaciones: `idle`, `walk`, `eat`, `sleep`, `scratch`, `happy`. Límite de 200 KB y 3.600 triángulos por animal (`tests/beasts.test.js`).
- En canguro, conejo y quokka `walk` es **un** salto. La altura del salto del canguro y del quokka la pone el juego (`air` en `Austral.jsx`).
- La silla del burro y del caballo está a la altura que espera `SEAT_Y` (`Mount.jsx`).
- Para verlos: `?showroom` y en la consola `__beasts([['dog', 'eat'], ['cat', 'sleep']])`. El tercer valor fija un instante (0–1).

## Árboles, arbustos y rocas
`tools/blender/flora.py` genera `src/assets/nature/flora.glb` (unos 5 s) y, con `--blend carpeta`, un `flora.blend` con todas las formas.
- Las formas se describen en `FORMS`: bultos de la copa, ramas, número y tamaño de las hojas.
- Sufijos: `.inv` sustituye a la forma en invierno; `.pri`, `.ver` y `.oto` se le suman en primavera, verano y otoño.
- El color se guarda multiplicado por 0,7 y el canal alfa es el teñido (1 lo tiñe el juego, 0 color propio). `flora.js` lo deshace.
- Límites en `tests/flora.test.js`: menos de 600 triángulos por árbol de copa y 331 por pino.
- Para verlos: `?showroom` y `__flora([['roble', 2, '#cf5236']])` (forma, estación, color).

## Lugares especiales
`tools/blender/lugares.py` genera `src/assets/places/lugares.glb` (unos 12 s) y, con `--blend carpeta`, un `lugares.blend`.
- La clase `Obra` trae ayudas para construir: `box`, `beam`, `tube`, `lathe`, `ball`, `ring_stones`, y `door` y `window`. `at(giro, sitio)` coloca lo que se añada después.
- `ao()` calcula la sombra ambiental lanzando 26 rayos por vértice: va en el color y no cuesta nada al jugar.
- Las piezas que se mueven o se encienden son mallas aparte: `faro.luz`, `faro.cristal`, `arbol.luz`, `santuario.luz`, `molino.luz`, `aspas`, `vela`.
- Límites en `tests/places.test.js`: 4600 triángulos por malla y 1,1 MB en total.
- Para verlos: `?showroom` y `__place('lighthouse', { zoom: 80, turn: 0.7, up: 2.9 })` (o `bigtree`, `shrine`, `wreck`, `windmill`, `roca`).

## Fachadas y casita
`fachadas.py` (pueblo y vecinos → `pueblo.glb`) y `casita.py` (lo que se construye → `casita.glb`). Tardan unos 10 s cada uno; reparten el trabajo entre los núcleos.
- La clase `Casa` tiene los elementos comunes: `walls`, `tim` (entramado), `slope`/`gable`/`hip` (tejados de tejas), `win`, `door`, `ivy`, `dormer`, `chimney`, `awning`, `sign`, `lantern`… Un edificio nuevo es una función que los llama y se añade a la lista del final.
- Piezas: `x` cuerpo · `x.luz` cristales que se encienden · `x.lam` faroles · `x.ok` / `x.mal` abierto o abandonado · `x.techo` (y `x.techo.luz`, `x.techo.vidrio`) lo que se desvanece al entrar · `x.vidrio` cristal transparente.
- `prune` quita las caras enterradas y `compacta(…, True)` guarda las posiciones en 16 bits; la escala va en el nodo (`flora.js` la aplica).
- Para verlos: `npm run dev`, abrir `?showroom` y en la consola `__place('bakery', { shut: true, turn: 0.6 })` o `__place('house', { inside: true })`.
- Topes en `tests/facades.test.js`: 8.000 triángulos por pieza y 6 MB entre los dos ficheros.

## Valle y río
`valle.py` genera `valle.glb` (paisaje del borde) y `rio.glb` (puente, barca, remo, muelle, orillas, cascada). Tarda unos 20 s; `valle.py rio` rehace solo el río.
- El paisaje va en trozos de 20 unidades: `n0`–`n5` (norte), `o0`–`o5` (oeste) y `esq`. Solo se dibujan los que se ven.
- `rows` son los cuatro escalones de roca (distancia al mapa y altura); `PEAKS`, las montañas (x, z, altura, radio).
- La cascada cae en `GAP`, que es `riverX(0)` del juego. Si cambiara el río, cambiarían los dos.
- La barca mira a +Z con el agua a −0,26; las tablas del fondo van a −0,17. `remo` tiene el origen en el escálamo.
- Topes en `tests/valley.test.js`: 12.000 triángulos por trozo y 6 MB.

## Huerto
`huerto.py` genera `huerto.glb` (unos 4 s): 12 cultivos × 4 fases, con nombre `<id><fase>` (`tomato2`). Un cultivo nuevo en `CROPS` necesita su función aquí; `tests/crops-models.test.js` avisa si falta.

## Interiores
`interior.py` genera `interior.glb` (unos 3 s): `int.house` e `int.kitchen`, con `.lam` (se enciende de noche) y `.fuego` (color propio, sin luces; la llama se mueve en `Inner`, `Buildings.jsx`). La cama debe coincidir con `bedSpots` y el armario con el clic de `Wardrobe`. Topes en `tests/interior.test.js`.

## Muebles de montaña
`monte.py` genera `monte.glb` (unos 4 s, 191 KB): `estufa` (1391 triángulos), `estufa.fuego` (144, aparte porque se apaga), `banco` (1332), `te` (1454) y `compostador` (1022), con `.monton` (371, se escala en altura según lo lleno que esté), `.tapa` (184) y `.listo` (419). El juego lo descarga al ver o colocar el primero. Una llamada de dibujo por mueble; la estufa encendida, dos; el compostador, de una a cuatro. El tope de 1500 está en `tests/monte.test.js`. Si se mueve el cojín del banco, cambiar también `BENCH_Y` y `benchSeat` en `game/monte.js`.

## Mesa de fabricar
`mesa.py` genera `mesa.glb` (unos 4 s, 409 KB): `mesa`, `mesa.tinta` (dibujos del libro, se ocultan de cerca), `mesa.lam` (farol) y una pieza `pz.<id>` por ingrediente de `game/patterns.js` (34; 7.304 triángulos en total, 360 como mucho cada una).
- **Ingrediente nuevo en una receta:** función con su id en `mesa.py` y añadirla a `PZ`. `tests/mesa-piezas.test.js` avisa si falta.
- Las piezas se modelan a ojo: `fit` las centra, las apoya en y = 0 y las escala para que llenen la casilla vistas con la cámara de cerca (`PITCH`). Colocarlas en el centro de la casilla, a escala 1 y sin desplazar; en la bandeja caben a escala 1,2.
- Las que se parecen se separan por forma y color: madera (troncos en diagonal), alerce (dorado, con ramita), tablón (claro, con clavos); cuerda (rollo) y cuerda trenzada (tres cabos de color).

`olla.py` genera `olla.glb` (540 KB): `olla` (cuerpo, `.caldo`, `.cuchara`, `.fuego`) y `fragua` (cuerpo, `.brasa`, `.fuelle`, `.cuero`, `.pieza`, `.tenaza`, `.martillo`). Las piezas que se mueven tienen su eje en `scene/Fogones.jsx`: cambiar medidas aquí obliga a mirarlo allí y en el encuadre de `game/fogones.js`.

## Personajes
`persona.py` genera `src/assets/animals/persona.glb` (unos 5 s): un esqueleto de 18 huesos y 15 prendas sueltas.
- **Color:** cada vértice lleva su tono y, en el alfa, la zona que se tiñe (0 color propio, 1 piel, 2 arriba, 3 abajo, 4 zapato, 5 suela, 6 camiseta interior; se guarda dividida entre 10).
- **Brazos abiertos al modelar** (`OPEN`), para que la manga no se funda con el costado. El hueso los deja caer: en reposo todos los giros son cero.
- La cabeza, el pelo y la cara siguen siendo los del juego (`bodyGeo.js`, `hairGeo.js`, `Face.jsx`).
- Presupuesto: menos de 8.500 triángulos por conjunto (`tests/body.test.js`).

## La Sierra (`sierra.py`)
Calcula el terreno con alturas y escribe los modelos y los datos por donde se anda (`src/game/sierraData.js`). Va aparte de los demás: ver `docs/sierra.md`.

El segundo tramo sale de `sierra2.py` (`sierra2.glb` y `src/game/sierra2Data.js`) y no toca el primero: `sierra.py` no se vuelve a ejecutar, porque movería flores ya recogidas. En `sierra2.glb`, `piedra` es blanca para teñirla con el color de cada persona, y `trineo`, `farolillo` y `rueda` están en el origen porque los coloca el juego.

## Los rincones de la Costa y el Lago (`costa.py` → `places/costa.glb`)
Diez sitios en un solo fichero (1,2 MB), que se descarga al acercarse al primero. `scene/Sites.jsx` los dibuja y `game/sites.js` los coloca.
- **Origen en el centro de la huella,** frente hacia +Z. Dos excepciones: el muelle nace en la orilla y avanza hacia +Z sobre el agua; el nido de los cisnes mira al agua por su -X.
- **Sufijos:** `.luz` se enciende de noche, `.agua` y `.cristal` son translúcidos. Se mueven `cometas.veleta`, `cometas.cometa`, `barquero.campana`, `barquero.bote`, `koi.peces`, `cisnes.uno` y `cisnes.dos`.
- **`cisnes.crias` va aparte** y solo se dibuja en primavera, unida a `cisnes.dos` (misma llamada).
- **Las piezas quietas del mismo material se unen al cargar** (`PARTS`). Si cambias el tamaño de un modelo, revisa `size` o las casillas del muelle en `sites.js`.

## Los rincones del Bosque Hondo y el Pico (`bosque.py` → `places/bosque.glb`)
Otros diez en un fichero de 1,6 MB, con las mismas normas que `costa.glb` (origen en el centro de la huella, frente hacia +Z, sufijos `.luz`, `.agua` y `.cristal`). `.brillo` luce con su propio color y `nieve.copo` es la veleta.
- **Aparte:** `bebedero.fauna` solo se dibuja a sus horas y sin nadie montado cerca; los jirones de la garita de la niebla cambian de opacidad con `misty`; `munecos` gira entero hacia el sitio del día.
- **`grid` y `white`:** la nieve de los modelos lleva mucha menos sombra ambiental, para que siga blanca.

## Bordes sur y este (`borde.py` → `places/borde.glb`)
Tarda unos 10 s y pesa 3,1 MB. Trozos: `s0…s5`, `e0…e5` y `se` (junto al mapa), `ne` y `so` (esquinas), `l0…l4` (lejanías, que se disuelven en el cielo).
- **Nada por encima del suelo:** la altura máxima de árboles y peñascos crece con la distancia al borde. Tope en `tests/rim.test.js`.
- **Las mallas se solapan** (paso 1, 2 y 4,8 casillas). Si cambias un paso, revisa el solape: con 2 y sin él salían rendijas de cielo.
- **Peso:** los árboles a 20 casillas o más son versiones sencillas, y los colores van en 8 bits (`col8` en `compacta.py`).
