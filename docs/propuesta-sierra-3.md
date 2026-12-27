# La Sierra, tercer tramo: «Las Galerías» y «La Cumbre de las Dos Horas» (PROPUESTA, sin construir)

Falta que la apruebe la persona dueña. **[C]** = comprobado. **[S]** = supuesto, se mide al construir.

## La idea
Subís por dentro de la montaña, a oscuras, encendiendo el camino. Al final, un montacargas os deja en el pico más alto, con el cielo partido en dos: la hora real de cada persona a cada lado.

| | Tramo 1 | Tramo 2 | Tramo 3 |
|---|---|---|---|
| Verbo | Subir y cruzar | Rodear y deslizarse | Alumbrar y mirar |
| Luz | Sol | Agua y nieve | Farol y cristales; arriba, dos cielos |

Dos entregas. Cada una funciona por sí sola.

## Entrega 1: Las Galerías
Se entra por una bocamina junto al Balcón del Helero **[S: sitio exacto]**. Hace falta el farol, que ya se consigue en el primer tramo.

1. **Sala de los Carriles.** Doce lámparas en las tres salas. Cada una cuesta 2 de pizarra y 1 de alerce, y queda encendida para siempre y para los dos: 24 de pizarra y 12 de alerce en total. Una vagoneta trae carga desde el fondo: se cambian dos agujas y se empuja. Si estáis los dos, uno lleva las agujas y el otro empuja, y va más rápido. Una sola persona también puede.
2. **Sala de los Ecos.** Cada persona deja una frase corta (60 letras). La otra la oye al pasar. Se cambia cuando se quiera; solo se guarda la última de cada uno.
3. **Sala de la Fuente.** Un lago subterráneo con cristales de colores. Cada día, cada persona puede sacar 1 💎 de la veta.
4. **El montacargas.** Se repara con 10 de alerce y 6 de pizarra. En esta entrega sube a un mirador pequeño dentro de la roca, con una ventana al cielo. En la siguiente, llega a la Cumbre.

## Entrega 2: La Cumbre de las Dos Horas
1. **Dos cielos.** A un lado, el cielo a tu hora; al otro, a la de tu pareja. El juego ya guarda la zona horaria de cada persona (`players.<uid>.tz`) **[C]**. Si falta una zona o es la misma, el cielo es uno solo.
2. **El observatorio en ruinas.** Se arregla en tres pasos, aportando entre los dos: 12 de alerce, 10 de pizarra y 6 de brezo.
3. **Una estrella al día cada uno,** en su atril. No hay que coincidir. Con 7 estrellas entre los dos se completa una constelación y le ponéis nombre. Hay seis dibujos. Luego se sigue con dibujos repetidos y nombres nuevos.
4. **Las constelaciones se quedan** en el cielo de la Cumbre con su nombre. Sin castigo por faltar un día.
5. **Recompensa:** un catalejo de latón para la casita al completar la primera.

## Rendimiento
- La Sierra ya está en su tope (498 llamadas y 327 k triángulos con el zoom alejado). Por eso el tercer tramo **no se añade a la Sierra: va como dos sitios aparte**, cada uno con su fundido de entrada, y solo se dibuja aquel en el que estáis. No hace falta recortar nada de lo que hay.
- Piezas de la muestra **[C]**: una sala, unos 5.300 triángulos; la Cumbre, unos 6.500 más las nubes. Las nubes de la muestra (36.000) habría que aligerarlas.
- Tope propuesto por sitio: 150 llamadas y 80 k triángulos **[S]**.
- Las luces usan las seis que ya tiene el juego. La muestra usa más, así que en el juego las lámparas lejanas brillarán sin alumbrar el suelo.

## Dónde va
- Rectángulo libre: x 172–250, z 150–250, sin casillas ocupadas **[C]**. Queda a más de 40 casillas de la isla austral y del Valle.
- La franja entre el Valle y la Sierra (z 121–178) también está vacía, pero con el zoom alejado se vería el Valle por el borde.
- `onIsle(x)` da «isla» desde x = 160 sin mirar z: hay que hacer que mire también z **[C]**. Cambian con ello la estación, el muelle y las guías, y necesita pruebas.
- El terreno de los dos primeros tramos no se toca.

## Qué se guarda
Dentro de `sierra`, en el documento de la pareja: lámparas, montacargas, vagoneta, `eco.<uid>`, veta del día, partes del observatorio, estrellas y nombres. Sin colecciones ni reglas nuevas ni cambios en lo guardado. Todo lo que cuesta materiales se cobra una sola vez aunque toquéis a la vez.

## Coste
- **Entrega 1:** la mayor. Tres salas, vagoneta, ecos y pruebas con dos jugadores. Tamaño parecido al de la Laguna Espejo **[S]**.
- **Entrega 2:** algo menor. Un escenario, pero el cielo partido es nuevo **[S]**.
- Descarga: unos 0,3–0,5 MB por entrega **[S]**, solo al entrar.

## Riesgos
- **Oscuridad en el iPad:** con brillo bajo puede no verse. Habrá una luz mínima y se comprobará en el dispositivo.
- **El límite entre los dos cielos:** en la muestra son dos imágenes unidas. En el juego hay que iluminar cada mitad de forma distinta; se prueba antes de construir el resto.
- **La Laguna sigue sin probarse en un iPad.** Conviene hacerlo antes.
