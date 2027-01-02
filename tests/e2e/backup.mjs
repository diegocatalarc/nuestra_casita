// Copia de seguridad: guardar el archivo, abrirlo como partida de prueba, gastar allí y comprobar que la partida de verdad sigue igual. Uso: npm run backup
import fs from 'node:fs';
import { startVite, launch, newContext, startGame, watchErrors } from './harness.mjs';
const vite = await startVite(), browser = await launch();
const ok = (c, m) => { if (!c) throw new Error(m); console.log('✓', m); };
try {
  const page = await (await newContext(browser, { viewport: { width: 1180, height: 820 }, acceptDownloads: true })).newPage(), errors = watchErrors(page);
  await startGame(page, vite.url);
  const coins = () => page.evaluate(() => window.__nc.useGame.getState().couple?.coins);
  const patch = (data) => page.evaluate((d) => window.__nc.backend.getBackend().write('demo', [{ op: 'patch', data: d }]), data);
  const ready = () => page.waitForFunction(() => window.__nc?.useGame.getState().phase === 'game', null, { timeout: 60_000 });
  const help = async () => { await page.click('.signout.gear'); await page.waitForSelector('h3:has-text("Copia de seguridad"), h3:has-text("Partida de prueba")'); };
  await patch({ coins: 777 }); await help();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('button:has-text("Guardar una copia")')]);
  const file = await dl.path(), b = JSON.parse(fs.readFileSync(file, 'utf8'));
  ok(b.couple.coins === 777 && b.cols.crops && !b.couple.inviteCode, `archivo ${dl.suggestedFilename()} con la partida`);
  await patch({ coins: 500 });
  await page.setInputFiles('input[type=file]', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await page.waitForSelector('.err:has-text("no es una copia")'); ok(true, 'un archivo que no es una copia se rechaza');
  await page.setInputFiles('input[type=file]', file);
  await page.waitForSelector('.practice', { timeout: 60_000 }); await ready();
  ok(await coins() === 777, 'la partida de prueba abre con lo que había en la copia');
  await patch({ coins: 1 });
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
  await page.click('.practice'); await page.waitForSelector('.practice', { state: 'detached' }); await ready();
  await page.waitForFunction(() => window.__nc.useGame.getState().couple?.coins > 0);
  ok(await coins() === 500, 'al volver, la partida de verdad sigue igual');
  ok(await page.evaluate(() => !localStorage.getItem('nuestra-casita:practice:v1')), 'la de prueba se borra al salir');
  if (process.env.SHOT) { await help(); await page.locator('h3:has-text("Copia de seguridad")').scrollIntoViewIfNeeded(); await page.screenshot({ path: process.env.SHOT.replace('.png', '-2.png') }); }
  ok(!errors.length, 'sin errores ' + errors.join('\n'));
} finally { await browser.close(); await vite.close(); }
