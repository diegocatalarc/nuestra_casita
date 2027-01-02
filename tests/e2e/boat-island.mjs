// e2e: bajar del bote junto a tierra lejana (x o z > 48, donde antes no dejaba) y ver la cerca de los bordes sin errores.
import { createServer } from 'vite';
import { ROOT, launch, newContext, watchErrors, freePort } from './harness.mjs';

const port = await freePort();
const server = await createServer({ root: ROOT, logLevel: 'error', server: { host: '127.0.0.1', port, strictPort: true } });
await server.listen();
const browser = await launch();
let ok = true;
try {
  const ctx = await newContext(browser, { viewport: { width: 1100, height: 760 } });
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
  const r = await page.evaluate(() => {
    const { useGame, runtime, actions } = window.__nc;
    const w = useGame.getState().world, N = Math.round(Math.sqrt(w.tiles.length)), T = w.tiles;
    const WATER = 3, VOID = 8, BRIDGE = 7; // TILE
    const tl = (x, z) => T[z * N + x];
    // agua con tierra abierta (no agua/vacío) a una casilla, y con x o z > 48
    let spot = null;
    for (let z = 60; z < N - 2 && !spot; z++) for (let x = 2; x < N - 2 && !spot; x++) {
      if (tl(x, z) !== WATER) continue;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const t2 = tl(x + dx, z + dz); if (t2 !== WATER && t2 !== VOID && t2 !== BRIDGE && t2 !== undefined) { spot = { x, z }; break; } }
    }
    if (!spot) return { skip: true };
    const m = runtime.me; m.x = spot.x + 0.5; m.z = spot.z + 0.5; m.boat = 1; m.passenger = null; m.path = [];
    useGame.setState({ boating: 1 });
    actions.leaveBoat();
    return { spot, boat: !!m.boat, at: [m.x, m.z], tile: tl(Math.floor(m.x), Math.floor(m.z)) };
  });
  console.log('bote:', JSON.stringify(r));
  if (r.skip) console.log('  (no hay agua con orilla más allá de 48 en esta semilla: no se comprueba)');
  else if (r.boat) { console.log('FALLO: sigue en el bote'); ok = false; }
  else console.log('OK: ha bajado a tierra');
  if (errors.length) { console.log('errores de página:', errors.slice(0, 5)); ok = false; }
} finally { await browser.close(); await server.close(); }
process.exit(ok ? 0 : 1);
