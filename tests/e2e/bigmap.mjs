// e2e: mapa 120×120 — comprar las 4 zonas nuevas, ir a cada poste y medir el tiempo por fotograma (modo demo).
import { createServer } from 'vite';
import { ROOT, launch, newContext, watchErrors, freePort } from './harness.mjs';

const SHOTS = process.env.SHOTS || '';
const port = await freePort();
const server = await createServer({ root: ROOT, logLevel: 'error', server: { host: '127.0.0.1', port, strictPort: true } });
await server.listen();
const browser = await launch();
let ok = true;
const check = (c, msg) => { console.log((c ? 'OK: ' : 'FALLO: ') + msg); if (!c) ok = false; };
const frameMs = (page) => page.evaluate(() => new Promise((res) => { const t = []; let last = performance.now(); const f = (n) => { t.push(n - last); last = n; if (t.length < 40) requestAnimationFrame(f); else { t.sort((a, b) => a - b); res(t[20].toFixed(1)); } }; requestAnimationFrame(f); }));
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
  await page.waitForTimeout(3000);
  const before = await frameMs(page);
  await page.evaluate(() => window.__nc.useGame.getState().set({ panel: 'land' }));
  await page.waitForSelector('.lm.peak', { timeout: 30000 });
  check(await page.locator('.lm.peak').count() === 1, 'el panel de Terreno muestra las zonas nuevas');
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/terreno.png` });
  await page.evaluate(() => window.__nc.useGame.getState().set({ panel: null }));
  await page.evaluate(async () => {
    const { useGame, backend } = window.__nc; const g = useGame.getState();
    await backend.getBackend().write(g.coupleId, [{ op: 'patch', data: { 'zones.southeast': true, 'zones.coast': true, 'zones.deepwood': true, 'zones.lake': true, 'zones.peak': true } }]);
  });
  await page.waitForFunction(() => window.__nc.useGame.getState().world?.zk?.includes('peak'), null, { timeout: 20000 });
  await page.waitForTimeout(3000);
  const after = await frameMs(page).catch((e) => { console.log("errores:", errors.slice(0, 5), String(e).slice(0, 300)); throw e; });
  console.log(`ms por fotograma (mediana): antes ${before} · con las 4 zonas ${after}`);
  for (const [id, x, z] of [['coast', 98, 26], ['deepwood', 100, 62], ['lake', 26, 92], ['peak', 88, 100]]) {
    await page.evaluate(([x, z]) => { const m = window.__nc.runtime.me; m.x = x; m.z = z; m.path = []; }, [x, z]);
    await page.waitForTimeout(1500);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/zona-${id}.png` });
  }
  const pos = await page.evaluate(() => ({ x: window.__nc.runtime.me.x, z: window.__nc.runtime.me.z }));
  check(pos.x > 80 && pos.z > 90, 'el personaje está en el Pico Nevado');
  if (errors.length) { console.log('errores de página:', errors.slice(0, 5)); ok = false; }
} finally { await browser.close(); await server.close(); }
process.exit(ok ? 0 : 1);
