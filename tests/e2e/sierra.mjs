// e2e: la Sierra entera en modo demo: paso, puente, cuerda, farol, escala, cueva, flor, mapa y vuelta. SHOTS=carpeta guarda capturas.
import { launch, newContext, watchErrors, startVite, startGame } from './harness.mjs';

const SHOTS = process.env.SHOTS || '', A = '/src/game/actions/index.js';
const server = await startVite(), browser = await launch();
let ok = true;
const check = (c, msg) => { console.log((c ? 'OK: ' : 'FALLO: ') + msg); if (!c) ok = false; };
try {
  const ctx = await newContext(browser, { viewport: { width: 1000, height: 700 } });
  const page = await ctx.newPage(), errors = watchErrors(page);
  await startGame(page, server.url, {});
  // sin waitForFunction: con una función async da por buena la promesa y no comprueba nada
  const until = async (f, arg, ms = 25000) => { for (const end = Date.now() + ms; ;) { if (await page.evaluate(f, arg)) return true; if (Date.now() > end) return false; await page.waitForTimeout(150); } };
  const act = (name, ...args) => page.evaluate(async ([A, n, a]) => { (await import(A))[n](...a); }, [A, name, args]);
  const put = (k, dx = 0, dz = 0) => page.evaluate(async ([k, dx, dz]) => { const { SPOT } = await import('/src/game/sierra.js'), m = window.__nc.runtime.me; m.x = SPOT[k].x + dx; m.z = SPOT[k].z + dz; m.path = []; m.pending = null; }, [k, dx, dz]);
  const has = (k) => until((k) => !!window.__nc.useGame.getState().couple.sierra?.[k], k);
  const shot = async (n, zoom = 50) => { if (!SHOTS) return; await page.evaluate((z) => { window.__camTarget.zoom = z; }, zoom); await page.waitForTimeout(3500); await page.screenshot({ path: `${SHOTS}/${n}.png` }); };
  await page.evaluate(async () => { const { useGame, backend, runtime } = window.__nc, g = useGame.getState(); g.set({ tutorialSkip: true, panel: null }); const { valleyPass } = await import('/src/game/sierra.js'), v = valleyPass(g.world);
    await backend.getBackend().write(g.coupleId, [{ op: 'inc', field: 'inventory.wood', by: 30 }, { op: 'inc', field: 'inventory.cloth', by: 5 }]); runtime.me.x = v.x; runtime.me.z = v.z + 3; runtime.me.path = []; });
  await shot('paso');
  await act('usePass');
  check(await until(() => window.__nc.useGame.getState().region === 'sierra'), 'el paso lleva a la Sierra');
  await page.waitForTimeout(3000); await shot('llegada');
  const y = await page.evaluate(async () => { const { groundY } = await import('/src/game/sierra.js'), { runtime } = window.__nc; const { walkTo } = await import('/src/game/actions/index.js'); walkTo(84, 222); return groundY(runtime.me.x, runtime.me.z); });
  check(await until(async (y) => { const { groundY } = await import('/src/game/sierra.js'), m = window.__nc.runtime.me; return groundY(m.x, m.z) > y + 0.5; }, y, 40000), 'andando se gana altura');
  const box = await page.locator('canvas').first().boundingBox();
  await page.evaluate(() => { const m = window.__nc.runtime.me; m.path = []; }); await page.waitForTimeout(1500);
  const p0 = await page.evaluate(() => ({ x: window.__nc.runtime.me.x, z: window.__nc.runtime.me.z }));
  await page.mouse.click(box.x + box.width / 2 - 70, box.y + box.height / 2 + 40);
  check(await until((p) => Math.hypot(window.__nc.runtime.me.x - p.x, window.__nc.runtime.me.z - p.z) > 0.7, p0, 10000), 'un clic en la ladera mueve al personaje');
  await put('bridgeE'); await act('fixBridge'); check(await has('bridge'), 'el puente se arregla con madera y tela'); await shot('puente', 42);
  await page.waitForTimeout(500);
  await page.evaluate(async () => { const { SPOT } = await import('/src/game/sierra.js'); (await import('/src/game/actions/index.js')).walkTo(Math.floor(SPOT.bridgeW.x), Math.floor(SPOT.bridgeW.z)); });
  check(await until(async () => { const { SPOT } = await import('/src/game/sierra.js'); return window.__nc.runtime.me.x < SPOT.bridgeW.x + 1.5; }, null, 40000), 'se cruza el puente andando');
  await put('chest'); await act('openTrunk'); check(await has('rope'), 'el baúl da la cuerda'); await shot('refugio', 42);
  await put('lamp'); await act('takeLamp'); check(await has('lamp'), 'el mirador da el farol'); await shot('mirador', 36);
  await put('caveW'); await act('enterCave', 'caveW'); check(await until(async () => { const { SPOT } = await import('/src/game/sierra.js'), m = window.__nc.runtime.me; return Math.hypot(m.x - SPOT.caveE.x, m.z - SPOT.caveE.z) < 1; }), 'la cueva sale al otro lado'); await shot('cueva', 42);
  const lad = await page.evaluate(async () => { const { LADDERS } = await import('/src/game/sierra.js'), m = window.__nc.runtime.me; m.x = LADDERS[0].x; m.z = LADDERS[0].z[3] - 0.3; m.path = []; return LADDERS[0]; });
  await page.waitForTimeout(300); await act('useLadder', 0); check(await has('l0'), 'la escala se echa desde arriba');
  await page.waitForTimeout(1500); await act('useLadder', 0);
  check(await until((z) => window.__nc.runtime.me.z > z - 0.3 && !window.__nc.runtime.me.climb, lad.z[0]), 'por la escala se baja del todo'); await shot('escala', 50);
  await page.evaluate(async () => { const { EDEL } = await import('/src/game/sierra.js'), m = window.__nc.runtime.me; m.x = EDEL[0].x + 0.5; m.z = EDEL[0].z; m.path = []; });
  await act('pickEdel', 0); check(await until(() => !!window.__nc.useGame.getState().couple.sierra?.fl?.[0]), 'se coge una flor de nieve');
  // talar y picar: clics de verdad en un árbol y una piedra cerca de la entrada
  const clean = await page.addStyleTag({ content: '.tutorial,.objective,.hud,.toast,.boat-tag{display:none!important}' });
  for (const [type, res] of [['tree', 'wood'], ['rock', 'stone']]) {
    const inv = () => page.evaluate((r) => window.__nc.useGame.getState().couple.inventory[r] || 0, res), before = await inv();
    const list = await page.evaluate(async (type) => { const { TREES, SPOT, sierraWoods } = await import('/src/game/sierra.js'), g = SPOT.gate; return [...sierraWoods(window.__nc.useGame.getState().world.tiles)].filter(([, n]) => n.type === type).map(([i, n]) => ({ n, o: TREES[i], d: Math.hypot(n.x - g.x, n.z - g.z) })).sort((a, b) => a.d - b.d).slice(0, 4); }, type);
    let hit = null;
    for (const { n, o } of list) {
      await page.evaluate(async (n) => { const { blockedPoint } = await import('/src/game/movement.js'), m = window.__nc.runtime.me; for (const [a, b] of [[1.5, 0.5], [0.5, 1.5], [-0.5, 0.5], [0.5, -0.5]]) if (!blockedPoint(n.x + a, n.z + b)) { m.x = n.x + a; m.z = n.z + b; } m.path = []; m.pending = null; window.__camTarget.zoom = 60; }, n);
      await page.waitForTimeout(2500);
      const [x, y] = await page.evaluate(([x, y, z]) => { const c = window.__cam, v = c.position.clone().set(x, y, z).project(c); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }, [o.x, o.y + (type === 'tree' ? 1.1 : 0.2) * o.s, o.z]);
      await page.mouse.click(x, y); hit = n.key;
      if (await until((k) => !!window.__nc.useGame.getState().nodes[k], n.key, 4000)) break; hit = null;
    }
    check(!!hit && (await inv()) >= before + 2, `con un clic se recoge ${type} (${res}: ${before} → ${await inv()})`); await shot(`recogido-${type}`, 60);
    if (hit) { const mid = await inv(); await page.evaluate(async ([k, type]) => { const { sierraWoods } = await import('/src/game/sierra.js'), n = [...sierraWoods(window.__nc.useGame.getState().world.tiles).values()].find((q) => q.key === k); (await import('/src/game/actions/index.js')).gatherNode(n); }, [hit, type]); await page.waitForTimeout(400); check((await inv()) === mid, 'y no se cobra otra vez hasta que vuelve'); }
  }
  await clean.evaluate((e) => e.remove());
  // la Laguna Espejo: túnel, orilla, calzada tapada y destapada, y vuelta
  const put2 = (k) => page.evaluate(async (k) => { const { SPOT2 } = await import('/src/game/sierra.js'), m = window.__nc.runtime.me; m.x = SPOT2[k].x; m.z = SPOT2[k].z; m.path = []; m.pending = null; }, k);
  const near2 = (k, d = 1.6, ms = 30000) => until(async ([k, d]) => { const { SPOT2 } = await import('/src/game/sierra.js'), m = window.__nc.runtime.me; return Math.hypot(m.x - SPOT2[k].x, m.z - SPOT2[k].z) < d; }, [k, d], ms);
  const walk2 = (k) => page.evaluate(async (k) => { const { SPOT2 } = await import('/src/game/sierra.js'); (await import('/src/game/actions/index.js')).walkTo(Math.floor(SPOT2[k].x), Math.floor(SPOT2[k].z)); }, k);
  await put2('tunW'); await act('enterTunnel', 'tunW'); check(await near2('tunE', 1), 'el túnel lleva a la laguna');
  check(await until(() => !!window.__nc.useGame.getState().couple.discovered?.sie_tunnel), 'se descubre el túnel');
  await walk2('sluice'); check(await near2('sluice', 1.6, 60000), 'se anda por la orilla hasta la compuerta'); await shot('laguna-alta', 34);
  await walk2('hito'); await page.waitForTimeout(1500); check(!(await near2('hito', 2, 3000)), 'con el agua alta no se pasa a la isla');
  await page.evaluate(async () => { const { useGame, backend } = window.__nc; await backend.getBackend().write(useGame.getState().coupleId, [{ op: 'patch', data: { 'sierra.lake': 1 } }]); });
  await page.waitForTimeout(1500); await walk2('hito'); check(await near2('hito', 1.6, 60000), 'con el agua baja se llega a la isla'); await shot('laguna-baja', 34);
  await put2('tunE'); await act('enterTunnel', 'tunE'); check(await near2('tunW', 1), 'y el túnel trae de vuelta');
  await page.evaluate(() => window.__nc.useGame.getState().set({ panel: 'map' }));
  check(await page.waitForSelector('.mapwrap.sierra canvas', { timeout: 10000 }).then(() => true, () => false), 'el mapa enseña la Sierra');
  if (SHOTS) { await page.waitForTimeout(600); await page.locator('.mapwrap.sierra').scrollIntoViewIfNeeded(); await page.screenshot({ path: `${SHOTS}/mapa.png` }); }
  await page.evaluate(() => window.__nc.useGame.getState().set({ panel: null }));
  await put('gate'); await act('usePass'); check(await until(() => window.__nc.useGame.getState().region === 'valley' && window.__nc.runtime.me.z < 10), 'se vuelve al Valle');
  if (errors.length) { console.log('errores de página:', errors.slice(0, 5)); ok = false; }
} finally { await browser.close(); await server.close(); }
process.exit(ok ? 0 : 1);
