// e2e: lo que cuesta ver o entender con el dedo (avisos, cancelar, repetir) y las lecciones (mesa, olla, fragua, tierra, semillas, pesca y construir).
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

/** En la olla y la fragua: la tarjeta cabe y no tapa el medidor ni los botones. Devuelve qué falla, o ''. */
const fogonFits = (g) => g.get(() => {
  const c = document.querySelector('.les-say'), r = c?.getBoundingClientRect(); if (!r) return 'no está'; if (r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) return 'se sale';
  const over = (q, m = 0) => q.left < r.right + m && q.right > r.left - m && q.top < r.bottom + m && q.bottom > r.top - m;
  const p = c.querySelector('.les-tx').getBoundingClientRect(); if (p.bottom > r.bottom - 3 || p.top < r.top + 3) return `el texto no cabe (${Math.round(p.height)} en ${Math.round(r.height)})`;
  for (const s of ['.fogon-main', '.fogon-again', '.fogon-pill']) for (const e of document.querySelectorAll(s)) if (over(e.getBoundingClientRect(), 1)) return `tapa ${s}`;
  for (const e of document.querySelectorAll('.fg-line')) { const w = Number(e.getAttribute('stroke-width')) / 2; if (over(e.getBoundingClientRect(), w)) return 'tapa el medidor'; }
  const tag = document.querySelector('.les-tag')?.getBoundingClientRect(); if (tag && (tag.left < 0 || tag.right > innerWidth || over(tag))) return 'la etiqueta no cabe';
  const name = document.querySelector('.fogon-pill.name')?.getBoundingClientRect(), line = document.querySelector('.fg-line')?.getBoundingClientRect(); if (name?.width && line && line.left < name.right && line.right > name.left && line.top < name.bottom) return 'el nombre tapa el medidor'; return '';
});

/** Parcelas libres de la huerta, de tres en tres seguidas: [x, z] de la primera, la más cercana a quien juega. */
const plot = (g) => g.get(() => { const { useGame, logic, runtime } = window.__nc, s = useGame.getState(), m = runtime.me, ok = (x, z) => logic.isPlantable(s.world, s.buildings, x, z, null, s.soil) && !s.crops[`${x}_${z}`]; let best = null; for (let z = 4; z < 46; z++) for (let x = 4; x < 44; x++) if (ok(x, z) && ok(x + 1, z) && ok(x + 2, z)) { const d = Math.hypot(x - m.x, z - m.z); if (!best || d < best[2]) best = [x, z, d]; } return best; });
/** La tarjeta del jardín: dentro de la pantalla, sin pisar la barra ni a quien juega (en el centro). */
const yardFits = (g) => g.get(() => {
  const r = document.querySelector('.les-say')?.getBoundingClientRect(); if (!r) return 'no está'; if (r.left < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight) return 'se sale';
  for (const s of ['.toolbar', '.modebar', '.objective']) { const q = document.querySelector(s)?.getBoundingClientRect(); if (q?.height && q.left < r.right - 1 && q.right > r.left + 1 && q.top < r.bottom - 1 && q.bottom > r.top + 1) return `pisa ${s}`; }
  for (const b of document.querySelectorAll('.les-say button')) { const q = b.getBoundingClientRect(); if (q.height < 43) return 'botón pequeño'; if (!b.contains(document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2))) return `botón tapado: ${b.textContent}`; }
  return r.top < innerHeight * (innerHeight < 500 ? 0.42 : 0.5) ? `tapa el centro (${Math.round(r.top)} de ${innerHeight})` : '';
});
const SIZES = [['movil', 390, 844], ['tumbado', 844, 390], ['ipad', 820, 1180], ['ipad-tumbado', 1024, 768], ['ordenador', 1440, 900]];
const says = (g, re, ms) => g.until((r) => new RegExp(r).test(document.querySelector('.les-say')?.textContent || ''), re, ms);
/** Por todos los tamaños: cabe, y foto. Deja la pantalla como estaba. */
async function sizes(g, name, fits = yardFits) {
  const was = g.page.viewportSize(), bad = [];
  for (const [n, w, h] of SIZES) { await g.page.setViewportSize({ width: w, height: h }); await g.page.waitForTimeout(700); let b = ''; for (let i = 0; i < 6 && (b = await fits(g)); i++) await g.page.waitForTimeout(400); if (b) bad.push(`${n}: ${b}`); await g.shot(`${name}-${n}`, 300); }
  await g.page.setViewportSize(was); await g.page.waitForTimeout(400); check(!bad.length, `${name}: la tarjeta cabe en los cinco tamaños ${bad.join(' · ')}`);
}
const ends = async (g) => { check(!g.errors.length, `sin errores de página ${g.errors.slice(0, 3).join(' | ')}`); await g.ctx.close(); };
const learnt = async (g, id) => (await g.couple()).lessons?.[g.uid]?.[id];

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
    await page.click('[data-act="put"]'); check(await g.seen('.decorbar'), 'se elige sitio'); await g.shot('2-poner', 500);
    await page.click('.mb-cancel'); check(await g.seen('.les-say.yard'), 'cancelar no lo pierde'); await page.click('[data-act="put"]');
    const placed = () => g.get(() => Object.values(window.__nc.useGame.getState().decor).filter((o) => o.type === 'd_stool').length);
    for (const [x, y] of [[0.62, 0.62], [0.5, 0.72], [0.7, 0.5], [0.36, 0.7], [0.78, 0.66], [0.6, 0.8], [0.3, 0.55]]) { if (await placed()) break; await page.mouse.move(1024 * x, 768 * y, { steps: 4 }); await page.waitForTimeout(500); await page.mouse.click(1024 * x, 768 * y); await page.waitForTimeout(700); }
    check(await placed() === 1 && await g.until((u) => window.__nc.useGame.getState().couple.lessons[u].mesa === 'done', g.uid), 'el taburete está en el jardín y la lección, hecha'); await g.shot('2-en-el-jardin', 900);
    check(await g.get(async () => { if (window.__nc.useGame.getState().tool !== 'interact') return false; const b = document.querySelector('[data-menu="construir"]'); if (!b) return true; b.click(); await new Promise((r) => setTimeout(r, 300)); const ok = !document.querySelector('[data-item="decor"]') && window.__nc.useGame.getState().panel !== 'decor'; window.__nc.useGame.getState().set({ panel: null }); if (document.querySelector('.menu-pop')) b.click(); return ok; }), 'y Decorar sigue esperando al capítulo 3');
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
    const fits = () => fogonFits(g);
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

  // 6. La fragua, con Íñigo
  if (part(6)) {
    const g = await game({ lessons: true, hasTouch: true }), { page } = g, now = Date.now(); await g.set({ panel: null });
    await g.write([{ op: 'set', col: 'decor', id: 'fr', data: { id: 'fr', type: 'st_forge', x: 31, z: 23.5, rot: 0, variant: 0, by: g.uid } }, ...['j1', 'j2'].map((id) => ({ op: 'set', col: 'crafts', id, data: { id, recipe: 'ingot', by: g.uid, start: now, dur: 3600, end: now + 36e5, state: 'work', assisted: false } }))]);
    await g.until(() => !!window.__nc.useGame.getState().crafts.j2 && !!window.__nc.useGame.getState().decor.fr);
    const open = async (job = 'j1') => { await g.get((job) => { window.__fogon = null; window.__nc.actions.openForge({ job }); }, job); await g.seen('.fogon.fragua .fogon-main', 30000); return g.until(() => !!window.__fogon); };
    const heat = () => g.get(async () => { const p = window.__fogon, b = document.querySelector('.fogon-main'), send = (k) => b.dispatchEvent(new PointerEvent(k, { pointerId: 7, bubbles: true, button: 0 })); send('pointerdown'); while (p.v < 0.78) p.step(20); send('pointerup'); await new Promise((r) => setTimeout(r, 100)); return p.phase; });
    const strike = () => g.get(async () => { const p = window.__fogon, b = document.querySelector('.fogon-main'), hit = () => { for (const k of ['pointerdown', 'pointerup']) b.dispatchEvent(new PointerEvent(k, { pointerId: 7, bubbles: true, button: 0 })); }; hit(); for (let i = 0; i < 3000 && p.phase === 'strike'; i++) { if (!p.done && p.t > 0 && p.ring() <= 1.05) hit(); p.step(20); if (i % 12 === 0) await new Promise((r) => setTimeout(r, 0)); } });
    await open(); check(await says(g, 'El hierro también tiene su hora'), 'la primera vez que se forja, enseña Íñigo'); await g.until(() => !!document.querySelector('.les-face img'), null, 60000); await sizes(g, '6-fuelle', fogonFits);
    check(await heat() === 'strike' && await says(g, 'El primer golpe no tiene prisa'), 'tras el fuelle, los golpes'); await page.waitForTimeout(6000);
    check(await g.get(() => window.__fogon.phase === 'strike' && window.__fogon.n === 0 && !window.__fogon.done), 'el primer golpe espera sin prisa'); await sizes(g, '6-golpe', fogonFits);
    await strike();
    check(await says(g, 'Puntual') && await g.until(() => window.__nc.useGame.getState().crafts.j1.forged > 0) && await learnt(g, 'fragua') === 'done', 'bien hecho: la pieza se adelanta y la lección queda hecha'); await sizes(g, '6-bien', fogonFits);
    await page.locator('.fogon-foot .fogon-main').click(); await g.seen('.fogon-jobs'); await page.click('[data-job="j2"] [data-act="gesto"]'); await page.waitForTimeout(700); check(!(await page.locator('.les-say').count()) && await page.locator('.learn').count() === 1, 'no vuelve a salir sola; queda el 🎓');
    await page.click('.learn'); check(await says(g, 'El hierro también'), 'con 🎓 se repite'); await page.waitForTimeout(300); await pot(g, 'over'); check(await says(g, 'No se ha perdido nada') && !(await g.get(() => window.__nc.useGame.getState().crafts.j2.forged)), 'si se pasa de calor, lo dice y no se ha escrito nada'); await g.shot('6-mal');
    await page.click('.fogon-again'); await says(g, 'El hierro también'); await page.click('.les-skip'); check(await g.gone('.les-say') && await learnt(g, 'fragua') === 'done', 'saltar la repetición no cambia lo apuntado'); 
    // saltar con el primer golpe esperando: el aro vuelve a empezar
    const again = async () => { await g.get(() => window.__nc.actions.closeFogon()); await open('j2'); await page.click('.learn'); await says(g, 'El hierro también'); };
    await again(); await heat(); await page.waitForTimeout(2500); check(await g.get(async () => { const p = window.__fogon; document.querySelector('.les-skip').click(); await new Promise((r) => setTimeout(r, 600)); return p.n === 0 && !p.done && p.last !== 'miss'; }), 'al saltarla con el golpe esperando, no cuenta como fallo');
    // ya estaba lista cuando se acaba el gesto: sin felicitación
    await again(); await heat(); await g.write([{ op: 'set', col: 'crafts', id: 'j2', data: { end: Date.now() - 1000 } }]); await g.until(() => window.__nc.useGame.getState().crafts.j2.end < Date.now()); await strike();
    check(await g.until(() => /ya estaba lista/.test(document.querySelector('.fogon-say')?.textContent || '')) && !(await page.locator('.les-say').count()), 'si la pieza ya estaba lista, lo dice el texto de siempre y nadie felicita');
    await ends(g);
  }

  // 7. La tierra, con Celia
  if (part(7)) {
    const g = await game({ lessons: true, hasTouch: true }), { page } = g, [x, z] = await plot(g), at = (i) => `${x + i}_${z}`; await g.set({ panel: null });
    const old = Date.now() - 36e5, tired = (i, o = {}) => ({ op: 'set', col: 'crops', id: at(i), data: { x: x + i, z, type: 'lettuce', plantedAt: old, wateredAt: old, lastWaterAt: old, rate: 1, waters: 1, by: g.uid, harvested: false, cured: true, risk: null, vr: null, land: 20, landAt: old, ...o } });
    await g.write([tired(0), tired(1), tired(2), { op: 'patch', data: { seeds: { lettuce: 3, carrot: 2, rose: 1 } } }]); await g.until((k) => !!window.__nc.useGame.getState().crops[k], at(2));
    const have = async () => JSON.stringify([(await g.couple()).coins, (await g.couple()).seeds]), t0 = await have();
    await g.get((k) => window.__nc.actions.cropInteract(k), at(0)); check(await says(g, '¿Ves las grietas', 30000) && await have() === t0, 'al cosechar una parcela cansada, lo cuenta Celia, sin gastar nada'); await g.until(() => !!document.querySelector('.les-face img'), null, 60000); await sizes(g, '7-mirar');
    await page.click('[data-act="other"]'); check(await says(g, 'Una flor, muy bien') && await g.get(() => window.__nc.useGame.getState().seedSel === 'rose'), 'deja elegida una flor de la mochila'); await sizes(g, '7-cambiar');
    await g.get(() => window.__nc.useGame.getState().set({ seedSel: 'lettuce' })); check(await says(g, 'la cansaría todavía más'), 'si se elige lo mismo, avisa');
    await g.get(([x, z]) => window.__nc.actions.plantAt(x, z, 'rose'), [x, z]); check(await says(g, 'Ya está un poco mejor') && await learnt(g, 'tierra') === undefined, 'sembrada la flor, se ve cómo mejora'); await sizes(g, '7-cura');
    await g.get(() => window.__nc.useGame.getState().setTool('build', { buildSel: null })); check(await g.gone('.les-say') && await g.until((u) => window.__nc.useGame.getState().couple.lessons?.[u]?.tierra === 'done', g.uid), 'irse a otra herramienta con la tarjeta final la da por hecha');
    await g.get(() => window.__nc.useGame.getState().setTool('interact')); await g.get((k) => window.__nc.actions.cropInteract(k), at(1)); await g.until((k) => window.__nc.useGame.getState().crops[k].harvested, at(1)); await page.waitForTimeout(600); check(!(await page.locator('.les-say').count()), 'no vuelve a salir sola');
    // repetida con compost, y sin otras semillas
    await g.write([{ op: 'patch', data: { lessons: {}, seeds: { lettuce: 1, carrot: 0, rose: 0 }, 'inventory.compost': 0 } }]); await g.until((u) => !window.__nc.useGame.getState().couple.lessons?.[u], g.uid);
    await g.set({ panel: 'help' }); await page.click('[data-learn="tierra"]'); check(await says(g, '¿Ves las grietas') && !(await page.locator('[data-act="other"]').count()), 'sin semillas de otra cosa no propone comprarlas: descansar'); await g.shot('7-descansar');
    await g.write([{ op: 'patch', data: { 'inventory.compost': 1 } }]); await page.click('[data-act="compost"]'); await says(g, 'Compost: lo mejor'); await g.get(([x, z]) => window.__nc.actions.spreadCompost(x + 1, z), [x, z]); check(await says(g, 'Mira cómo sube'), 'con compost, sube a buena'); await g.shot('7-compost', 900); 
    // sin parcela cansada, no se apunta nada aunque le toque
    await page.click('[data-act="ok"]'); await g.write([{ op: 'patch', data: { lessons: {}, 'inventory.compost': null } }, ...[0, 1, 2].map((i) => ({ op: 'del', col: 'crops', id: at(i) }))]); await g.until((k) => !window.__nc.useGame.getState().crops[k], at(2)); await g.set({ panel: 'help' }); await page.click('[data-learn="tierra"]'); await says(g, 'no hay ninguna parcela cansada'); check(await g.get(async () => (await import('/src/store/lessonStore.js')).useLesson.getState().note), 'sin parcela cansada lo dice, y la lección sigue pendiente'); await page.click('[data-act="ok"]');
    check(await g.gone('.les-say') && !(await learnt(g, 'tierra')), 'sin parcela cansada, «Entendido» no apunta nada');
    await ends(g);
  }

  // 8. Las semillas, con Celia
  if (part(8)) {
    const g = await game({ lessons: true, hasTouch: true }), { page } = g, [x, z] = await plot(g), at = (i) => `${x + i}_${z}`; await g.set({ panel: null });
    await g.get(() => window.__nc.useGame.getState().setTool('plant', { seedSel: 'save' })); await page.waitForTimeout(600); check(!(await page.locator('.les-say').count()), 'sin plantas maduras no sale nada solo');
    await page.click('.modebar .learn'); check(await says(g, 'no hay ninguna planta lista'), 'y con 🎓 lo explica'); await g.shot('8-ninguna'); await page.click('[data-act="ok"]');
    await g.get(() => window.__nc.useGame.getState().setTool('interact')); const old = Date.now() - 36e5, ripe = (i, type, waters) => ({ op: 'set', col: 'crops', id: at(i), data: { x: x + i, z, type, plantedAt: old, wateredAt: old, lastWaterAt: old, rate: 1, waters, by: g.uid, harvested: false, cured: true, risk: null, vr: null, land: 70, landAt: old } });
    await g.write([ripe(0, 'strawberry', 1), ripe(1, 'carrot', 1), ripe(2, 'lettuce', 0)]); await g.until((k) => !!window.__nc.useGame.getState().crops[k], at(2)); const seeds = (await g.couple()).seeds?.strawberry || 0;
    await g.get(() => window.__nc.useGame.getState().setTool('plant', { seedSel: 'save' })); check(await says(g, 'Una planta madura guarda la siguiente'), 'con 🫙 y algo maduro, enseña Celia'); await g.until(() => !!document.querySelector('.les-face img'), null, 60000); await sizes(g, '8-tocar');
    await g.get((k) => window.__nc.actions.openSeeds(k), at(2)); check(await says(g, 'A esta le faltó agua', 30000), 'una que no se regó: dice por qué no da semilla'); await g.set({ panel: null }); await says(g, 'Una planta madura');
    await g.get((k) => window.__nc.actions.openSeeds(k), at(0)); check(await says(g, 'Aquí está. Y mira', 30000) && await page.locator('.seed-act').count() === 2, 'en la ventana señala el botón y deja cruzar'); await sizes(g, '8-ventana', (q) => q.get(() => { const r = document.querySelector('.les-say')?.getBoundingClientRect(); return !r ? 'no está' : r.left < 0 || r.right > innerWidth ? 'se sale' : ''; }));
    await page.click('[data-act="save"]'); check(await says(g, 'a esta planta le sienta bien') && /zanahorias o .*lechugas/.test(await g.text('.les-say')) && !/Miel|Nieve/.test(await g.text('.les-say')), 'después, sus vecinas, sin decir qué variedad sale');
    check(((await g.couple()).seeds?.strawberry || 0) === seeds + 2 && await learnt(g, 'semillas') === 'done', 'dos semillas, una vez, y queda hecha'); await sizes(g, '8-vecinas'); await page.click('[data-act="book"]'); check(await g.seen('.seed-card') && !(await page.locator('.les-say').count()), 'del cuaderno se sale sin la lección'); 
    // con la planta lejos no sale sola; con 🎓, dice dónde está. Y la tarjeta final no esconde la barra de otra herramienta
    await g.set({ panel: null }); await g.get(() => window.__nc.useGame.getState().setTool('interact')); await g.write([{ op: 'patch', data: { [`lessons.${g.uid}.semillas`]: null } }]); await g.until((u) => !window.__nc.useGame.getState().couple.lessons?.[u]?.semillas, g.uid);
    const home = await g.get(() => { const m = window.__nc.runtime.me, h = [m.x, m.z]; m.path = []; m.x = 44; m.z = 44; return h; }); await page.waitForTimeout(600);
    await g.get(() => window.__nc.useGame.getState().setTool('plant', { seedSel: 'save' })); await page.waitForTimeout(900); check(!(await page.locator('.les-say').count()), 'con la planta fuera de pantalla no sale sola');
    await page.click('.modebar .learn'); check(await says(g, 'Está en el huerto'), 'y con 🎓 dice que está en el huerto'); await g.shot('8-lejos'); await g.get(([a, b]) => { const m = window.__nc.runtime.me; m.x = a; m.z = b; }, home);
    await g.get((k) => window.__nc.actions.openSeeds(k), at(1)); await page.locator('[data-act="save"]').click({ timeout: 30000 }); await g.seen('.les-say.last'); await g.get(() => window.__nc.useGame.getState().setTool('build', { buildSel: 'kitchen' }));
    check(await g.gone('.les-say') && await g.seen('.modebar'), 'con la tarjeta final, otra herramienta enseña su barra');
    await ends(g);
  }

  // 9. La pesca, con Pablo
  if (part(9)) {
    const g = await game({ lessons: true, hasTouch: true }), { page } = g; await g.set({ panel: null }); const river = await g.get(async () => { const { TILE } = await import('/src/game/constants.js'), { tileAt, riverX } = await import('/src/game/worldGen.js'), w = window.__nc.useGame.getState().world; for (let z = 27; z < 34; z++) { const x = Math.floor(riverX(z + 0.5)); for (const d of [-2, -1, 0]) if (tileAt(w, x + d, z) === TILE.WATER) return [x + d, z]; } return null; });
    const cast = async () => { await g.get(([x, z]) => window.__nc.actions.castLine(x, z), river); await g.until(() => { const f = window.__nc.runtime.me.fish; if (f?.state === 'wait') f.biteAt = performance.now() + 9e5; return !!f; }, null, 40000); }, state = (s, ms) => g.until((s) => window.__nc.useGame.getState().fishState === s, s, ms);
    await g.get(() => window.__nc.useGame.getState().setTool('fish')); check(await says(g, 'Al agua le da igual la prisa'), 'al coger la caña, enseña Pablo'); await g.until(() => !!document.querySelector('.les-face img'), null, 60000); await sizes(g, '9-lanzar');
    await g.get(() => window.__nc.useGame.getState().setTool('interact')); check(await g.gone('.les-say') && await learnt(g, 'pesca') === undefined, 'guardar la caña la quita sin apuntar nada'); await g.get(() => window.__nc.useGame.getState().setTool('fish')); await says(g, 'Al agua');
    await cast(); check(await state('wait', 40000) && await says(g, 'Ahora, calma'), 'caña echada: a esperar'); await g.shot('9-esperar');
    await g.get(() => { window.__nc.runtime.me.fish.biteAt = performance.now() + 9e5; window.__nc.actions.reelIn(); }); check(await says(g, 'Todavía no') && await state('wait'), 'tirar antes de tiempo solo lo avisa');
    await g.get(() => { window.__nc.runtime.me.fish.biteAt = performance.now(); }); check(await state('bite') && await says(g, '¡Ahora! Tira'), 'pica'); await page.waitForTimeout(5000); check(await state('bite'), 'el primer pez no se escapa'); await sizes(g, '9-tirar');
    await g.get(() => document.querySelector('.actionbar .pulse').click()); check(await says(g, 'al ❗, tira enseguida') && await learnt(g, 'pesca') === 'done', 'lo que sale se cobra como siempre y queda hecha'); await sizes(g, '9-sale'); await page.click('[data-act="ok"]'); await g.gone('.les-say');
    await cast(); await state('wait', 40000); check(!(await page.locator('.les-say').count()), 'no vuelve a salir sola'); await g.get(() => { window.__nc.runtime.me.fish.biteAt = performance.now(); }); check(await state('bite') && await state('idle', 9000), 'y el siguiente sí se escapa');
    await page.click('.modebar .learn'); await says(g, 'Al agua'); await cast(); await state('wait', 40000); await g.get(() => { window.__nc.runtime.me.fish.biteAt = performance.now(); }); await state('bite'); await page.waitForTimeout(3000); check(await g.get(async () => { const { runtime } = window.__nc; document.querySelector('.les-skip').click(); await new Promise((r) => setTimeout(r, 60)); return runtime.me.fish?.state === 'bite' && runtime.me.fish.missAt > performance.now(); }), 'al saltarla con el pez picando, queda el tiempo de siempre para tirar'); 
    // el segundo pez no espera; tocar el suelo deja marcharse; cambiar de herramienta da el tiempo de siempre
    const bite = async () => { await g.get(() => { window.__nc.runtime.me.fish.biteAt = performance.now(); }); return state('bite'); }, learn = async () => { await g.get(() => window.__nc.actions.cancelFish()); await g.get(() => window.__nc.useGame.getState().setTool('fish')); await page.click('.modebar .learn'); await says(g, 'Al agua'); await cast(); return state('wait', 40000); };
    await learn(); await bite(); await g.get(() => window.__nc.actions.reelIn()); await g.seen('.les-say.last'); await cast(); check(await state('wait', 40000) && await g.gone('.les-say'), 'volver a lanzar cierra la tarjeta final'); await bite(); check(await state('idle', 9000), 'y ese segundo pez sí se escapa');
    await learn(); await bite(); await g.get(() => window.__nc.actions.reelIn()); await g.seen('.les-say.last'); await g.get(() => window.__nc.useGame.getState().setTool('plant')); check(await g.gone('.les-say') && await g.seen('.modebar'), 'con la tarjeta final, otra herramienta enseña su barra');
    await learn(); await bite(); await page.waitForTimeout(3000); check(await g.get(async () => { const { runtime, useGame } = window.__nc; useGame.getState().setTool('plant'); await new Promise((r) => setTimeout(r, 350)); return runtime.me.fish?.state === 'bite' && runtime.me.fish.missAt > performance.now(); }), 'cambiar de herramienta con el pez picando deja el tiempo de siempre');
    await learn(); await g.get(() => { window.__nc.runtime.me.fish.biteAt = performance.now() + 9e5; window.__nc.useGame.getState().setTool('interact'); }); const was = page.viewportSize(); await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(1200);
    const e9 = await yardFits(g); check(!e9 && await g.get(() => { const b = document.querySelector('.actionbar .btn.ghost'), c = getComputedStyle(b).backgroundColor; return !/, 0\)|transparent/.test(c); }), `en el móvil, «Saltar» no queda bajo el chat y «Recoger» se lee ${e9}`); await g.shot('9-esperar-mano');
    await page.setViewportSize(was); await page.waitForTimeout(900);
    const tap = (land) => g.get(([land]) => { const c = document.querySelector('.game canvas').getBoundingClientRect(), { runtime } = window.__nc; return [c.left + c.width / 2 + (land ? -60 : 0), c.top + c.height / 2 + (land ? -70 : 0), runtime.me.x]; }, [land]);
    const [lx, ly] = await tap(true); await page.mouse.click(lx, ly); check(await g.until(() => !window.__nc.runtime.me.fish && window.__nc.runtime.me.path.length + +window.__nc.runtime.me.moving > 0, null, 4000), 'tocar el suelo mientras se espera recoge y camina');
    await ends(g);
  }

  // 10. Construir: la silueta ya colocada. Con ratón y con dedo, y en inglés
  if (part(10)) {
    const g = await game({ lessons: true, hasTouch: true }), { page } = g, n = () => g.get(() => Object.values(window.__nc.useGame.getState().buildings).filter((b) => b.type !== 'house').length); await g.set({ panel: null });
    await g.write([{ op: 'patch', data: { 'inventory.wood': 90, 'inventory.stone': 90, 'inventory.flower': 30, 'inventory.clay': 30 } }]); await g.until(() => window.__nc.useGame.getState().couple.inventory.wood === 90);
    await g.get(() => window.__nc.useGame.getState().setTool('build', { buildSel: 'terrace' })); check(await says(g, 'la silueta ya está puesta') && await n() === 0, 'la silueta sale ya colocada y no se ha gastado nada'); await sizes(g, '10-silueta');
    await page.click('.mb-cancel'); check(await g.gone('.les-say') && await learnt(g, 'construir') === undefined, 'cancelar no apunta nada'); await g.get(() => window.__nc.useGame.getState().setTool('build', { buildSel: 'terrace' })); await g.seen('[data-act="here"]');
    const spot = await g.get(async () => (await import('/src/store/lessonStore.js')).useLesson.getState().mark); await page.click('[data-act="here"]');
    check(await g.until(([x, z]) => Object.values(window.__nc.useGame.getState().buildings).some((b) => b.type === 'terrace' && b.x === x && b.z === z), [spot.x, spot.z]) && await n() === 1 && (await g.couple()).inventory.wood === 76, 'se construye ahí, una vez y al precio de siempre');
    check(await g.gone('.les-say') && await learnt(g, 'construir') === 'done', 'y queda hecha'); await g.shot('10-hecho', 1500);
    await g.get(() => window.__nc.useGame.getState().setTool('build', { buildSel: 'kitchen' })); await page.waitForTimeout(500); check(!(await page.locator('.les-say').count()), 'no vuelve a salir sola'); await page.click('.modebar .learn'); check(await says(g, 'la silueta ya está puesta'), 'con 🎓 se repite'); await page.click('.les-skip'); check(await g.gone('.les-say') && await g.get(() => window.__nc.useGame.getState().tool === 'build'), 'saltarla deja seguir construyendo'); await page.click('.mb-cancel');
    // desde Ajustes, y a quien ya lo hacía no le sale
    await g.set({ panel: 'help' }); await g.seen('.les-list'); check(await page.locator('.les-list button').count() === 7 && await page.locator('[data-learn="fragua"]').isDisabled(), 'Ajustes tiene las siete, y la de la fragua espera a una pieza'); await page.locator('.les-list').scrollIntoViewIfNeeded(); await g.shot('10-ajustes'); await ends(g);
    const h = await game({ lessons: true }); await h.set({ panel: null }); await h.write([kitchen, { op: 'patch', data: { 'fishLog.carp': 2, 'inventory.wood': 90 } }]); await h.until(() => !!window.__nc.useGame.getState().buildings.bk && !!window.__nc.useGame.getState().couple.fishLog?.carp);
    await h.get(() => window.__nc.useGame.getState().setTool('build', { buildSel: 'terrace' })); await h.page.waitForTimeout(500); const a = await h.page.locator('.les-say').count(); await h.get(() => window.__nc.useGame.getState().setTool('fish')); await h.page.waitForTimeout(500); check(!a && !(await h.page.locator('.les-say').count()), 'en una casita que ya construía y pescaba, nada sale solo');
    await h.get(() => localStorage.setItem('nc_lang', 'en')); await h.page.reload(); await h.page.waitForSelector('.toolbar', { timeout: 120000 }); await h.page.setViewportSize({ width: 390, height: 844 }); await h.get(() => window.__nc.useGame.getState().setTool('fish', { panel: null })); await h.page.click('.modebar .learn'); check(await says(h, 'Water doesn'), 'en inglés también'); const e = await yardFits(h); check(!e, `y cabe en el móvil ${e}`); await h.shot('10-ingles'); await ends(h);
  }
} catch (e) { console.log('FALLO:', e.message.slice(0, 600)); ok = false; } finally { await browser.close(); await v.close(); }
process.exit(ok ? 0 : 1);
