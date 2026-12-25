// Capítulo 1 en invierno: el primer pedido se cumple solo con el huerto y las setas del bosque se recogen tocándolas. Uso: npm run mission1
import { startVite, launch, newContext, watchErrors, startGame } from './harness.mjs';

const failures = [];
const check = (ok, msg) => { if (!ok) failures.push(msg); console.log(`${ok ? 'OK  ' : 'FAIL'} ${msg}`); };
const vite = await startVite(), browser = await launch();
try {
  const ctx = await newContext(browser, { viewport: { width: 1280, height: 800 }, progressive: true });
  const page = await ctx.newPage(), errors = watchErrors(page);
  await startGame(page, vite.url + (vite.url.includes('?') ? '&' : '?') + 'season=3&hour=12&weather=clear&progressive&debug');
  await page.waitForFunction(() => !!window.__nc?.useGame.getState().couple?.story, null, { timeout: 30_000 });
  const r = await page.evaluate(async () => {
    const { useGame, actions, backend, logic } = window.__nc, s = useGame.getState(), o = actions.ordersToday()[0];
    const garden = Object.keys(o.need).every((k) => logic.isPlantable(s.world, s.buildings, 14, 26, k, s.soil));
    await backend.getBackend().write(s.coupleId, [{ op: 'patch', data: Object.fromEntries(Object.entries(o.need).map(([k, n]) => [`inventory.${k}`, n])) }]);
    await new Promise((f) => setTimeout(f, 800));
    actions.completeOrder(0); await new Promise((f) => setTimeout(f, 1200));
    const c = useGame.getState().couple;
    return { need: o.need, garden, season: s.env.season, done: Object.values(c.orders || {}).some((d) => d[0]) };
  });
  console.log(JSON.stringify(r));
  check(r.season === 3 && r.garden, 'en invierno el primer pedido solo pide cultivos del huerto');
  check(r.done, 'el pedido se entrega');
  // una seta: se lleva al personaje cerca y se toca en la pantalla
  const n = await page.evaluate(async () => {
    const { useGame, runtime } = window.__nc, { scatterMushrooms } = await import('/src/scene/scatter.js');
    const n = scatterMushrooms(useGame.getState().world).sort((a, b) => Math.hypot(a.x - 14, a.z - 20) - Math.hypot(b.x - 14, b.z - 20))[0];
    runtime.me.x = n.px + 0.9; runtime.me.z = n.pz + 0.9; if (window.__camTarget) window.__camTarget.zoom = 80; return n;
  });
  await page.waitForTimeout(3000);
  const before = await page.evaluate(() => window.__nc.useGame.getState().couple.inventory.mushroom || 0);
  // la cámara mira al personaje: la seta queda justo encima del centro
  for (let i = 0; i < 6; i++) {
    await page.mouse.click(640, 400 - 58 - i * 5); await page.waitForTimeout(1500);
    if (await page.evaluate((k) => !!window.__nc.useGame.getState().nodes[k], n.key)) break;
  }
  const after = await page.evaluate(() => window.__nc.useGame.getState().couple.inventory.mushroom || 0);
  check(after > before, `la seta se recoge con un toque (${before} → ${after})`);
  check(errors.length === 0, `sin errores de página ${errors.slice(0, 2).join(' | ')}`);
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
} finally { await browser.close(); await vite.close(); }
if (failures.length) { console.log(`\n${failures.length} fallo(s)`); process.exit(1); }
console.log('\nTodo OK');
