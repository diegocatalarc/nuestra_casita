// Tierra viva y compost, jugado: repetir cansa, tocar una parcela dice cómo está, colocar el compostador, llenarlo, removerlo, recoger y esparcir. Uso: node tests/e2e/tierra.mjs
import { startVite, launch, newContext, watchErrors, startGame } from './harness.mjs';
const v = await startVite(), browser = await launch(), shots = process.env.SHOTS;
let ok = true;
const check = (c, msg) => { console.log((c ? 'OK: ' : 'FALLO: ') + msg); if (!c) ok = false; };
try {
  const ctx = await newContext(browser, { viewport: { width: 1000, height: 700 } });
  const page = await ctx.newPage(), errors = watchErrors(page);
  await startGame(page, v.url, {});
  const ev = (f, a) => page.evaluate(f, a), couple = () => ev(() => window.__nc.useGame.getState().couple), crop = (id) => ev((id) => window.__nc.useGame.getState().crops[id], id);
  const write = (ops) => ev((ops) => { const g = window.__nc.useGame.getState(); return window.__nc.backend.getBackend().write(g.coupleId, ops); }, ops);
  const until = (f, a) => page.waitForFunction(f, a, { timeout: 15000 }).then(() => true, () => false), toast = (re) => until((re) => new RegExp(re).test(window.__nc.useGame.getState().toastMsg?.text || ''), re);
  const stand = (x, z) => ev(([x, z]) => { const m = window.__nc.runtime.me; m.x = x; m.z = z; m.path = []; m.pending = null; }, [x, z]);
  const id = await ev(() => { const { useGame, logic } = window.__nc, g = useGame.getState(); for (let z = 20; z < 40; z++) for (let x = 10; x < 40; x++) if (!g.crops[`${x}_${z}`] && logic.isPlantable(g.world, g.buildings, x, z, 'lettuce', g.soil)) return `${x}_${z}`; });
  const [x, z] = id.split('_').map(Number); await stand(x + 0.5, z + 1.2);
  const act = (n, ...a) => ev(([n, a]) => window.__nc.actions[n](...a), [n, a]);
  // repetir lechugas tres veces
  for (let i = 0; i < 3; i++) {
    await act('plantAt', x, z, 'lettuce'); await until((id) => window.__nc.useGame.getState().crops[id]?.harvested === false, id);
    if (i === 2) break;
    await write([{ op: 'set', col: 'crops', id, data: { wateredAt: Date.now() - 9e6, risk: null } }]); await page.waitForTimeout(300); await act('cropInteract', id); await until((id) => window.__nc.useGame.getState().crops[id].harvested, id);
  }
  check(await toast('cansado de lechugas'), 'a la tercera lechuga seguida avisa de que la tierra se cansa'); check((await crop(id)).land < 40, 'y la parcela queda cansada');
  check((await couple()).inventory.scraps === 2, 'cada cosecha deja restos');
  await write([{ op: 'set', col: 'crops', id, data: { wateredAt: Date.now() - 9e6, risk: null } }]); await page.waitForTimeout(300); await act('cropInteract', id); await until((id) => window.__nc.useGame.getState().crops[id].harvested, id);
  await act('cropInteract', id); check(await toast('Tierra cansada'), 'tocar la parcela vacía dice cómo está');
  // compostador: se coloca con Decorar y se usa tocándolo
  await write([{ op: 'patch', data: { 'inventory.d_composter': 1, 'inventory.scraps': 7, 'inventory.carrot': 4 } }]); await page.waitForTimeout(400);
  const at = await ev(() => { const { useGame, actions, logic } = window.__nc, g = useGame.getState(); for (let r = 2; r < 14; r++) for (let z = 24 - r; z <= 24 + r; z++) for (let x = 20 - r; x <= 20 + r; x++) if (logic.validateDecor(g.world, g, 'd_composter', x, z, 0, null, Date.now()).ok && logic.validateDecor(g.world, g, 'd_composter', x, z + 1.5, 0, null, Date.now()).ok) { actions.placeDecor('d_composter', x, z, 0, 0); return [x, z]; } });
  await until(() => Object.values(window.__nc.useGame.getState().decor).some((d) => d.type === 'd_composter')); await stand(at[0], at[1] + 1.3); await ev(() => window.__nc.useGame.getState().setTool('interact'));
  const touch = () => act('touchComposter', { x: at[0], z: at[1] });
  await touch(); await page.waitForSelector('.compost-bin', { timeout: 8000 });
  await page.click('[data-compost="carrot"]'); await page.click('[data-compost="carrot"]'); await until(() => window.__nc.useGame.getState().couple.compost?.n === 2); await page.click('text=Echar todos los restos'); await until(() => window.__nc.useGame.getState().couple.compost?.n === 9);
  check((await page.locator('.compost-bin i.on').count()) === 9 && (await couple()).inventory.scraps === 0, 'se llena con restos y con cosecha que sobra');
  if (shots) await page.screenshot({ path: `${shots}/compostador-ventana.png` });
  await page.click('.compost-go .primary'); check(await until(() => !!window.__nc.useGame.getState().couple.compost?.at) && !(await page.locator('.compost-bin').count()), 'se tapa y se cierra la ventana');
  await write([{ op: 'patch', data: { 'compost.at': Date.now() - 20 * 60000 } }]); await page.waitForTimeout(300); await touch(); check(await until(() => window.__nc.useGame.getState().couple.compost.turns === 1), 'tocarlo lo remueve');
  await touch(); check(await toast('Se podrá remover'), 'y enseguida no: dice cuánto falta');
  await write([{ op: 'patch', data: { 'compost.at': Date.now() - 200 * 60000 } }]); await page.waitForTimeout(300); await touch(); check(await until(() => window.__nc.useGame.getState().couple.inventory.compost === 3), 'listo, se recoge tocándolo: 3 raciones');
  // esparcir desde la barra de semillas, tocando la tierra
  await stand(x + 0.5, z + 1.2); await ev(() => window.__nc.useGame.getState().setTool('plant')); await page.click('.modebar .seed:has-text("Compost")');
  if (shots) await page.screenshot({ path: `${shots}/barra-compost.png` });
  await act('spreadCompost', x, z); check(await until((id) => window.__nc.useGame.getState().crops[id].land >= 40, id) && (await couple()).inventory.compost === 2, 'el compost recupera la parcela cansada');
  await act('spreadCompost', x, z); await until((id) => window.__nc.useGame.getState().crops[id].land >= 80, id); await page.waitForTimeout(300); await act('cropInteract', id); check(await toast('Tierra rica'), 'y otra ración la deja rica');
  check(!errors.length, `sin errores (${errors.slice(0, 2)})`);
} catch (e) { console.log('FALLO:', e.message); ok = false; } finally { await browser.close(); await v.close(); }
process.exit(ok ? 0 : 1);
