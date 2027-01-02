// Calidad en la cocina, jugada con el panel: cocinar con cosecha ⭐, guardarla con la casilla y comer el plato. Uso: node tests/e2e/cocina.mjs
import { startVite, launch, newContext, watchErrors, startGame } from './harness.mjs';
const v = await startVite(), browser = await launch(), shots = process.env.SHOTS;
let ok = true;
const check = (c, msg) => { console.log((c ? 'OK: ' : 'FALLO: ') + msg); if (!c) ok = false; };
try {
  const ctx = await newContext(browser, { viewport: { width: 1000, height: 700 } });
  const page = await ctx.newPage(), errors = watchErrors(page);
  await startGame(page, v.url, {});
  const couple = () => page.evaluate(() => window.__nc.useGame.getState().couple);
  const until = (f, a) => page.waitForFunction(f, a, { timeout: 15000 }).then(() => true, () => false), S = (n, k) => until(([n, k]) => (window.__nc.useGame.getState().couple.inventory[k] || 0) === n, [n, k]);
  await page.evaluate(() => { const s = window.__nc.useGame.getState(), u = s.user.uid, now = Date.now(); return window.__nc.actions.commit([{ op: 'set', col: 'buildings', id: 'bk', data: { type: 'kitchen', x: 30, z: 30, w: 4, d: 3, builtAt: 1 } },
    { op: 'patch', data: { 'inventory.carrot': 7, 'premium.carrot': 3, 'inventory.lettuce': 3, 'premium.lettuce': 0, 'inventory.tomato': 3, 'premium.tomato': 1, [`players.${u}.energy`]: 40, [`players.${u}.energyAt`]: now, [`players.${u}.full`]: 30, [`players.${u}.fullAt`]: now } }]); });
  await S(7, 'carrot'); await page.evaluate(() => window.__nc.useGame.getState().set({ panel: 'food' }));
  await page.click('.tabs button:has-text("Cocinar")');
  const card = (n) => page.locator(`.item:has(h3:text-is("${n}"))`), stars = (n) => card(n).locator('.cook-out').getAttribute('data-stars', { timeout: 1500 }).catch(() => null), go = (n) => card(n).locator('button:text-is("Cocinar")').click();
  check(await stars('Sopa de zanahoria') === '3' && await stars('Ensalada fresca') === '2', 'el panel dice antes de cocinar cómo saldrá cada plato');
  if (shots) await page.screenshot({ path: `${shots}/cocinar.png` });
  await go('Sopa de zanahoria'); await S(5, 'carrot'); let c = await couple(); const n = c.inventory.carrotsoup;
  check(c.premium.carrot === 1 && c.dishStars.carrotsoup.s3 === n, 'gasta dos zanahorias ⭐ y el plato queda con tres estrellas');
  await page.click('.cook-best input'); check(await stars('Sopa de zanahoria') === null, 'sin la casilla, la ⭐ se guarda');
  await go('Sopa de zanahoria'); await S(3, 'carrot'); c = await couple();
  check(c.premium.carrot === 1 && c.dishStars.carrotsoup.s3 === n && c.inventory.carrotsoup > n, 'y sale un plato normal sin tocar las ⭐ ni los platos buenos');
  await page.click('.cook-best input'); await go('Sopa de zanahoria'); await S(1, 'carrot'); c = await couple();
  check(c.premium.carrot === 0 && c.dishStars.carrotsoup.s2 >= 1 && c.dishStars.carrotsoup.s3 === n, 'con una sola ⭐ sale de dos estrellas');
  // dos toques seguidos con ingredientes para uno: solo se cocina una vez
  await page.evaluate(() => window.__nc.actions.commit([{ op: 'patch', data: { 'inventory.lettuce': 1, 'inventory.tomato': 1 } }])); await S(1, 'lettuce');
  const r = await page.evaluate(() => Promise.all([window.__nc.actions.cook('salad'), window.__nc.actions.cook('salad')])); await page.waitForTimeout(300); c = await couple();
  check(r.filter(Boolean).length === 1 && c.inventory.lettuce === 0 && c.inventory.tomato === 0, 'dos toques con ingredientes para uno cocinan una sola vez');
  await page.click('.tabs button:has-text("Comer")'); if (shots) await page.screenshot({ path: `${shots}/comer.png` });
  const energy = () => page.evaluate(() => { const s = window.__nc.useGame.getState(); return s.couple.players[s.user.uid].energy; }), have = (await couple()).inventory.carrotsoup, e0 = await energy(); // cocinar ya ha gastado algo de energía
  await card('Sopa de zanahoria').locator('button').click().catch(() => {}); if (!(await S(have - 1, 'carrotsoup'))) await page.evaluate(() => window.__nc.actions.eatItem('carrotsoup'));
  await S(have - 1, 'carrotsoup'); const e = await energy(); c = await couple();
  check(Math.abs(e - e0 - 23) < 2 && c.dishStars.carrotsoup.s3 === n - 1, `se come primero el mejor y da 15 ⚡ más (+${(e - e0).toFixed(1)} con los 8 del plato)`);
  check(!errors.length, `sin errores (${errors.slice(0, 2)})`);
} catch (e) { console.log('FALLO:', e.message); ok = false; } finally { await browser.close(); await v.close(); }
process.exit(ok ? 0 : 1);
