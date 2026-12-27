// e2e: Obras del Valle — fabricar las piezas del capítulo 1, montar la obra y que cuente como paso (modo demo).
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
  await page.waitForFunction(() => !!window.__nc.useGame.getState().couple?.story, null, { timeout: 30000 });
  await page.evaluate(async () => {
    const { useGame, backend } = window.__nc; const g = useGame.getState();
    await backend.getBackend().write(g.coupleId, [{ op: 'inc', field: 'inventory.stone', by: 20 }, { op: 'inc', field: 'inventory.clay', by: 20 }, { op: 'inc', field: 'inventory.flower', by: 20 }, { op: 'inc', field: 'inventory.cloth', by: 20 }]);
  });
  await page.waitForTimeout(500);
  await page.waitForFunction(() => !!window.__nc.useGame.getState().couple?.mesa, null, { timeout: 30000 });
  await page.evaluate(async () => (await import('/src/game/actions/index.js')).openMesa({ tab: 'works' })); // va andando hasta la mesa de trabajo
  await page.waitForSelector('.mesa-page [data-recipe="r_wp_pipe"]', { timeout: 60000 });
  await page.waitForTimeout(1500);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/obras.png` });
  // fabricar las 3 piezas y adelantar el reloj de los trabajos
  for (const r of ['r_wp_pipe', 'r_wp_seal', 'r_wp_garland']) {
    await page.evaluate(async (r) => { const a = await import('/src/game/actions/index.js'); a.startCraft(r); }, r);
    await page.waitForTimeout(300);
  }
  await page.evaluate(async () => {
    const { useGame, backend } = window.__nc; const g = useGame.getState();
    const ops = Object.entries(g.crafts).map(([id, j]) => ({ op: 'set', col: 'crafts', id, data: { ...j, end: Date.now() - 1000 } }));
    await backend.getBackend().write(g.coupleId, ops);
  });
  await page.waitForFunction(() => { const i = window.__nc.useGame.getState().couple.inventory; return i.wp_pipe >= 1 && i.wp_seal >= 1 && i.wp_garland >= 1; }, null, { timeout: 15000 }).catch(() => {});
  check(await page.evaluate(() => { const i = window.__nc.useGame.getState().couple.inventory; return i.wp_pipe >= 1 && i.wp_seal >= 1 && i.wp_garland >= 1; }), 'las 3 piezas se fabrican y se recogen solas');
  await page.click('button:has-text("Montar la obra")');
  await page.waitForFunction(() => window.__nc.useGame.getState().couple.works?.w_spout?.done, null, { timeout: 15000 }).catch(() => {});
  const r = await page.evaluate(() => { const c = window.__nc.useGame.getState().couple; return { done: !!c.works?.w_spout?.done, step: c.story?.steps?.c1 }; });
  check(r.done, 'montar la obra del capítulo 1');
  check(r.step && Object.values(r.step).some((x) => x.work === 'w_spout'), 'cuenta como un paso del capítulo (' + JSON.stringify(r.step) + ')');
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/obras2.png` });
  if (errors.length) { console.log('errores de página:', errors.slice(0, 5)); ok = false; }
} finally { await browser.close(); await server.close(); }
process.exit(ok ? 0 : 1);
