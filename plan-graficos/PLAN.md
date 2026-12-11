# Plan: que Nuestra Casita se vea mucho mejor y resulte inmersiva

Base: rama `casita-sync` (la más reciente). Capturas del estado actual en esta carpeta.
Reglas que se mantienen: sin niebla ni bruma de suelo (decisión previa); presupuesto de `docs/rendimiento.md`
(iPad «Normal» como máximo +3 % de llamadas de dibujo frente a hoy); nada de esto toca la lógica del juego.

## 1. Diagnóstico (qué resta inmersión hoy)

Lo que ya está bien y se conserva: luz por hora y estación, noche con farolas y halos, viento, humo, contorno global, vida (pájaros, mariposas).

Lo que más se nota, por orden de superficie de pantalla:

| # | Problema | Dónde se ve |
|---|---|---|
| 1 | **Hierba = conos sueltos de 4 caras.** Parecen pinchos, no hierba; el suelo entre ellos es verde liso. Es lo que más pantalla ocupa. | todas |
| 2 | **Suelo plano y uniforme**: sin manchas de trébol, tierra, hierba más oscura; el camino es una franja clara sin bordes; en otoño todo el suelo es un ocre único. | todas, sobre todo `h12-otono.png` |
| 3 | **Bosque de clones**: el mismo pino repetido en filas, mismo tamaño y verde, troncos rojizos; no hay sombra/oscuridad bajo el bosque. | todas |
| 4 | **Huerto**: mancha marrón con borde borroso; no se ven surcos desde la cámara. | todas |
| 5 | **Puntos blancos cuadrados** por toda la escena: son los pétalos de primavera (`Ambient.jsx`, puntos sin textura). De noche brillan. | `h12/h22-primavera.png` |
| 6 | **Sombras de nube** = manchas oscuras de borde duro, parecen agujeros. Además cuestan 15 mallas en la pasada de sombras. | `ipad-h12-primavera.png` abajo derecha |
| 7 | **Río**: color lila plano con puntos blancos; no parece que fluya. | `agua-h18.png` |
| 8 | **Los objetos «flotan»**: no hay oclusión ambiental ni sombra de contacto en la base de casa, vallas, barriles. | todas |
| 9 | **iPad (calidad Normal) se ve claramente más pobre** que escritorio: sin contorno en el escenario, sin bloom ni gradación de color. | `ipad-h12-primavera.png` |
| 10 | Flores = icosaedros en un palo; lluvia con anillos grandes y blancos. | primavera, lluvia |

## 2. Plan por fases

Cada fase termina con: capturas antes/después (`npm run shots`), `npm run perf`, `npm test`, `npm run lint`, revisión independiente del código y una nota en `docs/visual.md`. Una rama por fase, para poder probar y descartar por separado.

### Fase 1: arreglos rápidos (impacto alto, riesgo bajo)
- Pétalos y hojas: cuadraditos → plaquitas con textura que giran al caer (1 malla instanciada). Hojas en otoño con 3 tonos.
- Sombras de nube: quitar las 15 mallas y oscurecer el suelo con ruido suave que se desplaza, dentro del propio shader del terreno (borde difuminado; −15 llamadas en la pasada de sombras).
- Lluvia: anillos más pequeños y translúcidos, gotas en estrías finas.
- Pinos: variación por instancia (escala ±20 %, giro, tono de verde ±, tronco marrón en vez de rojizo).
- **Resultado:** desaparece lo que «se ve roto» sin cambiar el estilo.

### Fase 2: suelo y hierba (la mayor mejora visual)
- **Campo de hierba de verdad**: briznas finas y curvadas en mallas instanciadas por bloque (`chunks.jsx`), color degradado raíz oscura → punta clara, viento con `wind.js`, densidad alta cerca de la cámara y nula fuera del encuadre. Sustituye los conos. En táctil, la mitad de densidad.
- **Suelo con variedad**: manchas de hierba oscura/clara, trébol, tierra; borde del camino irregular con piedrecitas; tono por estación con 2–3 colores en vez de uno (otoño: verde apagado + ocre + rojizo). Todo en el shader del terreno: 0 llamadas nuevas.
- **Oclusión horneada en el suelo**: oscurecer el color de vértice bajo árboles, edificios, vallas y rocas (se calcula una vez al generar el mapa). Los objetos «se asientan» en todas las calidades, iPad incluido, sin coste por fotograma.
- **Huerto**: surcos visibles (relieve en el shader + bordes de tierra marcados), tierra mojada más oscura tras regar.
- **Resultado esperado:** el cambio más grande en la sensación de «estar ahí».

### Fase 3: árboles, flores y bosque
- 2–3 tipos de árbol de hoja ancha con copa de varios grupos (no una sola esfera), y alguna variante de pino.
- Interior del bosque más oscuro y con matorral bajo en el borde, para que el bosque sea un lugar y no una pared.
- Flores con pétalos (cruz de planos con textura) en lugar de icosaedros.
- Opcional: usar Sculta para objetos nuevos de forma complicada (fuente, carreta), según lo hablado.

### Fase 4: agua y río
- Río con dirección de corriente (textura que fluye), color por profundidad, espuma en orillas y alrededor de rocas, reflejo del cielo según la hora. Quitar los puntos blancos.
- Opcional: pequeños saltos de agua o nenúfares.

### Fase 5: luz, ambiente y paridad en iPad
- Escritorio «Alta»: oclusión ambiental en pantalla (SSAO ligera), rayos de sol suaves al amanecer y atardecer (solo si caben en el presupuesto).
- Gradación de color por hora (más cálida al atardecer, más fría y azul de noche) aplicada en los materiales, para que **iPad «Normal» también la tenga** sin postproceso.
- iPad: probar en el dispositivo real si la calidad «Media» (contorno ligero) aguanta 60 fps; si aguanta, que sea la calidad por defecto.
- Opcional, fuera de lo gráfico pero muy inmersivo: música suave por estación (el GDD ya lo prevé como fase 2).

### Fase 6: pulido de personajes y sensación
- Animaciones con más vida (estirar y encoger al saltar/aterrizar, parpadeo, mirar hacia lo que se toca).
- Pequeño acercamiento de cámara en acciones (cosechar, abrazo) y zoom por defecto algo más cercano.
- Huellas o hierba que se aparta al pasar.

## 3. Quién hace cada cosa (modelos según dificultad)

| Tarea | Modelo | Por qué |
|---|---|---|
| Diseño, shaders nuevos (hierba, terreno, río, AO), integración y revisión visual de capturas | **Opus** | es lo difícil y lo que decide cómo se ve |
| Tareas bien acotadas con especificación clara: pétalos, lluvia, sombras de nube, variación de pinos, flores, huerto, gradación de color | **Sonnet** | código de dificultad media siguiendo instrucciones precisas |
| Revisión independiente del código de cada fase | **Sonnet** | segunda mirada barata y suficiente |
| Sacar capturas y medidas, pasar tests y lint, rellenar tablas de antes/después, actualizar `docs/visual.md`, comprobar traducciones | **Haiku** | trabajo mecánico |

Las tareas de una fase que no se pisan (por ejemplo pétalos y lluvia) se lanzan en paralelo.

## 4. Riesgos y cómo se controlan
- **Rendimiento en iPad**: la hierba es lo más arriesgado. Se mide con `npm run perf` en cada paso y se limita por densidad. La medida real en GPU solo puedes hacerla tú desde el iPad (⚙️ Ayuda → «Medir fluidez»).
- **Coherencia de estilo**: todo sigue siendo low-poly acogedor; no se añaden texturas realistas.
- **Regresiones**: una rama por fase, capturas comparadas antes de unir.

## 5. Decisiones que necesito de ti
1. ¿Empiezo desde `casita-sync`? (La rama de esta sesión solo tiene el README.)
2. ¿Orden de fases así (1 → 6) o prefieres saltar directamente a la 2 (suelo y hierba), que es la de más impacto?
3. ¿Incluyo la música (fase 5, opcional) o lo dejamos solo en lo gráfico?
4. ¿Mantengo «sin niebla» también para un ligero tinte de distancia? Mi recomendación: sí, mantenerlo sin niebla.
