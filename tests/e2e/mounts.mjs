// e2e: comprar y montar el caballo, moverse más rápido, bajar, activar postes y viajar (modo demo).
import { createServer } from 'vite';
import { ROOT, launch, newContext, watchErrors, freePort } from './harness.mjs';

const SHOTS = process.env.SHOTS || '';
const port = await freePort();
const server = await createServer({ root: ROOT, logLevel: 'error', server: { host: '127.0.0.1', port, strictPort: true } });
await server.listen();
const browser = await launch();
let ok = true;
const check = (c, msg) => { console.log((c ? 'OK: ' : 'FALLO: ') + msg); if (!c) ok = false; };
try {
  const ctx = await newContext(browser, { viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(() => { localStorage.setItem('nc_news', '99'); localStorage.setItem('nc_fx', '0'); });
  const page = await ctx.newPage();
  const errors = watchErrors(page);
  await page.goto(`http://127.0.0.1:${port}/?debug=1&hour=12`, { waitUntil: 'domcontentloaded' });
  await page.fill('input[placeholder="Tu nombre"]', 'Tester');
  await page.click('button.btn.big:not(.primary)');
  await page.click('button:has-text("Crear")');
  await page.waitForSelector('.code', { timeout: 180000 });
  await page.click('.btn.primary.big');
  await page.waitForSelector('text=Empezar', { timeout: 180000 });
  await page.click('.btn.primary.big:has-text("Empezar")');
  await page.waitForSelector('.toolbar', { timeout: 180000 });
  await page.waitForTimeout(1500);
  await page.evaluate(async () => {
    const { useGame, backend } = window.__nc; const g = useGame.getState();
    await backend.getBackend().write(g.coupleId, [{ op: 'inc', field: 'coins', by: 1000 }, { op: 'inc', field: 'heartsTotal', by: 300 },
      { op: 'inc', field: 'inventory.stone', by: 40 }, { op: 'inc', field: 'inventory.wood', by: 40 }, { op: 'inc', field: 'inventory.crystal', by: 5 }]);
  });
  await page.waitForTimeout(600);
  const A = '/src/game/actions/index.js';
  await page.evaluate(async (A) => { const a = await import(A); a.buyMount('donkey'); }, A);
  await page.waitForTimeout(400);
  await page.evaluate(async (A) => { const a = await import(A); await a.buyMount('horse'); }, A);
  await page.waitForFunction(() => window.__nc.useGame.getState().couple.mounts?.horse, null, { timeout: 10000 }).catch(() => {}); // la compra se confirma antes de cobrar
  const owned = await page.evaluate(() => Object.keys(window.__nc.useGame.getState().couple.mounts || {}).sort().join(','));
  check(owned === 'donkey,horse', 'comprar burro y caballo (' + owned + ')');
  await page.evaluate(async (A) => { const a = await import(A); a.boardMount('horse'); }, A);
  await page.waitForFunction(() => window.__nc.runtime.me.mount === 'horse', null, { timeout: 15000 }).catch(() => {});
  check(await page.evaluate(() => window.__nc.runtime.me.mount === 'horse'), 'montar el caballo');
  await page.evaluate(() => { const t = window.__camTarget; t.zoom = 150; });
  await page.waitForTimeout(1500);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/montado.png` });
  // velocidad: 1 s de tecla hacia delante
  const d = await page.evaluate(async () => {
    const { me } = window.__nc.runtime; const { keys } = await import('/src/game/input.js');
    const x0 = me.x, z0 = me.z, t0 = performance.now(); keys.KeyD = true; await new Promise((r) => setTimeout(r, 1000)); keys.KeyD = false;
    return Math.hypot(me.x - x0, me.z - z0) / ((performance.now() - t0) / 1000);
  });
  check(d > 5.5 && d < 11, `va más rápido que andando (${d.toFixed(1)} casillas/s; andando 4,3)`);
  await page.click('.actionbar .btn:has-text("Bajar")');
  await page.waitForTimeout(800);
  check(await page.evaluate(() => !window.__nc.runtime.me.mount && !!window.__nc.useGame.getState().couple.mounts.horse.at), 'bajar y la montura se queda');
  // postes: activar casita y este, viajar
  const spots = await page.evaluate(async () => { const tr = await import('/src/game/travel.js'); const s = window.__nc.useGame.getState(); return tr.waystonesFor(s.world, s.couple).map((w) => [w.id, w.x, w.z]); });
  check(spots.length >= 3, 'postes en las zonas: ' + spots.map((w) => w[0]).join(','));
  for (const id of ['home', 'east']) {
    await page.evaluate(([id, sp]) => { const { me } = window.__nc.runtime; const w = sp.find((x) => x[0] === id); me.x = w[1] + 0.6; me.z = w[2]; }, [id, spots]);
    await page.evaluate(async ([A, id]) => { const a = await import(A); a.useWaystone(id); }, [A, id]);
    await page.waitForTimeout(700);
  }
  check(await page.evaluate(() => { const w = window.__nc.useGame.getState().couple.waystones || {}; return !!w.home && !!w.east; }), 'activar postes de la casita y del este');
  await page.evaluate(async (A) => { const a = await import(A); a.useWaystone('east'); }, A);
  await page.waitForSelector('text=Poste de viaje', { timeout: 5000 });
  await page.evaluate(() => { window.__camTarget.zoom = 50; });
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/destinos.png` });
  await page.click('.modal .btn:has-text("Casita")');
  await page.waitForFunction(([x, z]) => Math.hypot(window.__nc.runtime.me.x - x, window.__nc.runtime.me.z - z) < 2, [spots.find((w) => w[0] === 'home')[1], spots.find((w) => w[0] === 'home')[2]], { timeout: 5000 }).catch(() => {});
  const home = spots.find((w) => w[0] === 'home');
  const dist = await page.evaluate(([x, z]) => Math.hypot(window.__nc.runtime.me.x - x, window.__nc.runtime.me.z - z), [home[1], home[2]]);
  check(dist < 2, `viajar al poste de la casita (a ${dist.toFixed(1)} casillas)`);
  if (SHOTS) { await page.evaluate(() => { window.__camTarget.zoom = 110; }); await page.waitForTimeout(1200); await page.screenshot({ path: `${SHOTS}/poste.png` }); }
  if (errors.length) { console.log('errores de página:', errors.slice(0, 5)); ok = false; }
} finally { await browser.close(); await server.close(); }
process.exit(ok ? 0 : 1);
