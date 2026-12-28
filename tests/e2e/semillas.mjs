// Semillas y variedades, jugado: cruzar, poner nombre, plantar la variedad, su efecto, guardar semilla y el cuaderno. Uso: node tests/e2e/semillas.mjs (SHOTS=carpeta para capturas)
import { startVite, launch, newContext, watchErrors, startGame } from './harness.mjs';
const v = await startVite(), browser = await launch(), shots = process.env.SHOTS;
const [W, H] = shots ? [1100, 720] : [820, 600];
let ok = true;
const check = (c, msg) => { console.log((c ? 'OK: ' : 'FALLO: ') + msg); if (!c) ok = false; };
try {
  const ctx = await newContext(browser, { viewport: { width: W, height: H }, deviceScaleFactor: shots ? 2 : 1 });
  const page = await ctx.newPage(), errors = watchErrors(page), asked = [];
  page.on('request', (r) => { if (/semillas.*\.glb/.test(r.url()) && !/import/.test(r.url())) asked.push(r.url()); });
  await startGame(page, v.url, {});
  const ev = (f, a) => page.evaluate(f, a), couple = () => ev(() => window.__nc.useGame.getState().couple), crop = (id) => ev((id) => window.__nc.useGame.getState().crops[id], id);
  const until = (f, a) => page.waitForFunction(f, a, { timeout: 15000 }).then(() => true, () => false), toast = (re) => until((re) => new RegExp(re).test(window.__nc.useGame.getState().toastMsg?.text || ''), re);
  const act = (n, ...a) => ev(([n, a]) => window.__nc.actions[n](...a), [n, a]), shot = (n) => shots && page.screenshot({ path: `${shots}/${n}.png` });
  const Z = 27, X = 15, id = (i) => `${X + i}_${Z}`; // cinco parcelas seguidas del huerto
  const time = (hour, season = 1) => ev(async ([hour, season]) => { const { DEBUG } = await import('/src/game/time.js'); Object.assign(DEBUG, { hour, weather: 'clear', season }); }, [hour, season]);
  const stand = (i) => ev(([x, z]) => { const m = window.__nc.runtime.me; Object.assign(m, { x, z, path: [], pending: null }); }, [X + i + 0.5, Z + 1.2]);
  /** Deja una planta en la parcela `i` con el `f` de su crecimiento (1 = madura) y sin plagas. */
  const grow = (list) => ev(async ([list, X, Z]) => {
    const { CROPS } = await import('/src/game/constants.js'), now = Date.now(), g = window.__nc.useGame.getState();
    await window.__nc.backend.getBackend().write(g.coupleId, list.map(([i, type, f = 1.2, o = {}]) => { const c = g.crops[`${X + i}_${Z}`]; const t = type || c.type;
      return { op: 'set', col: 'crops', id: `${X + i}_${Z}`, data: { ...(type ? { type, x: X + i, z: Z, plantedAt: now - 9e6, vr: null, harvested: false, by: 'x', land: 70, landAt: now } : {}), risk: null, rate: 1, waters: 1, wateredAt: now - f * CROPS[t].growMin * 6e4, ...o } }; }));
  }, [list, X, Z]).then(() => page.waitForTimeout(400));
  await time(12); await ev(() => { window.__camTarget.zoom = 95; window.__nc.useGame.getState().set({ tutorialSkip: true }); });

  // partida sin campos nuevos: el huerto se pinta como siempre, el cuaderno está a oscuras y no se descarga nada
  await stand(2); await grow([[1, 'tomato'], [2, 'pumpkin'], [3, 'lettuce', 1.2, { waters: 0 }]]); await ev(() => window.__nc.useGame.getState().setTool('plant'));
  const c0 = await couple(); check(!c0.varSeeds && !c0.varBook && !(await page.locator('.modebar .seed:has-text("🏮")').count()), 'una partida sin los campos nuevos funciona y no enseña variedades');
  check(!asked.length, 'sin variedades plantadas no se descargan sus modelos');
  // lo que no da semilla lo dice
  await page.click('.modebar .seed:has-text("🫙")'); await act('openSeeds', id(3)); await page.waitForSelector('.seed-warn');
  check(await page.locator('[data-act="save"]').isDisabled(), 'una planta sin regar no da semilla, y se explica por qué'); await page.click('.modal .x');

  // tocar la planta en pantalla, con 🫙 en la mano
  await page.waitForTimeout(1500);
  let open = false;
  for (const [dx, dy] of [[-60, -70], [-60, -40], [-30, -60], [-90, -70], [-60, -100], [0, -70], [0, -40]]) { await page.mouse.click(W / 2 + dx, H / 2 + dy); if (await page.waitForSelector('[data-act]', { timeout: 2500 }).then(() => true, () => false)) { open = true; break; } }
  check(open, 'con 🫙 en la mano, tocar una planta madura abre su ventana'); if (open) await page.click('.modal .x');
  check(!(await crop(id(1))).harvested && !(await crop(id(2))).harvested, 'y abrirla no gasta nada');

  // cruzar tomate y calabaza: primero «¿?», después el nombre
  await act('openSeeds', id(1)); await page.waitForSelector('[data-act="cross"]'); const txt = await page.locator('[data-act="cross"]').innerText();
  check(txt.includes('¿?') && !txt.includes('Farol'), 'lo que está por descubrir enseña una pista, no el nombre'); await shot('semillas-planta');
  await page.click('[data-act="cross"]'); await page.waitForSelector('.seed-new'); let c = await couple();
  check(c.varSeeds.farol === 2 && c.inventory.scraps === (c0.inventory.scraps || 0) + 2 && (await crop(id(1))).harvested && (await crop(id(2))).harvested, 'cruzar gasta las dos plantas y da 2 semillas y restos');
  await until(() => !!document.querySelector('.seed-new img.thing')); await shot('semillas-nueva');
  await page.fill('.seed-name input', 'Lucero de la casita largo'); check((await page.inputValue('.seed-name input')).length === 20, 'el nombre no pasa de 20 letras');
  await page.fill('.seed-name input', '  Lucero '); await page.click('.seed-name .primary'); check(await until(() => window.__nc.useGame.getState().couple.varBook.farol.name === 'Lucero') && !(await page.locator('.modal').count()), 'se le pone nombre y se cierra');

  // plantarla desde la barra y verla crecer
  await page.click('.modebar .seed[aria-label="Lucero"]'); await shot('semillas-barra'); await act('plantAt', X + 1, Z, 'vr:farol'); await until((id) => window.__nc.useGame.getState().crops[id].vr?.id === 'farol', id(1)); let p = await crop(id(1));
  check(p.type === 'tomato' && p.vr.at === p.plantedAt && (await couple()).varSeeds.farol === 1, 'plantarla gasta una semilla y la parcela sabe qué variedad es');
  await act('plantAt', X + 1, Z, 'vr:farol'); check(await toast('Ya hay algo plantado') && (await couple()).varSeeds.farol === 1, 'sobre otra planta no se gasta');
  await ev(() => window.__nc.useGame.getState().setTool('interact')); await grow([[1, null, 0.05, { lastWaterAt: Date.now() }]]); await act('cropInteract', id(1)); check(await toast('Lucero'), 'tocarla dice su nombre');
  // las cuatro a la vez, en su sitio (fases 2 y 3)
  await grow([[1, null, 1.2]]);
  await ev(async ([X, Z]) => { const now = Date.now(), { VARIETIES } = await import('/src/game/varieties.js'), { CROPS } = await import('/src/game/constants.js'), g = window.__nc.useGame.getState(), put = (x, z, id, f) => ({ op: 'set', col: 'crops', id: `${x}_${z}`, data: { type: VARIETIES[id].crop, x, z, plantedAt: now - 9e6, vr: { id, at: now - 9e6 }, wateredAt: now - f * CROPS[VARIETIES[id].crop].growMin * 6e4, rate: 1, waters: 1, harvested: false, risk: null, land: 70, landAt: now, by: 'x' } });
    await window.__nc.backend.getBackend().write(g.coupleId, Object.keys(VARIETIES).flatMap((id, i) => [put(X + i, Z - 2, id, 1.2), put(X + i, Z - 1, id, 0.8)])); }, [X, Z]);
  check(await until(async () => { const { place } = await import('/src/scene/placeGeo.js'); return !!place('farol3.luz', 'semillas'); }), 'con una variedad plantada se cargan sus modelos'); await ev(() => { Object.assign(window.__camTarget, { zoom: 125, px: -2.6, pz: -2.2 }); }); await stand(4); await page.waitForTimeout(2500); await shot('semillas-dia');
  await time(22); await page.waitForTimeout(1500); await shot('semillas-noche'); await time(12); await ev(() => Object.assign(window.__camTarget, { px: 0, pz: 0 })); await stand(2);

  // cosechar: un tomate más
  const t0 = (await couple()).inventory.tomato || 0; await act('cropInteract', id(1)); await until((id) => window.__nc.useGame.getState().crops[id].harvested, id(1)); c = await couple(); const got = c.inventory.tomato - t0;
  check(got === 2 || got === 3, `cosecharla da un tomate más (+${got})`); await act('cropInteract', id(1)); await page.waitForTimeout(400); check((await couple()).inventory.tomato === c.inventory.tomato, 'y solo una vez');
  // guardar semilla de la variedad; la nieve, en invierno; una siembra normal encima borra la variedad
  await act('plantAt', X + 2, Z, 'vr:farol'); await until((id) => window.__nc.useGame.getState().crops[id].vr?.id === 'farol', id(2)); await grow([[2, null, 1.2]]); await act('openSeeds', id(2)); await page.waitForSelector('[data-act="save"]'); check((await page.locator('.modal h2').innerText()).includes('Lucero'), 'la ventana usa el nombre elegido');
  await page.dblclick('[data-act="save"]'); await until(() => window.__nc.useGame.getState().couple.varSeeds.farol === 2); await page.waitForTimeout(400); check((await couple()).varSeeds.farol === 2, 'guardar su semilla da 2 de la variedad, aunque se toque dos veces');
  await time(12, 3); await until(() => window.__nc.useGame.getState().env.season === 3); await ev(() => window.__nc.actions.commit([{ op: 'patch', data: { 'varSeeds.nieve': 1, 'varBook.nieve': { at: 1, by: 'x' } } }])); await page.waitForTimeout(300);
  await act('plantAt', X + 2, Z, 'vr:nieve'); await until((id) => window.__nc.useGame.getState().crops[id].vr?.id === 'nieve', id(2)); await act('cropInteract', id(2)); await until((id) => !!window.__nc.useGame.getState().crops[id].wateredAt, id(2)); p = await crop(id(2)); check(p.rate === 1 && p.risk !== 'frost', 'la Fresa de Nieve crece en invierno sin helarse');
  await ev(() => window.__nc.actions.commit([{ op: 'patch', data: { 'seeds.lettuce': 2 } }])); await page.waitForTimeout(300); await act('plantAt', X + 1, Z, 'lettuce'); await until((id) => window.__nc.useGame.getState().crops[id].type === 'lettuce', id(1)); check((await crop(id(1))).vr === null, 'una siembra normal borra la variedad anterior');

  // cuaderno: dos descubiertas, dos en silueta; se puede cambiar el nombre
  await ev(() => window.__nc.useGame.getState().setTool('plant')); await page.click('.modebar .seed:has-text("📔")'); await page.waitForSelector('.seed-book'); check((await page.locator('.seed-card').count()) === 4 && (await page.locator('.seed-card.dark').count()) === 2 && !(await page.locator('.seed-book').innerText()).includes('Zanahoria Miel'), 'el cuaderno tiene cuatro fichas y no destripa las que faltan');
  await until(() => document.querySelectorAll('.seed-book img.thing').length === 4); await shot('semillas-cuaderno');
  await page.click('[data-variety="farol"] .link'); await page.fill('.seed-name input', ''); await page.click('.seed-name .primary'); check(await until(() => window.__nc.useGame.getState().couple.varBook.farol.name === null) && (await page.locator('[data-variety="farol"] h3').innerText()).includes('Tomate Farol'), 'sin nombre vuelve el de fábrica');
  if (shots) { await page.setViewportSize({ width: 390, height: 780 }); await page.waitForTimeout(500); await shot('semillas-cuaderno-movil'); await page.click('.modal .x'); await page.waitForTimeout(400); await shot('semillas-barra-movil'); }
  check(!errors.length, `sin errores (${errors.slice(0, 2)})`);
} catch (e) { console.log('FALLO:', e.message); ok = false; } finally { await browser.close(); await v.close(); }
process.exit(ok ? 0 : 1);
