// e2e: capturas de los bordes del mapa (borde exterior y zonas sin comprar), para revisar su aspecto.
import { createServer } from 'vite';
import { ROOT, launch, newContext, watchErrors, freePort } from './harness.mjs';

const SHOTS = process.env.SHOTS || '/tmp';
const SPOTS = (process.env.SPOTS || 'norte:30,3;este-costa:76,24;sur-lago:26,76;oeste:3,30').split(';').map((s) => { const [n, p] = s.split(':'); const [x, z] = p.split(',').map(Number); return { n, x, z }; });
const port = await freePort();
const server = await createServer({ root: ROOT, logLevel: 'error', server: { host: '127.0.0.1', port, strictPort: true } });
await server.listen();
const browser = await launch();
let ok = true;
try {
  const ctx = await newContext(browser, { viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(() => { localStorage.setItem('nc_news', '99'); localStorage.setItem('nc_fx', '0'); });
  const page = await ctx.newPage();
  const errors = watchErrors(page);
  await page.goto(`http://127.0.0.1:${port}/?debug=1&hour=12&weather=clear`, { waitUntil: 'domcontentloaded' });
  await page.fill('input[placeholder="Tu nombre"]', 'Tester');
  await page.click('button.btn.big:not(.primary)');
  await page.click('button:has-text("Crear")');
  await page.waitForSelector('.code', { timeout: 180000 });
  await page.click('.btn.primary.big');
  await page.waitForSelector('text=Empezar', { timeout: 180000 });
  await page.click('.btn.primary.big:has-text("Empezar")');
  await page.waitForSelector('.toolbar', { timeout: 180000 });
  await page.evaluate(() => { const s = window.__nc.useGame.getState(); s.set({ tutorialStep: 99 }); });
  for (const s of SPOTS) {
    await page.evaluate(([x, z]) => { const m = window.__nc.runtime.me; m.x = x; m.z = z; m.path = []; }, [s.x, s.z]);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${SHOTS}/borde-${s.n}.png` });
  }
  if (errors.length) { console.log('errores de página:', errors.slice(0, 5)); ok = false; }
} finally { await browser.close(); await server.close(); }
process.exit(ok ? 0 : 1);
