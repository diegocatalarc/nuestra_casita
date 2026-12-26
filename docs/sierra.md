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

## Coste
Calidad normal, 1024×768, contando instancias: plaza 757 llamadas y 1.126 k triángulos; Sierra 219–243 y unos 200 k; con el zoom más alejado, 524 y 328 k. Sin medir en iPad.

## Para añadir otro tramo
Ampliar el terreno en `sierra.py` (o un fichero hermano con su propio rectángulo), volver a generar y pasar `tests/sierra.test.js`: comprueba que se llega a todo, que no hay escalones imposibles y que el Valle no cambia. `--datos --mapa` imprime las casillas sin exportar los modelos.
