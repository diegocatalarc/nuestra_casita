// e2e: lo que se hace en los diez rincones de la Costa y el Lago (game/nooks.js), en una partida sin nada de esto guardado. Uso: npm run rincones
// Con SHOTS=carpeta, foto de cada ventana (ordenador y móvil).
import { startVite, launch, newContext, startGame, watchErrors } from './harness.mjs';

const SHOTS = process.env.SHOTS || '', SEED = 4242;
const vite = await startVite(), browser = await launch(); let ok = true;
const check = (c, msg) => { console.log((c ? 'OK: ' : 'FALLO: ') + msg); if (!c) ok = false; };
try {
  const page = await (await newContext(browser, { viewport: { width: 1000, height: 780 } })).newPage(), errors = watchErrors(page);
  await startGame(page, vite.url);
  const ev = (f, a) => page.evaluate(f, a), until = (f, a) => page.waitForFunction(f, a, { timeout: 15000 }).then(() => true, () => false);
  const write = (ops) => ev((ops) => window.__nc.backend.getBackend().write(window.__nc.useGame.getState().coupleId, ops), ops);
  const couple = () => ev(() => window.__nc.useGame.getState().couple), nooks = async () => (await couple()).nooks || {}, uid = await ev(() => window.__nc.useGame.getState().user.uid);
  const debug = (o) => ev(async (o) => { const { DEBUG } = await import('/src/game/time.js'); Object.assign(DEBUG, o); if (o.weather === null) DEBUG.weather = undefined; }, o);
  const hour = async (h) => { await debug({ hour: h }); await until((h) => window.__nc.useGame.getState().env.hour === h, h); };
  const today = async () => { await ev(() => window.__nc.useGame.getState().set({ panel: 'today' })); await page.waitForSelector('.today'); const x = await page.locator('.today').innerText(); await ev(() => window.__nc.useGame.getState().set({ panel: null })); return x; };
  const shot = (n) => SHOTS && page.screenshot({ path: `${SHOTS}/${n}.png` });
  // `nooks` no existe todavía, como en cualquier partida anterior
  await write([{ op: 'patch', data: { seed: SEED, coins: 100, zones: Object.fromEntries(['southeast', 'coast', 'deepwood', 'lake', 'peak'].map((k) => [k, true])), 'inventory.lettuce': 3, 'inventory.wood': 60, 'inventory.cloth': 10, 'inventory.salad': 2, 'dishStars.salad': { s2: 1 }, [`players.${uid}.energy`]: 40, [`players.${uid}.energyAt`]: Date.now() } }]);
  await until(() => window.__nc.useGame.getState().world?.sites?.length === 20); await ev(() => window.__nc.useGame.getState().set({ tutorialSkip: true, panel: null }));
  const list = await ev(async () => (await import('/src/game/sites.js')).activeSites(window.__nc.useGame.getState()).filter((s) => ['coast', 'lake'].includes(s.zone))), site = (id) => list.find((s) => s.id === id);
  check(!/rincones/i.test(await today()), '«Hoy» no dice nada de lo que no se ha encontrado');
  await ev(() => window.__nc.useGame.getState().set({ panel: 'inventory' })); await page.waitForSelector('.inv'); check(!/\bSal\b/.test(await page.locator('.modal').innerText()), 'ni la mochila habla de la sal'); await ev(() => window.__nc.useGame.getState().set({ panel: null }));

  const put = (x, z) => ev(([x, z]) => Object.assign(window.__nc.runtime.me, { x, z, path: [], pending: null }), [x, z]);
  /** Ir a la entrada y tocar el rincón. */
  const visit = async (id) => {
    const s = site(id); await ev(() => window.__nc.useGame.getState().set({ panel: null })); await put(s.front[0] + 0.5, s.front[1] + 0.5);
    await until((id) => window.__nc.useGame.getState().couple.sites?.[id], id);
    await ev(async (id) => { const { activeSites } = await import('/src/game/sites.js'); window.__nc.actions.openSite(activeSites(window.__nc.useGame.getState()).find((s) => s.id === id)); }, id);
    await page.waitForSelector(`[data-site=${id}]`, { timeout: 15000 }); await page.waitForTimeout(250);
  };
  const text = () => page.locator('.site-panel').innerText(), btn = (x) => page.locator(`.site-panel button:has-text("${x}")`), done = () => page.waitForSelector('.site-done', { timeout: 15000 }).then(() => true, () => false);

  // pozas: con marea alta, nada; con marea baja, una charca
  await visit('pozas'); check(/Baja a las 17:00/.test(await text()) && await btn('Charca 1').isDisabled(), 'pozas: con marea alta dice cuándo baja'); await shot('1-pozas-alta');
  await hour(18); await page.waitForTimeout(300); await btn('Charca 2').click(); check(await done() && (await nooks()).pozas[uid] && /En la charca había/.test(await text()), 'pozas: con marea baja, conchas'); await shot('1-pozas'); await hour(12);
  await visit('salinas'); await shot('2-salinas'); await btn('Rastrillar').click(); check(await done() && (await couple()).inventory.salt === 3 && /Vuelve en/.test(await text()), 'salinas: 3 de sal, y dice cuándo vuelve');
  await visit('cometas'); const box = await page.locator('.hold').boundingBox(); await page.mouse.move(box.x + 60, box.y + 20);
  await page.mouse.down(); await page.waitForTimeout(500); await page.mouse.up(); check(!(await nooks()).cometas, 'cometas: si se suelta pronto, baja');
  await page.mouse.down(); await page.waitForTimeout(900); await shot('3-cometas-hilo'); check(await done() && /Parte manuscrito/.test(await text()) && /No caes en quién/.test(await text()), 'cometas: se vuela, y deja un parte que solo insinúa'); await page.mouse.up(); await shot('3-cometas');
  // lluvia: lo que dice es lo que hará
  await debug({ weather: null, hour: undefined }); await page.waitForTimeout(1200); await visit('lluvia');
  const cast = await ev(async () => { const { forecast } = await import('/src/game/nooks.js'), { computeEnv } = await import('/src/game/time.js'), s = window.__nc.useGame.getState(), l = forecast(s.now, s.couple.startedAt, s.couple.seed); return { n: l.length, same: l.every((f) => computeEnv(s.now + f.ms, s.couple.startedAt, s.couple.seed).weather === f.weather), rows: [...document.querySelectorAll('.site-cast li')].map((e) => e.dataset.w), real: l.map((f) => f.weather) }; });
  check(cast.same && cast.rows.length && cast.rows.every((w, i) => w === cast.real[i]), `lluvia: el parte coincide con el tiempo del juego (${cast.rows.join(' ')})`); await shot('4-lluvia'); await debug({ weather: 'clear' }); await hour(12);
  // carta y mensaje de la semana
  await visit('cartero'); await shot('5-cartero'); await btn('Coger la carta').click(); await until(() => window.__nc.useGame.getState().couple.nooks?.mail); await page.waitForTimeout(300); await shot('5-cartero-carta');
  const mail = (await nooks()).mail; check(!!mail.to && !(await text()).includes(mail.to), `cartero: carta con señas, sin nombre (${mail.to})`);
  const w = mail.w; await write([{ op: 'patch', data: { 'nooks.mail': { w, to: 'salinas', by: uid } } }]); const c0 = (await couple()).coins;
  await visit('salinas'); await btn('Entregar la carta').click(); await until(() => window.__nc.useGame.getState().couple.nooks.mail.done); check((await couple()).coins === c0 + 60, 'cartero: entregada en un rincón, 60 🪙');
  await write([{ op: 'patch', data: { 'nooks.mail': { w, to: 'rosa', by: uid } } }]); await ev(() => { window.__nc.useGame.getState().set({ panel: null }); return import('/src/ui/DialogueModal.jsx').then((m) => m.openDialogue('rosa')); });
  await page.locator('[role=dialog] button:has-text("Entregar la carta")').click(); check(await until(() => window.__nc.useGame.getState().couple.nooks.mail.done) && (await couple()).friends.rosa.pts >= 6, 'cartero: y a un vecino, en su conversación'); await ev(() => import('/src/ui/DialogueModal.jsx').then((m) => m.closeDialogue()));
  await visit('botellas'); await shot('6-botellas'); await btn('Leer el mensaje').click(); await until(() => window.__nc.useGame.getState().couple.nooks?.bottle); await page.waitForTimeout(300); check(/pasos hacia/.test(await text()), 'botellas: el mensaje da pasos y rumbo'); await shot('6-botellas-mensaje');
  const b = (await nooks()).bottle; await ev(() => window.__nc.useGame.getState().set({ panel: null })); await put(b.x + 2.5, b.z + 0.5); await page.waitForTimeout(1500); await shot('6-botellas-cruz'); const c1 = (await couple()).coins;
  await ev(() => window.__nc.actions.digTreasure()); check(await until(() => window.__nc.useGame.getState().couple.nooks.bottle.dug) && (await couple()).coins >= c1 + 80, 'botellas: se cava y hay tesoro');
  // el merendero, con alguien esperando
  await visit('merendero'); await page.waitForTimeout(1200);
  const guest = await ev(() => { const g = window.__nc.actions.guestToday(), p = window.__nc.runtime.npcPos[g], s = window.__nc.useGame.getState().world.sites.find((q) => q.id === 'merendero'); return { g, d: Math.hypot(p.x - s.x, p.z - s.z), hidden: p.hidden }; });
  check(guest.d < 4 && !guest.hidden, `merendero: ${guest.g} está junto a la mesa`); await shot('7-merendero'); const p0 = (await couple()).friends?.[guest.g]?.pts || 0;
  await btn('Ensalada').click(); check(await done() && (await couple()).friends[guest.g].pts === p0 + 5, 'merendero: un plato ⭐⭐ da +5'); await shot('7-merendero-hecho'); await ev(() => window.__nc.useGame.getState().set({ panel: null })); await page.waitForTimeout(500); await shot('7-merendero-escena');
  await put(40, 30); await page.waitForTimeout(1600); check(await ev((g) => window.__nc.runtime.npcPos[g].z < 60, guest.g), 'merendero: al irte, vuelve a sus cosas');
  await visit('cisnes'); await shot('8-cisnes'); const cl = (await couple()).inventory.cloth; await btn('Darles').first().click(); check(await done() && (await couple()).inventory.cloth === cl + 2 && (await couple()).inventory.lettuce === 2, 'cisnes: en primavera, 2 de plumón');
  // barquero: arreglar, cruzar y volver
  await visit('barquero'); await shot('9-barquero'); await btn('Arreglar la barca').click(); await btn('Tocar la campana').waitFor({ timeout: 15000 }); await shot('9-barquero-lista'); check((await couple()).inventory.wood === 45, 'barquero: se arregla una vez');
  await btn('Tocar la campana').click(); const near = (id) => until(([x, z]) => Math.hypot(window.__nc.runtime.me.x - x - 0.5, window.__nc.runtime.me.z - z - 0.5) < 1.2, site(id).front);
  check(await near('koi'), 'barquero: cruza a la otra orilla'); check(await ev(async () => { const { findPath } = await import('/src/game/movement.js'), { waystonesFor } = await import('/src/game/travel.js'), s = window.__nc.useGame.getState(), p = waystonesFor(s.world, s.couple).find((q) => q.id === 'lake'), me = window.__nc.runtime.me; return !!findPath(me.x, me.z, Math.floor(p.x), Math.floor(p.z), 2); }), 'y desde allí también se sale andando');
  // koi al alba, con la pesca de siempre
  await visit('koi'); check(/en \d+ min|en \d+ h/.test(await text()) && await btn('Lanzar la caña').isDisabled(), 'koi: de día no pican, y dice cuándo'); await shot('10-koi-dia'); await hour(6); await page.waitForTimeout(300); await btn('Lanzar la caña').click();
  await page.waitForTimeout(900); await shot('10-koi-pesca'); await ev(() => { window.__nc.runtime.me.fish.biteAt = 0; }); await until(() => window.__nc.runtime.me.fish?.state === 'bite' && (window.__nc.actions.reelIn(), true)); // el botón late y no se deja pulsar a la primera
  check(await done() && /Pablo lo supo/.test(await text()) && (await couple()).inventory.koi === 1 && (await couple()).fishLog.koi === 1 && (await couple()).friends.pablo.pts >= 6, 'koi: pescado, en el diario, y Pablo lo sabe'); await shot('10-koi-pablo');
  await btn('Volver en la barca').click(); check(await near('barquero'), 'koi: la barca trae de vuelta'); await hour(12);
  // el resto del día
  const t1 = await today(); check(!/Vuestros rincones/.test(t1), '«Hoy» ya no insiste con lo hecho');
  await write([{ op: 'patch', data: { 'nooks.salinas': '2020-01-01' } }]); await page.waitForTimeout(300); check(/Vuestros rincones[\s\S]*salinas/.test(await today()), 'y avisa de un rincón conocido con algo pendiente'); await ev(() => window.__nc.useGame.getState().set({ panel: 'today' })); await page.locator('.t-card:has-text("Vuestros rincones")').scrollIntoViewIfNeeded(); await shot('11-hoy'); await ev(() => window.__nc.useGame.getState().set({ panel: null }));
  await write([{ op: 'patch', data: { 'story.chapter': 8 } }]); await visit('cometas'); check(/Es tu letra/.test(await text()), 'con el Libro I terminado, el parte se lee entero'); await shot('3-cometas-entero');
  // bote y montura aparcados justo donde salen dos rincones
  const pier = site('barquero').boat[2].split('_').map(Number), koi = site('koi'); await ev(() => window.__nc.useGame.getState().set({ panel: null }));
  await write([{ op: 'patch', data: { boat: { x: pier[0] + 0.5, z: pier[1] + 0.5, rot: 0, at: 1 }, mounts: { donkey: { x: koi.x, z: koi.z, rot: 0, at: 1 } } } }]);
  await put(site('barquero').front[0] + 0.5, site('barquero').front[1] + 0.5); await page.waitForTimeout(1500); await shot('12-bote'); await ev(() => window.__nc.actions.boardBoat()); check(await until(() => window.__nc.runtime.me.boat), 'el bote que estaba bajo el embarcadero se puede coger');
  const from = await ev(() => [window.__nc.runtime.me.x, window.__nc.runtime.me.z]); check(await ev(async () => { const { boatBlockedPoint } = await import('/src/game/movement.js'), me = window.__nc.runtime.me; return !boatBlockedPoint(me.x, me.z); }), 'y sale en agua libre');
  await ev(async () => { const { ctx } = await import('/src/game/movement.js'), { findPath } = await import('/src/game/movement.js'), me = window.__nc.runtime.me; void ctx; for (let r = 6; r > 2; r--) for (const [a, b] of [[r, 0], [-r, 0], [0, r], [0, -r]]) { const x = Math.floor(me.x) + a, z = Math.floor(me.z) + b; if (findPath(me.x, me.z, x, z, 0.5, true)) return window.__nc.actions.walkTo(x, z); } });
  check(await until(([x, z]) => Math.hypot(window.__nc.runtime.me.x - x, window.__nc.runtime.me.z - z) > 1.5, from), 'y navega'); await ev(() => { window.__nc.runtime.me.boat = false; window.__nc.useGame.setState({ boating: 0 }); });
  await put(koi.front[0] + 0.5, koi.front[1] + 0.5); await page.waitForTimeout(1500); await ev(() => window.__nc.actions.boardMount('donkey')); check(await until(() => window.__nc.runtime.me.mount === 'donkey') && await ev(async () => { const { blockedPoint } = await import('/src/game/movement.js'), me = window.__nc.runtime.me; return !blockedPoint(me.x, me.z); }), 'el burro que estaba en la hoya, también'); await ev(() => window.__nc.actions.leaveMount(true));
  // una pizca de sal en la cocina
  await write([{ op: 'set', col: 'buildings', id: 'kk', data: { type: 'kitchen', x: 30, z: 30, w: 4, d: 4 } }]); await ev(() => window.__nc.useGame.getState().set({ panel: 'food' })); await page.locator('.tabs button:has-text("Cocinar")').click(); await page.waitForSelector('.cook-salt'); await shot('13-cocina'); await ev(() => window.__nc.useGame.getState().set({ panel: null }));

  // en el móvil: ninguna ventana se sale
  await page.setViewportSize({ width: 390, height: 780 }); await write([{ op: 'patch', data: { nooks: null } }]); await page.waitForTimeout(500); let wide = [];
  for (const s of list) { await visit(s.id); const r = await ev(() => { const m = document.querySelector('.modal'), b = m.querySelector('.modal-body') || m; return b.scrollWidth - b.clientWidth; }); if (r > 1) wide.push(s.id); await shot(`movil-${s.id}`); }
  check(!wide.length, `móvil: las diez caben a lo ancho ${wide}`);
  check(errors.length === 0, `sin errores (${errors.slice(0, 3).join(' | ')})`);
} catch (e) { console.log('FALLO:', String(e).slice(0, 700)); ok = false; } finally { await browser.close(); await vite.close(); }
process.exit(ok ? 0 : 1);
