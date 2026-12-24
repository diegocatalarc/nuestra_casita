# Minijuegos con Godot

Los minijuegos se hacen en **Godot 4.4.1** (carpeta `godot/`, GDScript, todo procedural: sin assets) y se exportan a web en
`public/minijuegos/` (se sirven tal cual; Vite los copia a `dist/`). El juego los abre en una ventana a pantalla completa
(`src/ui/MinigamesPanel.jsx`, iframe del mismo origen) y mientras tanto deja de dibujar el mundo (`miniPlaying` → `frameloop='never'`).

## Contrato juego ↔ minijuego
- **Entrada (URL):** `?game=carrera&seed=<semilla de la pareja>-<día UTC>&lang=es|en&mount=donkey|horse&best=<récord>`.
  Misma semilla = misma pista para las dos personas ese día. Solo pruebas: `auto=1` (piloto automático) y `time=<s>`.
- **Salida (`postMessage` a `window.parent`):** `{type:'nc-mini', game, event:'ready'|'done'|'close', score?, dist?}`.
  El juego solo acepta mensajes del mismo origen y del propio iframe; el premio lo calcula y escribe React
  (`finishMinigame` en `game/actions/minigames.js`, reglas puras en `game/minigames.js`): monedas y zanahorias en las 3 primeras
  partidas del día de cada persona, +3 💗 y récord de la pareja en `couple.minigames.best.<id>`.

- **Partidas de dos (`remo`):** además `role=a|b`, `mate=<nombre>`, `ca`/`cb=<piel,pelo,ropa>`. Godot manda `{event:'net', d}` cada 0,1 s
  y la página le pasa lo de la pareja con `postMessage('{"type":"nc-net","d":…}')` (`Bridge.listen`). Solo pruebas: `solo=1` mueve los dos remos.
- Piezas, cielo y botones comunes en `godot/mini.gd` (los minijuegos la extienden).

## Exportar (tras cambiar algo en `godot/`)
1. Descargar Godot 4.4.1 (Linux: `Godot_v4.4.1-stable_linux.x86_64.zip`) y las plantillas (`..._export_templates.tpz`); de las
   plantillas basta con `templates/web_*` y `version.txt` en `~/.local/share/godot/export_templates/4.4.1.stable/`.
2. `GODOT=/ruta/al/Godot npm run godot:check` (partida de 8 s con piloto automático: debe imprimir `NC_MINI {... "event":"done" ...}`).
3. `GODOT=/ruta/al/Godot npm run godot:export` → reescribe `public/minijuegos/` (el `.pck` cambia; el `.wasm` de 44 MB solo si cambia la versión de Godot).
4. `npm run minigame` (e2e dentro del juego) y, para ver el aspecto, `tests/e2e/godot-shot.mjs`.

## Decisiones
- Exportación **sin hilos** (`variant/thread_support=false`): no necesita cabeceras COOP/COEP en Netlify.
- Renderizador **Compatibility** (WebGL2). Las sombras dinámicas en web sobreexponían la escena: sombras de disco (blob).
- Un solo proyecto Godot para todos los minijuegos (`main.gd` elige por `?game=`): un solo `.wasm` que descargar.
- Añadir un minijuego: script en `godot/<id>/`, entrada en `GAMES` de `main.gd`, entrada en `MINIGAMES` de `src/game/minigames.js`.

## En el Artifact de claude.ai
El visor limita cada archivo a 32 MB y solo sirve ciertas extensiones (`.bin`, `.dat`, `.pck` dan 415; `.wasm`, `.png`, `.json`… sí).
Tras el build de demo (`NC_INLINE_GLB=1 npx vite build --base=./` con las `VITE_FIREBASE_*` vacías), en `minijuegos/`:
`split -b 22000000 -d -a 1 index.wasm` → `index.part0.wasm` e `index.part1.wasm`, `index.pck` → `index.pck.wasm`, y antes de
`<script src="index.js">` un `<script>` que sustituye `window.fetch`: `index.pck` → `index.pck.wasm`, e `index.wasm` → los dos
trozos unidos en un `Response` con `Content-Type: application/wasm`. Comprobado en el visor (dic. 2026).
