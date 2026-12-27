// Huerto con semillas de pago: gastar semilla, comprar al plantar, plaga (verla y curarla), cosecha ⭐, saquitos y paso de partidas antiguas. Uso: node tests/e2e/garden.mjs
import { startVite, launch, newContext, watchErrors, startGame } from './harness.mjs';
const v = await startVite(), browser = await launch(), shots = process.env.SHOTS;
let ok = true;
const check = (c, msg) => { console.log((c ? 'OK: ' : 'FALLO: ') + msg); if (!c) ok = false; };
try {
  const ctx = await newContext(browser, { viewport: { width: 1000, height: 640 } });
  const page = await ctx.newPage(), errors = watchErrors(page);
  await startGame(page, v.url, {});
  const couple = () => page.evaluate(() => window.__nc.useGame.getState().couple);
  const plant = (type, n) => page.evaluate(async ([type, n]) => {
    const { useGame, actions, logic, runtime } = window.__nc, g = useGame.getState(); g.set({ seedSel: type, tool: 'plant', panel: null });
    for (let z = 0; z < 50; z++) for (let x = 0; x < 50; x++) {
      if (g.crops[`${x}_${z}`] || !logic.isPlantable(g.world, g.buildings, x, z, type, g.soil)) continue;
      if (n-- > 0) continue;
      runtime.me.x = x + 0.5; runtime.me.z = z + 1.2; runtime.me.path = []; await new Promise((r) => setTimeout(r, 300)); actions.plantAt(x, z, type);
      await new Promise((r) => setTimeout(r, 2500)); return `${x}_${z}`;
    }
  }, [type, n]);
  const c0 = await couple();
  check(c0.seeds.lettuce === 6 && c0.coins >= 40, 'se empieza con semillas y al menos 40 monedas');
  const id = await plant('lettuce', 0), c1 = await couple();
  check(c1.seeds.lettuce === 5 && c1.coins === c0.coins, 'plantar gasta una semilla de la mochila');
  await plant('pumpkin', 0);
  const c2 = await couple();
  check(c2.coins === c0.coins - 9 && !(c2.seeds.pumpkin > 0), `sin semillas se compra al plantar (quedan ${c2.coins})`);
  await page.evaluate(async (id) => { const { useGame, backend } = window.__nc, g = useGame.getState();
    await backend.getBackend().write(g.coupleId, [{ op: 'set', col: 'crops', id, data: { risk: 'pest', wateredAt: g.now - 6 * 60000, lastWaterAt: g.now, waters: 3 } }]); }, id);
  if (shots) { await page.evaluate(() => { window.__camTarget.zoom = 90; }); await page.waitForTimeout(5000); await page.screenshot({ path: `${shots}/plaga.png` }); }
  const touch = () => page.evaluate(async (id) => { window.__nc.useGame.getState().set({ tool: 'interact' }); window.__nc.actions.cropInteract(id); await new Promise((r) => setTimeout(r, 2500)); return window.__nc.useGame.getState().crops[id]; }, id);
  check((await touch()).cured === true, 'tocar la planta quita la plaga');
  await page.evaluate(async (id) => { const { useGame, backend } = window.__nc, g = useGame.getState();
    await backend.getBackend().write(g.coupleId, [{ op: 'set', col: 'crops', id, data: { wateredAt: g.now - 600 * 60000 } }]); }, id);
  check((await touch()).harvested === true && (await couple()).inventory.lettuce >= 4, 'curada, da cosecha');
  // saquito, venta ⭐ y paso de una partida antigua
  const r = await page.evaluate(async () => { const { useGame, backend, actions } = window.__nc, g = useGame.getState(), wait = () => new Promise((r) => setTimeout(r, 700)), c = () => useGame.getState().couple;
    await backend.getBackend().write(g.coupleId, [{ op: 'patch', data: { coins: 500, 'premium.carrot': 2, 'inventory.carrot': 2, 'inventory.tomato': 1 } }]); await wait();
    actions.buySeeds('carrot'); await wait(); const pack = [c().coins, c().seeds.carrot];
    actions.sellItem('carrot', 2); await wait(); const star = [c().coins - pack[0], c().premium.carrot];
    const before = { coins: c().coins, seeds: c().seeds.lettuce, total: c().heartsTotal };
    await backend.getBackend().write(g.coupleId, [{ op: 'patch', data: { econV: 0, hearts: 900 } }]); await new Promise((r) => setTimeout(r, 3500));
    return { pack, star, coins: c().coins - before.coins, seeds: c().seeds.lettuce - before.seeds, total: c().heartsTotal - before.total, v: c().econV }; });
  check(r.pack[0] === 464 && r.pack[1] === 14, `saquito de zanahorias (${r.pack})`);
  check(r.star[0] > 22 && r.star[1] === 0, `las ⭐ se venden más caras (+${r.star[0]} por 2 zanahorias)`);
  check(r.coins === 600 && r.seeds === 10 && r.total === 0 && r.v === 2, `partida antigua: +${r.coins} monedas, +${r.seeds} semillas, renombre intacto, una sola vez`);
  if (shots) {
    await page.evaluate(() => window.__nc.useGame.getState().set({ tool: 'plant', panel: null })); await page.waitForTimeout(800); await page.screenshot({ path: `${shots}/barra.png` });
    await page.evaluate(() => window.__nc.useGame.getState().set({ tool: 'interact', panel: 'market' })); await page.click('.tabs button:has-text("Semillas")'); await page.waitForTimeout(500); await page.screenshot({ path: `${shots}/tienda.png` });
  }
  check(!errors.length, `sin errores (${errors.slice(0, 2)})`);
} catch (e) { console.log('FALLO:', e.message); ok = false; } finally { await browser.close(); await v.close(); }
process.exit(ok ? 0 : 1);
