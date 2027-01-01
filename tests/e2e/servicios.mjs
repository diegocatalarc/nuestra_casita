// e2e: escuela, molino y torre del pueblo. Gesto bueno, malo y a repetir, sin gesto, de memoria, con el teclado, cuando falta algo, ya hecho, entre dos (y si una persona se va) y pantallas.
// Uso: npm run servicios. ONLY=1,3 hace solo esas partes (1 escuela, 2 molino, 3 torre, 4 dos personas, 5 pantallas); SHOTS=carpeta guarda fotos.
import { startVite, launch, newContext, watchErrors, startGame, startPair } from './harness.mjs';

const SHOTS = process.env.SHOTS || '', ONLY = (process.env.ONLY || '1,2,3,4,5').split(','), v = await startVite(), browser = await launch();
let ok = true;
const check = (c, msg) => { console.log((c ? 'OK: ' : 'FALLO: ') + msg); if (!c) ok = false; };
const PROJECTS = { school_garden: { done: true }, store: { done: true }, clock: { done: true }, fountain: { done: true }, bakery: { done: true }, cafe: { done: true }, hall: { done: true } };
const START = { seed: 4242, 'zones.east': true, ...Object.fromEntries(Object.entries(PROJECTS).map(([k, x]) => [`projects.${k}`, x])), 'inventory.carrot': 12, 'inventory.tomato': 6, 'inventory.pumpkin': 4, 'inventory.scraps': 3, 'inventory.slate': 6, 'inventory.larch': 0, 'inventory.crystal': 3, 'inventory.compost': 0, 'inventory.wood': 200, 'inventory.stone': 200,
  'premium.carrot': 6, 'premium.tomato': 5, 'premium.pumpkin': 4 };

function kit(page) {
  const get = (fn, a) => page.evaluate(fn, a), until = (fn, a, ms = 20000) => page.waitForFunction(fn, a, { timeout: ms }).then(() => true, () => false);
  const k = {
    get, until, page,
    couple: () => get(() => window.__nc.useGame.getState().couple),
    write: (ops) => get((ops) => { const { useGame, backend } = window.__nc; return backend.getBackend().write(useGame.getState().coupleId, ops); }, ops),
    patch: (data) => k.write([{ op: 'patch', data }]),
    shot: async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.png`, timeout: 90000 }); },
    go: (x, z) => get(([x, z]) => { const { me } = window.__nc.runtime; Object.assign(me, { x, z, path: [], moving: false, pending: null }); }, [x, z]),
    open: async (id) => { await get(async (id) => { const a = await import('/src/game/actions/index.js'); a.closeFogon(); await new Promise((r) => setTimeout(r, 60)); a.openService(id); }, id); await page.waitForSelector(`.fogon.${id} .serv-card`, { timeout: 30000 }); },
    act: (n) => page.click(`[data-act="${n}"]`, { timeout: 15000 }),
    start: async () => { await k.act('gesto'); await k.ready(); },
    ready: () => page.waitForFunction(() => window.__fogon?.phase === 'play' && document.querySelector('.fogon .serv-grip')),
    /** Hace el gesto con el dedo, el ratón o las teclas dentro de la página, a pasos de 20 ms. `how`: good | fast | off | early | keys */
    play: (how) => get(async (how) => {
      const g = window.__fogon, { useFogon } = await import('/src/store/fogonStore.js'), F = await import('/src/game/fogones.js'), box = document.querySelector('.fogon-draw'), pj = (q) => F.project(useFogon.getState().frame, q);
      const send = (type, [x, y]) => box.parentElement.dispatchEvent(new PointerEvent(type, { pointerId: 7, button: 0, clientX: x, clientY: y, bubbles: true, cancelable: true }));
      const key = (code) => box.parentElement.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true })), rest = () => new Promise((r) => setTimeout(r, 0)), frames = async (n) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r)); };
      const lanes = g.lanes?.slice() || [];
      for (const l of lanes) {
        if (g.phase === 'end') break; await frames(2);
        if (how === 'keys') { for (let i = 0; i < 6; i++) { g.step(120); key('ArrowRight'); } continue; }
        const dz = how === 'off' ? 0.2 : 0, n = how === 'fast' ? 3 : 24, ms = how === 'fast' ? 8 : 34, at = (q, d) => pj([l.x0 + (l.x1 - l.x0) * q, 0.18, l.z + d]);
        send('pointerdown', at(0, 0)); for (let i = 1; i <= n; i++) { g.step(ms); send('pointermove', at((i / n) * 1.02, dz)); if (i % 8 === 0) await rest(); } send('pointerup', at(1, dz));
      }
      if (g.kind === 'mill') for (let t = 0; t < 3 && g.phase !== 'end'; t++) {
        await frames(2); if (how === 'keys') { for (let i = 0; i < 40 && Math.abs(g.gap()) > 0.15; i++) key(g.gap() > 0 ? 'ArrowRight' : 'ArrowLeft'); key('Enter'); break; }
        const a = g.angle(), d = how === 'off' ? 0.5 : g.gap(), at = (q) => pj([Math.sin(a + d * q) * 0.67, 0.88, Math.cos(a + d * q) * 0.67]);
        send('pointerdown', at(0)); for (let i = 1; i <= 16; i++) send('pointermove', at(i / 16)); send('pointerup', at(1)); if (how === 'off' && g.aligned()) break;
      }
      if (g.kind === 'tower') for (let t = 0; t < 3 && g.phase !== 'end'; t++) {
        for (let i = 0; i < 60 && g.v > 0; i++) g.step(20); await frames(2);
        if (how === 'keys') { for (let i = 0; i < 5; i++) { g.step(60); key('ArrowDown'); } key('Enter'); continue; }
        const [x, y] = pj([0.16, 0.75, 0.08]), D = Math.max(90, useFogon.getState().frame.u * 0.3) * (how === 'early' ? 0.6 : 1.05);
        send('pointerdown', [x, y]); for (let i = 1; i <= 10; i++) { g.step(how === 'fast' ? 5 : 40); send('pointermove', [x, y + (D * i) / 10]); } send('pointerup', [x, y + D]);
      }
      await frames(3); return { phase: g.phase, good: g.good, why: g.why };
    }, how),
    won: () => page.waitForSelector('.serv-card.end .fogon-done', { timeout: 30000 }).then(() => page.locator('.serv-card.end').innerText()),
  };
  return k;
}
async function solo(size = { width: 760, height: 620 }) {
  const ctx = await newContext(browser, { viewport: SHOTS && size.width === 760 ? { width: 1180, height: 820 } : size, hasTouch: true }), page = await ctx.newPage(), errors = watchErrors(page);
  await startGame(page, v.url); const k = kit(page); await k.patch(START);
  await k.write(['h1:chicken', 'h2:sheep', 'h3:cow', 'h4:rabbit'].map((q) => { const [id, type] = q.split(':'); return { op: 'set', col: 'animals', id, data: { type, name: id, bornAt: Date.now() - 9e7, bond: 2, home: { x: 30, z: 26 } } }; }));
  await k.get(() => window.__nc.useGame.getState().set({ tutorialSkip: true, panel: null })); await k.go(69, 23.6); await page.waitForSelector('[data-service="school"]', { timeout: 90000 }); await page.waitForTimeout(1500);
  return { ...k, ctx, errors, uid: await k.get(() => window.__nc.useGame.getState().user.uid) };
}
const WEEK = { 'services.school': null, 'services.mill': null, 'services.tower': null };

try {
  // ---------- 1 · Escuela ----------
  if (ONLY.includes('1')) {
    const k = await solo(), { page } = k; await k.shot('1-pueblo');
    await page.locator('[data-service="school"]').dispatchEvent('click'); check(await page.waitForSelector('.fogon.school .serv-card', { timeout: 30000 }).then(() => true, () => false), 'escuela: al tocar el cartel, el personaje va y se ve de cerca');
    await page.waitForTimeout(SHOTS ? 3500 : 300); await k.shot('1-tarjeta'); const card = await page.locator('.serv-card').innerText();
    check(/6 🌿 compost/.test(card) && /una vez por semana/.test(card) && /3 de 3/.test(card) && !(await page.locator('.toolbar').isVisible()), 'la tarjeta dice qué pide, qué da y cada cuánto');
    const before = (await k.couple()).inventory;
    await k.start(); let r = await k.play('fast'); check(!r.good && r.why === 'fast' && (await page.locator('.fogon-say').innerText()).includes('deprisa') && (await k.couple()).inventory.carrot === before.carrot, 'muy deprisa: consejo claro y nada gastado'); await k.shot('1-repetir');
    await page.click('.fogon-again'); await k.ready(); r = await k.play('off'); check(!r.good && r.why === 'off', 'torcido: también se puede repetir');
    await page.click('.fogon-again'); await k.ready(); r = await k.play('good'); check(r.good, 'repetido, sale'); if (SHOTS) { await page.waitForTimeout(350); await k.shot('1-gesto'); }
    const end = await k.won(); await page.waitForTimeout(SHOTS ? 1200 : 0); await k.shot('1-final'); let c = await k.couple();
    check(c.inventory.compost === 7 && c.inventory.carrot === before.carrot - 1 && c.premium.carrot === 5 && c.premium.pumpkin === 3 && c.knack[k.uid].school === 1 && /\+7/.test(end), 'gesto bueno: 7 de compost por tres ⭐, y uno apuntado de memoria');
    await page.click('.serv-card.end .fogon-main'); check(await page.waitForSelector('.fogon', { state: 'detached', timeout: 5000 }).then(() => true, () => false) && await page.locator('[data-service="school"]').count() === 0, 'al acabar se vuelve al pueblo y el cartel desaparece');
    await page.waitForTimeout(SHOTS ? 2500 : 0); await k.shot('1-sembrado'); await k.patch({ 'services.school.day': '2020-01-01' }); if (SHOTS) { await page.waitForTimeout(1500); await k.shot('1-crecido'); }
    await k.open('school'); check(/Vuelve en \d/.test(await page.locator('.serv-card').innerText()) && await page.locator('[data-act]').count() === 0, 'ya hecho: dice qué crece y cuándo vuelve');
    await k.patch({ 'services.school': null, 'inventory.compost': 0 }); await k.open('school'); await k.act('sin'); await k.won(); c = await k.couple(); check(c.inventory.compost === 6 && c.knack[k.uid].school === 1, 'sin gesto: los 6 enteros');
    await k.patch({ 'services.school': null, 'inventory.compost': 0 }); await k.open('school'); await k.start(); r = await k.play('keys'); await k.won(); c = await k.couple(); check(r.good && c.inventory.compost === 7 && c.knack[k.uid].school === 2, 'con el teclado también sale');
    await k.patch({ 'services.school': null, 'inventory.compost': 0, [`knack.${k.uid}.school`]: 3 }); await k.open('school'); await k.act('memoria'); await k.won(); c = await k.couple(); check(c.inventory.compost === 7 && c.knack[k.uid].school === 3, 'de memoria, un toque da lo mismo');
    await k.patch({ 'services.school': null, 'premium.pumpkin': 0 }); await k.open('school'); await page.waitForTimeout(SHOTS ? 1200 : 0); await k.shot('1-falta'); const lack = await page.locator('.serv-lack').innerText();
    check(/hay 2/.test(lack) && await page.locator('[data-act="llevame"]').isVisible(), `si falta algo lo explica y ofrece ir (${lack.slice(0, 60)}…)`); await k.act('llevame'); check(await page.waitForSelector('.fogon', { state: 'detached', timeout: 5000 }).then(() => true, () => false), '«Llévame» sale y se pone en marcha');
    check(k.errors.length === 0, `sin errores (${k.errors.slice(0, 2)})`); await k.ctx.close();
  }

  // ---------- 2 · Molino ----------
  if (ONLY.includes('2')) {
    const k = await solo(), { page } = k; await k.go(69.5, 29.5); await page.waitForTimeout(SHOTS ? 4000 : 500); await k.shot('2-pueblo');
    await page.locator('[data-service="mill"]').dispatchEvent('click'); await page.waitForSelector('.fogon.mill .serv-card', { timeout: 30000 }); await page.waitForTimeout(SHOTS ? 3000 : 200); await k.shot('2-tarjeta');
    const sel = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.serv-step.on')].map((e) => [e.dataset.pay, +e.querySelector('i').textContent])));
    const s0 = await sel(); check(s0.scraps === 3 && s0.carrot === 1 && Object.keys(s0).length === 2, `por defecto, restos y luego cosecha corriente, sin ⭐ (${JSON.stringify(s0)})`);
    await page.click('[data-pay="carrot"] button:first-child'); check(await page.locator('[data-act="sin"]').isDisabled(), 'con una de menos no deja seguir'); await page.click('[data-pay="carrot*"] button:last-child'); check(await page.locator('[data-act="sin"]').isEnabled(), 'las ⭐, solo si se eligen'); await page.click('[data-pay="carrot*"] button:first-child'); await page.click('[data-pay="carrot"] button:last-child');
    await k.start(); let r = await k.play('off'); check(!r.good && (await k.couple()).inventory.scraps === 3 && /manga/.test(await page.locator('.fogon-say').innerText()), 'tres veces mal soltada: consejo y nada gastado'); await k.shot('2-repetir');
    await page.click('.fogon-again'); await k.ready(); r = await k.play('good'); if (SHOTS) { await page.waitForTimeout(400); await k.shot('2-gesto'); } await k.won(); await page.waitForTimeout(SHOTS ? 2500 : 0); await k.shot('2-final');
    const herd = () => k.get(() => Object.values(window.__nc.useGame.getState().animals).map((a) => [Date.now() - (a.fedAt || 0) < 60000, a.bond])); let c = await k.couple(), h = await herd();
    check(r.good && c.inventory.scraps === 0 && c.inventory.carrot === 11 && c.premium.carrot === 6 && h.length === 4 && h.every(([fed, b]) => fed && b === 3), 'al viento: comen los cuatro, +1 de cariño a cada uno, y se paga lo elegido'); await page.keyboard.press('Escape'); await page.waitForTimeout(SHOTS ? 3000 : 300); await k.shot('2-comiendo');
    await k.open('mill'); check(/Vuelve en/.test(await page.locator('.serv-card').innerText()), 'ya molido hoy: dice cuándo vuelve');
    await k.patch({ 'services.mill': null, 'inventory.scraps': 9 }); await k.open('mill'); await k.act('sin'); await k.won(); h = await herd(); check((await k.couple()).inventory.scraps === 5 && h.every(([, b]) => b === 3), 'sin gesto: comen todos igual');
    await k.patch({ 'services.mill': null }); await k.open('mill'); await k.start(); r = await k.play('keys'); await k.won(); check(r.good && (await k.couple()).knack[k.uid].mill === 2, 'con el teclado también sale');
    await k.patch({ 'services.mill': null, 'inventory.scraps': 9, [`knack.${k.uid}.mill`]: 3 }); await k.open('mill'); await k.act('memoria'); await k.won(); check((await herd()).every(([, b]) => b === 5), 'de memoria, con su cariño');
    await k.patch({ 'services.mill': null }); await k.write(['h1', 'h2', 'h3', 'h4'].map((id) => ({ op: 'del', col: 'animals', id }))); const n = (await k.couple()).inventory.scraps; await k.open('mill'); await k.shot('2-sin-animales');
    check(/aún no hay animales/.test(await page.locator('.serv-lack').innerText()) && await page.locator('[data-act="sin"]').count() === 0 && (await k.couple()).inventory.scraps === n, 'sin animales lo explica y no cobra');
    // una partida antigua con algo construido justo donde se para: se abre igual
    await page.keyboard.press('Escape'); await k.write([{ op: 'set', col: 'buildings', id: 'viejo', data: { type: 'barn', x: 68, z: 27, w: 3, d: 2, level: 1 } }]); await k.go(66, 24); await page.waitForTimeout(600); await k.get(async () => (await import('/src/game/actions/index.js')).openService('mill', { walk: true }));
    check(await page.waitForSelector('.fogon.mill .serv-card', { timeout: 15000 }).then(() => true, () => false), 'con un edificio antiguo delante se puede seguir usando');
    check(k.errors.length === 0, `sin errores (${k.errors.slice(0, 2)})`); await k.ctx.close();
  }

  // ---------- 3 · Torre y tiempos de fabricación ----------
  if (ONLY.includes('3')) {
    const k = await solo(), { page } = k; await k.go(64.3, 19.5); await page.waitForTimeout(SHOTS ? 4000 : 500); await k.shot('3-pueblo');
    await k.open('tower'); await page.waitForTimeout(SHOTS ? 3000 : 100); await k.shot('3-tarjeta'); check(await page.locator('[data-pay="larch"]').isDisabled() && await page.locator('[data-pay="slate"].on').count() === 1 && await page.locator('[data-pay="crystal"]').isEnabled(), 'alerce, pizarra o cristales: se ofrece lo que hay');
    await k.start(); let r = await k.play('fast'); check(!r.good && r.why === 'fast', 'a tirones salta el trinquete'); await k.shot('3-repetir'); await page.click('.fogon-again'); await k.ready(); r = await k.play('early'); check(!r.good && r.why === 'early' && (await k.couple()).inventory.slate === 6, 'soltar antes del clic resbala; nada gastado');
    await page.click('.fogon-again'); await k.ready(); r = await k.play('good'); if (SHOTS) { await page.waitForTimeout(300); await k.shot('3-gesto'); } await k.won(); await page.waitForTimeout(SHOTS ? 1200 : 0); await k.shot('3-final');
    let c = await k.couple(); check(r.good && c.inventory.slate === 4 && c.services.tower.left === 5 && c.services.tower.first === true, 'tres tirones: dos pizarras y cinco fabricaciones'); await page.keyboard.press('Escape');
    // lo que dice la mesa es lo que tarda
    const rid = await k.get(async () => { const C = await import('/src/game/constants.js'); return Object.keys(C.SIMPLE_RECIPES).find((q) => { const x = C.SIMPLE_RECIPES[q]; return x.dur >= 30 && !x.work && Object.keys(x.in).every((m) => ['wood', 'stone'].includes(m)) && !x.out.unlock; }); });
    const full = await k.get(async (id) => (await import('/src/game/constants.js')).ALL_RECIPES[id].dur, rid), got = [], said = [];
    for (let i = 0; i < 6; i++) {
      await k.write(Object.keys(await k.get(() => window.__nc.useGame.getState().crafts)).map((id) => ({ op: 'del', col: 'crafts', id })));
      await k.get(async (rid) => { const a = await import('/src/game/actions/index.js'), { mesaFront } = await import('/src/game/mesaSite.js'), f = mesaFront(window.__nc.useGame.getState().couple.mesa); Object.assign(window.__nc.runtime.me, { x: f.x, z: f.z, path: [] }); a.openMesa({ recipe: rid }); }, rid); await page.waitForSelector('.mesa-fab.go small', { timeout: 20000 }); said.push(await page.locator('.mesa-fab small').innerText());
      await page.waitForTimeout(600); await page.click('.mesa-fab.go'); await k.until(() => Object.values(window.__nc.useGame.getState().crafts).length === 1); const j = await k.get(() => { const q = Object.values(window.__nc.useGame.getState().crafts)[0]; return [q.dur, Math.round((q.end - q.start) / 1000)]; }); got.push(j[0]); if (j[0] !== j[1]) got.push('mal');
      if (i === 2) { await k.get(async () => (await import('/src/game/actions/index.js')).closeMesa()); await page.waitForTimeout(SHOTS ? 2500 : 0); await k.shot('3-pesas-a-medias'); }
    }
    const want = [Math.max(5, Math.round(full / 3)), ...Array(4).fill(Math.max(5, Math.round(full / 2))), full], text = await k.get(async (l) => { const T = await import('/src/game/time.js'); return l.map((s) => `⏱️ ${T.fmtDuration(s * 1000)}`); }, want);
    check(JSON.stringify(got) === JSON.stringify(want), `tiempos reales de ${rid}: ${got.join(', ')} s (sin torre, ${full})`); check(JSON.stringify(said) === JSON.stringify(text), `y son los que enseña la mesa: ${said.join(' ')}`);
    check((await k.couple()).services.tower.left === 0, 'la sexta ya es de las normales'); await k.get(async () => (await import('/src/game/actions/index.js')).closeMesa());
    // sin conexión también se fabrica, y se gasta una
    await k.patch({ 'services.tower.left': 2, 'services.tower.first': false }); await k.write(Object.keys(await k.get(() => window.__nc.useGame.getState().crafts)).map((id) => ({ op: 'del', col: 'crafts', id })));
    const off = await k.get(async (rid) => { const a = await import('/src/game/actions/index.js'); Object.defineProperty(navigator, 'onLine', { value: false, configurable: true }); a.startCraft(rid); delete navigator.onLine; await new Promise((r) => setTimeout(r, 600)); return Object.values(window.__nc.useGame.getState().crafts).map((j) => j.dur); }, rid);
    check(off.length === 1 && off[0] === Math.round(full / 2) && (await k.couple()).services.tower.left === 1, `sin conexión: mitad de tiempo (${off}) y se resta una`); await k.patch({ 'services.tower.left': 0 });
    await k.open('tower'); check(/han llegado abajo/.test(await page.locator('.serv-card').innerText()), 'gastadas: lo dice, y vuelve el lunes');
    await k.patch({ 'services.tower': null }); await k.open('tower'); await page.click('[data-pay="crystal"]'); await k.act('sin'); await k.won(); c = await k.couple(); check(c.inventory.crystal === 0 && c.services.tower.left === 5 && !c.services.tower.first, 'sin gesto y con cristales: las cinco a la mitad');
    await k.patch({ 'services.tower': null }); await k.open('tower'); await k.start(); r = await k.play('keys'); await k.won(); check(r.good, 'con el teclado también sale');
    await k.patch({ 'services.tower': null, [`knack.${k.uid}.tower`]: 3 }); await k.open('tower'); await k.act('memoria'); await k.won(); check((await k.couple()).services.tower.first === true, 'de memoria, también la primera a un tercio');
    await k.patch({ 'services.tower': null, 'inventory.slate': 1 }); await k.open('tower'); await k.shot('3-falta'); check(/1\/2/.test(await page.locator('.serv-lack').innerText()), 'si falta, dice cuánto hay de cada cosa');
    check(k.errors.length === 0, `sin errores (${k.errors.slice(0, 2)})`); await k.ctx.close();
  }

  // ---------- 4 · Dos personas ----------
  if (ONLY.includes('4')) {
    const P = await startPair(browser, v.url, { viewport: SHOTS ? { width: 900, height: 700 } : { width: 620, height: 520 } }), a = kit(P.A), b = kit(P.B); await a.patch({ ...START });
    const [ua, ub] = [await a.get(() => window.__nc.useGame.getState().user.uid), await b.get(() => window.__nc.useGame.getState().user.uid)];
    await a.go(69, 23.6); await b.go(70.5, 23.6); for (const q of [a, b]) await q.page.waitForSelector('[data-service="school"]', { timeout: 120000 });
    const invite = async (id) => { await P.A.bringToFront(); await a.open(id); await P.A.waitForSelector('[data-act="juntos"]', { timeout: 30000 }); await a.act('juntos'); await P.B.bringToFront(); await P.B.waitForSelector('.duobar.ask button.primary', { timeout: 20000 }); await P.B.click('.duobar.ask button.primary'); await b.ready(); await P.A.bringToFront(); await a.ready(); };
    await invite('school'); check(true, 'escuela: invitar y aceptar abre los bancales a las dos personas'); const n0 = (await a.couple()).inventory;
    await a.play('good'); check((await a.couple()).inventory.compost === 0, 'con solo una parte hecha todavía no se cobra'); await P.B.bringToFront(); await b.play('good'); if (SHOTS) await b.shot('4-escuela'); await P.A.bringToFront(); const ta = await a.won(); await P.B.bringToFront(); const tb = await b.won(); await b.shot('4-final'); let c = await a.couple();
    check(c.inventory.compost === 7 && c.inventory.carrot === n0.carrot - 1 && c.premium.pumpkin === 3, 'mismo premio y un solo cobro'); check(c.knack[ua].school === 1 && c.knack[ub].school === 1 && /Sembrado/.test(ta + tb), 'a las dos personas les cuenta para la memoria');
    const pic = await a.get(() => Object.values(window.__nc.useGame.getState().memories).filter((m) => m.cam).map((m) => m.image)); check(pic.length === 1 && pic[0].startsWith('data:image/jpeg') && /álbum/.test(ta), `el dibujo de Lola está en el álbum (${Math.round(pic[0]?.length / 1366)} KB)`);
    if (SHOTS) { const fs = await import('node:fs'); fs.writeFileSync(`${SHOTS}/4-dibujo-lola.jpg`, Buffer.from(pic[0].split(',')[1], 'base64')); }
    for (const q of [a, b]) { await q.page.bringToFront(); await q.page.keyboard.press('Escape'); } await P.A.waitForTimeout(500);
    // torre: una tira, la otra encaja… y se va a mitad
    await invite('tower'); await a.get(() => { const g = window.__fogon; g.press(); for (let i = 1; i <= 10; i++) { g.step(40); g.move(i / 10); } }); check(await a.get(() => window.__fogon.waits() && window.__fogon.n === 0), 'torre: tras el clic, falta el trinquete');
    await P.B.bringToFront(); check(await b.until(() => window.__fogon.set === true), 'la otra persona oye el clic'); await b.shot('4-torre'); await P.B.click('.serv-grip .fogon-main'); await P.A.bringToFront(); check(await a.until(() => window.__fogon.n === 1), 'al encajarlo, cuenta el tirón');
    await P.B.bringToFront(); await P.B.keyboard.press('Escape'); await P.A.bringToFront(); check(await a.until(() => window.__fogon.role === null), 'si la otra persona sale, se sigue con Íñigo'); await a.shot('4-se-va');
    await a.play('good'); await a.won(); c = await a.couple(); check(c.services.tower.left === 5 && c.services.tower.first && c.inventory.slate === 4, 'se termina a solas, con el mismo premio y un solo cobro'); await P.A.keyboard.press('Escape');
    // invitar y empezar a solas: la invitación se retira
    await a.patch({ 'services.school': null }); await P.A.bringToFront(); await a.open('school'); await a.act('juntos'); await P.B.bringToFront(); await P.B.waitForSelector('.duobar.ask button.primary', { timeout: 20000 }); await P.A.bringToFront(); await P.A.locator('[data-act="gesto"],[data-act="memoria"]').first().waitFor(); await a.act('gesto'); await a.ready();
    await P.B.bringToFront(); check(await b.until(() => !window.__nc.useGame.getState().playAsk), 'empezar a solas retira la invitación'); await P.A.bringToFront(); await P.A.keyboard.press('Escape');
    // a la vez, sin acuerdo: paga una
    await a.patch({ 'services.school': null, 'inventory.compost': 0 }); const both = await Promise.all([a, b].map((q) => q.get(async () => (await import('/src/game/actions/index.js')).useService('school', { pay: ['carrot', 'tomato', 'pumpkin'] })))); c = await a.couple();
    check(both.filter((x) => x === true).length === 1 && both.includes('done') && c.inventory.compost === 6 && c.premium.pumpkin === 2, `dos a la vez: cobra una y la otra lo sabe (${both})`);
    const errs = [...P.errA, ...P.errB]; check(errs.length === 0, `sin errores (${errs.slice(0, 2)})`); await P.ctx.close();
  }

  // ---------- 5 · Pantallas, Hoy y 💡 ----------
  if (ONLY.includes('5')) {
    const k = await solo({ width: 390, height: 844 }), { page } = k;
    await k.get(() => window.__nc.useGame.getState().set({ panel: 'today' })); check(await page.waitForSelector('text=Molienda', { timeout: 10000 }).then(() => true, () => false), '☀️ Hoy lo nombra'); await k.get(() => window.__nc.useGame.getState().set({ panel: null }));
    check(await k.get(() => window.__nc.hints?.list().some((h) => h.id === 'service.school')), '💡 ofrece lo que se puede hacer hoy');
    for (const [tag, w, h] of [['movil', 390, 844], ['tumbado', 844, 390], ['ipad', 1024, 768]]) {
      await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(600); await k.patch(WEEK); const bad = [];
      for (const id of ['school', 'mill', 'tower']) {
        await k.open(id); await page.waitForTimeout(SHOTS ? 3000 : 250); await k.shot(`5-${tag}-${id}-1`);
        const fits = (sel) => page.evaluate(([sel, w, h]) => [...document.querySelectorAll(sel)].filter((e) => e.offsetParent !== null && !e.closest('.fogon-list')).every((e) => { const r = e.getBoundingClientRect(); return r.left >= -1 && r.right <= w + 1 && r.top >= -1 && r.bottom <= h + 1 && r.height >= 40; }), [sel, w, h]);
        if (!(await fits('.fogon button'))) bad.push(`${id} tarjeta`); await k.start(); await page.waitForTimeout(SHOTS ? 2500 : 150);
        if (!(await fits('.fogon button'))) bad.push(`${id} gesto`);
        const free = await page.evaluate(async (id) => { const { useFogon } = await import('/src/store/fogonStore.js'), { project } = await import('/src/game/fogones.js'), f = useFogon.getState().frame, pts = { school: [[-0.42, 0.2, -0.5], [0.42, 0.2, 0.5]], mill: [[0, 0.88, 0.67], [0.67, 0.88, 0], [-0.67, 0.88, 0]], tower: [[0.16, 0.75, 0.1]] }[id]; return pts.every((q) => { const [x, y] = project(f, q), e = document.elementFromPoint(x, y); return e && !e.closest('button, .fogon-pill'); }); }, id); if (!free) bad.push(`${id} tapado`);
        await k.shot(`5-${tag}-${id}-2`); const r = await k.play('good'); if (!r.good) bad.push(`${id} gesto fallido`); await k.won(); await page.waitForTimeout(SHOTS ? 1200 : 0); await k.shot(`5-${tag}-${id}-3`); if (!(await fits('.fogon button'))) bad.push(`${id} final`); await page.keyboard.press('Escape');
      }
      await k.patch({ 'inventory.slate': 9, 'inventory.carrot': 12 }); check(!bad.length, `${tag} ${w}×${h}: todo cabe y el gesto sale con el dedo (${bad.join(', ') || 'bien'})`);
    }
    check(k.errors.length === 0, `sin errores (${k.errors.slice(0, 2)})`); await k.ctx.close();
  }
} catch (e) { console.error(e); ok = false; } finally { await browser.close(); await v.close(); }
console.log(ok ? 'TODO BIEN' : 'HAY FALLOS'); process.exit(ok ? 0 : 1);
