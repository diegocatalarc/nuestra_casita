// e2e: el resumen del día sale al dormir con lo hecho desde la foto del día (modo demo).
import { createServer } from 'vite';
import { ROOT, launch, newContext, watchErrors, freePort } from './harness.mjs';

const port = await freePort();
const server = await createServer({ root: ROOT, logLevel: 'error', server: { host: '127.0.0.1', port, strictPort: true } });
await server.listen();
const browser = await launch();
let ok = false;
try {
  const ctx = await newContext(browser, { viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(() => { localStorage.setItem('nc_news', '99'); localStorage.setItem('nc_fx', '0'); });
  const page = await ctx.newPage();
  const errors = watchErrors(page);
  await page.goto(`http://127.0.0.1:${port}/?debug=1`, { waitUntil: 'domcontentloaded' });
  await page.fill('input[placeholder="Tu nombre"]', 'Tester');
  await page.click('button.btn.big:not(.primary)');
  await page.click('button:has-text("Crear")');
  await page.waitForSelector('.code', { timeout: 180000 });
  await page.click('.btn.primary.big');
  await page.waitForSelector('text=Empezar', { timeout: 180000 });
  await page.click('.btn.primary.big:has-text("Empezar")');
  await page.waitForSelector('.toolbar', { timeout: 180000 });
  await page.waitForTimeout(1500);
  // actividad del día: contadores, corazones y un momento destacado
  await page.evaluate(async () => {
    const { useGame, backend } = window.__nc; const g = useGame.getState();
    const { weekKey } = await import('/src/game/logic.js');
    const wk = weekKey(Date.now());
    await backend.getBackend().write(g.coupleId, [
      { op: 'inc', field: `stats.${wk}.harvest`, by: 6 }, { op: 'inc', field: `stats.${wk}.fish`, by: 2 }, { op: 'inc', field: 'heartsTotal', by: 5 },
      { op: 'set', col: 'activity', id: 'e_test', data: { by: g.user.uid, kind: 'story', label: 'Capítulo de prueba', at: Date.now() } },
    ]);
  });
  await page.waitForTimeout(800);
  await page.evaluate(async () => { const a = await import('/src/game/actions/index.js'); const beds = a.bedSpotsNow(); a.startSleep(beds[0]); });
  await page.waitForSelector('.daysum', { timeout: 30000 });
  const text = await page.textContent('.modal');
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
  ok = /Fin del día/.test(text) && /6/.test(text) && /Cosechas/.test(text) && /Capítulo de prueba/.test(text);
  console.log(ok ? 'OK: resumen del día al dormir' : 'FALLO: ' + text.slice(0, 300));
  await page.click('.modal .btn.primary.big');
  await page.waitForTimeout(500);
  if (await page.$('.daysum')) { ok = false; console.log('FALLO: no se cierra'); }
  if (errors.length) { console.log('errores de página:', errors.slice(0, 5)); ok = false; }
} finally { await browser.close(); await server.close(); }
process.exit(ok ? 0 : 1);
