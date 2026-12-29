// e2e: los diez rincones del Bosque Hondo y el Pico (modo demo), en una partida sin nada de esto guardado. Uso: npm run bosque
// `sitios`: se cargan al acercarse, no se anuncian y lo construido manda. `bosque` y `pico`: lo que se hace en cada uno. `movil`: sus ventanas. Con SHOTS=carpeta, fotos.
import { startVite, launch, newContext, startGame, watchErrors } from './harness.mjs';

const SHOTS = process.env.SHOTS || '', PART = process.argv[2] || 'sitios', SEED = 4242;
const vite = await startVite(), browser = await launch(); let ok = true;
const check = (c, msg) => { console.log((c ? 'OK: ' : 'FALLO: ') + msg); if (!c) ok = false; };
try {
  const page = await (await newContext(browser, { viewport: { width: 1000, height: 780 } })).newPage(), errors = watchErrors(page), files = [];
  page.on('request', (r) => { if (/bosque\.glb/.test(r.url())) files.push(r.url()); });
  await startGame(page, vite.url);
  const ev = (f, a) => page.evaluate(f, a), until = (f, a) => page.waitForFunction(f, a, { timeout: 15000 }).then(() => true, () => false);
  const write = (ops) => ev((ops) => window.__nc.backend.getBackend().write(window.__nc.useGame.getState().coupleId, ops), ops), patch = (data) => write([{ op: 'patch', data }]);
  const couple = () => ev(() => window.__nc.useGame.getState().couple), nooks = async () => (await couple()).nooks || {}, uid = await ev(() => window.__nc.useGame.getState().user.uid);
  const debug = (o) => ev(async (o) => { const { DEBUG } = await import('/src/game/time.js'); Object.assign(DEBUG, o); if (o.weather === null) DEBUG.weather = undefined; if (o.hour === null) DEBUG.hour = undefined; }, o);
  const hour = async (h) => { await debug({ hour: h }); await until((h) => window.__nc.useGame.getState().env.hour === h, h); };
  const put = (x, z) => ev(([x, z]) => Object.assign(window.__nc.runtime.me, { x, z, path: [], pending: null }), [x, z]), close = () => ev(() => window.__nc.useGame.getState().set({ panel: null }));
  const sites = () => ev(async () => (await import('/src/game/sites.js')).activeSites(window.__nc.useGame.getState()));
  const shot = (n) => SHOTS && page.screenshot({ path: `${SHOTS}/${n}.png` });
  const WILD = ['tronco', 'bebedero', 'vivero', 'niebla', 'cantera', 'refugio', 'munecos', 'pasadizo', 'puerta', 'nieve'];
  await patch({ seed: SEED, coins: 100, zones: { deepwood: true, peak: true }, 'inventory.wood': 60, 'inventory.stone': 40, [`players.${uid}.energy`]: 40, [`players.${uid}.vitalsAt`]: Date.now() });
  await until(() => window.__nc.useGame.getState().world?.sites?.length === 10); await ev(() => window.__nc.useGame.getState().set({ tutorialSkip: true, panel: null }));
  let list = await sites(); const site = (id) => list.find((s) => s.id === id);

  if (PART === 'sitios') {
    check(list.map((s) => s.id).join() === WILD.join(), 'los diez, sin la Costa ni el Lago'); await page.waitForTimeout(1200); check(files.length === 0, 'desde la casita no se descarga nada');
    const map = async () => { await ev(() => window.__nc.useGame.getState().set({ panel: 'map' })); await page.waitForSelector('.modal', { timeout: 15000 }); const n = await page.locator('.nooks .inv-cell').count(); await close(); return n; };
    check(await map() === 0, 'el mapa no dice nada antes de encontrarlos');
    const open = async (id) => { await ev((p) => window.__nc.useGame.getState().set({ panel: p }), id); await page.waitForSelector('.modal'); const x = await page.locator('.modal').innerText(); await close(); return x; };
    check(!/Mineral azul/.test(await open('inventory')), 'ni la mochila habla del mineral azul');
    for (const s of list) { await put(s.front[0] + 0.5, s.front[1] + 0.5); check(await until((id) => window.__nc.useGame.getState().couple.sites?.[id], s.id), `se encuentra: ${s.id}`); }
    check(files.length > 0 && await map() === 10, 'los modelos se descargan al acercarse, y ya salen los conocidos');
    // el paso entre árboles lleva a los dos lugares
    check(await ev(async () => { const { findPath } = await import('/src/game/movement.js'), { waystonesFor } = await import('/src/game/travel.js'), s = window.__nc.useGame.getState(); return [['mushring', 'deepwood'], ['summit', 'peak']].every(([id, z]) => { const p = s.world.pois.find((q) => q.id === id), w = waystonesFor(s.world, s.couple).find((q) => q.id === z); return findPath(w.x, w.z, Math.floor(p.x), Math.floor(p.z), 2.2); }); }), 'se llega al Corro de setas y a la Cima');
    // lo construido manda
    const s = site('vivero'), mid = s.block[4].split('_').map(Number); await write([{ op: 'set', col: 'decor', id: 'viejo', data: { type: 'sofa', x: mid[0] + 0.5, z: mid[1] + 0.5, rot: 0, variant: 0 } }]); await page.waitForTimeout(500);
    check(!(await sites()).some((q) => q.id === 'vivero'), 'con un sofá de antes en su sitio, ese rincón no aparece');
    await put(mid[0] + 0.5, mid[1] + 0.5); await write([{ op: 'del', col: 'decor', id: 'viejo' }]); await page.waitForTimeout(700);
    const me = await ev(() => [window.__nc.runtime.me.x, window.__nc.runtime.me.z]); check(me[0] === s.front[0] + 0.5 && me[1] === s.front[1] + 0.5, 'al quitarlo vuelve, y quien estaba encima sale a la entrada');
    if (SHOTS) {
      await page.addStyleTag({ content: 'body *{visibility:hidden!important} canvas{visibility:visible!important}' });
      const pic = async (id, name, h, season, zoom = 88, weather = 'clear') => {
        await ev(async ([s, h, season, zoom, weather]) => {
          const { DEBUG } = await import('/src/game/time.js'), { camTarget, zoomLimit } = await import('/src/game/cameraControl.js'), me = window.__nc.runtime.me; zoomLimit.max = 300;
          Object.assign(DEBUG, { hour: h, season, weather }); Object.assign(me, { x: s.front[0] + 0.5, z: s.front[1] + 0.5, rot: 0.8, path: [], pending: null }); Object.assign(camTarget, { zoom, px: s.x - me.x, pz: s.z - me.z });
        }, [site(id), h, season, zoom, weather]); await page.waitForTimeout(h > 19 || h < 8 ? 3500 : 2600); await page.screenshot({ path: `${SHOTS}/${name}.png`, timeout: 60000 });
      };
      for (const id of WILD) await pic(id, id, id === 'bebedero' ? 18 : 13, 1);
      for (const id of ['vivero', 'niebla', 'refugio', 'puerta']) await pic(id, `${id}-noche`, 22, 1);
      await pic('niebla', 'niebla-alba', 7, 1); await pic('bebedero', 'bebedero-dia', 13, 1); for (const id of ['tronco', 'munecos', 'cantera']) await pic(id, `${id}-invierno`, 13, 3);
      await pic('refugio', 'pico-lejos', 13, 1, 34); await pic('refugio', 'pico-lejos-invierno', 13, 3, 34); await pic('cantera', 'pico-borde', 13, 2, 26);
    }
  } else {
    const visit = async (id) => {
      const s = site(id); await close(); await put(s.front[0] + 0.5, s.front[1] + 0.5); await until((id) => window.__nc.useGame.getState().couple.sites?.[id], id);
      await ev(async (id) => { const { activeSites } = await import('/src/game/sites.js'); window.__nc.actions.openSite(activeSites(window.__nc.useGame.getState()).find((s) => s.id === id)); }, id);
      await page.waitForSelector(`[data-site=${id}]`, { timeout: 15000 }); await page.waitForTimeout(250);
    };
    const text = () => page.locator('.site-panel').innerText(), btn = (x) => page.locator(`.site-panel button:has-text("${x}")`), done = () => page.waitForSelector('.site-done', { timeout: 15000 }).then(() => true, () => false);
    const hold = async (n) => { const b = await page.locator('.hold').boundingBox(); await page.mouse.move(b.x + 60, b.y + 20); await page.mouse.down(); if (n) { await page.waitForTimeout(n); await page.mouse.up(); } };
    const near = (x, z, d = 1.6) => until(([x, z, d]) => Math.hypot(window.__nc.runtime.me.x - x - 0.5, window.__nc.runtime.me.z - z - 0.5) < d, [x, z, d]);
    const spot = async (n) => { await page.waitForTimeout(1500); await close(); await page.waitForTimeout(500); await shot(n); };
    /** Tocar de verdad una casilla del mundo. */
    const tap = async (x, z, y = 0.3) => { await ev(() => window.__nc.useGame.getState().set({ tool: 'interact' })); const q = await ev(([x, y, z]) => { const c = window.__cam, v = c.position.clone().set(x + 0.5, y, z + 0.5).project(c); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }, [x, y, z]); await page.mouse.click(...q); };
    await hour(12);
    if (PART === 'bosque') {
    // tronco
    await visit('tronco'); await shot('1-tronco'); await page.locator('[data-leave=wood]').dblclick(); check(await done() && (await couple()).inventory.wood === 59, 'tronco: se deja una cosa, y con doble toque sigue siendo una');
    const q = (await nooks()).trueque; await patch({ 'nooks.trueque': { ...q, day: '2020-01-01' } }); await btn('Ver qué han dejado').click(); check(await until(() => window.__nc.useGame.getState().couple.nooks.trueque.taken) && /Había:/.test(await text()), 'tronco: al día siguiente hay otra'); await shot('1-tronco-cambio');
    await patch({ 'nooks.trueque': { day: '2020-01-02', item: 'wood', by: uid, n: 2 } }); await btn('Ver qué han dejado').click(); check(await page.waitForSelector('[data-who="1"]').then(() => true, () => false) && (await couple()).friends.celia.pts === 6, 'tronco: a la tercera se sabe quién viene'); await shot('1-tronco-quien');
    // bebedero
    await visit('bebedero'); check(/Bajan a las 17:00/.test(await text()) && await page.locator('.hold').count() === 0, 'bebedero: a mediodía dice cuándo bajan'); await shot('2-bebedero-dia');
    await hour(18); await page.waitForSelector('.hold'); await hold(400); check(!(await nooks()).bebedero, 'bebedero: si te mueves pronto, nada'); await hold(); check(await done(), 'bebedero: con calma, se dejan ver'); await page.mouse.up();
    check(Object.keys((await nooks()).fauna).length === 1 && (await couple()).coins === 120 && /1 de 6/.test(await text()), 'bebedero: uno nuevo en el cuaderno'); await shot('2-bebedero'); await hour(12);
    // vivero
    await visit('vivero'); await shot('3-vivero'); await hold(); check(await done() && Object.values((await couple()).seeds || {}).filter(Boolean).length >= 2 && !(await couple()).varBook, 'vivero: semillas de los dos cultivos, sin destripar la variedad'); await page.mouse.up(); await shot('3-vivero-hecho');
    // niebla y nieve: dicen lo que hará
    await debug({ weather: null, hour: null }); await page.waitForTimeout(1200); await visit('niebla');
    const real = await ev(async () => { const { mistCast, misty } = await import('/src/game/nooksWild.js'), s = window.__nc.useGame.getState(), c = mistCast(s.now, s.couple.startedAt, s.couple.seed), { fmtHour } = await import('/src/game/time.js'); return { on: misty(s.env.hour, s.env.weather), at: c.at != null && fmtHour(c.at).slice(0, 2) }; });
    check((await page.locator('[data-mist]').getAttribute('data-mist') === '1') === real.on && (!real.at || (await text()).includes(real.at)) && /Parte manuscrito/.test(await text()), 'niebla: el parte coincide con el juego'); await shot('4-niebla');
    }
    if (PART === 'pico') {
    await debug({ weather: null, hour: null }); await patch({ startedAt: Date.now() - 22 * 864e5 }); await page.waitForTimeout(1200); await visit('nieve');
    const cm = await ev(async () => { const { snowFallen } = await import('/src/game/nooksWild.js'), s = window.__nc.useGame.getState(); return snowFallen(Math.floor(s.now / 15000) * 15000, s.couple.startedAt, s.couple.seed); });
    check(await page.locator('[data-snow]').getAttribute('data-snow') === String(cm) && !/Es tu letra|tachaste|tus iniciales/.test(await text()), `nieve: mide lo caído (${cm} cm) y solo insinúa`); await shot('10-nieve');
    await patch({ 'story.chapter': 8 }); await page.waitForTimeout(400); check(/Es tu letra|tachaste|tus iniciales/.test(await text()), 'nieve: con el Libro I terminado, el parte se lee entero'); await debug({ weather: 'clear' }); await hour(12);
    // cantera y fragua
    await visit('cantera'); await shot('5-cantera'); await page.locator('[data-vein=clara]').dblclick(); check(await done() && (await couple()).inventory.azurite === 2 && (await couple()).inventory.crystal >= 1, 'cantera: una veta, 2 de mineral azul y un cristal'); await shot('5-cantera-hecha');
    await write([{ op: 'set', col: 'decor', id: 'fr', data: { type: 'st_forge', x: 30.5, z: 30.5, rot: 0, variant: 0 } }, { op: 'set', col: 'crafts', id: 'tj', data: { recipe: 'ingot', by: uid, start: Date.now(), dur: 900, end: Date.now() + 9e5, state: 'work', assisted: false } }]);
    await close(); await put(31.5, 33); await page.waitForTimeout(600); await ev(() => window.__nc.actions.openForge()); await page.locator('[data-act=templar]').waitFor({ timeout: 15000 }); await shot('5-fragua'); await page.locator('[data-act=templar]').click();
    check(await until(() => window.__nc.useGame.getState().couple.inventory.azurite === 1) && await ev(() => { const j = window.__nc.useGame.getState().crafts.tj; return !j || j.end <= Date.now() + 2000; }), 'fragua: templar gasta uno y la pieza queda lista'); await page.waitForTimeout(400); await shot('5-fragua-templada'); await ev(() => window.__nc.actions.closeFogon());
    // refugio
    await visit('refugio'); await shot('6-refugio'); await btn('Encender la lumbre').click(); check(await done() && /Riega/.test(await text()) && (await nooks()).refugio[uid].n === 1, 'refugio: lumbre y primera nota'); await shot('6-refugio-hecho');
    await patch({ [`nooks.refugio.${uid}`]: { day: '2020-01-01', n: 4 } }); await btn('Encender la lumbre').click(); check(await done() && /Marta ya lo sabe/.test(await text()) && (await couple()).friends.marta.pts >= 8, 'refugio: con las cinco notas, Marta lo sabe'); await shot('6-refugio-notas');
    // muñecos
    await visit('munecos'); check(/Miran hacia/.test(await text()), 'muñecos: dicen hacia dónde miran'); await shot('7-munecos'); await close();
    const p = await ev(async () => { const s = window.__nc.useGame.getState(), { dayUTC } = await import('/src/game/logic.js'); return (await import('/src/game/nooksWild.js')).gazeSpot(s, dayUTC(s.now)); }), c0 = (await couple()).coins; await put(p.x - 0.5, p.z - 0.5); await spot('7-munecos-cavar');
    await tap(p.x, p.z); check(await until(() => window.__nc.useGame.getState().couple.nooks.munecos) && (await couple()).coins >= c0 + 30, 'muñecos: se cava donde miran'); const c1 = (await couple()).coins; await ev(() => { window.__nc.actions.digSnow(); }); await page.waitForTimeout(900); check((await couple()).coins === c1, 'muñecos: dos veces no paga dos');
    // pasadizo
    await visit('pasadizo'); check(/derrumbe/.test(await text()) && await btn('Apuntalar').count() === 0, 'pasadizo: sin las Colinas del Sureste no se pasa ni se cobra'); await shot('8-pasadizo-cerrado');
    await patch({ 'zones.southeast': true }); await until(() => window.__nc.useGame.getState().world.zk.includes('southeast')); await page.waitForTimeout(500); const wood = (await couple()).inventory.wood; await visit('pasadizo'); await shot('8-pasadizo'); await btn('Apuntalar').dblclick(); await btn('Cruzar hasta la mina').waitFor({ timeout: 15000 });
    check((await couple()).inventory.wood === wood - 20, 'pasadizo: se apuntala una vez'); await btn('Cruzar hasta la mina').click(); check(await near(62, 64, 2.5), 'pasadizo: sale en la mina'); await spot('8-mina');
    await ev(() => window.__nc.useGame.getState().set({ panel: 'mine' })); await page.locator('[data-way=pico]').click(); check(await near(...site('pasadizo').front), 'pasadizo: y se vuelve desde la mina');
    // puerta
    await visit('puerta'); await shot('9-puerta'); await btn('Mirar por la cerradura').click(); check(await until(() => window.__nc.useGame.getState().couple.nooks.llave) && await page.locator('.site-panel', { hasText: 'La llave,' }).waitFor({ timeout: 8000 }).then(() => true, () => false), 'puerta: la cerradura da el rumbo de la llave'); await shot('9-puerta-rumbo');
    const k = (await nooks()).llave; await close(); await put(k.x - 0.5, k.z - 0.5); await spot('9-llave'); await tap(k.x, k.z); check(await until(() => window.__nc.useGame.getState().couple.nooks.llave.got), 'puerta: se coge la llave');
    await visit('puerta'); await btn('Abrir la puerta').dblclick(); check(await done() && (await couple()).seeds[(await nooks()).puerta.crop] >= 2, `puerta: 2 semillas de otra estación (${(await nooks()).puerta.crop})`); await shot('9-puerta-abierta');
    }
    if (PART === 'movil') {
    await patch({ 'story.chapter': 8 });
    await page.setViewportSize({ width: 390, height: 780 }); await patch({ nooks: null }); await page.waitForTimeout(500); const wide = [];
    for (const id of WILD) { await visit(id); if (await ev(() => { const m = document.querySelector('.modal'), b = m.querySelector('.modal-body') || m; return b.scrollWidth - b.clientWidth; }) > 1) wide.push(id); await shot(`movil-${id}`); }
    check(!wide.length, `móvil: las diez caben a lo ancho ${wide}`);
    }
  }
  check(errors.length === 0, `sin errores (${errors.slice(0, 3).join(' | ')})`);
} catch (e) { console.log('FALLO:', String(e).slice(0, 900)); ok = false; } finally { await browser.close(); await vite.close(); }
process.exit(ok ? 0 : 1);
