// e2e: Libro II completo con dos jugadores (modo demo). Las acciones de juego usan las mismas funciones que los botones. SHOTS=carpeta guarda capturas.
import { launch, startVite, startPair } from './harness.mjs';

const SHOTS = process.env.SHOTS || '', A0 = '/src/game/actions/index.js';
const server = await startVite(), browser = await launch();
let ok = true;
const check = (c, msg) => { console.log((c ? 'OK: ' : 'FALLO: ') + msg); if (!c) ok = false; };
try {
  const { A, B, errA, errB } = await startPair(browser, server.url);
  const until = async (p, f, arg, ms = 25000) => { try { await p.waitForFunction(f, arg, { timeout: ms }); return true; } catch { return false; } };
  const write = (ops) => A.evaluate(async (ops) => { const { useGame, backend } = window.__nc; await backend.getBackend().write(useGame.getState().coupleId, ops); }, ops);
  const act = (name, ...args) => A.evaluate(async ([m, n, a]) => (await import(m))[n](...a), [A0, name, args]);
  const go = (what) => Promise.all([A, B].map((p, i) => p.evaluate(async ([what, i]) => { const { PLACES } = await import('/src/game/story/conditions.js'); const { valleyDock } = await import('/src/game/austral.js'); const q = what === 'dock' ? valleyDock(window.__nc.useGame.getState().world) : PLACES[what], m = window.__nc.runtime.me; m.x = q.x - 0.5 + i * 0.6 - (what === 'dock' ? 0.8 : 0); m.z = q.z + (what === 'home' ? 2.6 : 0.8); m.path = []; }, [what, i])));
  const done = (c, s) => until(A, ([c, s]) => !!window.__nc.useGame.getState().couple.story.steps?.[c]?.[s]?.done, [c, s]);
  const talk = async (npc) => { await A.evaluate(async (n) => (await import('/src/ui/DialogueModal.jsx')).openDialogue(n), npc); await A.waitForTimeout(500); if (SHOTS) await A.screenshot({ path: `${SHOTS}/hablar-${npc}.png` }); await A.evaluate(async () => (await import('/src/ui/DialogueModal.jsx')).closeDialogue()); };
  const stat = (k, n) => A.evaluate(async ([k, n]) => { const { useGame, backend, logic } = window.__nc; await backend.getBackend().write(useGame.getState().coupleId, [{ op: 'inc', field: `stats.${logic.weekKey(Date.now())}.${k}`, by: n }]); }, [k, n]);
  const claim = async (c, n) => { await A.waitForTimeout(400); await act('claimStoryChapter', c); check(await until(A, (n) => window.__nc.useGame.getState().couple.story.chapter === n, n), `${c}: capítulo cobrado, sigue el ${n}`); };
  const shot = async (n, zoom = 60) => { if (!SHOTS) return; await A.evaluate((z) => { window.__camTarget.zoom = z; }, zoom); await A.waitForTimeout(3500); await A.screenshot({ path: `${SHOTS}/${n}.png` }); };

  await until(A, () => !!window.__nc.useGame.getState().couple?.story);
  await write([{ op: 'patch', data: { 'story.chapter': 8, ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((n) => [`story.claimed.c${n}`, true])) } }, { op: 'inc', field: 'inventory.wood', by: 20 }, { op: 'inc', field: 'inventory.carrot', by: 9 }, { op: 'inc', field: 'inventory.pavlova', by: 1 }, { op: 'inc', field: 'inventory.carrotsoup', by: 1 }]);
  check(await until(A, () => document.querySelector('.objective')?.textContent.includes('Libro II')), 'terminado el Libro I, la guía pasa sola al II');
  await talk('remedios'); check(await done('d1', 'a'), 'd1: hablar con Remedios');
  await act('completeStep', 'b'); check(await done('d1', 'b'), 'd1: entregar madera');
  await go('dock'); check(await done('d1', 'c'), 'd1: los dos en el muelle'); check(await A.evaluate(() => window.__nc.useGame.getState().couple.story.steps.d1.c.duo === true), 'd1: queda anotado que fue en compañía'); await shot('maleta');
  await claim('d1', 9); check(await until(B, () => !!window.__nc.useGame.getState().couple.zones?.austral), 'd1 abre la isla gratis para los dos');
  await talk('matilda'); check(await done('d2', 'a'), 'd2: hablar con Matilda');
  await write([{ op: 'patch', data: { 'discovered.aus_rock': true, 'discovered.aus_hut': true, 'discovered.aus_pond': true } }]); await stat('harvest', 4);
  check(await done('d2', 'b') && await done('d2', 'c'), 'd2: rincones y cosecha'); await claim('d2', 10);
  await talk('wes'); await act('completeStep', 'b'); await go('beach'); check(await done('d3', 'b') && await done('d3', 'c'), 'd3: pavlova y playa'); await claim('d3', 11);
  await act('completeStep', 'a'); await stat('memory', 1); check(await done('d4', 'a') && await done('d4', 'b'), 'd4: sopa y recuerdo');
  await go('stars'); await A.waitForTimeout(2500); check(!(await A.evaluate(() => window.__nc.useGame.getState().couple.story.steps?.d4?.c?.done)), 'd4: de día el mirador no cuenta');
  for (const p of [A, B]) await p.evaluate(async () => { (await import('/src/game/time.js')).DEBUG.hour = 22; }); check(await done('d4', 'c'), 'd4: de noche, los dos en el mirador'); await shot('mirador'); await claim('d4', 12);
  for (const p of [A, B]) await p.evaluate(async () => { (await import('/src/game/time.js')).DEBUG.hour = 12; });
  await stat('wild', 3); await stat('gather', 10); check(await done('d5', 'a') && await done('d5', 'b'), 'd5: animales y material'); await act('completeStep', 'c'); check(await done('d5', 'c'), 'd5: zanahorias'); await claim('d5', 13);
  await A.evaluate(() => { const m = window.__nc.runtime.me; m.x = 222.6; m.z = 77.2; m.path = []; }); await shot('cria', 80);
  await stat('order', 3); await go('home'); await A.waitForTimeout(1500);
  for (const g of ['wave', 'dance']) { await A.evaluate(async (g) => (await import('/src/game/emotes.js')).playEmote(g), g); await A.waitForTimeout(3200); }
  check(await done('d6', 'b'), 'd6: dos gestos distintos, cerca de la otra persona'); check(await done('d6', 'c'), 'd6: los dos en casa'); await claim('d6', 14);
  await shot('final', 80);
  await A.evaluate(() => window.__nc.useGame.getState().set({ panel: 'story' }));
  check(await A.waitForSelector('text=Fin de los dos libros', { timeout: 10000 }).then(() => true, () => false), 'el diario da los dos libros por terminados');
  check(await A.evaluate(async () => { const m = await import('/src/ui/StoryScene.jsx'); const { CHAPTERS } = await import('/src/game/story/chapters.js'); return m.buildPages('d1.intro')[0].kicker === 'Libro II' && CHAPTERS.slice(7).every((c) => m.buildPages(`${c.id}.outro`).at(-1).kind === 'reward'); }), 'las escenas llevan portada y recompensa');
  if (errA.length + errB.length) { console.log('errores de página:', [...errA, ...errB].slice(0, 5)); ok = false; }
} finally { await browser.close(); await server.close(); }
process.exit(ok ? 0 : 1);
