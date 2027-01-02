// e2e: la olla junto a la Cocina y la fragua, con gesto bueno, malo, sin gesto y de memoria; con el dedo, el ratón y el teclado; una partida antigua, móvil e iPad.
// Uso: npm run fogones. Con SHOTS=carpeta guarda capturas.
import { startVite, launch, newContext, watchErrors, startGame } from './harness.mjs';

const SHOTS = process.env.SHOTS || '', v = await startVite(), browser = await launch();
let ok = true;
const check = (c, msg) => { console.log((c ? 'OK: ' : 'FALLO: ') + msg); if (!c) ok = false; };
try {
  const ctx = await newContext(browser, { viewport: SHOTS ? { width: 1180, height: 820 } : { width: 760, height: 560 }, hasTouch: true });
  const page = await ctx.newPage(), errors = watchErrors(page);
  await startGame(page, v.url);
  const get = (fn, a) => page.evaluate(fn, a), until = (fn, a, ms = 20000) => page.waitForFunction(fn, a, { timeout: ms }).then(() => true, () => false);
  const couple = () => get(() => window.__nc.useGame.getState().couple), write = (ops) => get((ops) => { const { useGame, backend } = window.__nc; return backend.getBackend().write(useGame.getState().coupleId, ops); }, ops);
  const shot = async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.png` }); };
  const uid = await get(() => window.__nc.useGame.getState().user.uid);
  await get(() => window.__nc.useGame.getState().set({ tutorialSkip: true, panel: null }));

  // Partida antigua: Cocina y fragua de antes, sin campos nuevos
  await write([{ op: 'set', col: 'buildings', id: 'bk', data: { type: 'kitchen', x: 24, z: 26, w: 4, d: 3, builtAt: 1 } }, { op: 'set', col: 'decor', id: 'fr', data: { id: 'fr', type: 'st_forge', x: 31, z: 23.5, rot: 1, variant: 1, by: uid } },
    { op: 'patch', data: { 'inventory.carrot': 30, 'premium.carrot': 0, 'inventory.stone': 60, 'inventory.wood': 60, 'inventory.salt': 0 } }]);
  const spot = await get(async () => { const f = await import('/src/game/fogones.js'); for (let i = 0; i < 40; i++) { const p = f.potSpot(window.__nc.useGame.getState()); if (p) return { ...p }; await new Promise((r) => setTimeout(r, 250)); } return null; });
  check(!!spot, `la olla sale junto a la Cocina que ya estaba (${JSON.stringify(spot)})`);
  const go = (x, z) => get(([x, z]) => { const { me } = window.__nc.runtime; Object.assign(me, { x, z, path: [], moving: false, pending: null }); }, [x, z]);
  await go(spot.x + 0.6, spot.z + 2.2); await page.waitForSelector('.fogon-name', { timeout: 60000 }); await page.waitForTimeout(3500); await shot('olla-jardin');

  // Juega en la propia página, fotograma a fotograma: `mode` 'good' | 'over' | 'early'; `keys`, con el teclado
  const play = (mode, keys = false) => get(async ([mode, keys]) => {
    let n = 0; const g = window.__fogon, b = document.querySelector('.fogon-main'), frame = async () => { if (n++ % 12 === 0) await new Promise((r) => setTimeout(r, 0)); if (g.phase !== 'end') g.step(20); }; // el gesto avanza a pasos de 20 ms, sin esperar al dibujo
    const send = (type) => (keys ? b.dispatchEvent(new KeyboardEvent(type === 'down' ? 'keydown' : 'keyup', { code: 'Space', bubbles: true, cancelable: true })) : b.dispatchEvent(new PointerEvent(type === 'down' ? 'pointerdown' : 'pointerup', { pointerId: 7, bubbles: true, button: 0 })));
    const t0 = performance.now(), slow = () => performance.now() - t0 > 90000;
    send('down'); while (g.phase === 'hold' && g.v < (mode === 'over' ? 2 : 0.76) && !slow()) await frame(); send('up'); await frame();
    if (mode === 'early') { while (g.t < 500 && !slow()) await frame(); send('down'); send('up'); }
    if (mode === 'good') { while (g.phase === 'steam' && !slow()) { if (g.gold()) { send('down'); send('up'); } await frame(); } while (g.phase === 'strike' && !slow()) { if (!g.done && g.t > 0 && g.ring() <= 1.08) { send('down'); send('up'); } await frame(); } }
    while (g.phase !== 'end' && !slow()) await frame(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    return { phase: g.phase, good: g.good, why: g.why, hits: g.hits };
  }, [mode, keys]);
  const main = () => page.locator('.fogon-main'), tap = () => main().click({ timeout: 15000 });
  const freeze = (n, cond) => get(async ([cond]) => { const g = window.__fogon, f = new Function('g', `return ${cond}`); for (let i = 0; i < 3000 && !f(g); i++) await new Promise((r) => requestAnimationFrame(r)); window.__step = g.step; g.step = () => {}; await new Promise((r) => setTimeout(r, 900)); }, [cond]).then(() => shot(n)).then(() => get(() => { window.__fogon.step = window.__step; }));

  // --- Olla ---
  const box = await page.locator('.fogon-name').boundingBox(); await page.mouse.click(box.x + box.width / 2, box.y + box.height + 40);
  check(await page.waitForSelector('.fogon.olla .fogon-sheet', { timeout: 20000 }).then(() => true, () => false), 'al tocarla, el personaje va y se ve de cerca');
  check(!(await page.locator('.toolbar').isVisible()) && await page.locator('[data-act="sin"]').isVisible(), 'sin barra de menús, y con el botón de cocinar sin gesto a la vista'); check(await get(() => [...document.querySelectorAll('.mesa-name')].every((e) => !e.getClientRects().length)), 'sin letreros del jardín por medio'); await page.waitForTimeout(900); await shot('olla-elegir');
  const c0 = (await couple()).inventory.carrot;
  await page.click('[data-dish="carrotsoup"]'); await page.click('[data-act="gesto"]'); await page.waitForSelector('.fogon-foot .fogon-skip');
  if (SHOTS) { await main().dispatchEvent('pointerdown', { pointerId: 3, button: 0 }); await freeze('olla-1', 'g.v > .42'); await freeze('olla-2', 'g.v > .78'); await get(() => window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 3 }))); await freeze('olla-3', 'g.gold()'); await main().dispatchEvent('pointerdown', { pointerId: 3, button: 0 }); await page.waitForTimeout(900); await shot('olla-4'); } else await play('good');
  check((await couple()).inventory.carrot === c0, 'hasta servir no se gasta nada'); check(await page.locator('.fogon-draw').innerHTML().then((x) => /Qué rico/.test(x)), 'gesto bueno');
  await tap(); check(await until((n) => { const c = window.__nc.useGame.getState().couple; return c.inventory.carrot === n - 2 && c.dishStars?.carrotsoup?.s2 >= 1; }, c0), 'el plato sale con ⭐⭐ y gasta lo de siempre');
  const again = async (mode, keys) => { await page.click('[data-act="gesto"]'); await page.waitForFunction(() => window.__fogon?.phase === 'hold' && document.querySelector('.fogon-foot .fogon-skip')); const n = (await couple()).inventory.carrot, r = await play(mode, keys); await tap(); await until((n) => window.__nc.useGame.getState().couple.inventory.carrot === n - 2, n); await page.waitForSelector('.fogon-sheet'); return r; };
  let s2 = (await couple()).dishStars.carrotsoup.s2;
  const over = await again('over'), early = await again('early');
  check(over.why === 'over' && early.why === 'early' && (await couple()).dishStars.carrotsoup.s2 === s2, 'rebosar o tocar antes de tiempo da el plato de siempre');
  await page.click('[data-act="sin"]'); check(await until(() => /mochila/.test(document.querySelector('.fogon-done')?.textContent || '')) && (await couple()).dishStars.carrotsoup.s2 === s2, 'sin gesto, un toque y el plato de siempre');
  const kb = await again('good', true); await again('good'); const c3 = await couple();
  check(kb.good && c3.knack[uid].carrotsoup === 3, 'con el teclado también sale; tres buenos apuntados'); s2 = c3.dishStars.carrotsoup.s2;
  check(await page.locator('[data-act="memoria"]').isVisible(), 'aparece «De memoria»'); await shot('olla-memoria');
  await page.click('[data-act="memoria"]'); check(await until((n) => window.__nc.useGame.getState().couple.dishStars.carrotsoup.s2 > n, s2), 'de memoria, un toque da lo mismo');
  await page.keyboard.press('Escape'); check(await page.waitForSelector('.fogon', { state: 'detached', timeout: 5000 }).then(() => true, () => false) && await page.locator('.toolbar').isVisible(), 'Escape sale y vuelve la interfaz');

  // Desde el panel, con la olla tapada: se abre igual, y salir a mitad no gasta nada
  await write([{ op: 'patch', data: { 'inventory.egg': 6 } }]);
  const soil = []; for (let z = 22; z < 34; z++) for (let x = 19; x < 34; x++) soil.push({ op: 'set', col: 'soil', id: `${x}_${z}`, data: { x, z } });
  await write(soil); check(await get(async () => { const f = await import('/src/game/fogones.js'); await new Promise((r) => setTimeout(r, 400)); return f.potSpot(window.__nc.useGame.getState()) === null; }), 'sin lado libre, la olla no se dibuja');
  await get(() => window.__nc.useGame.getState().set({ panel: 'food' })); await page.click('.tabs button:has-text("Cocinar")'); if (SHOTS) await shot('panel');
  await page.click('[data-pot="omelette"]'); check(await page.waitForSelector('.fogon.olla .fogon-main', { timeout: 15000 }).then(() => true, () => false), 'pero se llega desde Comer › Cocinar'); await page.waitForTimeout(1200); await shot('olla-sin-sitio');
  await main().dispatchEvent('pointerdown', { pointerId: 5, button: 0 }); await page.waitForTimeout(500); await page.click('.fogon-pill.exit'); check((await couple()).inventory.egg === 6, 'salir a mitad no gasta nada');
  await write(soil.map(({ col, id }) => ({ op: 'del', col, id })));

  // --- Fragua ---
  await go(33, 24.5); await page.waitForTimeout(1500); await shot('fragua-jardin');
  const job = async (id, dur = 600) => { const now = Date.now(); await write([{ op: 'set', col: 'crafts', id, data: { id, recipe: 'ingot', by: uid, start: now, dur, end: now + dur * 1000, state: 'work', assisted: false } }]); await until((id) => !!window.__nc.useGame.getState().crafts[id], id); };
  const tapForge = () => get(async () => { const { tapForge } = window.__nc.actions; tapForge(Object.values(window.__nc.useGame.getState().decor).find((o) => o.type === 'st_forge')); });
  await tapForge(); check(await page.waitForSelector('.mesa-ui', { timeout: 20000 }).then(() => true, () => false), 'sin nada en marcha, la fragua lleva a la mesa, como siempre'); await page.keyboard.press('Escape');
  await job('j1'); await job('j2'); await tapForge(); await page.waitForSelector('.fogon.fragua .fogon-jobs', { timeout: 20000 }); await page.waitForTimeout(900); await shot('fragua-elegir');
  await page.locator('[data-job="j1"] [data-act="gesto"]').click(); await page.waitForSelector('.fogon-foot .fogon-skip');
  const left = (id) => get((id) => { const j = window.__nc.useGame.getState().crafts[id]; return j && { left: (j.end - Date.now()) / 1000, forged: j.forged }; }, id);
  if (SHOTS) { await main().dispatchEvent('pointerdown', { pointerId: 3, button: 0 }); await freeze('fragua-1', 'g.v > .5'); await freeze('fragua-2', 'g.v > .8'); await get(() => window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 3 }))); await freeze('fragua-3', 'g.t > 350'); }
  const r1 = SHOTS ? await get(async () => { const g = window.__fogon, b = document.querySelector('.fogon-main'), f = () => new Promise((r) => requestAnimationFrame(r)); while (g.phase === 'strike') { if (!g.done && g.t > 0 && g.ring() <= 1.08) b.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 9, bubbles: true })), b.dispatchEvent(new PointerEvent('pointerup', { pointerId: 9, bubbles: true })); await f(); } await f(); return { good: g.good, hits: g.hits }; }) : await play('good');
  await until(() => !!window.__nc.useGame.getState().crafts.j1.forged); let q = await left('j1');
  check(r1.hits === 4 && q.forged === 0.5 && q.left < 300, `fuelle y cuatro golpes: termina a la mitad (${JSON.stringify(q)})`); await page.waitForTimeout(500); await shot('fragua-4');
  await tap(); await page.waitForSelector('[data-job="j2"]'); check(!(await page.locator('[data-job="j1"]').count()), 'lo ya forjado no se puede forjar otra vez');
  await page.locator('[data-job="j2"] [data-act="gesto"]').click(); await page.waitForFunction(() => window.__fogon?.hits === 0 && window.__fogon.phase === 'hold'); const r2 = await play('over'); q = await left('j2');
  check(r2.why === 'over' && !q.forged && q.left > 400, 'pasarse de calor: el tiempo de siempre'); await tap();
  // otra persona recoge el trabajo a mitad del gesto
  await page.locator('[data-job="j2"] [data-act="gesto"]').click(); await page.waitForFunction(() => window.__fogon?.phase === 'hold' && window.__fogon.v === 0); await write([{ op: 'del', col: 'crafts', id: 'j2' }]); await play('good');
  check(await until(() => /ya estaba lista/.test(document.querySelector('.fogon-say')?.textContent || '')) && !(await left('j2')), 'si alguien lo recoge a mitad, se dice y no reaparece'); await tap(); await page.waitForSelector('.fogon', { state: 'detached' });
  await write([{ op: 'patch', data: { [`knack.${uid}.ingot`]: 3 } }]); await job('j3'); await get(() => window.__nc.actions.openForge({ job: null })); await page.waitForSelector('[data-job="j3"] [data-act="memoria"]', { timeout: 15000 }); await shot('fragua-memoria'); await page.locator('[data-job="j3"] [data-act="memoria"]').click();
  check(await until(() => window.__nc.useGame.getState().crafts.j3?.forged === 0.35), 'de memoria, un toque');

  // --- Móvil e iPad de pie, y móvil tumbado ---
  await page.keyboard.press('Escape');
  for (const [n, w, h] of [['movil', 390, 844], ['ipad', 820, 1180], ['tumbado', 844, 390]]) {
    await page.setViewportSize({ width: w, height: h });
    await get(() => window.__nc.actions.openPot({ dish: 'carrotsoup' })); await page.waitForSelector('.fogon-foot .fogon-skip', { timeout: 20000 }); await page.waitForTimeout(SHOTS ? 1500 : 500); await shot(`${n}-olla`);
    const inside = () => get(() => [...document.querySelectorAll('.fogon button, .fogon-pill, .fg-line')].every((e) => { const r = e.getBoundingClientRect(); return r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1; }));
    let fit = await inside(); await page.click('.fogon-pill.exit');
    await job('m' + n); await get((id) => window.__nc.actions.openForge({ job: id }), 'm' + n); await page.waitForSelector('.fogon.fragua .fogon-main', { timeout: 20000 }); await page.waitForTimeout(SHOTS ? 1500 : 500); await shot(`${n}-fragua`); fit = await inside() && fit;
    if (SHOTS) { await get(() => { window.__fogon.phase = 'strike'; window.__fogon.t = 300; }); await freeze(`${n}-yunque`, 'g.t > 400'); }
    await page.click('.fogon-pill.exit'); check(fit, `${n}: todo cabe en pantalla`);
  }
  check(!errors.length, `sin errores de página ${errors.slice(0, 3).join(' | ')}`);
} catch (e) { console.log('FALLO:', e.message.slice(0, 600)); ok = false; } finally { await browser.close(); await v.close(); }
process.exit(ok ? 0 : 1);
