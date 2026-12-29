// e2e: mesa de trabajo de 3×3. Tocarla en el jardín, poner a mano la cerca (tocando y arrastrando), fabricar, repetir desde el libro, descubrir una receta,
// salir, y la cuadrícula de 2×2 de la mochila. Con SHOTS=carpeta guarda capturas.
import { startVite, launch, newContext, watchErrors, startGame } from './harness.mjs';

const SHOTS = process.env.SHOTS || '';
const { url, close } = await startVite();
const browser = await launch();
let ok = true;
const check = (c, msg) => { console.log((c ? 'OK: ' : 'FALLO: ') + msg); if (!c) ok = false; };
try {
  const ctx = await newContext(browser, { viewport: { width: 1180, height: 820 } });
  const page = await ctx.newPage(), errors = watchErrors(page);
  await startGame(page, url);
  const get = (fn, a) => page.evaluate(fn, a);
  const inv = (k) => get((k) => window.__nc.useGame.getState().couple.inventory[k] || 0, k);
  const until = (fn, a, ms = 20000) => page.waitForFunction(fn, a, { timeout: ms }).then(() => true, () => false);
  const finish = () => get(async () => { // adelanta el reloj de los trabajos
    const { useGame, backend } = window.__nc, g = useGame.getState();
    await backend.getBackend().write(g.coupleId, Object.entries(g.crafts).map(([id, j]) => ({ op: 'set', col: 'crafts', id, data: { ...j, end: Date.now() - 1000 } })));
  });
  const shot = (n) => (SHOTS ? page.screenshot({ path: `${SHOTS}/${n}.png` }) : null);

  check(await until(() => !!window.__nc.useGame.getState().couple?.mesa), 'la mesa se coloca sola al empezar');
  const site = await get(() => window.__nc.useGame.getState().couple.mesa);
  await get((m) => { const { me } = window.__nc.runtime; me.x = m.x + 1.5; me.z = m.z + 5; me.path = []; }, site);
  await page.waitForSelector('.mesa-name', { timeout: 60000 });
  await page.waitForTimeout(3500); await shot('e2e-mundo');
  const box = await page.locator('.mesa-name').boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height + 45);
  check(await page.waitForSelector('.mesa-ui .mesa-cell', { timeout: 30000 }).then(() => true, () => false), 'al tocarla, el personaje va y se abre');
  check(!(await page.locator('.toolbar').isVisible()), 'sin barra de menús');

  // a mano: tres tocando y dos arrastrando
  const wood = await inv('wood'), cell = (i) => page.locator(`[data-cell="${i}"]`), mat = (k) => page.locator(`[data-mat="${k}"]`);
  await mat('wood').click(); for (const i of [0, 2, 3]) await cell(i).click();
  const drag = async (from, to) => { const a = await from.boundingBox(), b = await to.boundingBox(); await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(120); };
  await drag(mat('wood'), cell(4)); await drag(mat('wood'), cell(8)); await drag(cell(8), cell(5));
  check(await page.locator('.mesa-label').innerText().then((x) => /Cerca/.test(x)), 'cinco maderas con forma de cerca: sale la cerca');
  check((await inv('wood')) === wood, 'poner piezas no gasta nada'); await page.waitForTimeout(900); await shot('e2e-cerca');
  await page.locator('.mesa-fab').click();
  check(await until((w) => window.__nc.useGame.getState().couple.inventory.wood === w - 5, wood), 'fabricar gasta 5 de madera');
  await finish(); check(await until(() => window.__nc.useGame.getState().couple.inventory.d_fence >= 2), 'la cerca llega sola a la mochila');
  await page.locator('.mesa-pill.clear').click(); check((await page.locator('.mesa-cell.full').count()) === 0, 'vaciar la mesa');

  // desde el libro, y repetir en un toque
  await page.locator('[data-tab="basic"]').click(); await page.locator('[data-recipe="s_fence"]').click();
  check((await page.locator('.mesa-cell.full').count()) === 5, 'la receta del libro se coloca sola');
  await page.locator('.mesa-fab').click(); await until((w) => window.__nc.useGame.getState().couple.inventory.wood === w - 10, wood);
  await page.waitForTimeout(600); await page.locator('.mesa-fab').click();
  check(await until((w) => window.__nc.useGame.getState().couple.inventory.wood === w - 15, wood), 'la mesa queda puesta: se repite en un toque');

  // descubrir (taburete de tablones «PP»): hace falta tener tablones
  await get(async () => { const { useGame, backend } = window.__nc; await backend.getBackend().write(useGame.getState().coupleId, [{ op: 'patch', data: { 'inventory.plank': 4 } }, { op: 'set', col: 'decor', id: 'e2e', data: { type: 'st_carpentry', x: 5, z: 5, rot: 0 } }]); });
  await page.locator('.mesa-pill.clear').click(); await until(() => !!window.__nc.useGame.getState().decor.e2e); await page.locator('[data-tab="find"]').click(); await page.waitForTimeout(300);
  check((await page.locator('[data-riddle]').count()) > 0, 'hay recetas por descubrir, con su silueta');
  for (let i = 0; i < 4 && !(await mat('plank').count()); i++) await page.locator('[aria-label="Más materiales"]').click();
  await mat('plank').click(); await cell(3).click(); await cell(4).click();
  check(await until(() => window.__nc.useGame.getState().couple.recipes?.d_stool === true), 'acertar una forma desconocida la apunta en el libro');
  check(await page.locator('.mesa-status').innerText().then((x) => /Receta nueva|Banco de carpintero/.test(x)), 'y lo dice');
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  check(await page.waitForSelector('.mesa-ui', { state: 'detached', timeout: 5000 }).then(() => true, () => false) && await page.locator('.toolbar').isVisible(), 'Escape sale y vuelve la interfaz');

  // mochila: tablones con 2×2 (dos telas → hilo)
  await finish(); await page.waitForTimeout(1500);
  const cloth = await inv('cloth');
  await get(() => window.__nc.useGame.getState().set({ panel: 'inventory' })); await page.waitForSelector('.mini-mesa');
  await page.locator('[data-mm="cloth"]').click(); await page.locator('[data-mini="0"]').click(); await page.locator('[data-mini="1"]').click(); await page.waitForTimeout(800); await shot('e2e-mochila');
  await page.locator('.mini-mesa .btn.primary').click();
  check(await until((c) => window.__nc.useGame.getState().couple.inventory.cloth < c, cloth), 'en la mochila se fabrica lo pequeño');
  await get(() => window.__nc.useGame.getState().set({ panel: null }));

  // en la mesa: echar a andar es salir
  await get(async () => (await import('/src/game/actions/index.js')).openMesa()); await page.waitForSelector('.mesa-cell', { timeout: 20000 });
  await page.keyboard.down('KeyS'); check(await page.waitForSelector('.mesa-ui', { state: 'detached', timeout: 8000 }).then(() => true, () => false), 'echar a andar cierra la mesa'); await page.keyboard.up('KeyS');
  check(!errors.length, 'sin errores de página ' + errors.slice(0, 3).join(' | '));
} finally { await browser.close(); await close(); }
process.exit(ok ? 0 : 1);
