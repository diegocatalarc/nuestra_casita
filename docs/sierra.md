# La Sierra

Zona de montaña con alturas, aparte del Valle (casillas x 40–106, z 180–240 de la misma rejilla). Se entra por el peñasco con túnel del borde norte del Valle (`valleyPass`) y está abierta desde el principio.

## Qué hay
- Camino en zigzag desde la llegada (0 m) hasta el mirador (13,6 m), con un ramal al refugio (9 m).
- **Puente colgante roto:** 12 de madera y 3 de tela, una vez para los dos.
- **Baúl del refugio:** la cuerda. Con ella se echan, desde arriba, las dos escalas (atajos); luego se suben y bajan tocándolas, y se puede parar en la repisa.
- **Farol del mirador:** permite entrar en la cueva, que une el refugio con el otro lado del puente.
- Ocho flores de nieve (15 monedas cada una, 200 más al tenerlas todas), cinco descubrimientos y recursos (rocas, cristales y flores). No se construye ni se cultiva.
- El avance es de los dos: campo `sierra` del documento de la pareja (`bridge`, `rope`, `lamp`, `l0`, `l1`, `fl.N`). Una partida antigua, sin ese campo, empieza de cero.

## Cómo funciona
- `tools/blender/sierra.py` calcula el terreno una vez y escribe tres ficheros: `sierra.glb` (lo que se ve), `paso.glb` y `src/game/sierraData.js` (alturas cada media casilla, casillas, árboles y sitios). No depende de la semilla.
- `groundY(x, z)` (`game/sierra.js`) da la altura del suelo: 0 en todo lo demás. La usan personajes, monturas, cámara, luz, lluvia, recursos y textos flotantes. El movimiento y la búsqueda de camino siguen siendo en 2D sobre casillas; lo empinado es casilla cerrada.
- Un clic en la ladera se resuelve con `hitGround` (dónde corta el rayo al suelo), no con el plano.
- Las casillas pisables son `SAND` a propósito: ni se aran ni admiten edificios. El río es `VOID`: no se pesca allí.
- `scene/Sierra.jsx` solo dibuja la montaña cuando `region === 'sierra'`. Fuera hay un borde de 30 casillas para que nunca se vea cortada.

## Segundo tramo: la Laguna Espejo (v53)
Casillas x 106–158, pegado al este. Se entra por el túnel junto al camino del refugio, con el farol del mirador. Diseño y motivos en `docs/propuesta-sierra-2.md`.
- **Compuerta** (10 de madera, 8 de piedra, una vez): baja el agua y se abre la calzada a la isla. Nunca se vuelve a cerrar.
- **Hito:** una piedra (1 de piedra) al día por persona, día UTC. Color según el orden en `members`. A las 10 del total, farolillo en el hito y otro para la casita; a las 30, banderines; a las 60, se enciende de noche. Se dibujan 60 como mucho; la cuenta sigue.
- **Termas:** 15 de energía una vez al día por persona; meterse, siempre que se quiera. Con los dos dentro salen corazones que solo se ven: no suman cariño.
- **Trineo** (8 de madera, 2 de tela, una vez): baja solo por `LAKE.track`, unos 10 s, gratis. Con la pareja a menos de 7 casillas espera hasta 7 s por si se sube detrás; otro toque sale ya. Si está bajando alguien, hay que esperar a que vuelva.
- **Escala tercera:** como las otras dos, con la cuerda y desde arriba.

Avance, también en `sierra`: `lake`, `sled`, `l2`, `gift` (adorno entregado), `hito.<uid>` {n, d} y `bath.<uid>`. Acciones en `game/actions/laguna.js`; cuentas y pista en `game/sierra.js`; dibujo en `scene/SierraLake.jsx`.

**Trineo y poza en red:** viajan en el campo `anim` de la presencia (`sledw` esperando, `sled` bajando, `sledb` detrás, `soak` en el agua). Altura e inclinación las calcula cada pantalla con la pista. Cada una mueve a su persona, así que nadie depende de la conexión del otro.

**Que nadie se quede atrapado:** `getUp()` saca de la poza o del trineo parado antes de cualquier otra acción; `landSled()` deja en el prado si se cierra la escena; `sierraTick()` saca a la orilla a quien pise una casilla cerrada (p. ej. al cambiar de casita). Al recargar se aparece en la casita, como siempre: el juego no guarda la posición.

## Materiales y muebles de montaña (v56)
Tres materiales que solo salen aquí (`SIERRA_RES` en `constants.js`). Dan 1–2 por recogida y vuelven a los 60 min.

| Material | id | De dónde | Nodos |
|---|---|---|---|
| Alerce | `larch` | pinos dorados de la Laguna (tono `a`) | 24, clave `tree_x_z` |
| Pizarra | `slate` | piedras azuladas de la Laguna (tono `r`) | 24, clave `rock_x_z` |
| Brezo | `heather` | matas que no son de orilla (tono `m`), en los dos tramos | 114, clave `heather_x_z` |

`sierraWoods` decide el tipo; las claves de árboles y piedras son las de siempre. Las matas no dejan tocón ni cierran el paso. Se tocan con una bola invisible algo mayor (`HeatherTouch`), solo en las que se recogen: las demás dejan pasar el clic. La pizarra que se recoge se tiñe más azul y el brezo nunca sale verde. En otoño el brezo es rojizo y en invierno, grisáceo.

| Mueble | id | Receta (60 s; la mesita, 45) | Qué hace |
|---|---|---|---|
| Estufa de pizarra | `d_slatestove` | 8 pizarra, 4 alerce | Un toque la enciende o la apaga (`off` en su documento). Alumbra de noche |
| Banco de alerce para dos | `d_larchbench` | 8 alerce, 4 brezo, 2 tela | Se sientan los dos, cada persona siempre en su lado |
| Mesita del té de montaña | `d_teatable` | 4 alerce, 3 pizarra, 3 brezo | Un té al día (UTC) por persona: +10 de energía. Campo `tea.<uid>` de la pareja |

Se fabrican en 🛠️ Taller, sin nivel ni estación. Cuentas en `game/monte.js`, acciones en `game/actions/monte.js`, dibujo en `scene/Monte.jsx`. Sentarse viaja en `anim` (`bench`), como la poza.

## Aspecto (v55)
Alta montaña, sin parecerse al Valle: `scene/alpine.js`. Los modelos no han cambiado; se recolorean al dibujar.
- **Suelo y bocas:** un material mira el color pintado en cada vértice y decide si es prado, senda, roca, pizarra o nieve por la proporción entre rojo, verde y azul (la sombra horneada no la cambia). Prado, senda y roca se recolorean; pizarra y nieve se quedan igual. `alpineGround` es para el terreno; `alpineStone`, para mallas que mezclan roca con madera (cuevas, refugio, farol, `fijo*`, peñasco): solo toca la roca parda y la hierba. En el Valle el peñasco sigue con `riverMat`.
- **Estaciones:** todas las paletas están juntas al principio del fichero, en orden primavera, verano, otoño, invierno. La nieve de invierno la pone `applySnow`.
- **Florecillas:** `wildSpots` las reparte sobre los triángulos de prado del terreno, en casillas abiertas. En invierno no hay. Se encogen al alejar la cámara (zoom 36 → 30) y desde ahí no se dibujan.
- Los adornos con viento de la Sierra usan `windMaterial(…, true)`: mide la altura desde el pie de la planta. Sin eso, en lo alto las plantas se deslizan por el suelo.
- Un color nuevo en `sierra2.py` tiene que caer en uno de esos grupos: mirar los umbrales en `alpine.js` y `tests/alpine.test.js`.

## Coste
Calidad normal, 1024×768, contando instancias, con todo abierto y 60 piedras. Plaza: 776 llamadas y 1.129 k triángulos. Sierra con zoom normal: 87–207 y 116–201 k. Con el más alejado, 121–498 y 157–327 k. El tope es 524 y 328 k: **no queda margen de triángulos** en el zoom lejano para un tercer tramo sin recortar antes. Sin medir en iPad.

Con el aspecto alpino (v55), mismos puntos y zoom, antes → después: camino del primer tramo, zoom 60, 204 → 215 llamadas y 197 → 206 k; el mismo con zoom 36 (donde más pesan las florecillas), 424 → 448 y 294 → 317 k; zoom 26 sin florecillas, 496 → 495 y 324 → 325 k. Con zoom 24, el mínimo del juego, ya se pasaba antes del tope de triángulos (335 k junto a la costura).

## Para añadir otro tramo
Hacer un fichero hermano con su propio rectángulo (como `sierra2.py`), sin volver a ejecutar `sierra.py`: sus flores ya están guardadas por número. Después, pasar `tests/sierra.test.js` y `tests/sierra2.test.js`: comprueban que se llega a todo, que no hay escalones imposibles y que el Valle no cambia. `--datos --mapa` imprime las casillas sin exportar los modelos.
