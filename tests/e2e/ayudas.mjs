// «¿Qué hago ahora?» y la ayuda que sale sola, jugadas con la interfaz: partida nueva, a medias y avanzada, atasco por quietud y por fallos,
// «Llévame», silencio con paneles, ajuste, móvil de pie y tumbado, iPad y en inglés. Uso: node tests/e2e/ayudas.mjs (SHOTS=carpeta guarda fotos)
import { startVite, launch, newContext, watchErrors, startGame } from './harness.mjs';
const v = await startVite(), browser = await launch(), shots = process.env.SHOTS;
let ok = true;
const check = (c, msg) => { console.log((c ? 'OK: ' : 'FALLO: ') + msg); if (!c) ok = false; };
const shot = (p, n) => shots && p.screenshot({ path: `${shots}/${n}.png` });
const T = (p, f, a, timeout = 12000) => p.waitForFunction(f, a, { timeout }).then(() => true, () => false);
const set = (p, patch) => p.evaluate((q) => window.__nc.actions.commit([{ op: 'patch', data: q }]), patch);
const ui = (p, patch) => p.evaluate((q) => window.__nc.useGame.getState().set(q), patch);
const rules = (p, r) => p.evaluate((q) => Object.assign(window.__nc.hints.rules, q), r);
const list = (p) => p.evaluate(() => window.__nc.hints.list().map((h) => h.id));
const card = async (p) => { await p.click('.hint-btn'); await p.waitForSelector('.hint-card', { timeout: 5000 }); return p.locator('.hint-row').evaluateAll((l) => l.map((r) => ({ id: r.dataset.hint, how: r.querySelector('p').textContent, go: r.querySelector('.hint-go')?.textContent }))); };
const bubble = (p, id, ms = 9000) => T(p, (q) => { const b = document.querySelector('.hint-bubble'); return !!b && (!q || b.dataset.hint === q); }, id, ms);
const gone = (p) => T(p, () => !document.querySelector('.hint-bubble'), null, 6000);
/** Nada recortado ni tapado: dentro de la pantalla, textos enteros y botones que reciben el toque. */
const fits = (p, sel) => p.evaluate((q) => {
  const b = document.querySelector(q), r = b?.getBoundingClientRect(); if (!r) return 'no está';
  if (r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) return `se sale (${[r.left, r.top, r.right, r.bottom].map(Math.round)})`;
  if (b.scrollWidth > b.clientWidth + 1) return 'se desborda a lo ancho';
  for (const k of b.querySelectorAll('button')) { const s = k.getBoundingClientRect(); if (s.bottom > r.bottom) continue; if (s.height < 40) return `botón bajo: ${k.textContent} ${s.height}`; const e = document.elementFromPoint(s.x + s.width / 2, s.y + s.height / 2); if (!k.contains(e)) return `tapado: ${k.textContent} por ${e?.className}`; }
  return '';
}, sel);
const open = async (opts, { ls = {}, name = 'Ana' } = {}) => {
  const ctx = await newContext(browser, opts); await ctx.addInitScript((o) => { for (const [k, q] of Object.entries(o)) if (!sessionStorage.getItem('x' + k)) { localStorage.setItem(k, q); sessionStorage.setItem('x' + k, 1); } }, ls);
  const page = await ctx.newPage(), errors = watchErrors(page); await startGame(page, v.url, { name });
  await page.evaluate(() => { const s = window.__nc.useGame.getState(); localStorage.setItem(`nc_tut_${s.user.uid}`, '1'); });
  return { ctx, page, errors };
};
try {
  // ---------- 1. Partida nueva: tutorial, tarjeta y «Llévame» ----------
  const { ctx, page, errors } = await open({ viewport: { width: 1180, height: 760 }, progressive: true }, { ls: { nc_hints: 'auto' } });
  await rules(page, { idle: 2500, gap: 0, stay: 60000 });
  await page.waitForTimeout(4500);
  check(await page.locator('.tutorial').count() === 1 && !await page.locator('.hint-bubble').count(), 'con el tutorial abierto no sale nada solo');
  await page.click('.tutorial .link');
  await rules(page, { idle: 1e9 });
  let c = await card(page);
  check(c.length >= 1 && c.length <= 3 && /^story\./.test(c[0].id), `partida nueva: ${c.length} cosas y la primera es la historia (${c.map((h) => h.id)})`);
  check(!(await fits(page, '.hint-card')), `la tarjeta cabe entera ${await fits(page, '.hint-card')}`); await shot(page, '01-nueva');
  await page.click('.hint-row.first .hint-go');
  if (c[0].id === 'story.start') { check(await T(page, () => window.__nc.useGame.getState().panel === 'story'), 'abre el diario'); await page.click('.modal button:has-text("Abrir el diario")').catch(() => {}); await ui(page, { panel: null }); await page.waitForTimeout(600); c = await card(page); await page.click('.hint-row.first .hint-go'); }
  check(await T(page, () => window.__nc.runtime.me.path.length > 0), '«Llévame» echa a andar');
  await page.evaluate(() => { const m = window.__nc.runtime.me, l = m.path[m.path.length - 1]; m.x = l.x; m.z = l.z; m.path = [l]; });
  check(await T(page, () => /Hablar de nuevo/.test(document.body.innerText)), 'y al llegar se abre la conversación'); await shot(page, '02-llegada');
  check(await page.evaluate(() => window.__nc.hints.busy()), 'callada mientras se conversa');
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Cerrar').click()); await page.waitForTimeout(400);

  // ---------- 2. Atasco por quietud ----------
  await ui(page, { panel: null }); await rules(page, { idle: 2500 });
  check(await bubble(page), 'tras un rato sin avanzar sale un globo'); check(!(await fits(page, '.hint-bubble')), `cabe y no está tapado ${await fits(page, '.hint-bubble')}`); await shot(page, '03-globo');
  const first = await page.locator('.hint-bubble').getAttribute('data-hint');
  check(await page.evaluate(() => { const e = document.elementFromPoint(innerWidth * 0.3, innerHeight * 0.6); return e?.tagName === 'CANVAS'; }), 'no bloquea el juego: el suelo se sigue pudiendo tocar');
  await rules(page, { idle: 1e9 }); await page.click('.hint-bubble .hint-x'); check(await gone(page), 'se quita con un toque'); await rules(page, { idle: 1500 });
  check(await bubble(page) && await page.locator('.hint-bubble').getAttribute('data-hint') !== first, 'el siguiente dice otra cosa'); await page.click('.hint-bubble .hint-x'); await page.waitForTimeout(300);
  await bubble(page); await page.click('.hint-bubble .hint-x').catch(() => {}); await page.waitForTimeout(300);
  check(!(await bubble(page, null, 6000)), 'tras quitar tres seguidos deja de salir');
  await page.click('.hint-btn'); await page.click('.hint-btn'); check(await bubble(page), 'y vuelve al pedir ayuda con 💡');
  // ---------- 3. No molesta ----------
  await ui(page, { panel: 'orders' }); check(await gone(page), 'al abrir un panel se aparta');
  await rules(page, { idle: 1e9 }); // que no salga otro por quietud mientras se abre y se cierra todo
  for (const [k, on, off] of [['panel', 'orders', null], ['chatOpen', true, false], ['photoMode', true, false], ['fishState', 'wait', 'idle'], ['sleeping', true, false], ['duo', { kind: 'hug' }, null]]) {
    const busy = await page.evaluate(([q, a, b]) => { const g = window.__nc.useGame, old = g.getState()[q]; g.setState({ [q]: a }); const r = window.__nc.hints.busy(); g.setState({ [q]: b ?? old }); return r; }, [k, on, off]); check(busy, `callada con ${k}`);
    await ui(page, { [k]: off });
  }
  await ui(page, { panel: null }); await rules(page, { idle: 1e9, gap: 4 * 60000 });
  // un globo de quietud a la vista no esconde la pista de lo que está fallando
  const fresh = () => page.evaluate(async () => (await import('/src/store/hintStore.js')).saveHintMemory(window.__nc.useGame.getState(), {})); // borrar localStorage no basta: la memoria está también en el módulo
  await fresh(); await rules(page, { idle: 1500, gap: 0 }); check(await bubble(page), 'hay un globo de quietud a la vista'); await rules(page, { idle: 1e9, gap: 4 * 60000 });
  for (let i = 0; i < 3; i++) { await page.evaluate(() => window.__nc.useGame.getState().toast('Faltan ingredientes')); await page.waitForTimeout(900); }
  check(await bubble(page, 'fail.food', 12000), 'tres fallos sustituyen al globo que ya estaba');
  // ---------- 4. Atasco por fallos ----------
  if (await page.locator('.hint-bubble').count()) { await page.click('.hint-bubble .hint-x'); await gone(page); }
  await fresh();
  await rules(page, { gap: 0 });
  await set(page, { 'inventory.wood': 0, 'inventory.stone': 9, 'inventory.clay': 9 });
  for (let i = 0; i < 3; i++) { await page.evaluate(() => window.__nc.actions.placeBuilding('kitchen', 8, 8)); await page.waitForTimeout(900); }
  const said = await page.evaluate(() => window.__nc.useGame.getState().toastMsg?.text);
  if (said !== 'Faltan recursos') for (let i = 0; i < 3; i++) { await page.evaluate(() => window.__nc.useGame.getState().toast('Faltan recursos')); await page.waitForTimeout(900); }
  check(await bubble(page, 'fail.mats', 12000), 'tres intentos sin materiales: dice de dónde salen'); await shot(page, '04-fallos');
  check((await page.locator('.hint-bubble p').textContent()).includes('madera'), 'y habla de lo que menos hay');
  await page.click('.hint-bubble .hint-go'); check(await T(page, () => window.__nc.runtime.me.path.length > 0), 'el botón lleva al árbol'); await page.waitForTimeout(300);
  await page.evaluate(() => { const m = window.__nc.runtime.me; m.path = []; m.pending = null; });
  // ---------- 5. A medias y avanzada ----------
  const crop = (type, x, z) => ({ op: 'set', col: 'crops', id: `${x}_${z}`, data: { type, x, z, plantedAt: Date.now() - 9e8, wateredAt: Date.now() - 9e8, rate: 1, by: 'x' } });
  const soil = await page.evaluate(() => { const w = window.__nc.useGame.getState().world, o = []; for (let z = 8; z < 40 && o.length < 3; z++) for (let x = 8; x < 40 && o.length < 3; x++) if (w.tiles[z * 256 + x] === 5) o.push([x, z]); return o; });
  await page.evaluate((ops) => window.__nc.actions.commit(ops), [...soil.map(([x, z]) => crop('lettuce', x, z)), { op: 'set', col: 'buildings', id: 'k', data: { type: 'kitchen', x: 30, z: 20, w: 4, d: 3 } }, { op: 'patch', data: { 'story.chapter': 2, 'story.base': {}, 'story.steps.c2.a': { done: true }, 'story.steps.c2.b': { done: true }, 'inventory.egg': 1, 'inventory.omelette': 0, coins: 30 } }]);
  await T(page, () => window.__nc.useGame.getState().couple.story.chapter === 2 && Object.keys(window.__nc.useGame.getState().crops).length >= 3); await page.waitForTimeout(500);
  c = await card(page); check(c[0].id === 'story.c2.c' && /falta: 1 🥚/.test(c[0].how), `a medias: la historia dice qué falta («${c[0].how}»)`);
  check((await list(page)).includes('harvest') && c.some((h) => h.id === 'harvest'), 'y avisa de la cosecha en su punto'); await shot(page, '05-a-medias'); await page.click('.hint-card .hint-x');
  await ui(page, { panel: 'story' }); await page.waitForSelector('.g-how'); check((await page.locator('.g-how').first().textContent()).includes('🥚'), 'el Diario explica el paso igual'); await shot(page, '06-diario'); await ui(page, { panel: null });
  await set(page, { 'story.chapter': 14, coins: 900 }); await T(page, () => !document.querySelector('.objective')); c = await card(page);
  check(c.length >= 1 && c.every((h) => !/^story/.test(h.id)) && c.some((h) => h.go), `con los libros terminados sigue habiendo ideas (${c.map((h) => h.id)})`); await shot(page, '07-avanzada'); await page.click('.hint-card .hint-x');
  // ---------- 6. La olla la enseña su lección (lecciones.mjs), no una línea suelta ----------
  await set(page, { 'inventory.egg': 6 }); await page.waitForTimeout(300);
  await page.evaluate(() => window.__nc.actions.openPot({})); await page.waitForSelector('.fogon-list'); check(!await page.locator('.hint-first').count() && await page.locator('[data-act="leccion"]').count() === 1, 'la olla ofrece la lección en vez de una línea'); await shot(page, '08-olla');
  await page.evaluate(() => window.__nc.actions.closeFogon()); await page.waitForTimeout(500);
  // ---------- 7. Ajuste ----------
  await ui(page, { panel: 'help' }); await page.waitForSelector('[data-hints="ask"]'); await page.locator('[data-hints="ask"]').scrollIntoViewIfNeeded(); await page.click('[data-hints="ask"]');
  check(await page.evaluate(() => localStorage.getItem('nc_hints')) === 'ask' && await page.getAttribute('[data-hints="ask"]', 'aria-pressed') === 'true', '«Solo si las pido» se guarda en el dispositivo'); await shot(page, '09-ajuste');
  await ui(page, { panel: null }); await rules(page, { idle: 1500, gap: 0 }); check(!(await bubble(page, null, 5000)), 'entonces no sale nada solo'); c = await card(page); check(c.length > 0, 'pero el botón 💡 sigue contestando');
  await page.click('.hint-card .hint-x'); check(!errors.length, `sin errores (${errors.slice(0, 2)})`); await ctx.close();

  // ---------- 8. Pantallas táctiles e inglés ----------
  for (const [n, viewport, ls] of [['10-movil', { width: 375, height: 667 }, {}], ['11-tumbado', { width: 740, height: 360 }, {}], ['12-ipad', { width: 1024, height: 768 }, {}]]) {
    const p = await open({ viewport, hasTouch: true, isMobile: true, deviceScaleFactor: 1, progressive: true }, { ls: { nc_hints: 'auto', ...ls } });
    await p.page.evaluate(() => document.querySelector('.tutorial .link')?.click()); await rules(p.page, { idle: 1500, gap: 0, stay: 60000 });
    check(await bubble(p.page) && !(await fits(p.page, '.hint-bubble')), `${n}: el globo cabe ${await fits(p.page, '.hint-bubble')}`); check(await p.page.evaluate(() => { const a = document.querySelector('.hint-bubble').getBoundingClientRect(), b = document.querySelector('.toolbar')?.getBoundingClientRect(); return !!b && (a.bottom <= b.top || a.right <= b.left); }), `${n}: no pisa la barra de abajo`); await shot(p.page, `${n}-globo`); await rules(p.page, { idle: 1e9 });
    const b = await p.page.locator('.hint-btn').boundingBox(); check(b.width >= 40 && b.height >= 44, `${n}: botón con sitio para el dedo (${Math.round(b.width)}×${Math.round(b.height)})`);
    await p.page.tap('.hint-btn'); await p.page.waitForSelector('.hint-card'); check(!(await fits(p.page, '.hint-card')), `${n}: la tarjeta cabe ${await fits(p.page, '.hint-card')}`); await shot(p.page, `${n}-tarjeta`);
    check(!p.errors.length, `${n}: sin errores (${p.errors.slice(0, 2)})`);
    if (n === '10-movil') { // el mismo jugador, en inglés
      await p.page.evaluate(() => localStorage.setItem('nc_lang', 'en')); await p.page.reload({ waitUntil: 'domcontentloaded' });
      await p.page.waitForSelector('.hint-btn', { timeout: 60000 }); await p.page.waitForTimeout(1500); await p.page.tap('.hint-btn'); await p.page.waitForSelector('.hint-card');
      const txt = await p.page.locator('.hint-card').innerText(); check(/What do I do now\?/.test(txt) && !/[áéíóúñ¿¡]/.test(txt.replace(/Doña|Íñigo|Tomás/g, '')), 'en inglés, entera en inglés'); await shot(p.page, '13-ingles');
      const miss = await p.page.evaluate(() => [...window.__i18nMissing]); check(!miss.length, `sin textos por traducir (${miss.slice(0, 3)})`);
    }
    await p.ctx.close();
  }
} catch (e) { console.log('FALLO:', e.message.slice(0, 600)); ok = false; } finally { await browser.close(); await v.close(); }
process.exit(ok ? 0 : 1);
