// e2e: mercado dinámico (el precio baja al vender), pestaña de inversiones, puesto y cooperativa (modo demo).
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
  check(await page.evaluate(() => !!window.__nc.useGame.getState().couple.upkeepDay), 'primer día: se apunta la fecha de gastos sin cobrar');
  await page.evaluate(async () => {
    const { useGame, backend } = window.__nc; const g = useGame.getState();
    await backend.getBackend().write(g.coupleId, [{ op: 'inc', field: 'coins', by: 1500 }, { op: 'inc', field: 'inventory.carrot', by: 30 }]);
  });
  await page.waitForTimeout(500);
  const A = '/src/game/actions/index.js';
  const sell = () => page.evaluate(async (A) => { const s0 = window.__nc.useGame.getState().couple.coins; const a = await import(A); await a.sellItem('carrot', 1); return window.__nc.useGame.getState().couple.coins - s0; }, A);
  const first = await sell();
  await page.evaluate(async (A) => { const a = await import(A); await a.sellItem('carrot', 15); }, A);
  await page.waitForTimeout(400);
  const later = await sell();
  check(first > 0 && later < first, `vender mucho de lo mismo baja el precio (${first} → ${later} 🪙)`);
  await page.evaluate(() => window.__nc.useGame.getState().set({ panel: 'market' }));
  await page.waitForSelector('text=Inversiones');
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/mercado.png` });
  await page.click('.tabs button:has-text("Inversiones")');
  await page.click('button:has-text("Abrir puesto")');
  await page.waitForFunction(() => !!window.__nc.useGame.getState().couple.stall, null, { timeout: 20000 }).catch(() => {});
  check(await page.evaluate(() => !!window.__nc.useGame.getState().couple.stall), 'abrir puesto propio');
  await page.click('button:has-text("Invertir")');
  await page.waitForFunction(() => !!window.__nc.useGame.getState().couple.invest, null, { timeout: 20000 }).catch(() => {});
  const iv = await page.evaluate(() => window.__nc.useGame.getState().couple.invest);
  check(iv && iv.amount >= 50, 'invertir en la cooperativa (' + JSON.stringify(iv) + ')');
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/inversiones.png` });
  if (errors.length) { console.log('errores de página:', errors.slice(0, 5)); ok = false; }
} finally { await browser.close(); await server.close(); }
process.exit(ok ? 0 : 1);
