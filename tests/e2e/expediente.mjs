// e2e: el expediente de estación. Los encargos se cumplen con las acciones del juego y se sellan en el panel.
// Uso: npm run expediente. Con SHOTS=carpeta guarda capturas; con ONLY=1..6 juega solo esas partes.
import { startVite, launch, newContext, watchErrors, startGame, startPair } from './harness.mjs';

const SHOTS = process.env.SHOTS || '', ONLY = (process.env.ONLY || '').split(',').filter(Boolean), v = await startVite(), browser = await launch();
let ok = true;
const check = (c, msg) => { console.log((c ? 'OK: ' : 'FALLO: ') + msg); if (!c) ok = false; };
const part = (n) => !ONLY.length || ONLY.includes(String(n));
const KEYS = ['calidad', 'cocina', 'tierra', 'pesca', 'paseo', 'otra'], sealed = (n = 6) => Object.fromEntries(KEYS.slice(0, n).map((k) => [k, 1]));
const OPEN = { 'story.claimed': { c1: 1, c2: 1, c3: 1, c4: 1, c5: 1 }, zones: { east: true, south: true, southeast: true, coast: true } };
const closed = (at = Date.now()) => ({ ok: sealed(), s4: 1, s6: at, veces: 1, bola: 1 });

/** Ayudas para una página ya en el juego. */
function helpers(page) {
  const get = (fn, a) => page.evaluate(fn, a), until = (fn, a, ms = 20000) => page.waitForFunction(fn, a, { timeout: ms }).then(() => true, () => false);
  return {
    page, get, until,
    set: (o) => get((o) => window.__nc.useGame.getState().set(o), o), couple: () => get(() => window.__nc.useGame.getState().couple),
    write: (ops) => get((ops) => { const { useGame, backend } = window.__nc; return backend.getBackend().write(useGame.getState().coupleId, ops); }, ops),
    patch: (data) => get((data) => { const { useGame, backend } = window.__nc; return backend.getBackend().write(useGame.getState().coupleId, [{ op: 'patch', data }]); }, data),
    season: async (k) => { await get(async (k) => { const { DEBUG } = await import('/src/game/time.js'); DEBUG.season = k; }, k); await until((k) => window.__nc.useGame.getState().env.season === k, k); },
    go: (x, z) => get(([x, z]) => Object.assign(window.__nc.runtime.me, { x, z, path: [], pending: null }), [x, z]),
    num: (k, key) => get(([k, key]) => { const q = window.__nc.useGame.getState().couple.expediente?.[k]?.n?.[key]; return q && typeof q === 'object' ? Object.keys(q).length : q || 0; }, [k, key]),
    counts: (k, key, n) => until(([k, key, n]) => { const q = window.__nc.useGame.getState().couple.expediente?.[k]?.n?.[key]; return (q && typeof q === 'object' ? Object.keys(q).length : q || 0) >= n; }, [k, key, n], 8000),
    seen: (sel, ms = 15000) => page.waitForSelector(sel, { timeout: ms }).then(() => true, () => false), text: (sel) => page.locator(sel).first().innerText().catch(() => ''),
    shot: async (n, wait = 700) => { if (SHOTS) { await page.waitForTimeout(wait); await page.screenshot({ path: `${SHOTS}/${n}.png`, timeout: 90000 }); } },
  };
}
async function game(opts = {}) {
  const ctx = await newContext(browser, { viewport: { width: 1024, height: 768 }, ...opts }), page = await ctx.newPage(), errors = watchErrors(page);
  await startGame(page, v.url, { name: 'Ana', ...(opts.scenes ? { beforeAvatar: async () => { await page.click('.ss-skip').catch(() => {}); for (let i = 0; i < 3; i++) { await page.waitForTimeout(700); if (await page.locator('.ss-skip').count()) await page.click('.ss-skip').catch(() => {}); } } } : {}) });
  const g = { ctx, errors, ...helpers(page) }; await g.set({ tutorialSkip: true, panel: null }); return g;
}
/** Cuatro parcelas cultivables juntas y quien juega, al lado. */
const plots = (g) => g.get(() => { const s = window.__nc.useGame.getState(), P = window.__nc.logic.isPlantable, out = [], ok = (x, z) => P(s.world, s.buildings, x, z, 'carrot', s.soil); for (let z = 8; z < 46 && !out.length; z++) for (let x = 8; x < 46 && !out.length; x++) if ([0, 1, 2, 3].every((i) => ok(x + i, z))) for (let i = 0; i < 4; i++) out.push([x + i, z]); Object.assign(window.__nc.runtime.me, { x: out[1][0] + 0.9, z: out[1][1] + 0.5, path: [], pending: null }); return out; });
const plot = ([x, z], data) => ({ op: 'set', col: 'crops', id: `${x}_${z}`, data: { x, z, ...data } });
const ripe = { plantedAt: 1, wateredAt: 1, lastWaterAt: 1, rate: 1, waters: 3, harvested: false }, old = { harvested: true, harvestedAt: 1 };
const kitchen = { op: 'set', col: 'buildings', id: 'bk', data: { type: 'kitchen', x: 24, z: 26, w: 4, d: 3, builtAt: 1 } };
const stamp = async (g, key) => { await g.page.click(`.exp-sheet.full[data-key="${key}"]`); return g.seen(`.exp-sheet.done[data-key="${key}"] .exp-seal`); };

try {
  // 1. Primavera: los seis encargos con las acciones del juego, del huerto a la mesa
  if (part(1)) {
    const g = await game(), { page } = g; await g.season(0);
    await g.write([{ op: 'patch', data: { zones: OPEN.zones, 'inventory.lettuce': 4, 'inventory.tomato': 4, 'inventory.compost': 4 } }, kitchen]); await g.until(() => !!window.__nc.useGame.getState().buildings.bk);
    await g.set({ panel: 'expediente' }); check(await g.seen('.exp.closed') && /El color de todos los tiempos/.test(await g.text('.exp.closed')), 'antes del capítulo 5 el tablón está vacío y dice cuándo se abre'); await g.set({ panel: null });
    await g.patch(OPEN); await g.until(() => window.__nc.useGame.getState().couple.story?.claimed?.c5); await page.waitForTimeout(1500);
    const P = await plots(g);
    await g.write(P.slice(0, 3).map((p) => plot(p, { type: 'strawberry', ...ripe }))); await g.until((k) => window.__nc.useGame.getState().crops[k]?.type === 'strawberry', P[2].join('_'));
    await g.get(() => { window.__rnd = Math.random; Math.random = () => 0.001; }); // que salga ⭐
    for (const p of P.slice(0, 3)) { await g.get((k) => window.__nc.actions.cropInteract(k), p.join('_')); await g.until((k) => window.__nc.useGame.getState().crops[k]?.harvested, p.join('_')); }
    await g.get(() => { Math.random = window.__rnd; }); check(await g.counts(0, 'calidad', 3), 'cosechar fresas ⭐ cuenta');
    check(await g.until(() => /Encargo listo/.test(window.__nc.useGame.getState().toastMsg?.text || ''), null, 9000), 'y avisa de que hay un encargo listo');
    for (const p of P.slice(0, 3)) { await g.get((p) => window.__nc.actions.spreadCompost(...p), p); await page.waitForTimeout(500); } check(await g.counts(0, 'tierra', 3), 'compost en tres parcelas distintas');
    await g.get(() => window.__nc.actions.cook('salad', 1, 'good')); check(await g.counts(0, 'cocina', 1), 'cocinar con buen pulso cuenta');
    await g.get(async () => { const r = Math.random; for (let i = 0; i < 60 && (window.__nc.useGame.getState().couple.fishLog?.trout || 0) < 2; i++) { const q = 0.1 + (i % 30) * 0.03; Math.random = () => q; const f = window.__nc.actions.catchFish({ x: 30, z: 30 }); Math.random = r; await f; } }); check(await g.counts(0, 'pesca', 2), 'dos truchas cuentan');
    const flowers = await g.get(async () => { const s = window.__nc.useGame.getState(), me = window.__nc.runtime.me; let n = 0; for (const f of s.world.nodes.filter((q) => q.type === 'flower').slice(0, 9)) { Object.assign(me, { x: f.x + 0.5, z: f.z + 0.5, path: [], pending: null }); window.__nc.actions.gatherNode(f); n++; await new Promise((r) => setTimeout(r, 60)); } return n; }); check(flowers > 4 && await g.counts(0, 'paseo', 8), 'ocho flores silvestres');
    await g.get(async () => { const s = window.__nc.useGame.getState(), me = window.__nc.runtime.me, { digSpots, dayUTC } = window.__nc.logic; for (const d of digSpots(s.world, s.couple.seed, dayUTC(Date.now())).slice(0, 3)) { Object.assign(me, { x: d.x, z: d.z, path: [], pending: null }); window.__nc.actions.digAt(d); await new Promise((r) => setTimeout(r, 400)); } }); check(await g.counts(0, 'otra', 3), 'tres destellos excavados');
    // en ☀️ Hoy, y andando hasta la mesa
    await g.set({ panel: 'today' }); check(/Encargos listos para estampar: 6/.test(await g.text('.t-card:has-text("Expediente de estación")')), '☀️ Hoy dice cuántos hay por estampar'); await g.shot('1-hoy');
    await g.set({ panel: null }); await g.go(58.5, 21); await page.waitForTimeout(3500); await g.shot('1-plaza'); await g.get(() => window.__nc.actions.openExpediente()); check(await g.seen('.exp-sheets', 20000), 'andando hasta la mesa se abre el expediente');
    await g.shot('1-listo'); const coins = (await g.couple()).coins;
    for (const k of KEYS.slice(0, 4)) check(await stamp(g, k), `sellado: ${k}`); await g.shot('1-cuatro', 900);
    await page.click('.exp-prize[data-prize="s4"] button'); await g.seen('.exp-prize.got[data-prize="s4"]'); let c = await g.couple(); check(c.coins === coins + 80 && c.inventory.d_globe0 === 1, 'cuatro sellos: la bola y 80 🪙');
    for (const k of KEYS.slice(4)) await stamp(g, k); await page.click('.exp-prize[data-prize="s6"] button'); await g.seen('.exp-prize.got[data-prize="s6"]'); c = await g.couple(); check(c.coins === coins + 200 && c.expediente[0].veces === 1, 'seis sellos: 120 🪙 más');
    check(/215/.test(await g.text('.exp-read')), 'y la carta 215 se puede leer desde la mesa'); await g.shot('1-seis');
    await g.set({ panel: null }); await g.shot('1-pendon', 1500); check(!g.errors.length, `sin errores (${g.errors.slice(0, 2)})`); await g.ctx.close();
  }

  // 2. Lo que solo piden las otras estaciones
  if (part(2)) {
    const g = await game(); await g.patch({ ...OPEN, 'seeds.tomato': 9, 'inventory.flower': 5, compost: { n: 6, at: 1, turns: 0 } }); await g.season(1); const P = await plots(g);
    await g.write(P.map((p) => plot(p, { type: 'carrot', ...old }))); await g.until((k) => window.__nc.useGame.getState().crops[k]?.type === 'carrot', P[3].join('_'));
    for (const p of [P[0], P[1], P[2]]) { await g.get((p) => window.__nc.actions.plantAt(...p, 'tomato'), p); await g.page.waitForTimeout(300); } check(await g.counts(1, 'tierra', 3), 'verano: cambiar de cultivo en tres parcelas');
    const mush = await g.get(async () => { const { scatterMushrooms } = await import('/src/scene/scatter.js'), s = window.__nc.useGame.getState(), me = window.__nc.runtime.me; const l = scatterMushrooms(s.world).slice(0, 6); for (const f of l) { Object.assign(me, { x: f.x + 0.5, z: f.z + 0.5, path: [], pending: null }); window.__nc.actions.gatherNode(f); await new Promise((r) => setTimeout(r, 60)); } return l.length; });
    check(mush >= 4 && await g.counts(1, 'paseo', 4), 'setas del bosque');
    await g.get(async () => { const r = Math.random; for (let i = 0; i < 90 && !(window.__nc.useGame.getState().couple.fishLog?.catfish > 0); i++) { const q = 0.1 + (i % 45) * 0.02; Math.random = () => q; const f = window.__nc.actions.catchFish({ x: 30, z: 30 }); Math.random = r; await f; } }); check(await g.counts(1, 'otra', 1), 'un siluro');
    await g.season(2); await g.get(() => window.__nc.actions.collectCompost()); check(await g.counts(2, 'otra', 1), 'otoño: compost hecho con seis restos');
    await g.season(3); for (const id of ['marta', 'marta', 'pablo', 'luna']) { await g.get((id) => window.__nc.actions.giftNeighbor(id, 'flower'), id); await g.page.waitForTimeout(150); } check(await g.num(3, 'otra') === 3, 'invierno: regalos a tres vecinos, sin contar dos veces a Marta');
    check(!g.errors.length, `sin errores (${g.errors.slice(0, 2)})`); await g.ctx.close();
  }

  // 3. Dos personas a la vez: un sello, un premio
  if (part(3)) {
    const { ctx, A, B, errA, errB } = await startPair(browser, v.url), a = helpers(A), b = helpers(B);
    await a.patch({ ...OPEN, expediente: { 0: { ok: sealed(3), n: { pesca: 2 } } } }); for (const q of [a, b]) { await q.season(0); await q.until(() => window.__nc.useGame.getState().couple.expediente?.[0]); } const coins = (await a.couple()).coins;
    await Promise.all([a, b].map((q) => q.get(() => window.__nc.actions.stampSheet(0, 'pesca')))); for (const q of [a, b]) await q.until(() => window.__nc.useGame.getState().couple.expediente[0].ok.pesca);
    const r = await Promise.all([a, b].map((q) => q.get(() => window.__nc.actions.takePrize(0, 's4')))); await A.waitForTimeout(600); const c = await a.couple();
    check(r.filter(Boolean).length === 1 && c.coins === coins + 80 && c.inventory.d_globe0 === 1, 'los dos pulsan a la vez: se cobra una sola vez'); check((await b.couple()).inventory.d_globe0 === 1, 'y la otra persona la ve en la mochila');
    // las cartas: que una persona la lea no se la quita a la otra
    await a.patch({ 'expediente.0': closed() }); for (const q of [a, b]) { await q.set({ panel: null }); await q.get(async () => { const s = window.__nc.useGame.getState(), { addSeen, SCENES } = await import('/src/game/story/director.js'); addSeen(s.coupleId, s.user.uid, Object.keys(SCENES).filter((k) => !k.startsWith('exp.carta'))); }); }
    await a.get(() => localStorage.setItem('nc_noscenes', '0')); // las dos páginas comparten localStorage: se activa cuando ambas tienen lo anterior por visto
    const read = async (q) => { await q.page.bringToFront(); if (!await q.seen('.story-scene', 20000)) return false; for (let i = 0; i < 10 && !await q.page.locator('.exp-letter').count(); i++) { await q.page.click('.story-scene', { position: { x: 20, y: 200 } }); await q.page.waitForTimeout(350); } const y = /Guárdame sitio en la ventana/.test(await q.text('.exp-letter')); await q.shot(`3-carta-${q === a ? 'ana' : 'beto'}`); await q.page.click('.ss-skip'); return y; };
    check(await read(a), 'una persona lee la carta 215'); check(await read(b), 'y a la otra le sale también'); await A.waitForTimeout(1500); check(!(await A.locator('.story-scene').count()), 'leída una vez, no vuelve');
    check(!errA.length && !errB.length, `sin errores (${[...errA, ...errB].slice(0, 2)})`); await ctx.close();
  }

  // 4. Las cuatro cartas y el cierre, en orden; se releen en el Diario y en la mesa; y en inglés
  if (part(4)) {
    const g = await game(), { page } = g; await g.season(3); await g.patch({ ...OPEN, 'story.chapter': 6, expediente: { 0: closed(1), 1: closed(1), 2: closed(1), 3: closed(), cierre: 1 } }); await g.until(() => window.__nc.useGame.getState().couple.expediente?.cierre);
    await g.get(async () => { const s = window.__nc.useGame.getState(), { addSeen, SCENES } = await import('/src/game/story/director.js'); addSeen(s.coupleId, s.user.uid, Object.keys(SCENES).filter((k) => !k.startsWith('exp.'))); localStorage.setItem('nc_noscenes', '0'); });
    const titles = []; for (let i = 0; i < 6; i++) {
      if (i === 2) { // las cartas de otro año no salen todas seguidas: una por visita; las recién ganadas, sí
        await page.waitForTimeout(1500); check(!await page.locator('.story-scene').count(), 'de las atrasadas, una por visita'); const now = await g.get(() => Date.now());
        await g.patch(Object.fromEntries([0, 1, 2, 3].map((k) => [`expediente.${k}.s6`, now])));
      }
      if (!await g.seen('.ss-card h1', 15000)) break; const h = await g.text('.ss-card h1'); titles.push(h); if (i === 1 || i === 5) await g.shot(`4-titulo-${i}`); await page.click('.ss-skip'); await page.waitForFunction((h) => document.querySelector('.ss-card h1')?.innerText !== h, h);
    }
    check(titles.join('|') === 'Una mesa en la plaza|Carta 215, para Nuri|Carta 216, para Rosa|Carta 217, para Tomás|Carta 218, para Remedios|Las cuatro estaciones', `llegan en orden: ${titles.join(' · ')}`);
    await g.get(async () => { const { replayScene } = await import('/src/game/story/director.js'); replayScene('exp.cierre'); }); await g.seen('.story-scene'); let end = ''; for (let i = 0; i < 12 && await page.locator('.story-scene').count(); i++) { end += ' ' + await g.text('.ss-body'); if (i === 3) await g.shot('4-cierre'); await page.click('.story-scene', { position: { x: 20, y: 200 } }); await page.waitForTimeout(260); } check(/Constan vecinos/.test(end) && /Firmo como testigo/.test(end) && /de quien las cuenta a otra persona/.test(end), 'el cierre se lee entero');
    await page.waitForTimeout(1200); await g.set({ panel: 'story' }); check(await g.seen('.exp-mail') && await page.locator('.exp-mail').count() === 4, 'Diario: las cuatro cartas se pueden releer'); await page.locator('.exp-mail summary').last().click(); await page.locator('.exp-mail').last().scrollIntoViewIfNeeded(); await g.shot('4-diario');
    await g.set({ panel: 'expediente' }); await g.seen('.exp-read'); await g.shot('4-panel'); await page.click('.exp-read'); await g.seen('.story-scene'); await page.click('.story-scene', { position: { x: 20, y: 200 } }); await page.waitForTimeout(300); for (let i = 0; i < 3 && !await page.locator('.exp-letter').count(); i++) { await page.click('.story-scene', { position: { x: 20, y: 200 } }); await page.waitForTimeout(300); } check(/Reme:/.test(await g.text('.exp-letter')), 'y desde la mesa se abre la 218'); await g.shot('4-carta'); await page.click('.ss-skip');
    check(!g.errors.length, `sin errores (${g.errors.slice(0, 2)})`); await g.ctx.close();
  }

  // 5. Lo que se ve: bola colocada, pendón, vitrina, cambio de estación y otro año
  if (part(5)) {
    const g = await game(), { page } = g; await g.season(1); await g.patch({ ...OPEN, 'inventory.d_globe0': 1, 'inventory.d_globe1': 1, expediente: { 0: closed(1), 1: closed() } }); await g.until(() => window.__nc.useGame.getState().couple.expediente?.[1]?.s6);
    const parts = () => g.get(async () => { const { partsFor, seasonAt } = await import('/src/game/expediente.js'), s = window.__nc.useGame.getState(); return partsFor(s.couple, seasonAt(s.couple, s.now), s.now).solid; }), desk = () => g.get(() => { let n = 0; window.__r3f.scene.traverse((o) => { if (o.name === 'expediente') n++; }); return n; });
    await g.go(59, 21); await g.until(() => { let n = 0; window.__r3f.scene.traverse((o) => { if (o.name === 'expediente') n++; }); return n > 0; }); check(await desk() === 1 && (await parts()).includes('exp.pendon1') && !(await parts()).includes('exp.vitrina'), 'pendón de verano colgado, sin vitrina todavía'); await g.shot('5-verano', 3500);
    check(await g.get(async () => { const { blockedPoint } = await import('/src/game/movement.js'); return blockedPoint(56.5, 17.5) && !blockedPoint(57.5, 18.9); }), 'la mesa no se atraviesa y se llega a ella');
    await g.go(56.5, 17.5); await g.get(() => window.__nc.useGame.setState((s) => ({ buildings: { ...s.buildings } }))); check(await g.until(() => window.__nc.runtime.me.z > 18.5, null, 8000), 'quien estuviera justo ahí sale a la plaza'); 
    await g.season(2); check((await parts()).includes('exp.hoja2') && !(await parts()).includes('exp.hoja1') && !(await parts()).some((q) => q.startsWith('exp.sello')), 'al cambiar la estación, hojas nuevas sin sellar');
    await g.patch({ expediente: { 0: closed(1), 1: closed(1), 2: closed(1), 3: closed(), cierre: 1 } }); await g.season(3); await g.until(() => window.__nc.useGame.getState().couple.expediente?.cierre); check((await parts()).includes('exp.vitrina') && (await parts()).includes('exp.pendon3'), 'con las cuatro, vitrina y pendón de invierno'); await g.go(61, 21); await g.shot('5-vitrina', 3500);
    await g.set({ panel: 'decor' }); check(/Premio del expediente/.test(await g.text('.item:has-text("Bola de primavera")')), 'la bola sale en Decorar como premio'); await page.locator('.item:has-text("Bola de primavera")').scrollIntoViewIfNeeded(); await g.shot('5-decorar', 2500); await g.set({ panel: null });
    await g.season(0); const at = await g.get(() => { const s = window.__nc.useGame.getState(), V = window.__nc.logic.validateDecor; for (let z = 30; z < 40; z++) for (let x = 24; x < 36; x++) if (V(s.world, s, 'd_globe0', x + 0.5, z + 0.5, 0, null, Date.now()).ok && V(s.world, s, 'd_globe1', x + 1.5, z + 0.5, 0, null, Date.now()).ok) return [x, z]; return null; });
    await g.go(at[0] + 1, at[1] + 2); await g.get(([x, z]) => { window.__nc.actions.placeDecor('d_globe0', x + 0.5, z + 0.5, 0, 0); }, at); await page.waitForTimeout(600); await g.get(([x, z]) => { window.__nc.actions.placeDecor('d_globe1', x + 1.5, z + 0.5, 0, 0); window.__nc.useGame.getState().setTool('interact'); }, at); check(await g.until(() => Object.values(window.__nc.useGame.getState().decor).filter((d) => /^d_globe/.test(d.type)).length === 2) && !((await g.couple()).inventory.d_globe0 > 0), 'dos bolas colocadas en la casita'); await g.shot('5-bolas', 4500);
    // otro año: la hoja cerrada se estrena sola y conserva lo ganado
    await g.get(() => import('/src/game/time.js').then(({ DEBUG }) => { DEBUG.season = null; })); const Y = Date.now(); await g.patch({ startedAt: Y - 29 * 864e5, expediente: { 0: closed(Y - 27 * 864e5) } });
    check(await g.until(() => { const q = window.__nc.useGame.getState().couple.expediente?.[0]; return q && !q.ok && !q.s6 && q.veces === 1 && q.bola; }, null, 40000), 'al año siguiente, hoja en blanco con la bola guardada'); await g.set({ panel: 'expediente' }); check(await g.seen('.exp-days.again') && /peana dorada/.test(await g.text('.exp-prize[data-prize="s4"]')), 'y ofrece la peana dorada');
    check(!g.errors.length, `sin errores (${g.errors.slice(0, 2)})`); await g.ctx.close();
  }

  // 6. Móvil, tumbado, iPad e inglés
  if (part(6)) {
    const g = await game({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), { page } = g; await g.season(1); await g.patch({ ...OPEN, expediente: { 0: closed(1), 1: { ok: sealed(2), n: { calidad: 3, cocina: 1, tierra: { a: 1, b: 1, c: 1 }, pesca: 1, paseo: 4 } } } }); await g.until(() => window.__nc.useGame.getState().couple.expediente?.[1]); await g.set({ panel: 'expediente' }); await g.seen('.exp-sheets');
    const fits = () => g.get(() => { const m = document.querySelector('.modal').getBoundingClientRect(), b = document.querySelector('.modal-body'), small = [...document.querySelectorAll('.exp button')].filter((x) => x.getBoundingClientRect().height < 43).length, cut = [...document.querySelectorAll('.exp-sheet b, .exp-sheet .how, .exp-prize b, .exp-prize small, .exp-note')].filter((x) => x.scrollWidth > x.clientWidth + 1 || x.getBoundingClientRect().right > innerWidth).length, font = Math.min(...[...document.querySelectorAll('.exp b, .exp small, .exp p')].map((x) => parseFloat(getComputedStyle(x).fontSize))); return { ok: m.left >= 0 && m.right <= innerWidth && m.bottom <= innerHeight + 1 && b.scrollWidth <= b.clientWidth + 1 && !small && !cut && font >= 13, small, cut, font, w: [b.scrollWidth, b.clientWidth] }; });
    for (const [n, w, h] of [['movil', 390, 844], ['tumbado', 844, 390], ['ipad', 768, 1024], ['ipad-tumbado', 1024, 768]]) {
      await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(900); await g.get(() => { document.querySelector('.modal-body').scrollTop = 0; }); const r = await fits(); check(r.ok, `${n} ${w}×${h}: cabe, se lee y se toca (${JSON.stringify(r)})`); await g.shot(`6-${n}`);
      if (n === 'movil') { await g.get(() => { const b = document.querySelector('.modal-body'); b.scrollTop = b.scrollHeight; }); await g.shot('6-movil-abajo'); check(await stamp(g, 'tierra'), 'con el dedo se estampa'); }
    }
    await page.setViewportSize({ width: 844, height: 390 }); await g.set({ panel: null }); await g.get(async () => { const { replayScene } = await import('/src/game/story/director.js'); replayScene('exp.carta1'); }); for (let i = 0; i < 4 && !await page.locator('.exp-letter').count(); i++) { await page.waitForTimeout(350); await page.click('.story-scene', { position: { x: 12, y: 190 } }); } check(await g.get(() => { const r = document.querySelector('.exp-letter')?.getBoundingClientRect(); return !!r && r.top >= 0 && r.bottom <= innerHeight; }), 'la carta cabe con el móvil tumbado'); await g.shot('6-carta-tumbado');
    check(!g.errors.length, `sin errores (${g.errors.slice(0, 2)})`); await g.ctx.close();
    const ctx = await newContext(browser, { viewport: { width: 1024, height: 768 } }), p = await ctx.newPage(); await startGame(p, v.url, { name: 'Ana' }); const e = helpers(p); await e.season(3); await e.patch({ ...OPEN, 'story.chapter': 6, expediente: { 0: closed(1), 1: closed(1), 2: closed(1), 3: { ...closed(1), s4: null, s6: null, ok: {} }, cierre: 1 } }); await e.get(() => localStorage.setItem('nc_lang', 'en')); await p.reload({ waitUntil: 'domcontentloaded' });
    if (await p.waitForFunction(() => !!window.__nc?.runtime?.me && !!document.querySelector('canvas'), null, { timeout: 60000 }).then(() => true, () => false)) { await e.season(3); await e.set({ panel: 'expediente' }); await e.seen('.exp-sheets'); const x = await e.text('.exp'); check(/Snow recorded at 6:10/.test(x) && /Give a present to 3 neighbours/.test(x) && !/[¿¡]|Cosechar|Recoger|sellos/.test(x), 'en inglés, todo en inglés'); await e.shot('6-ingles');
      const play = async (id) => { await e.set({ panel: null }); await e.get(async (id) => { const { replayScene } = await import('/src/game/story/director.js'); replayScene(id); }, id); await e.seen('.story-scene'); let all = ''; for (let i = 0; i < 14 && await p.locator('.story-scene').count(); i++) { all += ' ' + await e.text('.ss-body'); await p.click('.story-scene', { position: { x: 20, y: 200 } }); await p.waitForTimeout(260); } return all; };
      const a = await play('exp.carta3'), b = await play('exp.cierre'); check(/Letter 218/.test(a) && /Is it snowing there too/.test(a) && /Here too/.test(a) && /I sign as a witness/.test(b) && !/[¿¡«]/.test(a + b), 'la carta 218 y el cierre, en inglés');
      await e.set({ panel: 'story' }); await p.locator('.exp-mail summary').first().click(); check(await p.locator('.exp-mail').count() === 4 && /Save me a spot at the window/.test(await e.text('.exp-mail')), 'y se releen en inglés en el Diario'); } else check(false, 'en inglés: no ha vuelto a entrar');
    await ctx.close();
  }
} catch (e) { console.log('FALLO:', e.message); ok = false; } finally { await browser.close(); await v.close(); }
process.exit(ok ? 0 : 1);
