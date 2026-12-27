// e2e: materiales de la Sierra y muebles de montaña con dos jugadores: recoger alerce, pizarra y brezo con clics de verdad, fabricar los
// tres muebles, colocarlos, encender y apagar la estufa, sentarse los dos en el banco y el té del día. SHOTS=carpeta guarda capturas.
import { launch, startVite, startPair } from './harness.mjs';

const SHOTS = process.env.SHOTS || '', S = '/src/game/sierra.js';
const server = await startVite(), browser = await launch();
let ok = true;
const check = (c, msg) => { console.log((c ? 'OK: ' : 'FALLO: ') + msg); if (!c) ok = false; return c; };
try {
  const { A: ana, B: beto, errA, errB } = await startPair(browser, server.url, { viewport: { width: 900, height: 660 } });
  // sin waitForFunction: con una función async da por buena la promesa y no comprueba nada
  const until = async (p, f, arg, ms = 25000) => { for (const end = Date.now() + ms; ;) { if (await p.evaluate(f, arg)) return true; if (Date.now() > end) return false; await p.waitForTimeout(120); } };
  const put = (p, x, z) => p.evaluate(([x, z]) => { const m = window.__nc.runtime.me; Object.assign(m, { x, z, path: [], pending: null }); }, [x, z]);
  const write = (p, data) => p.evaluate(async (data) => { const { useGame, backend } = window.__nc; await backend.getBackend().write(useGame.getState().coupleId, [{ op: 'patch', data }]); }, data);
  const inv = (p, k) => p.evaluate((k) => window.__nc.useGame.getState().couple.inventory?.[k] || 0, k);
  const said = (p, txt, ms = 9000) => p.waitForSelector(`text=${txt}`, { timeout: ms }).then(() => true, () => false);
  const set = (p, o) => p.evaluate((o) => window.__nc.useGame.getState().set(o), o);
  const shot = async (p, n, zoom = 50) => { if (!SHOTS) return; await p.evaluate((z) => { window.__camTarget.zoom = z; }, zoom); await p.waitForTimeout(2500); await p.screenshot({ path: `${SHOTS}/${n}.png` }); };
  /** Clic de verdad en un punto del mundo: se proyecta como lo hace la cámara (paralela, siguiendo al personaje quieto). */
  const click = async (p, x, y, z, wait = 2200) => {
    await p.waitForTimeout(wait); // la cámara llega
    const q = await p.evaluate(async ([S, x, y, z]) => { const { groundY } = await import(S), { me, cam } = window.__nc.runtime, d = [x - me.x, y - groundY(me.x, me.z), z - me.z], P = 0.66, s = Math.sin(cam.yaw), c = Math.cos(cam.yaw); return [cam.zoom * (d[0] * c - d[2] * s), cam.zoom * (Math.cos(P) * d[1] - Math.sin(P) * (d[0] * s + d[2] * c))]; }, [S, x, y, z]);
    const b = await p.locator('canvas').first().boundingBox(), at = [b.x + b.width / 2 + q[0], b.y + b.height / 2 - q[1]]; await p.mouse.move(...at); await p.waitForTimeout(150); await p.mouse.click(...at);
  };
  const [idA, idB] = await Promise.all([ana, beto].map((p) => p.evaluate(() => window.__nc.useGame.getState().user.uid)));
  for (const p of [ana, beto]) await p.addStyleTag({ content: '.tutorial,.objective{display:none!important}' });

  const see = () => ana.evaluate(() => [...document.querySelectorAll('.item h3')].find((q) => q.textContent.includes('Estufa de pizarra'))?.scrollIntoView({ block: 'center' }));

  // --- recoger los tres materiales en la Sierra
  await write(ana, { 'sierra.bridge': 1, 'sierra.lamp': 1, 'sierra.lake': 1 }); await ana.waitForTimeout(500);
  /** El nodo más despejado de ese tipo (nada recogible ni alto cerca) y una casilla libre desde la que ir a por él. */
  const pick = (type) => ana.evaluate(async ([S, type]) => {
    const { TREES, sierraWoods, groundY } = await import(S), { tileBlocked } = await import('/src/game/movement.js'), w = sierraWoods(window.__nc.useGame.getState().world.tiles), out = [];
    for (const [i, n] of w) { if (n.type !== type) continue;
      const o = TREES[i], room = Math.min(...TREES.map((q, j) => (j === i ? 99 : Math.hypot(q.x - o.x, q.z - o.z) / (q.z > o.z ? 1.6 : 1))));
      for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const x = n.x + a + 0.5, z = n.z + b + 0.5, d = Math.hypot(x - o.x, z - o.z); if (d > 1.2 && d < 2.4 && !tileBlocked(n.x + a, n.z + b) && Math.abs(groundY(x, z) - o.y) < 0.8) out.push({ s: room - Math.abs(z - o.z - 1) * 0.1, i, key: n.key, x: o.x, y: o.y, z: o.z, k: o.s, from: { x, z } }); } }
    return out.sort((p, q) => q.s - p.s)[0];
  }, [S, type]);
  for (const [type, name, h] of [['larch', 'un pino dorado da alerce', 0.7], ['slate', 'una piedra azulada da pizarra', 0.25], ['heather', 'una mata morada da brezo', 0.2]]) {
    const n = await pick(type), before = await inv(ana, 'wood') + await inv(ana, 'stone');
    await put(ana, n.from.x, n.from.z); await ana.waitForTimeout(1500); await shot(ana, `${type}-antes`, 60);
    await click(ana, n.x, n.y + h, n.z);
    const got = await until(ana, (k) => (window.__nc.useGame.getState().couple.inventory?.[k] || 0) > 0, type, 9000), q = await inv(ana, type);
    check(got && q >= 1 && q <= 2, `un clic en ${name} (${q})`); check(await inv(ana, 'wood') + await inv(ana, 'stone') === before, '  y ni madera ni piedra');
    const left = await ana.evaluate((k) => (window.__nc.useGame.getState().nodes[k]?.until - Date.now()) / 60000, n.key); check(left > 58 && left <= 60.1, `  vuelve en 60 min (${left.toFixed(1)})`);
    await ana.waitForTimeout(1200); await shot(ana, `${type}-despues`, 60);
    if (type === 'heather') {
      const p0 = await ana.evaluate(() => ({ ...window.__nc.runtime.me, path: 0 })); await put(ana, n.from.x, n.from.z); await click(ana, n.x, n.y + h, n.z); await ana.waitForTimeout(2500);
      check(!!p0 && await inv(ana, type) === q, '  donde estaba la mata, otro clic no da nada');
    }
  }
  await set(ana, { panel: 'inventory' }); await ana.waitForTimeout(700);
  check(await said(ana, 'Matas de brezo de la Sierra') && await said(ana, 'Pinos dorados de la Laguna Espejo'), 'la mochila dice de dónde salen'); await shot(ana, 'mochila');
  check(!/NaN|undefined/.test(await ana.locator('.modal').innerText()), 'sin textos rotos en la mochila');
  await set(ana, { panel: 'market' }); check(await said(ana, 'Vended lo que os sobre') && !/Alerce|Pizarra|Brezo|NaN|undefined/.test(await ana.locator('.modal').innerText()), 'el mercado no los compra');
  if (SHOTS) { await ana.setViewportSize({ width: 390, height: 760 }); await set(ana, { panel: 'inventory' }); await shot(ana, 'mochila-390'); await ana.setViewportSize({ width: 900, height: 660 }); }

  // --- fabricar los tres
  await write(ana, { 'inventory.larch': 16, 'inventory.slate': 11, 'inventory.heather': 7, 'inventory.cloth': 2 }); await put(ana, 24, 24); await set(ana, { panel: null });
  const bench3 = (recipe) => ana.evaluate(async (r) => (await import('/src/game/actions/index.js')).openMesa({ recipe: r }), recipe); // va a la mesa de trabajo y la deja puesta
  for (const [n, id, r] of [['Estufa de pizarra', 'd_slatestove', 's_slatestove'], ['Banco de alerce para dos', 'd_larchbench', 's_larchbench'], ['Mesita del té de montaña', 'd_teatable', 's_teatable']]) {
    await bench3(r); await ana.waitForSelector('.mesa-fab.go', { timeout: 30000 }); await ana.waitForTimeout(600); if (id === 'd_slatestove') await shot(ana, 'fabricar');
    await ana.locator('.mesa-fab').evaluate((b) => b.click());
    await ana.waitForTimeout(500); // el tiempo de fabricación se adelanta escribiendo la hora de fin
    const dur = await ana.evaluate(async () => { const { useGame, backend } = window.__nc, s = useGame.getState(), j = Object.values(s.crafts).find((q) => q.state === 'work'); if (!j) return 0; await backend.getBackend().write(s.coupleId, [{ op: 'set', col: 'crafts', id: j.id, data: { end: Date.now() } }]); return j.dur; });
    check(dur >= 45 && dur <= 60 && await until(ana, (k) => window.__nc.useGame.getState().couple.inventory?.[k] === 1, id, 9000), `se fabrica y llega solo: ${n} (${dur} s)`);
  }
  check((await Promise.all(['larch', 'slate', 'heather', 'cloth'].map((k) => inv(ana, k)))).every((v) => v === 0), 'gastan justo lo que dicen sus recetas');

  // --- colocarlos, con el modo de decorar y clics
  await ana.locator('.mesa-pill.exit').evaluate((b) => b.click()); await set(ana, { panel: null });
  const base = await ana.evaluate(async () => { const { validateDecor } = await import('/src/game/logic.js'), s = window.__nc.useGame.getState(), fits = (t, x, z) => validateDecor(s.world, s, t, x, z, 0, null, Date.now()).ok;
    for (let r = 1; r < 14; r++) for (let z = 24 - r; z <= 24 + r; z++) for (let x = 24 - r; x <= 24 + r; x++) if (fits('d_slatestove', x, z) && fits('d_larchbench', x + 2, z) && fits('d_teatable', x + 1, z + 2) && [0, 1, 2, 3].every((i) => fits('d_teatable', x + i - 0.5, z + 1) && fits('d_teatable', x + i - 0.5, z + 2) && fits('d_teatable', x + i - 0.5, z + 3))) return { x, z }; return null; });
  const at = { d_slatestove: [base.x, base.z], d_larchbench: [base.x + 2, base.z], d_teatable: [base.x + 1, base.z + 2] };
  for (const [k, [x, z]] of Object.entries(at)) {
    await put(ana, base.x + 1, base.z + 1.2); await set(ana, { tool: 'decor', decorSel: k, decorRot: 0, decorVariant: 0, selId: null }); await click(ana, x, 0, z);
    if (k === 'd_slatestove') await shot(ana, 'colocar', 70);
    check(await until(ana, (k) => Object.values(window.__nc.useGame.getState().decor).some((o) => o.type === k), k, 6000) && await inv(ana, k) === 0, `se coloca ${k}`);
  }
  await set(ana, { tool: 'interact', decorSel: null }); await put(beto, base.x + 1.6, base.z + 1.1); await ana.waitForTimeout(1500);
  const doc = (p, k) => p.evaluate((k) => { const o = Object.values(window.__nc.useGame.getState().decor).find((q) => q.type === k); return o && { id: o.id, x: o.x, z: o.z, off: !!o.off }; }, k);
  const stove = await doc(ana, 'd_slatestove'), bench = await doc(ana, 'd_larchbench'), tea = await doc(ana, 'd_teatable');

  // --- estufa: la enciende y la apaga uno, lo ve el otro
  check(!(await doc(beto, 'd_slatestove')).off, 'la estufa empieza encendida para los dos'); await put(ana, stove.x, stove.z + 1.3);
  await click(ana, stove.x, 0.6, stove.z + 0.3); check(await until(beto, (id) => window.__nc.useGame.getState().decor[id].off === true, stove.id), 'Ana la apaga con un clic y Beto la ve apagada');
  await click(ana, stove.x, 0.6, stove.z + 0.3); check(await until(beto, (id) => window.__nc.useGame.getState().decor[id].off === false, stove.id), 'otro clic y Beto la ve encendida');

  // --- banco: los dos tocan a la vez
  await put(ana, bench.x - 0.3, bench.z + 1.2); await put(beto, bench.x + 0.3, bench.z + 1.2); await beto.waitForTimeout(500);
  await Promise.all([click(ana, bench.x, 0.5, bench.z + 0.15), click(beto, bench.x, 0.5, bench.z + 0.15)]);
  check(await until(ana, () => !!window.__nc.runtime.me.bench, null, 9000) && await until(beto, () => !!window.__nc.runtime.me.bench, null, 9000), 'los dos se sientan');
  check(await until(ana, (u) => window.__nc.runtime.others[u]?.anim === 'bench', idB) && await until(beto, (u) => window.__nc.runtime.others[u]?.anim === 'bench', idA), 'y cada uno ve al otro sentado');
  await ana.waitForTimeout(800); const gap = await ana.evaluate((u) => { const { me, others } = window.__nc.runtime, o = others[u]; return { d: Math.hypot(me.x - o.x, me.z - o.z), rot: [me.rot, o.rot] }; }, idB);
  check(gap.d > 0.6 && gap.d < 0.8 && gap.rot.every((r) => Math.abs(r) < 0.01), `en lados distintos y mirando al frente (${gap.d.toFixed(2)})`); await shot(ana, 'banco-dos', 88);
  await beto.keyboard.down('KeyS'); await beto.waitForTimeout(500); await beto.keyboard.up('KeyS'); check(await until(ana, (u) => window.__nc.runtime.others[u]?.anim !== 'bench', idB, 8000) && await beto.evaluate(() => !window.__nc.runtime.me.bench), 'Beto anda y se levanta'); check(await ana.evaluate(() => !!window.__nc.runtime.me.bench), 'y Ana sigue sentada'); await shot(ana, 'banco-uno', 80);

  // --- té: uno al día cada uno
  await write(ana, Object.fromEntries([idA, idB].flatMap((u) => [[`players.${u}.energy`, 40], [`players.${u}.energyAt`, Date.now()]]))); await ana.waitForTimeout(400);
  const en = (u) => ana.evaluate((u) => window.__nc.useGame.getState().couple.players[u].energy, u);
  for (const [p, u, n, dx] of [[ana, idA, 'Ana', -0.9], [beto, idB, 'Beto', 0.9]]) {
    await p.evaluate(() => { window.__nc.runtime.me.bench = null; }); await put(p, tea.x + dx, tea.z + 0.9); await click(p, tea.x, 0.55, tea.z + 0.1);
    check(await until(p, (u) => !!window.__nc.useGame.getState().couple.tea?.[u], u, 9000), `${n} toma el té`); const e = await en(u); check(e > 48.5 && e <= 50, `  +10 de energía (${e.toFixed(1)})`);
    await click(p, tea.x, 0.55, tea.z + 0.1); check(await said(p, 'ya te lo has tomado'), '  el segundo, un aviso'); check(Math.abs(await en(u) - e) < 0.01, '  y no suma');
  }
  await shot(ana, 'mesita', 88);
  // --- al quitarlo vuelve a la mochila
  await set(ana, { tool: 'decor', decorSel: null, selId: tea.id }); await ana.waitForTimeout(300); await ana.keyboard.press('KeyX');
  check(await until(ana, () => window.__nc.useGame.getState().couple.inventory.d_teatable === 1, null, 8000) && !(await doc(ana, 'd_teatable')), 'al quitar la mesita vuelve a la mochila');
  const errors = [...errA, ...errB]; if (errors.length) { console.log('errores de página:', errors.slice(0, 5)); ok = false; }
} finally { await browser.close(); await server.close(); }
process.exit(ok ? 0 : 1);
