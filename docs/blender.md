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
