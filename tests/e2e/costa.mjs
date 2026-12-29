// e2e: los diez rincones de la Costa y el Lago (modo demo): se cargan al acercarse, no salen en el mapa hasta encontrarlos, y lo construido manda.
// Con SHOTS=carpeta, una foto de cada uno con el terreno real de dos semillas (y dos de noche).
import { startVite, launch, newContext, startGame, watchErrors } from './harness.mjs';

const SHOTS = process.env.SHOTS || '', SEEDS = [123456, 4242];
const vite = await startVite(), browser = await launch(); let ok = true;
const check = (c, msg) => { console.log((c ? 'OK: ' : 'FALLO: ') + msg); if (!c) ok = false; };
try {
  const page = await (await newContext(browser, { viewport: { width: 1000, height: 800 } })).newPage(), errors = watchErrors(page);
  await startGame(page, vite.url);
  const files = []; page.on('request', (r) => { if (/costa\.glb/.test(r.url())) files.push(r.url()); });
  const open = (seed) => page.evaluate(async (seed) => {
    const { useGame, backend } = window.__nc, zones = Object.fromEntries(['southeast', 'coast', 'deepwood', 'lake', 'peak'].map((k) => [k, true]));
    await backend.getBackend().write(useGame.getState().coupleId, [{ op: 'patch', data: { zones, seed } }]); useGame.getState().set({ tutorialSkip: true, panel: null });
  }, seed);
  const put = (x, z) => page.evaluate(([x, z]) => Object.assign(window.__nc.runtime.me, { x, z, path: [], pending: null }), [x, z]);
  const sites = () => page.evaluate(async () => { const { activeSites } = await import('/src/game/sites.js'); return activeSites(window.__nc.useGame.getState()).filter((s) => ['coast', 'lake'].includes(s.zone)).map(({ id, x, z, front, block, deck }) => ({ id, x, z, front, block, deck })); });
  const known = () => page.evaluate(() => Object.keys(window.__nc.useGame.getState().couple.sites || {}));
  check((await sites()).length === 0, 'sin la Costa ni el Lago no hay ninguno');
  await open(SEEDS[0]); await page.waitForFunction(() => window.__nc.useGame.getState().world?.sites?.length === 20, null, { timeout: 20000 });
  await page.waitForTimeout(1200); check(files.length === 0, 'desde la casita no se descarga nada');

  let list = await sites(); const map = async () => { await page.evaluate(() => window.__nc.useGame.getState().set({ panel: 'map' })); await page.waitForSelector('.modal', { timeout: 15000 }); const n = await page.locator('.nooks .inv-cell').count(), txt = await page.locator('.modal').innerText(); await page.evaluate(() => window.__nc.useGame.getState().set({ panel: null })); return { n, txt }; };
  let m = await map(); check(m.n === 0 && !/Rincones|merendero|cartero/i.test(m.txt), 'el mapa no dice nada antes de encontrarlos');
  // llegar andando a uno
  const cart = list.find((s) => s.id === 'cartero'); await put(cart.front[0] + 0.5, cart.front[1] + 6.5); await page.waitForTimeout(900);
  check((await known()).length === 0, 'de lejos no se encuentra');
  await page.evaluate(async ([x, z]) => { const { walkTo } = await import('/src/game/actions/index.js'); walkTo(x, z); }, cart.front);
  await page.waitForFunction(() => window.__nc.useGame.getState().couple.sites?.cartero, null, { timeout: 20000 });
  check(await page.locator('.toast', { hasText: 'La caseta del cartero' }).count() > 0, 'al llegar, un aviso con su nombre');
  const coins = await page.evaluate(() => window.__nc.useGame.getState().couple.coins);
  m = await map(); check(m.n === 1 && /La caseta del cartero/.test(m.txt), 'y ya sale en el mapa, solo ese');
  // el resto
  for (const s of list) { await put(s.front[0] + 0.5, s.front[1] + 0.5); await page.waitForFunction((id) => window.__nc.useGame.getState().couple.sites?.[id], s.id, { timeout: 15000 }); }
  check((await known()).length === 10 && await page.evaluate(() => window.__nc.useGame.getState().couple.coins) === coins, 'los diez encontrados, sin premio'); check(files.length > 0, 'los modelos se descargan al acercarse');
  // el muelle se pisa
  const pier = list.find((s) => s.id === 'barquero'), end = pier.deck.at(-1).split('_').map(Number); await put(pier.front[0] + 0.5, pier.front[1] + 0.5);
  await page.evaluate(async ([x, z]) => { const { walkTo } = await import('/src/game/actions/index.js'); walkTo(x, z); }, end);
  await page.waitForFunction(([x, z]) => Math.hypot(window.__nc.runtime.me.x - x - 0.5, window.__nc.runtime.me.z - z - 0.5) < 0.4, end, { timeout: 15000 }); check(true, 'se camina hasta la punta del embarcadero');
  // lo construido manda; y a quien está de pie se le saca
  const pic = list.find((s) => s.id === 'merendero'), mid = pic.block[4].split('_').map(Number);
  const write = (ops) => page.evaluate((ops) => window.__nc.backend.getBackend().write(window.__nc.useGame.getState().coupleId, ops), ops);
  await write([{ op: 'set', col: 'decor', id: 'viejo', data: { type: 'sofa', x: mid[0] + 0.5, z: mid[1] + 0.5, rot: 0, variant: 0 } }]); await page.waitForTimeout(500);
  check(!(await sites()).some((s) => s.id === 'merendero') && (await sites()).length === 9, 'con un sofá de antes en su sitio, ese rincón no aparece');
  await put(mid[0] + 0.5, mid[1] + 0.5); await write([{ op: 'del', col: 'decor', id: 'viejo' }]); await page.waitForTimeout(700);
  const me = await page.evaluate(() => [window.__nc.runtime.me.x, window.__nc.runtime.me.z]); check((await sites()).length === 10 && me[0] === pic.front[0] + 0.5 && me[1] === pic.front[1] + 0.5, 'al quitarlo vuelve, y quien estaba encima sale a la entrada');

  if (SHOTS) {
    await page.addStyleTag({ content: 'body *{visibility:hidden!important} canvas{visibility:visible!important}' });
    const shot = async (s, name, hour, season, zoom = 95) => {
      await page.evaluate(async ([s, hour, season, zoom]) => {
        const { DEBUG } = await import('/src/game/time.js'), { camTarget, zoomLimit } = await import('/src/game/cameraControl.js'), me = window.__nc.runtime.me, p = s.deck.length ? s.deck[2].split('_').map(Number) : s.front; zoomLimit.max = 300;
        Object.assign(DEBUG, { hour, season, weather: 'clear' }); Object.assign(me, { x: p[0] + 0.5, z: p[1] + 0.5, rot: 0.8, path: [], pending: null }); Object.assign(camTarget, { zoom, px: s.x - me.x, pz: s.z - me.z });
      }, [s, hour, season, zoom]);
      await page.waitForTimeout(hour > 19 ? 3500 : 2600); await page.screenshot({ path: `${SHOTS}/${name}.png`, timeout: 60000 });
    };
    for (const seed of SEEDS) { if (seed !== SEEDS[0]) { await open(seed); await page.waitForFunction((q) => window.__nc.useGame.getState().world?.seed === q, seed, { timeout: 20000 }); await page.waitForTimeout(2500); list = await sites(); } for (const s of list) await shot(s, `${s.id}-${seed}`, 12, 1); }
    for (const id of ['cartero', 'merendero']) await shot(list.find((s) => s.id === id), `${id}-noche`, 22, 1);
    await shot(list.find((s) => s.id === 'cisnes'), 'cisnes-primavera', 12, 0); await shot(list.find((s) => s.id === 'cartero'), 'cartero-invierno', 12, 3);
  }
  check(errors.length === 0, `sin errores (${errors.slice(0, 3).join(' | ')})`);
} catch (e) { console.log('FALLO:', String(e).slice(0, 500)); ok = false; } finally { await browser.close(); await vite.close(); }
process.exit(ok ? 0 : 1);
