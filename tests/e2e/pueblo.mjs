// El pueblo: historia de una vecina contada en la conversación, panadería, tienda y café, a solas. Uso: npm run pueblo
import { startVite, launch, newContext, watchErrors, startGame } from './harness.mjs';
const v = await startVite(), browser = await launch(), shots = process.env.SHOTS;
let ok = true;
const check = (c, msg) => { console.log((c ? 'OK: ' : 'FALLO: ') + msg); if (!c) ok = false; };
try {
  const ctx = await newContext(browser, { viewport: { width: 1000, height: 700 } });
  const page = await ctx.newPage(), errors = watchErrors(page);
  await startGame(page, v.url, {});
  const couple = () => page.evaluate(() => window.__nc.useGame.getState().couple);
  const until = (f, a) => page.waitForFunction(f, a, { timeout: 15000 }).then(() => true, () => false);
  const shot = (n) => shots && page.screenshot({ path: `${shots}/${n}.png` });
  const panel = (p) => page.evaluate((p) => window.__nc.useGame.getState().set(p), p);
  await panel({ panel: 'shop', shopId: null }); await panel({ panel: null }); // sin tienda no rompe nada
  await page.evaluate(() => { const u = window.__nc.useGame.getState().user.uid, now = Date.now(); return window.__nc.actions.commit([{ op: 'patch', data: { coins: 500, 'inventory.egg': 4, 'friends.rosa': { pts: 17, ch: 1 }, 'friends.inigo': { pts: 60, ch: 2 }, 'projects.bakery.done': true, 'projects.store.done': true, 'projects.cafe.done': true,
    ...Object.fromEntries(Object.keys(window.__nc.useGame.getState().couple.inventory).length ? ['salad', 'carrotsoup', 'omelette', 'jam', 'stew', 'pie', 'cheese', 'fishsoup', 'grilled', 'sushi', 'crabrice', 'pavlova', 'lamington'].flatMap((k) => [[`inventory.${k}`, 2], [`dishStars.${k}`, { s2: 1 }]]) : []), [`players.${u}.energy`]: 30, [`players.${u}.energyAt`]: now } }]); });
  await until(() => window.__nc.useGame.getState().couple.projects?.cafe?.done);
  // el resumen del día y las novedades no estorban
  await panel({ panel: 'today' }); await page.waitForSelector('.today');
  const today = await page.locator('.today').innerText();
  check(/El pueblo/.test(today) && /Pan del día/.test(today) && /Plato del día/.test(today), '«Hoy» cuenta lo que hay en el pueblo'); await shot('hoy');
  // andar hasta la panadería y entrar
  await page.evaluate(async () => { const { runtime } = window.__nc; runtime.me.x = 56; runtime.me.z = 23; });
  await page.click('.today button:has-text("Ir andando")');
  check(await until(() => window.__nc.useGame.getState().panel === 'shop'), 'desde «Hoy» se llega andando a la panadería');
  await shot('panaderia'); await page.waitForTimeout(800); const c0 = (await couple()).coins; // descubrir el edificio también da monedas
  await page.click('button:has-text("Tomar el pan")');
  await until(() => window.__nc.useGame.getState().couple.inventory.egg === 3);
  let c = await couple(), e = await page.evaluate(() => { const s = window.__nc.useGame.getState(); return s.couple.players[s.user.uid].energy; });
  check(c.coins === c0 - 15 && c.inventory.egg === 3 && e >= 53 && e <= 56, `el pan cobra 15 🪙 y un huevo y da 25 ⚡ (${e.toFixed(1)})`);
  check(await page.locator('.modal button.primary').first().isDisabled(), 'y es uno al día');
  await panel({ panel: 'shop', shopId: 'store' }); await shot('tienda'); const c1 = c.coins;
  await page.click('button:has-text("Comprar 5")'); await until(() => window.__nc.useGame.getState().couple.services?.store?.n === 5);
  await page.click('button:has-text("Comprar 5")'); await until(() => window.__nc.useGame.getState().couple.services?.store?.n === 10);
  c = await couple(); check(c.services.store.n === 10 && c.coins < c1 && await page.locator('button:has-text("Comprar 1 ·")').isDisabled(), 'la tienda vende hasta 10 semillas del día');
  await panel({ panel: 'shop', shopId: 'cafe' }); await shot('cafe'); const before = c.coins;
  await page.click('button:has-text("Entregar por")'); await until(() => window.__nc.useGame.getState().couple.services?.cafe);
  c = await couple(); check(c.coins > before && Object.values(c.dishStars).filter((x) => x.s2 === 0).length === 1, 'el café paga y se lleva el plato con estrellas');
  await panel({ panel: null });
  // Rosa: charlar (+2) la lleva a 19 puntos y cuenta su segundo capítulo; Íñigo espera a la trama
  await page.evaluate(() => import('/src/ui/DialogueModal.jsx').then((m) => m.openDialogue('rosa')));
  const listen = page.locator('[role=dialog] button:has-text("Escuchar")'); await listen.waitFor({ timeout: 10000 }); await listen.click();
  await page.waitForSelector('[data-tale="2"]', { timeout: 10000 }); await shot('historia');
  c = await couple(); check(c.friends.rosa.ch === 2 && c.friends.rosa.chDay && await listen.count() === 0, 'Rosa cuenta su segundo capítulo en la conversación, uno al día');
  await page.click('[role=dialog] button:has-text("Panadería de Rosa")'); check(await until(() => window.__nc.useGame.getState().shopId === 'bakery'), 'y desde su conversación se entra en la panadería');
  await panel({ panel: 'explore', exploreTab: 'neighbors', neighborFocus: 'inigo' }); await page.waitForSelector('.evcard');
  const list = await page.locator('.modal').innerText();
  check(await page.locator('.modal .evcard').count() === 8 && /cuando avance la Historia/.test(list), 'los ocho vecinos en el panel, e Íñigo espera a la trama'); await page.locator('.modal .evcard').nth(5).scrollIntoViewIfNeeded(); await shot('vecinos');
  await panel({ panel: null }); await page.evaluate(() => { window.__nc.runtime.me.x = 57; window.__nc.runtime.me.z = 23; }); await page.waitForTimeout(2500); await shot('calle');
  check(!errors.length, `sin errores (${errors.slice(0, 2)})`);
} catch (e) { console.log('FALLO:', e.message); ok = false; } finally { await browser.close(); await v.close(); }
process.exit(ok ? 0 : 1);
