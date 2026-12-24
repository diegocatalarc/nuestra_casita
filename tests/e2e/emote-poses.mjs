// e2e: capturas de cada gesto (y de los gestos sueltos en reposo) con la cámara cerca, para revisar las poses.
import { createServer } from 'vite';
import { ROOT, launch, newContext, watchErrors, freePort } from './harness.mjs';

const SHOTS = process.env.SHOTS || '/tmp';
const ANIMS = (process.env.ANIMS || 'emo_kiss,emo_cheer,emo_sad,emo_think,emo_stretch,emo_bow,emo_point,emo_angry').split(',');
const port = await freePort();
const server = await createServer({ root: ROOT, logLevel: 'error', server: { host: '127.0.0.1', port, strictPort: true } });
await server.listen();
const browser = await launch();
let ok = true;
try {
  const ctx = await newContext(browser, { viewport: { width: 900, height: 700 } });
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
  await page.mouse.move(450, 350);
  await page.evaluate(() => { window.__camTarget.zoom = 230; document.querySelectorAll('.hud, .toolbar').forEach((e) => { e.style.display = 'none'; }); });
  await page.waitForTimeout(2500);
  for (const a of ANIMS) {
    await page.evaluate((an) => { const m = window.__nc.runtime.me; m.rot = 0.6; m.act = an; m.actUntil = performance.now() + 60000; }, a);
    await page.waitForTimeout(1300);
    await page.screenshot({ path: `${SHOTS}/pose-${a}.png`, clip: { x: 270, y: 90, width: 360, height: 420 } });
  }
  if (errors.length) { console.log('errores de página:', errors.slice(0, 5)); ok = false; }
} finally { await browser.close(); await server.close(); }
process.exit(ok ? 0 : 1);
