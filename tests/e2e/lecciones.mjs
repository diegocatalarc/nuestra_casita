// e2e: lo que cuesta ver o entender con el dedo (avisos, cancelar, repetir) y las lecciones de la mesa y la olla.
// Uso: npm run lecciones. Con SHOTS=carpeta guarda capturas; con ONLY=1,3 juega solo esas partes.
import { startVite, launch, newContext, watchErrors, startGame } from './harness.mjs';

const SHOTS = process.env.SHOTS || '', ONLY = (process.env.ONLY || '').split(',').filter(Boolean), v = await startVite(), browser = await launch();
let ok = true;
const check = (c, msg) => { console.log((c ? 'OK: ' : 'FALLO: ') + msg); if (!c) ok = false; };
const part = (n) => !ONLY.length || ONLY.includes(String(n));

/** Una partida nueva con las ayudas de la prueba. */
async function game(opts = {}, name = 'Ana') {
  const ctx = await newContext(browser, { viewport: { width: 1024, height: 768 }, ...opts }), page = await ctx.newPage(), errors = watchErrors(page);
  await startGame(page, v.url, { name });
  const get = (fn, a) => page.evaluate(fn, a), until = (fn, a, ms = 20000) => page.waitForFunction(fn, a, { timeout: ms }).then(() => true, () => false);
  return {
    ctx, page, errors, get, until,
    uid: await get(() => window.__nc.useGame.getState().user.uid),
    set: (o) => get((o) => window.__nc.useGame.getState().set(o), o),
    couple: () => get(() => window.__nc.useGame.getState().couple),
    write: (ops) => get((ops) => { const { useGame, backend } = window.__nc; return backend.getBackend().write(useGame.getState().coupleId, ops); }, ops),
    seen: (sel, ms = 15000) => page.waitForSelector(sel, { timeout: ms }).then(() => true, () => false),
    gone: (sel, ms = 8000) => page.waitForSelector(sel, { state: 'detached', timeout: ms }).then(() => true, () => false),
    text: (sel) => page.locator(sel).first().innerText().catch(() => ''),
    shot: async (n, wait = 700) => { if (SHOTS) { await page.waitForTimeout(wait); await page.screenshot({ path: `${SHOTS}/${n}.png` }); } },
    /** ¿Se pisan estos dos elementos? */
    hits: (a, b) => get(([a, b]) => { const [p, q] = [a, b].map((s) => document.querySelector(s)?.getBoundingClientRect()); return !!p && !!q && p.left < q.right && p.right > q.left && p.top < q.bottom && p.bottom > q.top; }, [a, b]),
  };
}
const kitchen = { op: 'set', col: 'buildings', id: 'bk', data: { type: 'kitchen', x: 24, z: 26, w: 4, d: 3, builtAt: 1 } };
/** Juega la olla en la propia página a pasos de 20 ms: 'good', 'over', 'early' o 'zone' (solo hasta soltar bien). */
const pot = (g, mode) => g.get(async (mode) => {
  const p = window.__fogon, b = document.querySelector('.fogon-main'), send = (type) => b.dispatchEvent(new PointerEvent(type, { pointerId: 7, bubbles: true, button: 0 }));
  let n = 0; const step = async () => { if (p.phase !== 'end') p.step(20); if (n++ % 12 === 0) await new Promise((r) => setTimeout(r, 0)); };
  send('pointerdown'); while (p.phase === 'hold' && p.v < (mode === 'over' ? 2 : 0.76) && n < 5000) await step(); send('pointerup');
  if (mode === 'early') { while (p.t < 500) await step(); send('pointerdown'); send('pointerup'); }
  if (mode === 'good') while (p.phase === 'steam' && n < 5000) { if (p.gold()) { send('pointerdown'); send('pointerup'); } await step(); }
  await new Promise((r) => setTimeout(r, 120)); return { phase: p.phase, good: p.good, why: p.why };
}, mode);

try {
  // 1. Arreglos sueltos, en un iPad tumbado
  if (part(1)) {
    const g = await game({ hasTouch: true, isMobile: true }), { page } = g;
    await g.set({ panel: null });
    await g.get(() => window.__nc.useGame.getState().toast('🌱 La tierra se ha cansado de tanto repetir la misma planta en el mismo sitio.')); await g.seen('.toast');
    check(await g.seen('.objective') && !(await g.hits('.toast', '.ob-wrap')), 'el aviso no queda detrás del objetivo'); await g.shot('1-aviso', 0);
    await g.get(() => window.__nc.useGame.getState().setTool('plant', { seedSel: 'carrot' })); await g.seen('.modebar'); const bar = await g.text('.modebar');
    check(!/clic|Esc\b/i.test(bar) && /Mano/.test(bar), 'plantar: sin «clic» ni «Esc» en pantalla táctil');
    await g.get(() => window.__nc.useGame.getState().setTool('fish')); check(!/clic|Esc\b|Espacio/i.test(await g.text('.modebar')), 'pescar, igual');
    await g.get(() => window.__nc.useGame.getState().setTool('build', { buildSel: 'kitchen', panel: null })); await g.shot('1-cancelar', 400);
    await page.click('.mb-cancel'); check(await g.get(() => window.__nc.useGame.getState().tool === 'interact'), 'colocar se cancela con un botón');
    await g.set({ panel: 'food' }); await page.click('.tabs button:has-text("Cocinar")'); await page.click('.to-build');
    check(await g.seen('.item .hint.from') && /\d+\/\d+/.test(await g.text('.item .chip.lack')) && /árbol|roca|barro|matas|cristal/i.test(await g.text('.item .hint.from')), 'de Cocinar a Construir: cuánto hay y de dónde sale lo que falta'); await g.shot('1-construir');
    await g.set({ panel: null });
    await g.write([kitchen, { op: 'patch', data: { 'inventory.carrot': 12 } }]); await g.until(() => !!window.__nc.useGame.getState().buildings.bk);
    await g.get(() => window.__nc.actions.openPot({ dish: 'carrotsoup' })); await g.seen('.fogon-foot .fogon-skip'); await g.until(() => !!window.__fogon);
    for (const [how, tip] of [['over', /Suelta antes/], ['early', /vapor sea dorado/]]) {
      const r = await pot(g, how); check(r.why === how && tip.test(await g.text('.fogon-say')) && (await g.couple()).inventory.carrot === 12, `olla, ${how}: dice qué hacer y no se ha gastado nada`); await g.shot(`1-repetir-${how}`, 300);
      await page.click('.fogon-again'); await g.until(() => window.__fogon.phase === 'hold');
    }
    await pot(g, 'good'); check(!(await page.locator('.fogon-again').count()), 'si sale bien, no se ofrece repetir'); await page.click('.fogon-main');
    check(await g.until(() => { const c = window.__nc.useGame.getState().couple; return c.inventory.carrot === 10 && c.inventory.carrotsoup === 1; }), 'tras repetir, un solo plato y un solo gasto');
    await page.click('.fogon-pill.exit');
    // fragua: del golpe fallido no se escribe nada; repetido y bien, se cobra una vez
    const now = Date.now(); await g.write([{ op: 'set', col: 'crafts', id: 'j1', data: { id: 'j1', recipe: 'ingot', by: g.uid, start: now, dur: 600, end: now + 6e5, state: 'work', assisted: false } }]); await g.until(() => !!window.__nc.useGame.getState().crafts.j1);
    await g.write([{ op: 'set', col: 'decor', id: 'fr', data: { id: 'fr', type: 'st_forge', x: 31, z: 23.5, rot: 0, variant: 0, by: g.uid } }]); await g.until(() => !!window.__nc.useGame.getState().decor.fr);
    await g.get(() => { window.__fogon = null; window.__nc.actions.openForge({ job: 'j1' }); }); await g.seen('.fogon.fragua .fogon-main'); await g.until(() => !!window.__fogon); const r = await pot(g, 'over');
    check(r.why === 'over' && !(await g.get(() => window.__nc.useGame.getState().crafts.j1.forged)) && await page.locator('.fogon-again').count() === 1, 'fragua: pasarse de calor no escribe nada y se puede repetir'); await g.shot('1-fragua', 300);
    await page.click('.fogon-again'); await g.until(() => window.__fogon.phase === 'hold');
    await g.get(async () => { const p = window.__fogon, b = document.querySelector('.fogon-main'), send = (t) => b.dispatchEvent(new PointerEvent(t, { pointerId: 7, bubbles: true, button: 0 })); send('pointerdown'); while (p.v < 0.8) p.step(20); send('pointerup'); for (let i = 0; i < 2000 && p.phase === 'strike'; i++) { if (!p.done && p.t > 0 && p.ring() <= 1.08) { send('pointerdown'); send('pointerup'); } p.step(20); } });
    check(await g.until(() => window.__nc.useGame.getState().crafts.j1.forged === 0.5) && !(await page.locator('.fogon-again').count()), 'forjada una vez: ya no se ofrece repetir');
    check(!g.errors.length, `sin errores de página ${g.errors.slice(0, 3).join(' | ')}`); await g.ctx.close();
  }
} catch (e) { console.log('FALLO:', e.message.slice(0, 600)); ok = false; } finally { await browser.close(); await v.close(); }
process.exit(ok ? 0 : 1);
