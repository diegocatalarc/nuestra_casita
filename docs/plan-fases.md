# Plan aprobado (27-12-2026)

La persona dueña aprobó este plan a **ritmo equilibrado**: 6 sesiones hasta el 3 de enero de 2027 (uso doble de Claude) y después 2 por semana. Una sesión son 2-3 horas de trabajo del agente. Al cerrar cada fase se para, se actualiza el juego y la persona lo prueba (mejor en el iPad).

**Marca aquí lo hecho.** Es la fuente para empezar una conversación nueva.

## Principios
- La trama se conserva (Tomás y sus 214 cartas, los vecinos y el giro «el clima eres tú»). Se amplía y se adapta.
- De una a cuatro personas, sin suponer que son pareja. Todo se puede acabar en solitario; si coincidís, hay algo extra.
- Más pausado y más profundo: se alarga lo que hay que hacer, no lo que hay que esperar.
- Partidas guardadas intactas: no se cambian ids, campos ni semillas.
- Antes de algo visual grande (la mesa, una región) se enseña una imagen de muestra. Antes de la fase 4, el guion completo del primer capítulo.

## Fases
| Fase | Qué trae | Sesiones | Estado |
|---|---|---|---|
| 1. Las manos en la tierra | Copia de seguridad y partida de prueba · fuera lo de pareja · 10 misiones adaptadas e historia en solitario · mesa de 3×3 · tierra viva, rotación, compost, calidad en la cocina | 4 | hecha (v60) |
| 2. Un valle con motivos | 25 historias de vecinos sin mostrar (`STORIES_NEW`) · servicios del pueblo · objetivos de estación · 16-20 sitios en Costa, Bosque Hondo, Lago y Pico · semillas con linaje y cruces · olla y fragua con gesto | 6 | hecha (v70) |
| 3. La Vega del Sauce | Regiones por rectángulo · x 0-100, z 120-148 · acequias, aliados, feria · telar, carpintería y cristal; se retira el Taller | 3 | |
| 4. Libro I con calma | Jornadas, pistas y decisiones en los capítulos 1 a 7 | 3 | |
| 5. Más gente y más mundo | Libro II como casa compartida · Verano Atrasado (x 160-250, z 0-56) · hasta cuatro personas (reglas de Firestore: con copia y visto bueno expreso) | 5 | |
| 6. Libro III | Galerías y Cumbre (x 172-250, z 174-250) · Otoño Pendiente (x 160-250, z 110-170) · frutales y conservas | 5 | |

### Fase 1, por partes
- [x] Copia de seguridad y partida de prueba (v57)
- [x] Fuera lo de pareja: Renombre y menú «Juntos» (v57)
- [x] 10 pasos adaptados e historia en solitario (v57)
- [x] Mesa de 3×3 sobre el tablero, libro de recetas y 2×2 en la mochila (v58)
- [x] Tierra viva, rotación y compost (v59)
- [x] Calidad en la cocina (v60)

### Fase 2: aprobada (28-12-2026)
Presentación «Nuestra Casita: propuesta de la fase 2» (artefacto `123472f9-f524-480b-b50f-a99caf90755e`). Son 6 sesiones, no 4. Visto bueno con las seis recomendaciones de la última diapositiva (incluidas las cartas de Tomás para otros rincones; los sitios secretos no se marcan en el mapa). Enseñar imagen antes de las variedades, la olla, la fragua y los sitios.
1. ✅ Pueblo (v61): las 25 historias, panadería, tienda y café.
2. Semillas: ✅ (v62): el huerto se dibuja agrupado, se guarda semilla y se cruzan cultivos vecinos; cuatro variedades con aspecto, efecto, nombre propio y cuaderno (`game/varieties.js`, fuera de `CROPS`).
3. ✅ Costa y Lago (v63): 10 sitios con su actividad (`game/sites.js` dónde, `game/nooks.js` qué se hace). No van en `POIS`.
4. ✅ Olla y fragua (v65): los dos gestos y las recetas de memoria (`game/fogones.js`).
5. ✅ Bosque y Pico (v66): 10 sitios más con su actividad (`game/nooksWild.js`), y siempre hay paso al Corro de setas y a la Cima.
   - Añadido a petición: pistas «¿Qué hago ahora?» (v67).
6. **Aprobada (29-12-2026)** con las recomendaciones de la presentación https://claude.ai/artifact/6Cx6scbPQuUwnmjktLMXA4, en tres entregas:
   - ✅ Arreglos del comienzo, lecciones de la mesa y la olla, seguir una receta (v68).
   - ✅ Expediente de estación con las cartas 215–218, escuela, molino y torre (v69).
   - ✅ Lecciones de fragua, tierra, semillas, pesca y construir (v70).
   - ✅ Añadido a petición: más sitio entre los edificios del pueblo (v71).

## Fase 3, aprobada el 02-01-2027 (https://claude.ai/artifact/1Zx6YUX3ViuDm5Qja7nu7t)
1. ✅ Pueblo más separado (v71) y menú de madera (v72).
2. Talleres: antes, imagen de muestra.
3. La Vega.
4. Cultivo.
5. Molino y feria: antes, enseñar los textos.

## Decisiones tomadas
- Corazones → **Renombre del Valle**, de toda la casita. Reutiliza `heartsTotal`; ventajas y escenas de nivel se conservan.
- Buzón, citas, misiones de pareja, besos e ir de la mano se quitan. Las cartas ya enviadas se pueden leer. Se quedan abrazo, saludo, baile y chocar las manos. El menú «Pareja» pasa a «Juntos».
- Hijos: solo en las partidas que ya los tengan.
- Libro II: casa compartida entre amigos o familia (Wes y Theo siguen siendo pareja: son personajes).
- Ritmo lento de serie, con el ajuste «A vuestro aire» para quitarlo. El capítulo en curso se termina con las reglas de antes.
- La casita sigue cerrada a dos hasta la fase 5; después la persona dueña abre plazas.
- Recetas: se descubren probando y con pistas; las básicas empiezan sabidas. Repetir una receta es un toque.
- La Vega pide tener el Lago, con otra entrada más larga para quien no lo compró.
- Fabricar: cuadrícula de 3×3 en una mesa física (`pattern` nuevo en cada receta, mismos ids e ingredientes); 2×2 en la mochila. No se pica el terreno por bloques.
- Mapa: no se sube `MAP` ni se hace un continente. Un punto de interés cada 12-15 casillas.

## Datos útiles del análisis
- Plantas: se dibujan una a una (`Crops.jsx`); hay que agruparlas antes de ampliar el huerto. La parcela cosechada conserva su último cultivo: la rotación funciona en partidas actuales añadiendo campos.
- El Taller se abre en el capítulo 4 (`unlocks.js`), pero hay Obras de los capítulos 1 a 3.
- Mapa medido: 13.107 casillas alcanzables; todos los puntos del Valle, 165 s a pie y 85 s a caballo; las cuatro zonas exteriores (56 % del Valle) tienen 4 puntos.
- `onIsle` solo mira x y `onSierra` solo z y x < 160: pasar a rectángulos antes de añadir regiones al este.
- Con 3-4 personas, agrupar antes las escrituras de energía en el documento raíz. La presencia la puede leer cualquier cuenta que sepa el id.
