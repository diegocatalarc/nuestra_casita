// Seguir una receta (📌) y el libro de la mesa, jugados con la interfaz: seguir desde la mesa, contador que sube al recoger de verdad, «Llévame»,
// marcas, pieza intermedia, completar y fabricar, quitar, recargar, un plato, un edificio, el libro y las pantallas pequeñas.
// Uso: node tests/e2e/seguir.mjs (SHOTS=carpeta guarda fotos)
import { startVite, launch, newContext, watchErrors, startGame } from './harness.mjs';
const v = await startVite(), browser = await launch(), shots = process.env.SHOTS;
let ok = true;
const check = (c, msg) => { console.log((c ? 'OK: ' : 'FALLO: ') + msg); if (!c) ok = false; };
const shot = (p, n) => shots && p.screenshot({ path: `${shots}/${n}.png` });
const T = (p, f, a, timeout = 12000) => p.waitForFunction(f, a, { timeout }).then(() => true, () => false);
const set = (p, patch) => p.evaluate((q) => window.__nc.actions.commit([{ op: 'patch', data: q }]), patch);
const ui = (p, patch) => p.evaluate((q) => window.__nc.useGame.getState().set(q), patch);
const has = (p, sel, ms = 12000) => p.waitForSelector(sel, { timeout: ms }).then(() => true, () => false);
const need = (p, k) => p.locator(`.pin-card [data-need="${k}"]`).innerText().then((s) => s.replace(/\s+/g, ' '), () => '');
const seek = (p, k, re, ms = 12000) => T(p, ([q, r]) => new RegExp(r).test(document.querySelector(`.pin-card [data-need="${q}"]`)?.innerText.replace(/\s+/g, ' ') || ''), [k, re], ms);
const EMPTY = Object.fromEntries(['wood', 'stone', 'clay', 'cloth', 'crystal', 'flower'].map((k) => [`inventory.${k}`, 0]));
const mesa = (p, opts) => p.evaluate((o) => { const { actions, runtime, useGame } = window.__nc, m = useGame.getState().couple.mesa; Object.assign(runtime.me, { x: m.x + 1.5, z: m.z + 2.6, path: [], building: null }); actions.openMesa(o); }, opts);
/** Dentro de la pantalla, sin desbordarse, con botones de tamaño de dedo y sin pisar nada de lo que hay fijo. */
const clean = (p, sel) => p.evaluate((q) => {
  const b = document.querySelector(q), r = b?.getBoundingClientRect(); if (!r) return 'no está';
  if (r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) return `se sale (${[r.left, r.top, r.right, r.bottom].map(Math.round)})`;
  if (b.scrollWidth > b.clientWidth + 1) return 'se desborda a lo ancho';
  for (const k of b.matches('button') ? [b] : b.querySelectorAll('button')) { const s = k.getBoundingClientRect(); if (s.height < 40) return `botón bajo: ${k.textContent} ${s.height}`; const e = document.elementFromPoint(s.x + s.width / 2, s.y + s.height / 2); if (!k.contains(e)) return `tapado: ${k.textContent} por ${e?.className}`; }
  for (const k of ['.objective', '.emotes > .medal', '.top-left > *', '.top-right > *', '.toolbar', '.chatfab', '.hint-btn', '.touchctl', '.res', '.toast', '.modebar', '.signout', '.gearbtn']) for (const e of document.querySelectorAll(k)) {
    const s = e.getBoundingClientRect(); if (!s.width || b.contains(e) || e.contains(b) || getComputedStyle(e).visibility === 'hidden') continue;
    if (Math.min(r.right, s.right) - Math.max(r.left, s.left) > 2 && Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top) > 2) return `pisa ${k} «${e.textContent.slice(0, 20)}»`;
  }
  return '';
}, sel);
const open = async (opts) => {
  const ctx = await newContext(browser, opts), page = await ctx.newPage(), errors = watchErrors(page); await startGame(page, v.url, { name: 'Ana' });
  await page.evaluate(() => { const s = window.__nc.useGame.getState(); localStorage.setItem(`nc_tut_${s.user.uid}`, '1'); s.set({ panel: null }); });
  await page.click('.tutorial .link', { timeout: 30000 }).catch(() => {});
  await T(page, () => !!window.__nc.useGame.getState().couple?.mesa, null, 30000);
  return { ctx, page, errors };
};
const marks = (p) => p.evaluate(() => [...document.querySelectorAll('.pin-mark')].map((m) => { const r = m.getBoundingClientRect(), e = [...document.querySelectorAll('.ob-wrap, .pin-card, .toolbar, .top-left > *, .res')].find((q) => { const s = q.getBoundingClientRect(); return s.width && s.left < r.right && s.right > r.left && s.top < r.bottom && s.bottom > r.top; }); return { x: r.x, y: r.y, w: r.width, over: e?.className || '' }; }));
try {
  // ---------- 1. Ordenador: de la mesa al árbol y vuelta ----------
  const { page, errors, ctx } = await open({ viewport: { width: 1280, height: 800 } });
  await set(page, { ...EMPTY, 'inventory.wood': 3 }); await mesa(page, { tab: 'basic' }); check(await has(page, '.mesa-ui .mesa-cell'), 'mesa abierta');
  for (let i = 0; i < 4 && !(await page.locator('[data-recipe="s_fence"]').count()); i++) await page.click('[aria-label="Página siguiente"]');
  await page.click('[data-recipe="s_fence"]'); check(await has(page, '.mesa-status [data-pin="s_fence"]'), 'con la receta puesta sale 📌 Seguir'); await shot(page, '01-mesa');
  await page.click('.mesa-status [data-pin="s_fence"]'); check(await T(page, () => /Siguiendo/.test(document.querySelector('.mesa-status')?.textContent || '')), 'y lo dice'); await page.waitForTimeout(700); await shot(page, '02-mesa-siguiendo');
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); if (await page.locator('.mesa-ui').count()) await page.keyboard.press('Escape');
  check(await has(page, '.top-left .pin-card'), 'fuera de la mesa, la tarjeta'); check(/3\/5/.test(await need(page, 'wood')), `madera: ${await need(page, 'wood')}`);
  check(await page.locator('.pin-card').count() === 1, 'una sola tarjeta'); await page.waitForTimeout(3500); check(!(await clean(page, '.pin-card')), `no pisa nada ${await clean(page, '.pin-card')}`);
  let m = await marks(page); check(m.length <= 3 && m.every((k) => !k.over), `marcas: ${m.length}, ninguna detrás de la interfaz`); await shot(page, '03-tarjeta');
  await set(page, { 'inventory.wood': 0 }); await seek(page, 'wood', '0/5'); await page.waitForTimeout(400);
  await page.click('.pin-go'); check(await T(page, () => window.__nc.runtime.me.path.length > 0), '«Llévame» echa a andar');
  await page.evaluate(() => { const q = window.__nc.runtime.me, l = q.path[q.path.length - 1]; q.x = l.x; q.z = l.z; q.path = [l]; });
  check(await T(page, () => window.__nc.useGame.getState().couple.inventory.wood > 0, null, 30000), 'al llegar recoge de verdad'); check(await seek(page, 'wood', '[1-5]/5|✓'), `y el contador sube: ${await need(page, 'wood')}`);
  await page.waitForTimeout(1500); m = await marks(page); check(m.length > 0 && m.every((k) => !k.over), `junto a los árboles hay marcas (${m.length})`); await shot(page, '04-marcas');
  await ui(page, { panel: 'orders' }); check(await T(page, () => !document.querySelector('.pin-mark')), 'con un menú abierto no hay marcas'); await ui(page, { panel: null });
  // recargar
  await page.reload({ waitUntil: 'domcontentloaded' }); check(await has(page, '.pin-card', 90000), 'al recargar se sigue siguiendo'); await ui(page, { panel: null });
  await page.waitForTimeout(2500); await page.click('.hint-btn'); await shot(page, '04b-pistas'); check(/^pin\./.test(await page.locator('.hint-row').first().getAttribute('data-hint')), 'la primera pista 💡 es lo que falta'); await page.click('.hint-btn');
  // completar y fabricar
  await set(page, { 'inventory.wood': 9 }); check(await has(page, '.pin-card.full'), 'con todo, la tarjeta lo dice'); check((await page.locator('.pin-go').innerText()) === 'A la mesa', 'y lleva a la mesa'); await shot(page, '05-completa');
  await page.evaluate(() => { const { runtime, useGame } = window.__nc, s = useGame.getState().couple.mesa; Object.assign(runtime.me, { x: s.x + 1.5, z: s.z + 2.6, path: [] }); });
  await page.click('.pin-go'); check(await has(page, '.mesa-ui .mesa-cell.full'), 'la receta queda colocada'); await page.waitForTimeout(900); await page.click('.mesa-fab');
  check(await T(page, () => !Object.keys(localStorage).some((k) => k.startsWith('nc_pin_'))), 'al fabricarla deja de seguirse sola'); await page.keyboard.press('Escape'); await page.keyboard.press('Escape');

  // ---------- 2. Pieza intermedia ----------
  await set(page, { ...EMPTY, 'inventory.plank': 0 }); await page.evaluate(() => window.__nc.pin.follow('recipe', 'd_stool'));
  check(await seek(page, 'plank', 'se hace en la mesa con \\d+.🪵.*0/2'), `pieza intermedia: ${await need(page, 'plank')}`); await page.waitForTimeout(800); await shot(page, '06-intermedia'); check(!(await clean(page, '.pin-card')), `cabe ${await clean(page, '.pin-card')}`);
  await set(page, { 'inventory.wood': 12 }); check(await T(page, () => /A la mesa/.test(document.querySelector('.pin-go')?.textContent || '')), 'con la madera, lo siguiente es hacer los tablones');
  await page.click('.pin-x'); check(!(await page.locator('.pin-card').count()) && await page.evaluate(() => !Object.keys(localStorage).some((k) => k.startsWith('nc_pin_'))), '✕ la quita del todo');

  // ---------- 3. Plato y edificio ----------
  await ui(page, { panel: 'food' }); await page.click('.tabs button:has-text("Cocinar"), .tab:has-text("Cocinar"), button:text-is("Cocinar")').catch(() => {});
  check(await has(page, '.modal .item [data-pin="salad"], .modal .item .pin-btn'), 'cada plato tiene 📌'); await page.waitForTimeout(400); await shot(page, '07-platos');
  await page.locator('.modal .item .pin-btn').first().click(); check(await has(page, '.pin-card') && !(await page.evaluate(() => window.__nc.useGame.getState().panel)), 'seguir un plato cierra el menú y enseña la tarjeta');
  check(/Cocina/.test(await page.locator('.pin-now').innerText()), 'avisa de que hace falta la cocina'); await page.waitForTimeout(500); await shot(page, '08-plato');
  await ui(page, { panel: 'build' }); check(await has(page, '.item [data-pin="kitchen"]'), 'cada edificio tiene 📌'); await page.waitForTimeout(400); await shot(page, '09-edificios');
  await page.click('[data-pin="kitchen"]'); check(await T(page, () => /Cocina/.test(document.querySelector('.pin-card header')?.textContent || '')), 'solo se sigue una cosa: ahora, la cocina'); await page.waitForTimeout(500);
  check(!(await clean(page, '.pin-card')), `cabe ${await clean(page, '.pin-card')}`); await shot(page, '10-edificio');
  await set(page, { 'inventory.wood': 90, 'inventory.stone': 90, 'inventory.clay': 90, 'inventory.crystal': 90, 'inventory.cloth': 90 }); check(await has(page, '.pin-card.full'), 'reunido');
  await page.click('.pin-go'); check(await T(page, () => { const s = window.__nc.useGame.getState(); return s.tool === 'build' && s.buildSel === 'kitchen'; }), '«Construir» deja elegida la cocina');
  await page.evaluate(() => { for (let x = 4; x < 46; x += 2) for (let z = 4; z < 46; z += 2) { const s = window.__nc.useGame.getState(); if (Object.values(s.buildings).some((b) => b.type === 'kitchen')) return; window.__nc.actions.placeBuilding('kitchen', x, z); } });
  check(await T(page, () => !document.querySelector('.pin-card, .pin-line')), 'al construirla se quita sola');

  // ---------- 4. El libro ----------
  {
    await page.evaluate(() => window.__nc.useGame.getState().setTool('interact')); await page.setViewportSize({ width: 1180, height: 820 });
    const p = page, rows = () => p.locator('.mesa-page .mesa-row').evaluateAll((l) => l.map((r) => r.dataset.recipe || r.dataset.riddle || r.dataset.station || r.dataset.line)), heads = () => p.locator('.mesa-page h4').allInnerTexts();
    await set(p, { ...EMPTY, 'inventory.wood': 6, 'inventory.plank': 0 }); await mesa(p, { tab: 'basic' }); await has(p, '.mesa-ui .mesa-cell'); await p.waitForTimeout(1200);
    let h = await heads(), a = await rows(); check(/Con lo que llevas/.test(h[0]) && a.includes('s_fence'), `delante, lo que se puede hacer: ${h.join(' | ')} → ${a}`); await shot(p, '20-libro-pocas');
    await p.click('[data-recipe="s_fence"]'); await p.waitForTimeout(500); await p.click('.mesa-fab'); await T(p, () => window.__nc.useGame.getState().couple.inventory.wood < 6); await p.waitForTimeout(500);
    check(JSON.stringify(await rows()) === JSON.stringify(a), 'al gastar la madera nadie cambia de sitio'); await p.locator('.mesa-pill.clear').click();
    for (let i = 0; i < 8 && !(await heads()).some((x) => /Falta poco/.test(x)); i++) await p.click('[aria-label="Página siguiente"]'); check((await heads()).some((x) => /Falta poco/.test(x)), 'hay un apartado «Falta poco»'); await shot(p, '21-libro-falta-poco');
    await p.click('[data-tab="adv"]'); await p.waitForTimeout(900); check((await p.locator('[data-station]').count()) === 4, 'el Taller vacío enseña las cuatro estaciones'); await shot(p, '22-taller-vacio');
    let says = false; for (let i = 0; i < 4 && !says; i++) { await p.click('[data-station="loom"]'); says = await T(p, () => /Telar.*falta/.test(document.querySelector('.mesa-status')?.textContent || ''), null, 3000); } check(says, 'y al tocar una dice qué falta'); await p.waitForTimeout(300); await shot(p, '23-estacion-falta');
    await p.click('[data-tab="find"]'); await p.waitForTimeout(300); check(!(await p.locator('[data-riddle]').count()) && (await p.locator('[data-station="loom"]').count()) === 1, 'sin estaciones, Descubrir no enseña adivinanzas imposibles');
    await p.evaluate(() => window.__nc.actions.commit([{ op: 'set', col: 'decor', id: 'e2e', data: { type: 'st_loom', x: 5, z: 5, rot: 0 } }])); await p.keyboard.press('Escape'); await T(p, () => !document.querySelector('.mesa-ui') && !!window.__nc.useGame.getState().decor.e2e);
    await mesa(p, { tab: 'find' }); await has(p, '[data-riddle]'); await p.waitForTimeout(900); check((await p.locator('[data-riddle]').count()) > 0 && !(await p.locator('[data-station="loom"]').count()), 'con el telar, solo las suyas'); await p.locator('[data-riddle]').first().click();
    check(await T(p, () => /Para probarla falta/.test(document.querySelector('.mesa-status')?.textContent || '')), 'y si falta material, dice de dónde sale'); await p.waitForTimeout(300); await shot(p, '24-descubrir');
    const lots = Object.fromEntries(['wood', 'stone', 'clay', 'cloth', 'crystal', 'flower', 'plank', 'brick', 'thread', 'rope', 'paint'].map((k) => [`inventory.${k}`, 60])); await set(p, lots); await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await T(p, () => !document.querySelector('.mesa-ui'));
    await mesa(p, { tab: 'basic' }); await has(p, '.mesa-ui .mesa-cell'); await p.waitForTimeout(1200); h = await heads(); check(/Con lo que llevas/.test(h[0]), `con mucho material: ${h.join(' | ')}`); await shot(p, '25-libro-muchas');
    await p.setViewportSize({ width: 390, height: 844 }); await has(p, '.mesa-booktap'); await p.click('.mesa-booktap'); await has(p, '.mesa-sheet .mesa-row'); await p.waitForTimeout(700); check((await p.locator('.mesa-sheet .pin-wrap .pin-btn').count()) > 5, 'en la hoja del móvil, 📌 en cada receta'); await shot(p, '26-libro-movil');
    await p.click('.mesa-sheet [data-tab="adv"]'); await p.waitForTimeout(500); await shot(p, '27-libro-movil-taller');
    await set(p, { 'inventory.wood': 1 }); await p.click('[data-station="carpentry"]'); check(await T(p, () => !document.querySelector('.mesa-sheet') && /falta/.test(document.querySelector('.mesa-status')?.textContent || '')), 'en el móvil, tocar una estación deja ver qué falta'); await p.waitForTimeout(300); await shot(p, '28-movil-estacion');
    check(!errors.length, 'sin errores de página ' + errors.slice(0, 3).join(' | ')); await ctx.close();
  }

  // ---------- 5. Pantallas ----------
  const q = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 }), p = q.page; let m2 = [];
  for (const [name, w, h] of [['movil', 390, 844], ['tumbado', 844, 390], ['ipad', 820, 1180], ['ipad-tumbado', 1024, 768]]) {
    const small = w < 701 || h < 701; await p.setViewportSize({ width: w, height: h }); await p.evaluate(() => { const { runtime, useGame } = window.__nc, m = useGame.getState().couple.mesa; Object.assign(runtime.me, { x: m.x - 5, z: m.z + 4, path: [] }); }); // lejos de la mesa
    await set(p, { ...EMPTY, 'inventory.wood': 5, 'inventory.plank': 0 }); await p.evaluate(() => window.__nc.pin.follow('build', 'kitchen')); await ui(p, { toastMsg: null });
    if (small) {
      check(await has(p, '.pin-line'), `${name}: una línea plegada`); check(/🪵 5\/\d/.test(await p.locator('.pin-line').innerText()), `${name}: ${(await p.locator('.pin-line').innerText()).replace(/\s+/g, ' ')}`);
      await p.waitForTimeout(3500); check(!(await clean(p, '.pin-line')), `${name}: la línea no pisa nada ${await clean(p, '.pin-line')}`); await shot(p, `11-${name}-linea`);
      m2 = await marks(p); check(m2.every((k) => !k.over), `${name}: marcas a la vista (${m2.length})`);
      await p.locator('.pin-line').tap();
    } else await p.waitForTimeout(3500);
    check(await has(p, '.pin-card'), `${name}: tarjeta desplegada`); await p.waitForTimeout(300); check(!(await clean(p, '.pin-card')), `${name}: la tarjeta no pisa nada ${await clean(p, '.pin-card')}`); await shot(p, `12-${name}-tarjeta`);
    await p.evaluate(() => window.__nc.pin.follow('recipe', 'd_stool')); await p.waitForTimeout(400); if (small) await p.locator('.pin-line').tap();
    check(!(await clean(p, '.pin-card')), `${name}: con pieza intermedia tampoco ${await clean(p, '.pin-card')}`); await shot(p, `13-${name}-intermedia`);
    await p.locator('.hint-btn').tap(); await has(p, '.hint-card'); check(small || w <= 900 ? await p.evaluate(() => getComputedStyle(document.querySelector('.ob-wrap > .pin-card, .ob-wrap > .pin-line')).visibility === 'hidden') : true, `${name}: con las pistas 💡 abiertas se aparta`); await p.locator('.hint-x').tap(); await p.waitForTimeout(300);
    await p.locator('.pin-go').tap(); if (small) check(await has(p, '.pin-line'), `${name}: tras «Llévame» se pliega`);
    await mesa(p, { tab: 'basic' }); await has(p, '.mesa-ui .mesa-cell'); await p.evaluate(() => window.__nc.pin.unfollow()); await p.waitForTimeout(1200); await shot(p, `14-${name}-mesa`);
    await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); check(await T(p, () => !document.querySelector('.mesa-ui')), `${name}: se sale de la mesa`);
  }
  check(!q.errors.length, `en táctil, sin errores ${q.errors.slice(0, 2).join(' | ')}`);
} catch (e) { console.error(e); ok = false; } finally { await browser.close(); await v.close(); }
console.log(ok ? '\nSEGUIR: OK' : '\nSEGUIR: FALLOS'); process.exit(ok ? 0 : 1);
