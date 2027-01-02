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
  await page.goto(`http://127.0.0.1:${port}/?debug=1&hour=8&weather=clear`, { waitUntil: 'domcontentloaded' });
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
  const bed = (hour) => page.evaluate(async (h) => {
    const { DEBUG } = await import('/src/game/time.js'); DEBUG.hour = h; const { useGame } = window.__nc, g = useGame.getState(); useGame.setState({ env: { ...g.env, hour: h } });
    await window.__nc.backend.getBackend().write(g.coupleId, [{ op: 'patch', data: { [`players.${g.user.uid}.energy`]: 0, [`players.${g.user.uid}.energyAt`]: Date.now() } }]);
    const a = await import('/src/game/actions/index.js'); a.startSleep(a.bedSpotsNow()[0]);
  }, hour);
  const energy = () => page.evaluate(async () => { const { vitals } = await import('/src/game/logic.js'), g = window.__nc.useGame.getState(); return Math.round(vitals(g.couple.players[g.user.uid], Date.now()).energy); });
  // de día y recién pasada la medianoche: siesta rápida, sin fin del día
  const naps = [];
  for (const h of [8, 0.5]) {
    await bed(h); // el tiempo se mide dentro de la página: desde aquí contarían los parones del navegador de pruebas
    const slept = page.evaluate(() => new Promise((r) => { const { me } = window.__nc.runtime, t0 = me.sleepAt, id = setInterval(() => { if (!me.sleeping) { clearInterval(id); r(Date.now() - t0); } }, 50); }));
    await page.waitForSelector('.sleep-overlay', { timeout: 5000 });
    if (h === 8 && process.env.SHOTS) { await page.waitForTimeout(1500); await page.screenshot({ path: `${process.env.SHOTS}/siesta.png` }); }
    await page.waitForSelector('.sleep-overlay', { state: 'detached', timeout: 20000 });
    const ms = await slept, e = await energy(), end = !!(await page.$('.daysum'));
    naps.push(ms < 9000 && e >= 99 && !end); console.log(`${naps.at(-1) ? 'OK' : 'FALLO'}: siesta a las ${h}: ${(ms / 1000).toFixed(1)} s, energía ${e}, fin del día: ${end}`);
  }
  await bed(21);
  await page.waitForSelector('.daysum', { timeout: 30000 });
  const text = await page.textContent('.modal');
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
  ok = /Fin del día/.test(text) && /6/.test(text) && /Cosechas/.test(text) && /Capítulo de prueba/.test(text);
  console.log(ok ? 'OK: resumen del día al dormir' : 'FALLO: ' + text.slice(0, 300));
  await page.click('.modal .btn.primary.big');
  await page.waitForTimeout(700);
  if (await page.$('.sleep-overlay') || await energy() < 99) { ok = false; console.log('FALLO: al cerrar el resumen no se despierta con la energía llena'); }
  ok = ok && naps.every(Boolean);
  if (await page.$('.daysum')) { ok = false; console.log('FALLO: no se cierra'); }
  if (errors.length) { console.log('errores de página:', errors.slice(0, 5)); ok = false; }
} finally { await browser.close(); await server.close(); }
process.exit(ok ? 0 : 1);
