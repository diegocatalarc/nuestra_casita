// e2e: la Laguna Espejo con dos jugadores: túnel (sin farol y con farol), compuerta, isla, piedra diaria, baño, Balcón, escala, trineo
// (recargando a mitad), y la otra persona ve el trineo y las piedras. SHOTS=carpeta guarda capturas.
import { launch, startVite, startPair } from './harness.mjs';

const SHOTS = process.env.SHOTS || '', A = '/src/game/actions/index.js', S = '/src/game/sierra.js';
const server = await startVite(), browser = await launch();
let ok = true;
const check = (c, msg) => { console.log((c ? 'OK: ' : 'FALLO: ') + msg); if (!c) ok = false; return c; };
try {
  const { A: ana, B: beto, errA, errB } = await startPair(browser, server.url, { viewport: { width: 900, height: 660 } });
  // sin waitForFunction: con una función async da por buena la promesa y no comprueba nada
  const until = async (p, f, arg, ms = 25000) => { for (const end = Date.now() + ms; ;) { if (await p.evaluate(f, arg)) return true; if (Date.now() > end) return false; await p.waitForTimeout(120); } };
  const act = (p, name, ...args) => p.evaluate(async ([A, n, a]) => { (await import(A))[n](...a); }, [A, name, args]);
  const put = (p, k, dx = 0, dz = 0) => p.evaluate(async ([S, k, dx, dz]) => { const { SPOT, SPOT2 } = await import(S), m = window.__nc.runtime.me, q = SPOT2[k] || SPOT[k]; m.x = q.x + dx; m.z = q.z + dz; m.path = []; m.pending = null; }, [S, k, dx, dz]);
  const walk = (p, k) => p.evaluate(async ([A, S, k]) => { const { SPOT2 } = await import(S); (await import(A)).walkTo(Math.floor(SPOT2[k].x), Math.floor(SPOT2[k].z)); }, [A, S, k]);
  const near = (p, k, d = 1.7, ms = 40000) => until(p, async ([S, k, d]) => { const { SPOT2 } = await import(S), m = window.__nc.runtime.me; return Math.hypot(m.x - SPOT2[k].x, m.z - SPOT2[k].z) < d; }, [S, k, d], ms);
  const give = (p, items) => p.evaluate(async (q) => { const { useGame, backend } = window.__nc; await backend.getBackend().write(useGame.getState().coupleId, Object.entries(q).map(([k, by]) => ({ op: 'inc', field: `inventory.${k}`, by }))); }, items);
  const write = (p, data) => p.evaluate(async (data) => { const { useGame, backend } = window.__nc; await backend.getBackend().write(useGame.getState().coupleId, [{ op: 'patch', data }]); }, data);
  const inv = (p, k) => p.evaluate((k) => window.__nc.useGame.getState().couple.inventory?.[k] || 0, k);
  const sierra = (p, k) => p.evaluate((k) => k.split('.').reduce((o, q) => o?.[q], window.__nc.useGame.getState().couple.sierra), k);
  const said = (p, txt, ms = 6000) => p.waitForSelector(`text=${txt}`, { timeout: ms }).then(() => true, () => false);
  const shot = async (p, n, zoom = 50) => { if (!SHOTS) return; await p.evaluate((z) => { window.__camTarget.zoom = z; }, zoom); await p.waitForTimeout(2500); await p.screenshot({ path: `${SHOTS}/${n}.png` }); };
  /** Clic de verdad en un punto del mundo: se proyecta como lo hace la cámara (paralela, siguiendo al personaje quieto). */
  const click = async (p, x, y, z) => {
    await p.waitForTimeout(2200); // la cámara llega
    const q = await p.evaluate(async ([S, x, y, z]) => { const { groundY } = await import(S), { me, cam } = window.__nc.runtime, d = [x - me.x, y - groundY(me.x, me.z), z - me.z], P = 0.66, s = Math.sin(cam.yaw), c = Math.cos(cam.yaw); return [cam.zoom * (d[0] * c - d[2] * s), cam.zoom * (Math.cos(P) * d[1] - Math.sin(P) * (d[0] * s + d[2] * c))]; }, [S, x, y, z]);
    const b = await p.locator('canvas').first().boundingBox(); await p.mouse.click(b.x + b.width / 2 + q[0], b.y + b.height / 2 - q[1]);
  };
  const L = await ana.evaluate(async (S) => { const m = await import(S); return { LAKE: { ...m.LAKE, track: 0 }, L3: m.LADDER3, len: m.TRACK_LEN }; }, S), { wheel, hito, pool, sled } = L.LAKE;
  const idA = await ana.evaluate(() => window.__nc.useGame.getState().user.uid), idB = await beto.evaluate(() => window.__nc.useGame.getState().user.uid);
  for (const p of [ana, beto]) await p.addStyleTag({ content: '.tutorial,.objective{display:none!important}' });

  // túnel
  await put(ana, 'tunW'); await act(ana, 'enterTunnel', 'tunW');
  check(await said(ana, 'sin una luz', 20000), 'sin farol, el túnel no deja pasar');
  check(await near(ana, 'tunW', 1.5, 1500), 'y Ana sigue en el camino');
  await write(ana, { 'sierra.lamp': 1 }); await ana.waitForTimeout(500);
  await act(ana, 'enterTunnel', 'tunW'); check(await near(ana, 'tunE', 1), 'con el farol se llega a la laguna');
  await ana.waitForTimeout(4000);

  // compuerta
  const none = await ana.evaluate(async () => { const { useGame, backend } = window.__nc, s = useGame.getState(); await backend.getBackend().write(s.coupleId, [{ op: 'patch', data: { 'inventory.wood': 4, 'inventory.stone': 0, 'inventory.cloth': 0 } }]); return true; });
  await walk(ana, 'sluice'); check(await near(ana, 'sluice', 1.2, 60000), 'se anda hasta la compuerta');
  await click(ana, wheel[0], wheel[1] - 0.2, wheel[2]);
  check(none && await said(ana, 'Os falta: 🪵 6 · 🪨 8'), 'sin materiales, un clic en la compuerta dice lo que falta'); check(!(await sierra(ana, 'lake')), 'y no se abre');
  await act(ana, 'putStone'); await ana.waitForTimeout(800); check(!(await sierra(ana, 'hito')), 'con el agua alta no se puede poner piedra');
  await give(ana, { wood: 20, stone: 12, cloth: 4 }); await ana.waitForTimeout(400);
  await click(ana, wheel[0], wheel[1] - 0.2, wheel[2]);
  check(await until(ana, () => !!window.__nc.useGame.getState().couple.sierra?.lake), 'con madera y piedra, el clic la abre');
  check(await inv(ana, 'wood') === 14 && await inv(ana, 'stone') === 4, 'cobra 10 de madera y 8 de piedra');
  await act(ana, 'openSluice'); await ana.waitForTimeout(500); check(await inv(ana, 'wood') === 14, 'y no vuelve a cobrar');

  // isla y piedra
  await ana.waitForTimeout(3500); await walk(ana, 'hito'); check(await near(ana, 'hito', 1.3, 60000), 'se cruza la calzada hasta la isla');
  await click(ana, hito[0], hito[1] + 0.4, hito[2]);
  check(await until(ana, (u) => window.__nc.useGame.getState().couple.sierra?.hito?.[u]?.n === 1, idA), 'un clic en el hito pone la piedra'); check(await inv(ana, 'stone') === 3, 'y gasta una');
  await ana.waitForTimeout(3300); await click(ana, hito[0], hito[1] + 0.4, hito[2]);
  check(await said(ana, 'ya está puesta'), 'la segunda del día no deja'); check(await sierra(ana, `hito.${idA}.n`) === 1 && await inv(ana, 'stone') === 3, 'ni la cuenta ni la cobra');
  // con 9 puestas, los dos pulsan a la vez: el adorno sale una sola vez
  await write(ana, { [`sierra.hito.${idA}`]: { n: 5, d: '2020-01-01' }, [`sierra.hito.${idB}`]: { n: 4, d: '2020-01-01' } });
  await put(beto, 'hito', 0, 1); await put(ana, 'hito'); await beto.waitForTimeout(3500);
  await Promise.all([act(ana, 'putStone'), act(beto, 'putStone')]);
  check(await until(beto, ([a, b]) => { const h = window.__nc.useGame.getState().couple.sierra.hito; return h[a].n === 6 && h[b].n === 5; }, [idA, idB]), 'los dos ponen la suya a la vez');
  await ana.waitForTimeout(1200); for (const [p, n] of [[ana, 'Ana'], [beto, 'Beto']]) check(await inv(p, 'd_stonelantern') === 1, `${n} ve un solo farolillo de regalo`);
  check(await until(beto, () => document.querySelector('.hito-tag')?.textContent.includes('Ana ✅') && document.querySelector('.hito-tag').textContent.includes('11'), null, 8000), 'Beto ve en el cartel que Ana ha pasado hoy'); await shot(beto, 'hito-beto');

  // termas
  await write(ana, { [`players.${idA}.energy`]: 40, [`players.${idA}.energyAt`]: Date.now() }); await put(ana, 'bath'); await put(beto, 'bath', 0, 1); await click(ana, pool[0], pool[1], pool[2]);
  check(await until(ana, () => !!window.__nc.runtime.me.soak), 'un clic en la poza y Ana se mete');
  const en = () => ana.evaluate((u) => window.__nc.useGame.getState().couple.players[u].energy, idA); await ana.waitForTimeout(500);
  const e1 = await en(); check(e1 > 53 && e1 < 56, `el baño da 15 de energía (${e1.toFixed(1)})`);
  check(await until(beto, (u) => window.__nc.runtime.others[u]?.anim === 'soak', idA), 'Beto la ve en el agua');
  await act(beto, 'takeBath'); check(await until(ana, (u) => window.__nc.runtime.others[u]?.anim === 'soak' && window.__nc.useGame.getState().fx.some((f) => f.text === '💗'), idB, 9000), 'con los dos dentro salen corazones');
  const hearts = await ana.evaluate(() => window.__nc.useGame.getState().couple.heartsTotal); await ana.waitForTimeout(2500); check(hearts === await ana.evaluate(() => window.__nc.useGame.getState().couple.heartsTotal), 'pero no suman cariño'); await shot(ana, 'bano-dos');
  await walk(ana, 'bath'); check(await until(ana, () => !window.__nc.runtime.me.soak), 'al andar se sale'); await ana.waitForTimeout(3200);
  await act(ana, 'takeBath'); await ana.waitForTimeout(800); check(Math.abs(await en() - e1) < 1, 'el segundo baño no da más energía');

  // Balcón y escala
  await act(beto, 'walkTo', 148, 204); await walk(ana, 'top'); check(await near(ana, 'top', 1.7, 90000), 'se sube andando al Balcón');
  await ana.evaluate((l) => { const m = window.__nc.runtime.me; m.x = l.x; m.z = l.z[0]; m.path = []; }, L.L3); await act(ana, 'useLadder', 2); check(await said(ana, 'echarla desde arriba'), 'desde abajo la escala está recogida');
  await ana.evaluate((l) => { const m = window.__nc.runtime.me; m.x = l.x; m.z = l.z[3] - 0.3; m.path = []; }, L.L3);
  await act(ana, 'useLadder', 2); check(await said(ana, 'cuerda larga'), 'sin cuerda, avisa'); await write(ana, { 'sierra.rope': 1 }); await ana.waitForTimeout(300);
  await act(ana, 'useLadder', 2); check(await until(ana, () => !!window.__nc.useGame.getState().couple.sierra?.l2), 'con la cuerda se echa'); await ana.waitForTimeout(1500);
  await act(ana, 'useLadder', 2); check(await until(ana, (z) => window.__nc.runtime.me.z > z - 0.3 && !window.__nc.runtime.me.climb, L.L3.z[0], 30000), 'y se baja hasta la orilla');

  // trineo
  await write(ana, { 'inventory.wood': 2 }); await put(beto, 'top', -6, 0); await put(ana, 'sled'); await click(ana, sled.p[0], sled.p[1] + 0.4, sled.p[2]); check(await said(ana, 'Os falta: 🪵 6'), 'sin madera, dice lo que falta');
  await give(ana, { wood: 10 }); await ana.waitForTimeout(300); await act(ana, 'useSled'); check(await until(ana, () => !!window.__nc.useGame.getState().couple.sierra?.sled), 'el trineo se arregla');
  check(await inv(ana, 'wood') === 4, 'cobra 8 de madera'); await put(beto, 'bath'); await ana.waitForTimeout(3000);
  await click(ana, sled.p[0], sled.p[1] + 0.4, sled.p[2]); check(await until(ana, () => !!window.__nc.runtime.me.sled?.go), 'otro clic y Ana baja');
  const t0 = Date.now();
  check(await until(beto, async ([S, u]) => { const { trackAt, trackNear } = await import(S), o = window.__nc.runtime.others[u]; if (o?.anim !== 'sled') return false; const p = trackAt(trackNear(o.x, o.z)); return p.y < 15 && Math.hypot(p.x - o.x, p.z - o.z) < 1.2; }, [S, idA]), 'Beto ve a Ana bajar por la pista');
  await act(ana, 'walkTo', 146, 185); check(await ana.evaluate(() => !!window.__nc.runtime.me.sled), 'a media bajada un toque en el suelo no la saca del trineo');
  check(await near(ana, 'goal', 1.6, 40000), 'llega al prado'); const secs = (Date.now() - t0) / 1000; check(secs > 6 && secs < 40, `en ${secs.toFixed(0)} s (aquí, con pocos fotogramas)`);
  check(await until(beto, async ([S, u]) => { const { SPOT2 } = await import(S), o = window.__nc.runtime.others[u]; return o.anim !== 'sled' && Math.hypot(o.x - SPOT2.goal.x, o.z - SPOT2.goal.z) < 2; }, [S, idA]), 'y Beto la ve abajo, de pie');
  await walk(ana, 'tunW'); await ana.waitForTimeout(300); check(await until(ana, async (S) => { const { SPOT2 } = await import(S), m = window.__nc.runtime.me; return Math.hypot(m.x - SPOT2.goal.x, m.z - SPOT2.goal.z) > 2; }, S), 'desde la meta se puede andar');

  // juntos
  await put(ana, 'sled', -1, 0); await put(beto, 'sled', -1.5, 0.8); await ana.waitForTimeout(1500);
  await act(ana, 'useSled'); check(await until(beto, (u) => window.__nc.runtime.others[u]?.anim === 'sledw', idA), 'con Beto al lado, el trineo espera');
  await act(beto, 'useSled'); check(await until(ana, (u) => window.__nc.runtime.me.sled?.go && window.__nc.runtime.others[u]?.anim === 'sledb', idB), 'Beto se sube detrás y salen'); if (SHOTS) await ana.screenshot({ path: `${SHOTS}/trineo-dos.png` });
  check(await near(ana, 'goal', 2, 40000) && await near(beto, 'goal', 2, 40000), 'llegan los dos');

  // cerrar a mitad
  await put(ana, 'sled'); await put(beto, 'bath'); await ana.waitForTimeout(1500); await act(ana, 'useSled'); check(await until(ana, () => window.__nc.runtime.me.sled?.s > 20), 'Ana vuelve a bajar');
  await ana.reload({ waitUntil: 'domcontentloaded' }); await ana.waitForSelector('.toolbar', { timeout: 120000 }); await ana.waitForFunction(() => !!window.__nc?.runtime?.me && !!window.__nc.useGame.getState().world, null, { timeout: 60000 }); await ana.waitForTimeout(3000);
  const back = await ana.evaluate(async () => { const m = window.__nc.runtime.me, { blockedPoint, findPath } = await import('/src/game/movement.js'); return { free: !blockedPoint(m.x, m.z), out: !!findPath(m.x, m.z, Math.floor(m.x) + 3, Math.floor(m.z) + 2, 1.5), sled: !!m.sled }; });
  check(back.free && back.out && !back.sled, 'tras recargar a mitad de la bajada, aparece en un sitio donde se puede andar');
  check(await until(beto, (u) => window.__nc.runtime.others[u]?.anim !== 'sled', idA), 'y Beto ya no la ve en el trineo');
  await put(ana, 'sled'); await ana.waitForTimeout(3500); await act(ana, 'useSled'); await until(ana, () => window.__nc.runtime.me.sled?.s > 20);
  await ana.evaluate(() => window.__nc.useGame.setState({ phase: 'setup' })); await ana.waitForTimeout(800); // lo que pasa al cambiar de casita: la escena se cierra
  check(await near(ana, 'goal', 1.6, 3000) && await ana.evaluate(() => !window.__nc.runtime.me.sled), 'si se cambia de casita a mitad, queda en la meta');
  await ana.evaluate(() => window.__nc.useGame.setState({ phase: 'game' })); await ana.waitForTimeout(3500);
  // un minijuego abierto para los fotogramas: el trineo no se queda a medias
  await put(ana, 'sled'); await ana.waitForTimeout(3500); await act(ana, 'useSled'); await until(ana, () => window.__nc.runtime.me.sled?.s > 20);
  await ana.evaluate(() => window.__nc.useGame.getState().set({ miniPlaying: true }));
  check(await until(ana, () => !window.__nc.runtime.me.sled, null, 5000) && await near(ana, 'goal', 1.6, 3000), 'al abrir un minijuego a mitad, se baja en la meta');
  check(await until(beto, (u) => !/^sled/.test(window.__nc.runtime.others[u]?.anim || ''), idA, 8000), 'y Beto puede usar el trineo');
  await ana.evaluate(() => window.__nc.useGame.getState().set({ miniPlaying: false }));
  // los dos pagan el puente en el mismo instante: se cobra una vez
  await give(ana, { wood: 40, cloth: 9 }); await ana.waitForTimeout(600); const w0 = await inv(ana, 'wood'); for (const p of [ana, beto]) await p.evaluate(async () => { const { SPOT } = await import('/src/game/sierra.js'); Object.assign(window.__nc.runtime.me, { x: SPOT.bridgeE.x, z: SPOT.bridgeE.z, path: [] }); });
  await ana.waitForTimeout(500); await Promise.all([act(ana, 'fixBridge'), act(beto, 'fixBridge')]); await ana.waitForTimeout(1500);
  check(await inv(ana, 'wood') === w0 - 12 && await inv(beto, 'wood') === w0 - 12, 'los dos arreglan el puente a la vez y se cobra una sola vez');
  // otra casita desde la laguna: se empieza en la puerta, no encerrado en el circo
  await put(ana, 'bath'); await ana.waitForTimeout(500); await ana.evaluate(() => window.__nc.useGame.getState().set({ panel: 'help' }));
  await ana.getByRole('button', { name: /Empezar una casita nueva/ }).evaluate((b) => b.click()); await ana.getByRole('button', { name: /^Sí/ }).evaluate((b) => b.click()); // sin esperar a que la ventana deje de animarse
  check(await until(ana, async () => { const { SPAWN } = await import('/src/game/constants.js'), m = window.__nc.runtime.me; return window.__nc.useGame.getState().phase === 'setup' && Math.hypot(m.x - SPAWN.x, m.z - SPAWN.z) < 0.5; }, null, 15000), 'al empezar otra casita se vuelve a la puerta');
  const errors = [...errA, ...errB]; if (errors.length) { console.log('errores de página:', errors.slice(0, 5)); ok = false; }
} finally { await browser.close(); await server.close(); }
process.exit(ok ? 0 : 1);
