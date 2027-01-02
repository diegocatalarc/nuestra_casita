// e2e: transbordador a la Tierra Austral (comprar la línea, ida, animal, recoger, mapa y vuelta) en modo demo. SHOTS=carpeta guarda capturas.
import { launch, newContext, watchErrors, startVite, startGame } from './harness.mjs';

const SHOTS = process.env.SHOTS || '', A = '/src/game/actions/index.js';
const server = await startVite(), browser = await launch();
let ok = true;
const check = (c, msg) => { console.log((c ? 'OK: ' : 'FALLO: ') + msg); if (!c) ok = false; };
try {
  const ctx = await newContext(browser, { viewport: { width: 1000, height: 700 } });
  const page = await ctx.newPage(), errors = watchErrors(page);
  await startGame(page, server.url, {});
  const get = (f) => page.evaluate(f);
  const until = async (f, ms = 20000) => { try { await page.waitForFunction(f, null, { timeout: ms }); return true; } catch { return false; } };
  await get(async () => { const { useGame, backend, runtime } = window.__nc; const { valleyDock } = await import('/src/game/austral.js'); const g = useGame.getState(); g.set({ tutorialSkip: true, panel: null });
    await backend.getBackend().write(g.coupleId, [{ op: 'inc', field: 'coins', by: 3000 }]); const d = valleyDock(g.world); runtime.me.x = d.x - 1; runtime.me.z = d.z; runtime.me.path = []; });
  await page.evaluate(async (A) => (await import(A)).openFerry(), A);
  check(await page.waitForSelector('text=Abrir la línea', { timeout: 20000 }).then(() => true, () => false), 'en el muelle se abre el billete');
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/billete.png` });
  await page.click('button:has-text("Abrir la línea")');
  await page.click('button:has-text("Zarpar")', { timeout: 15000 });
  check(await until(() => window.__nc.runtime.me.x > 200 && window.__nc.useGame.getState().region === 'austral'), 'zarpar lleva a la isla');
  await page.waitForTimeout(4000);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/isla.png` });
  await get(async () => { const { wildAt } = await import('/src/game/austral.js'); const { serverNow } = await import('/src/game/time.js'); const p = wildAt(0, serverNow()), m = window.__nc.runtime.me; m.x = p.x + 0.8; m.z = p.z; m.path = []; });
  await page.evaluate(async (A) => { const { WILD_SLOTS } = await import('/src/game/austral.js'); (await import(A)).greetWild(0, WILD_SLOTS[0].sp); }, A);
  check(await until(() => Object.keys(window.__nc.useGame.getState().couple.wild || {}).length === 1), 'saludar a un animal queda apuntado');
  const wood = await get(() => { const s = window.__nc.useGame.getState(), n = s.world.nodes.find((q) => q.far && q.type === 'tree'), m = window.__nc.runtime.me; m.x = n.x + 1.4; m.z = n.z + 0.5; m.path = []; window.__node = n; return s.couple.inventory.wood || 0; });
  await page.evaluate(async (A) => (await import(A)).gatherNode(window.__node), A);
  await page.waitForTimeout(3500);
  check((await get(() => window.__nc.useGame.getState().couple.inventory.wood || 0)) > wood, 'los eucaliptos dan madera');
  // huerto en la isla: arar y plantar, y que se vea
  const plot = await get(async () => { const { BLOCKED } = await import('/src/game/austral.js'); const { useGame, runtime } = window.__nc, w = useGame.getState().world; for (let z = 72; z < 92; z++) for (let x = 216; x < 224; x++) if ([0, 1].every((i) => w.tiles[z * 256 + x + i] === 0 && !BLOCKED.has(`${x + i}_${z}`) && !w.byTile.has(`${x + i}_${z}`))) { runtime.me.x = x + 0.5; runtime.me.z = z + 1.6; runtime.me.path = []; return { x, z }; } return null; });
  await page.evaluate(async ([A, p]) => (await import(A)).tillAt(p.x, p.z), [A, plot]);
  check(await page.waitForFunction((p) => !!window.__nc.useGame.getState().soil[`${p.x}_${p.z}`], plot, { timeout: 15000 }).then(() => true, () => false), 'en la isla se puede arar');
  await page.evaluate(async ([A, p]) => (await import(A)).plantAt(p.x, p.z, 'lettuce'), [A, plot]);
  check(await page.waitForFunction((p) => Object.values(window.__nc.useGame.getState().crops).some((c) => c && c.type === 'lettuce' && window.__nc.useGame.getState().crops[`${p.x}_${p.z}`]), plot, { timeout: 15000 }).then(() => true, () => false), 'y plantar');
  if (SHOTS) { await page.evaluate(() => { window.__camTarget.zoom = 90; }); await page.waitForTimeout(3000); await page.screenshot({ path: `${SHOTS}/huerto.png` }); }
  await get(() => window.__nc.useGame.getState().set({ panel: 'map' }));
  check(await page.waitForSelector('.mapwrap.isle canvas', { timeout: 10000 }).then(() => true, () => false), 'el mapa enseña la isla');
  if (SHOTS) { await page.waitForTimeout(600); await page.locator('.mapwrap.isle').scrollIntoViewIfNeeded(); await page.screenshot({ path: `${SHOTS}/mapa.png` }); }
  await get(async () => { const { ISLE_DOCK } = await import('/src/game/austral.js'); window.__nc.useGame.getState().set({ panel: null }); const m = window.__nc.runtime.me; m.x = ISLE_DOCK.x + 1; m.z = ISLE_DOCK.z; m.path = []; });
  await page.evaluate(async (A) => (await import(A)).openFerry(), A);
  await page.click('button:has-text("Volver al Valle")', { timeout: 20000 });
  check(await until(() => window.__nc.runtime.me.x < 120 && window.__nc.useGame.getState().region === 'valley'), 'el transbordador vuelve al Valle');
  if (errors.length) { console.log('errores de página:', errors.slice(0, 5)); ok = false; }
} finally { await browser.close(); await server.close(); }
process.exit(ok ? 0 : 1);
