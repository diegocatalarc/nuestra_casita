// e2e con dos jugadores: actividades para dos (remar en Godot y cocinar a dúo).
// Uso: npm run play2   (PART=remo|cocina para lanzar las dos a la vez; SHOTS=carpeta guarda capturas)
import { startVite, launch, startPair } from './harness.mjs';

const SHOTS = process.env.SHOTS, PART = process.env.PART || 'todo';
const failures = [];
const check = (ok, msg) => { if (!ok) failures.push(msg); console.log(`${ok ? 'OK  ' : 'FAIL'} ${msg}`); };
const until = (p, f, arg, timeout = 40_000) => p.waitForFunction(f, arg, { timeout, polling: 100 }).then(() => true).catch(() => false);
const couple = (p) => p.evaluate(() => window.__nc.useGame.getState().couple);

const vite = await startVite();
const browser = await launch();
try {
  const { A, B, errA, errB } = await startPair(browser, vite.url, { extra: '&minitest=1' });
  const act = (p, fn, ...a) => p.evaluate(([f, x]) => window.__nc.actions[f](...x), [fn, a]);
  const free = () => !window.__nc.runtime.me.play;

  if (PART !== 'cocina') {
    await A.evaluate(() => window.__nc.useGame.getState().set({ panel: 'minigames' }));
    await A.click('button:has-text("Invitar a tu pareja")');
    check(await until(B, () => document.querySelector('.duobar.ask.play')?.innerText.includes('remar')), 'a Beto le llega la invitación a remar');
    await B.click('.duobar.ask.play .btn.ghost');
    check(await until(A, free), 'rechazar cancela la invitación');
    await B.waitForTimeout(1700);
    const c0 = await couple(A);
    await act(A, 'proposePlay', 'remo', '20000');
    await B.waitForSelector('.duobar.ask.play'); await B.click('.duobar.ask.play .btn.primary');
    for (const p of [A, B]) await p.waitForSelector('.mini-overlay iframe');
    // espía los mensajes de Godot en cada pantalla
    for (const p of [A, B]) await p.evaluate(() => { window.__net = []; addEventListener('message', (e) => { if (e.data?.type === 'nc-mini') window.__net.push(e.data); }); });
    const running = () => window.__net.some((m) => m.event === 'net' && m.d.p === 'run' && m.d.z > 4);
    check(await until(A, running, null, 100_000), 'Godot arranca en las dos pantallas y empieza la partida');
    if (SHOTS) await Promise.all([A, B].map((p, i) => p.screenshot({ path: `${SHOTS}/remo-${i}.png` })));
    check(await until(B, () => window.__net.some((m) => m.event === 'net' && m.d.n > 0)), 'Beto rema');
    const ends = await Promise.all([A, B].map((p) => until(p, () => !!document.querySelector('.mini-result'), null, 90_000)));
    const [sa, sb] = await Promise.all([A, B].map((p) => p.getAttribute('.mini-result', 'data-score', { timeout: 1000 }).catch(() => null)));
    const last = await A.evaluate(() => window.__net.filter((m) => m.event === 'net').at(-1).d);
    check(ends[0] && ends[1] && sa === sb, `la misma puntuación en las dos pantallas (${sa} / ${sb}); remadas de Ana ${last.na}, a la vez ×${last.sy}, distancia ${last.z}`);
    await A.waitForTimeout(500);
    if (SHOTS) await Promise.all([A, B].map((p, i) => p.screenshot({ path: `${SHOTS}/remo-fin-${i}.png` })));
    const c1 = await couple(A);
    check(c1.coins - (c0.coins || 0) === Math.min(60, sa * 2) && Object.values(c1.minigames.plays)[0].duo === 1, `el premio se cobra una sola vez (+${c1.coins - (c0.coins || 0)} monedas)`);
    await A.click('.mini-close');
    check(await until(B, () => !document.querySelector('.mini-overlay')), 'al salir Ana, a Beto también se le cierra');
  }

  if (PART !== 'remo') {
    await A.evaluate(() => { const { actions } = window.__nc; return actions.commit([{ op: 'set', col: 'buildings', id: 'bk', data: { type: 'kitchen', x: 30, z: 30, w: 4, d: 3, builtAt: 1 } }, { op: 'inc', field: 'inventory.carrot', by: 6 }]); });
    await A.waitForTimeout(300);
    await A.evaluate(() => window.__nc.useGame.getState().set({ panel: 'food' }));
    await A.click('.tabs button:has-text("Cocinar")', { timeout: 30_000 }).catch(async (e) => { if (SHOTS) await A.screenshot({ path: `${SHOTS}/fallo.png` }); throw new Error(`${e.message} ${errA.slice(0, 3)} ${await A.evaluate(() => document.body.innerText.slice(0, 400))}`); });
    if (SHOTS) await A.screenshot({ path: `${SHOTS}/cocina-panel.png` });
    const c0 = await couple(A);
    await A.click('.item:has-text("Sopa de zanahoria") button:has-text("A dúo")');
    check(await until(B, () => document.querySelector('.duobar.ask.play')?.innerText.includes('Sopa')), 'a Beto le llega la invitación a cocinar');
    await B.click('.duobar.ask.play .btn.primary');
    for (const p of [A, B]) await p.waitForSelector('.cookduo canvas');
    await A.waitForTimeout(9000);
    if (SHOTS) await Promise.all([A, B].map((p, i) => p.screenshot({ path: `${SHOTS}/cocina-${i}.png` })));
    await Promise.all([A, B].map((p) => p.waitForSelector('.cook-end', { timeout: 60_000 })));
    const [sa, sb] = await Promise.all([A, B].map((p) => p.getAttribute('.cook-end', 'data-stars')));
    if (SHOTS) await A.screenshot({ path: `${SHOTS}/cocina-fin.png` });
    await A.waitForTimeout(500);
    const c1 = await couple(B), n = c1.inventory.carrotsoup - (c0.inventory.carrotsoup || 0);
    check(sa === sb && +sa >= 2, `las mismas estrellas en las dos pantallas (${sa} / ${sb})`);
    check(n >= 1 && c0.inventory.carrot - c1.inventory.carrot === 2 && c1.dishStars.carrotsoup[`s${sa}`] === n, 'se gastan los ingredientes una vez y el plato queda con estrellas');
    await A.click('.cook-end .btn'); await A.waitForTimeout(500);
    check(await B.isVisible('.cook-end'), 'si Ana cierra el resultado, Beto conserva el suyo');
    await B.click('.cook-end .btn'); await until(B, free);
    const e0 = await B.evaluate(() => { const { useGame, actions } = window.__nc, s = useGame.getState(); actions.commit([{ op: 'patch', data: { [`players.${s.user.uid}.energy`]: 40, [`players.${s.user.uid}.energyAt`]: Date.now(), [`players.${s.user.uid}.full`]: 30, [`players.${s.user.uid}.fullAt`]: Date.now() } }]); return 40; });
    await B.waitForTimeout(400); await act(B, 'eatItem', 'carrotsoup'); await B.waitForTimeout(400);
    const e1 = await B.evaluate(() => { const s = window.__nc.useGame.getState(); return s.couple.players[s.user.uid].energy; });
    check(Math.abs(e1 - e0 - 8 - (sa === '3' ? 15 : 8)) < 1, `comerlo da más energía (+${(e1 - e0).toFixed(1)}, sin estrellas serían 8)`);
    // salir a medias no gasta nada
    const c2 = await couple(A);
    await act(A, 'proposePlay', 'cook', 'carrotsoup'); await B.waitForSelector('.duobar.ask.play'); await B.click('.duobar.ask.play .btn.primary');
    await A.waitForSelector('.cookduo canvas'); await B.waitForTimeout(500); await B.click('.cookduo .mini-close');
    check(await until(A, () => !document.querySelector('.cookduo')) && (await couple(A)).inventory.carrot === c2.inventory.carrot, 'si uno sale a medias, se cancela sin gastar ingredientes');
  }
  check(errA.length + errB.length === 0, `sin errores (${[...errA, ...errB].slice(0, 4).join(' | ')})`);
} catch (e) { check(false, e.message.slice(0, 1200)); } finally { await browser.close(); await vite.close(); }
if (failures.length) { console.log(`\n${failures.length} fallo(s)`); process.exit(1); }
