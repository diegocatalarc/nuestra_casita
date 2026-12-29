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

  // 2. La mesa, con Íñigo: partida nueva, jugada entera
  if (part(2)) {
    const g = await game({ lessons: true, progressive: true }), { page } = g;
    const step = (n, ms = 15000) => g.until((n) => document.querySelector('.les-say')?.dataset.step === String(n), n, ms), stored = async () => (await g.couple()).lessons?.[g.uid]?.mesa;
    check(await g.until(() => /🎓/.test(document.querySelector('.mesa-name')?.textContent || ''), null, 60000), 'el letrero de la mesa avisa de la lección'); await g.shot('2-jardin');
    const open = async () => { await g.get(() => window.__nc.actions.openMesa()); return g.seen('.mesa-ui .mesa-fab', 30000); }, close = async () => { await page.click('.mesa-pill.exit'); await g.gone('.mesa-ui'); };
    await open(); check(await step(0) && /Coja la madera/.test(await g.text('.les-say')), 'al abrir la mesa por primera vez, enseña Íñigo'); await g.until(() => !!document.querySelector('.les-face img'), null, 60000); await g.shot('2-coger', 1200);
    await page.click('[data-mat="wood"]'); check(await step(1), 'coger la madera pasa a las casillas');
    await page.click('[data-cell="0"]'); await page.click('[data-cell="8"]'); check(await g.until(() => /también vale para otra receta/.test(document.querySelector('.les-say')?.textContent || '')), 'si va en otro sitio, lo dice sin regañar'); await page.click('[data-cell="8"]');
    await close(); check(await stored() === undefined, 'irse a medias no apunta nada'); await open(); check(await step(0), 'y al volver sigue ahí');
    await page.click('[data-mat="wood"]'); for (const i of [0, 1]) await page.click(`[data-cell="${i}"]`); check(/Van 2 de 4/.test(await g.text('.les-say')), 'cuenta las que van'); await g.shot('2-colocar', 900);
    const wood = (await g.couple()).inventory.wood; for (const i of [3, 4]) await page.click(`[data-cell="${i}"]`);
    check(await step(2) && (await g.couple()).inventory.wood === wood, 'cuadrado hecho y nada gastado'); await g.shot('2-fabricar', 900);
    await page.click('.mesa-fab'); check(await step(3) && await g.until((n) => window.__nc.useGame.getState().couple.inventory.wood === n, wood - 4), 'al fabricar se gastan cuatro maderas');
    check(await g.until((u) => window.__nc.useGame.getState().couple.lessons?.[u]?.mesa === 'made', g.uid), 'queda apuntado que el taburete está en marcha');
    await page.locator('.mesa-row').nth(1).click(); check(await g.until(() => { const c = [...document.querySelectorAll('.mesa-cell')].filter((e) => e.classList.contains('full')); return c.length > 0; }) && await step(3), 'mientras tanto, otra receta se coloca sola'); await g.shot('2-esperar', 300);
    check(await step(4, 60000), 'a los veinte segundos, está hecho'); await g.shot('2-hecho', 600);
    await close(); check(await g.seen('.les-say.yard'), 'si ya se ha ido de la mesa, se lo dice en el jardín'); await g.shot('2-hecho-jardin');
    await page.reload(); await page.waitForSelector('.toolbar', { timeout: 120000 }); check(await g.seen('.les-say.yard', 60000), 'tras recargar, sigue pendiente de ponerlo');
    await page.click('[data-act="put"]'); check(await g.seen('.decorbar') && !/Decorar/.test(await g.text('.toolbar')), 'se elige sitio, sin que aparezca Decorar en la barra'); await g.shot('2-poner', 500);
    await page.click('.mb-cancel'); check(await g.seen('.les-say.yard'), 'cancelar no lo pierde'); await page.click('[data-act="put"]');
    const placed = () => g.get(() => Object.values(window.__nc.useGame.getState().decor).filter((o) => o.type === 'd_stool').length);
    for (const [x, y] of [[0.62, 0.62], [0.5, 0.72], [0.7, 0.5], [0.36, 0.7], [0.78, 0.66], [0.6, 0.8], [0.3, 0.55]]) { if (await placed()) break; await page.mouse.move(1024 * x, 768 * y, { steps: 4 }); await page.waitForTimeout(500); await page.mouse.click(1024 * x, 768 * y); await page.waitForTimeout(700); }
    check(await placed() === 1 && await g.until((u) => window.__nc.useGame.getState().couple.lessons[u].mesa === 'done', g.uid), 'el taburete está en el jardín y la lección, hecha'); await g.shot('2-en-el-jardin', 900);
    check(await g.get(() => window.__nc.useGame.getState().tool === 'interact') && !/Decorar/.test(await g.text('.toolbar')), 'y Decorar sigue esperando al capítulo 3');
    await open(); await page.waitForTimeout(800); check(!(await page.locator('.les-say').count()), 'no vuelve a salir sola');
    await page.click('.learn'); check(await step(0), 'con 🎓 se repite'); await page.click('.les-skip'); check(await g.gone('.les-say') && await stored() === 'done', 'saltar la repetición no cambia lo apuntado');
    // sin madera: propone ir a por ella
    await g.write([{ op: 'patch', data: { 'inventory.wood': 1 } }]); await page.click('.learn'); check(await g.until(() => /Madera: 1 de 4/.test(document.querySelector('.les-say')?.textContent || '')), 'sin madera, dice cuánta falta'); await g.shot('2-sin-madera', 500);
    await page.click('.les-acts .btn'); check(await g.gone('.mesa-ui') && await g.until(() => window.__nc.runtime.me.path.length > 0 || !!window.__nc.runtime.me.pending), 'y lleva a un árbol'); await g.write([{ op: 'patch', data: { 'inventory.wood': 9 } }]); await open(); check(await step(0), 'al volver con madera, sigue');
    check(!g.errors.length, `sin errores de página ${g.errors.slice(0, 3).join(' | ')}`); await g.ctx.close();
  }

  // 5. Si se va a la mesa a por otra receta, la lección no la quita; y quien ya fabrica no la necesita
  if (part(5)) {
    const g = await game({ lessons: true }), { page } = g;
    await g.write([{ op: 'patch', data: { 'inventory.wood': 30 } }]);
    await g.get(() => window.__nc.actions.openMesa({ recipe: 's_fence' })); await g.seen('.mesa-ui .mesa-fab', 30000); await page.waitForTimeout(1200);
    check(!(await page.locator('.les-say').count()) && await g.get(() => document.querySelectorAll('.mesa-cell.full').length) === 5, 'la receta pedida sigue en la mesa y no sale la lección');
    await page.click('.mesa-fab'); check(await g.until((u) => window.__nc.useGame.getState().couple.lessons?.[u]?.mesa === 'skip', g.uid), 'al fabricarla queda claro que ya sabe');
    check(!g.errors.length, `sin errores de página ${g.errors.slice(0, 3).join(' | ')}`); await g.ctx.close();
  }

  // 3. Quién no la ve, y tamaños de pantalla
  if (part(3)) {
    const g = await game({ lessons: true, hasTouch: true }), { page } = g;
    await g.write([{ op: 'patch', data: { 'stats.2026-W40': { craft: 3 } } }]); await g.until(() => !!window.__nc.useGame.getState().couple.stats?.['2026-W40']);
    await g.set({ panel: null }); await g.until(() => !!window.__nc.useGame.getState().couple.mesa, null, 30000);
    await g.get(() => window.__nc.actions.openMesa()); await g.seen('.mesa-ui .mesa-fab', 30000); await page.waitForTimeout(900);
    check(!(await page.locator('.les-say').count()) && await page.locator('.learn').count() === 1, 'partida que ya fabricaba: nada sale solo, queda el 🎓');
    const fits = (free) => g.get((free) => {
      const c = document.querySelector('.les-say'), r = c?.getBoundingClientRect(); if (!r) return 'no está'; if (r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) return 'se sale';
      const p = c.querySelector('.les-tx').getBoundingClientRect(); if (p.bottom > r.bottom - 3 || p.top < r.top + 3) return `el texto no cabe (${Math.round(p.height)} en ${Math.round(r.height)})`; if (r.top < 54 && r.right > 60) return 'pisa la barra';
      for (const s of free) for (const e of document.querySelectorAll(s)) { const q = e.getBoundingClientRect(); if (q.left < r.right - 1 && q.right > r.left + 1 && q.top < r.bottom - 1 && q.bottom > r.top + 1) return `tapa ${s}`; } return '';
    }, free);
    for (const [n, w, h] of [['movil', 390, 844], ['tumbado', 844, 390], ['ipad', 820, 1180], ['ipad-tumbado', 1180, 820], ['ordenador', 1440, 900]]) {
      await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(500); const bad = [];
      if (!(await page.locator('.les-say').count())) await page.click('.learn'); await page.waitForTimeout(300);
      const cells = ['[data-cell="0"]', '[data-cell="1"]', '[data-cell="3"]', '[data-cell="4"]'];
      bad.push(await fits(['[data-mat="wood"]'])); await g.shot(`3-${n}-1`, 900);
      await page.click('[data-mat="wood"]'); bad.push(await fits(['[data-mat="wood"]', ...cells])); await g.shot(`3-${n}-2`, 500); for (const c of cells) await page.click(c);
      bad.push(await fits([...cells, '.mesa-fab'])); await g.shot(`3-${n}-3`, 500);
      await g.get(async () => { const { useLesson } = await import('/src/store/lessonStore.js'); useLesson.setState({ made: true }); }); await page.waitForTimeout(200); bad.push(await fits(['.mesa-pill.slate', '.mesa-page'])); await g.shot(`3-${n}-4`, 500);
      await page.click('.les-skip'); await g.gone('.les-say'); check(!bad.filter(Boolean).length, `${n}: la tarjeta cabe y no tapa lo que se toca ${bad.filter(Boolean).join(' · ')}`);
    }
    check(!g.errors.length, `sin errores de página ${g.errors.slice(0, 3).join(' | ')}`); await g.ctx.close();
  }

  // 4. La olla, con Rosa: fallar, repetir, servir y comer
  if (part(4)) {
    const g = await game({ lessons: true, hasTouch: true }), { page } = g;
    const step = (re) => g.until((r) => new RegExp(r).test(document.querySelector('.les-say')?.textContent || ''), re), stored = async () => (await g.couple()).lessons?.[g.uid]?.olla;
    await g.set({ panel: 'help' }); check(await page.locator('[data-learn="olla"]').isDisabled(), 'sin Cocina, Ajustes explica por qué aún no'); await g.set({ panel: null });
    await g.write([kitchen, { op: 'patch', data: { 'inventory.carrot': 30, [`players.${g.uid}.full`]: 40 } }]); await g.until(() => !!window.__nc.useGame.getState().buildings.bk);
    const open = async () => { await g.get(() => { window.__fogon = null; window.__nc.actions.openPot({ dish: 'carrotsoup' }); }); await g.seen('.fogon .fogon-main', 30000); return g.until(() => !!window.__fogon); }, close = async () => { await page.click('.fogon-pill.exit'); await g.gone('.fogon'); };
    const carrots = async () => (await g.couple()).inventory.carrot;
    await open(); check(await step('Se lo digo también a la olla'), 'la primera vez que se remueve, enseña Rosa'); await g.until(() => !!document.querySelector('.les-face img'), null, 60000); await g.shot('4-empezar', 900);
    await close(); check(await stored() === undefined, 'salir a medias no apunta nada'); await open(); check(await step('Se lo digo'), 'y al volver sigue ahí');
    let r = await pot(g, 'early'); check(r.why === 'early' && await step('aún no se ha gastado nada') && await carrots() === 30, 'si falla, Rosa lo dice y no se ha gastado nada'); await g.shot('4-mal');
    await page.click('.fogon-again'); check(await step('Deja el dedo puesto'), 'Repetir vuelve al principio, con Rosa');
    r = await pot(g, 'zone'); check(r.phase === 'steam' && await step('Manos quietas'), 'tras soltar, manos quietas');
    await page.click('.les-skip'); check(await g.gone('.les-say') && await stored() === 'skip' && await page.locator('.fogon-main').count() === 1, 'saltar quita la tarjeta y deja seguir cocinando');
    await page.click('.learn'); check(await step('Se lo digo') && await g.until(() => window.__fogon.phase === 'hold'), 'con 🎓 empieza otra vez');
    r = await pot(g, 'good'); check(r.good && await step('Esa estrella es tuya') && await page.locator('.fogon-main').count() === 1, 'bien hecho: una estrella y un solo botón, Servir'); await g.shot('4-bien');
    await page.click('.fogon-main'); check(await g.seen('[data-act="eat"]') && await carrots() === 28, 'servido una vez, y se ofrece comerlo'); await g.shot('4-comer', 400);
    await page.click('[data-act="eat"]'); check(await g.until(() => !window.__nc.useGame.getState().couple.inventory.carrotsoup), 'comido'); check(await stored() === 'skip', 'repetir con 🎓 no cambia lo apuntado'); await close();
    // la tortilla del capítulo 2 es para Rosa
    await g.write([{ op: 'patch', data: { 'inventory.egg': 12, story: { ...(await g.couple()).story, chapter: 2 }, lessons: {}, knack: {}, 'skills.cook': 0 } }]); await g.until(() => { const c = window.__nc.useGame.getState().couple; return c.story.chapter === 2 && !Object.keys(c.knack || {}).length; });
    await g.get(() => { window.__fogon = null; window.__nc.actions.openPot({ dish: 'omelette' }); }); await g.until(() => !!window.__fogon); check(await step('Se lo digo'), 'la tortilla del capítulo 2 también se enseña'); await pot(g, 'good'); await step('Esa estrella'); await page.click('.fogon-main');
    check(await step('panadería') && !(await page.locator('[data-act="eat"]').count()) && await stored() === 'done', 'pero no se ofrece comerla'); await g.shot('4-tortilla', 400); await close();
    // a quien ya sabe no le sale; y los tamaños de pantalla
    await g.write([{ op: 'patch', data: { [`lessons.${g.uid}`]: {}, [`knack.${g.uid}`]: { carrotsoup: 1 } } }]); await g.until((u) => !window.__nc.useGame.getState().couple.lessons[u].olla, g.uid); await open(); await page.waitForTimeout(700);
    check(!(await page.locator('.les-say').count()) && await page.locator('.learn').count() === 1, 'quien ya removía no la ve, y tiene el 🎓');
    const fits = () => g.get(() => {
      const c = document.querySelector('.les-say'), r = c?.getBoundingClientRect(); if (!r) return 'no está'; if (r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) return 'se sale';
      const over = (q, m = 0) => q.left < r.right + m && q.right > r.left - m && q.top < r.bottom + m && q.bottom > r.top - m;
      const p = c.querySelector('.les-tx').getBoundingClientRect(); if (p.bottom > r.bottom - 3 || p.top < r.top + 3) return `el texto no cabe (${Math.round(p.height)} en ${Math.round(r.height)})`;
      for (const s of ['.fogon-main', '.fogon-again', '.fogon-pill']) for (const e of document.querySelectorAll(s)) if (over(e.getBoundingClientRect(), 1)) return `tapa ${s}`;
      for (const e of document.querySelectorAll('.fg-line')) { const w = Number(e.getAttribute('stroke-width')) / 2; if (over(e.getBoundingClientRect(), w)) return 'tapa el medidor'; }
      const tag = document.querySelector('.les-tag')?.getBoundingClientRect(); if (tag && (tag.left < 0 || tag.right > innerWidth || over(tag))) return 'la etiqueta no cabe';
      const name = document.querySelector('.fogon-pill.name')?.getBoundingClientRect(), line = document.querySelector('.fg-line')?.getBoundingClientRect(); if (name?.width && line && line.left < name.right && line.right > name.left && line.top < name.bottom) return 'el nombre tapa el medidor'; return '';
    });
    for (const [n, w, h] of [['movil', 390, 844], ['tumbado', 844, 390], ['ipad', 820, 1180], ['ipad-tumbado', 1024, 768], ['ordenador', 1440, 900]]) {
      await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(500); const bad = [];
      await page.click('.learn'); await step('Se lo digo'); await page.waitForTimeout(400); bad.push(await fits()); await g.shot(`4-${n}-1`, 1500);
      await g.get(() => { document.querySelector('.fogon-main').dispatchEvent(new PointerEvent('pointerdown', { pointerId: 7, bubbles: true, button: 0 })); const p = window.__fogon; p.keep = p.step; p.step = () => {}; while (p.v < 0.4) p.keep(20); }); await step('Así, sin prisa'); bad.push(await fits()); await g.shot(`4-${n}-2`, 700);
      await g.get(() => { const p = window.__fogon; p.step = p.keep; }); await pot(g, 'zone'); await step('Manos quietas'); bad.push(await fits());
      await g.get(() => { const p = window.__fogon; p.keep = p.step; p.step = () => {}; while (!p.gold()) p.keep(20); }); await step('Dorado'); bad.push(await fits()); await g.shot(`4-${n}-3`, 900);
      await g.get(() => { const p = window.__fogon; while (p.phase !== 'end') p.keep(20); }); await step('gastado nada'); bad.push(await fits()); await g.shot(`4-${n}-4`, 700);
      await page.click('.les-skip'); await g.gone('.les-say'); check(!bad.filter(Boolean).length, `olla en ${n}: la tarjeta cabe y no tapa el medidor ni los botones ${bad.filter(Boolean).join(' · ')}`);
    }
    // desde Ajustes
    await close(); await g.set({ panel: 'help' }); await page.click('[data-learn="olla"]'); await g.seen('.fogon-list'); await page.click('.fogon-list [data-dish="carrotsoup"]'); await page.locator('.fogon-sheet .fogon-main').first().click(); check(await step('Se lo digo'), 'desde Ajustes → Lecciones se elige plato y empieza');
    check(!g.errors.length, `sin errores de página ${g.errors.slice(0, 3).join(' | ')}`); await g.ctx.close();
  }
} catch (e) { console.log('FALLO:', e.message.slice(0, 600)); ok = false; } finally { await browser.close(); await v.close(); }
process.exit(ok ? 0 : 1);
