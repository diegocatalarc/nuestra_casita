// e2e con dos jugadores: animaciones de pareja (proponer, aceptar, colocarse, ir de la mano, rechazar) y cámara + álbum.
// Uso: npm run duo   (SHOTS=carpeta guarda capturas)
import { startVite, launch, newContext, watchErrors, startGame } from './harness.mjs';

const SHOTS = process.env.SHOTS;
const PART = process.env.PART || 'todo'; // 'corta' | 'larga' | 'fotos': se pueden lanzar a la vez
const failures = [];
const check = (ok, msg) => { if (!ok) failures.push(msg); console.log(`${ok ? 'OK  ' : 'FAIL'} ${msg}`); };
const until = (p, f, arg, timeout = 25_000) => p.waitForFunction(f, arg, { timeout, polling: 100 }).then(() => true).catch(() => false);
const state = (p) => p.evaluate(() => { const { me, others } = window.__nc.runtime; const o = Object.values(others)[0]; return { me: { x: me.x, z: me.z, rot: me.rot, duo: me.duo?.state }, o: o && { x: o.x, z: o.z, anim: o.anim } }; });

const vite = await startVite();
const browser = await launch();
try {
  const ctx = await newContext(browser, { viewport: { width: 700, height: 560 } });
  const A = await ctx.newPage(); const errA = watchErrors(A);
  await startGame(A, vite.url, { name: 'Ana' });
  const code = await A.evaluate(() => window.__nc.useGame.getState().couple.inviteCode);
  const B = await ctx.newPage(); const errB = watchErrors(B);
  await B.goto(`${vite.url}/?hour=12&weather=clear&debug=1`, { waitUntil: 'domcontentloaded' });
  await B.fill('input[placeholder="Tu nombre"]', 'Beto');
  await B.click('button.btn.big:not(.primary)');
  await B.fill('input[placeholder="CÓDIGO"]', code);
  await B.click('button:has-text("Unirme")');
  await B.click('.btn.primary.big:has-text("Empezar")', { force: true, timeout: 90_000 });
  for (const p of [A, B]) {
    await p.waitForFunction(() => !!window.__nc?.runtime?.me, null, { timeout: 60_000 });
    await p.evaluate(() => window.__nc.useGame.getState().set({ tutorialSkip: true, panel: null }));
  }
  const online = () => window.__nc.useGame.getState().partner.online && Object.values(window.__nc.runtime.others).some((o) => o.online);
  check(await until(A, online) && await until(B, online), 'se ven los dos');
  const place = async () => {
    const at = await A.evaluate(() => { const m = window.__nc.runtime.me; m.path = []; return [m.x, m.z]; });
    await B.evaluate(([x, z]) => { const m = window.__nc.runtime.me; m.x = x + 2.5; m.z = z; m.path = []; }, at);
    await A.waitForTimeout(600);
  };
  const zoom = (z) => A.evaluate((v) => { window.__camTarget.zoom = v; }, z);
  const on = () => window.__nc.runtime.me.duo?.state === 'on';
  await place();

  if (PART !== 'fotos') {
  const KINDS = { corta: ['hug', 'five', 'kiss'], larga: ['dance', 'hands'], todo: ['hug', 'kiss', 'five', 'dance', 'hands'] }[PART];
  const hold = (v) => Promise.all([A, B].map((p) => p.evaluate((x) => { const d = window.__nc.runtime.me.duo; if (d?.t0) d.t0 = x ? performance.now() + 1e7 : -1e7; }, v))); // congela / agota el reloj: aquí se dibuja a pocos fotogramas por segundo
  for (const kind of KINDS) {
    if (kind === 'hug') {
      await A.click('button[aria-label="Emotes"]'); await A.click('.duo-pick button[aria-label="Abrazo de dos"]');
      check(await until(B, () => document.querySelector('.duobar.ask')?.innerText.includes('Ana')), 'a Beto le sale la propuesta de Ana');
    } else { await A.evaluate((k) => window.__nc.actions.proposeDuo(k), kind); await until(B, () => !!window.__nc.useGame.getState().duoAsk); }
    const h0 = await A.evaluate(() => window.__nc.useGame.getState().couple.hearts);
    await B.click('.duobar.ask .btn.primary');
    const both = await Promise.all([until(A, on), until(B, on)]);
    if (kind !== 'hands') await hold(true);
    const near = (k) => { const { me, others } = window.__nc.runtime, o = Object.values(others)[0], d = Math.hypot(me.x - o.x, me.z - o.z); return d > 0.6 && d < 1.05 && o.anim.startsWith('duo_' + k); };
    await Promise.all([until(A, near, kind, 10_000), until(B, near, kind, 10_000)]);
    const [a, b] = [await state(A), await state(B)];
    const sepA = Math.hypot(a.me.x - a.o.x, a.me.z - a.o.z), sepB = Math.hypot(b.me.x - b.o.x, b.me.z - b.o.z);
    check(both[0] && both[1] && sepA < 1.1 && sepA > 0.5 && sepB < 1.1 && sepB > 0.5 && a.o.anim.startsWith(`duo_${kind}`) && b.o.anim.startsWith(`duo_${kind}`), `${kind}: juntos en las dos pantallas (separación ${sepA.toFixed(2)} / ${sepB.toFixed(2)})`);
    if (SHOTS) { await zoom(90); await A.waitForTimeout(1200); await A.screenshot({ path: `${SHOTS}/duo-${kind}.png`, clip: { x: 200, y: 120, width: 300, height: 300 } }); await zoom(50); }
    if (kind === 'hug' || kind === 'five') {
      await hold(false);
      check(await until(A, () => !window.__nc.runtime.me.duo) && await until(B, () => !window.__nc.runtime.me.duo), `${kind}: termina solo en los dos`);
      const h1 = await A.evaluate(() => window.__nc.useGame.getState().couple.hearts);
      check(h1 - h0 === (kind === 'hug' ? 3 : 2), `${kind}: premio de corazones (+${h1 - h0})`);
    } else if (kind === 'hands') {
      await A.evaluate(() => { const m = window.__nc.runtime.me; window.__x0 = [m.x, m.z]; });
      await A.bringToFront(); await A.keyboard.down('KeyA'); await A.waitForTimeout(1500);
      if (SHOTS) await A.screenshot({ path: `${SHOTS}/duo-andando.png`, clip: { x: 200, y: 120, width: 300, height: 300 } });
      await A.keyboard.up('KeyA'); await A.waitForTimeout(900);
      const s = await state(A), s2 = await state(B), moved = await A.evaluate(() => { const m = window.__nc.runtime.me; return Math.hypot(m.x - window.__x0[0], m.z - window.__x0[1]); });
      check(moved > 1 && Math.hypot(s.me.x - s2.me.x, s.me.z - s2.me.z) < 1.3, `de la mano: Ana anda ${moved.toFixed(1)} casillas y Beto va con ella`);
      await B.click('.duobar .btn'); check(await until(A, () => !window.__nc.runtime.me.duo), 'Beto se suelta y Ana queda libre');
    } else { await A.evaluate(() => window.__nc.actions.endDuo()); check(await until(B, () => !window.__nc.runtime.me.duo), `${kind}: si uno para, el otro también`); }
    await place();
  }
  if (PART !== 'corta') await A.evaluate(() => window.__nc.actions.proposeDuo('kiss'));
  if (PART !== 'corta') { await until(B, () => !!window.__nc.useGame.getState().duoAsk); await B.click('.duobar.ask .btn.ghost');
  check(await until(A, () => !window.__nc.runtime.me.duo) && !(await state(B)).me.duo?.includes('on'), 'rechazar cancela la propuesta'); }

  }

  if (PART === 'fotos' || PART === 'todo') {
  // Cámara (después de juntarlos bailando)
  await A.evaluate(() => window.__nc.actions.proposeDuo('dance')); await until(B, () => !!window.__nc.useGame.getState().duoAsk);
  await B.click('.duobar.ask .btn.primary'); await until(A, on); await A.evaluate(() => { window.__nc.actions.endDuo(); }); await A.waitForTimeout(300);
  await A.evaluate(() => window.__nc.actions.openCamera());
  await A.waitForSelector('.shutter');
  check(await until(B, () => document.querySelector('.duobar')?.innerText.includes('cámara')), 'Beto ve que Ana tiene la cámara abierta');
  await A.click('.poses button >> nth=9'); await A.waitForTimeout(1500);
  if (SHOTS) await A.screenshot({ path: `${SHOTS}/camara.png` });
  await A.click('.shutter');
  await A.waitForSelector('.photo-review img', { timeout: 20_000 });
  if (SHOTS) await A.screenshot({ path: `${SHOTS}/camara-revision.png` });
  await A.fill('.photo-review input', 'Nuestra primera foto'); await A.click('.photo-review .btn.primary');
  const got = await until(B, () => Object.values(window.__nc.useGame.getState().memories).some((m) => m.cam && m.title === 'Nuestra primera foto'));
  check(got, 'la foto llega al álbum de Beto');
  const ph = await B.evaluate(async () => { // que no sea una imagen lisa (lienzo vacío)
    const m = Object.values(window.__nc.useGame.getState().memories).find((x) => x.cam); const i = new Image(); i.src = m.image; await i.decode();
    const c = document.createElement('canvas'); c.width = 36; c.height = 27; const g = c.getContext('2d'); g.drawImage(i, 0, 0, 36, 27); const d = g.getImageData(0, 0, 36, 27).data, s = new Set(); for (let k = 0; k < d.length; k += 4) s.add(`${d[k] >> 4},${d[k + 1] >> 4},${d[k + 2] >> 4}`);
    return { w: i.width, h: i.height, colors: s.size, kb: Math.round(m.image.length / 1024), both: m.both };
  });
  check(ph.w === 720 && ph.h === 540 && ph.colors > 20 && ph.kb < 200 && ph.both, `foto real de los dos: ${JSON.stringify(ph)}`);
  await B.evaluate(() => window.__nc.useGame.getState().set({ panel: 'album' }));
  await B.click('.album .polaroid'); await B.waitForSelector('.polaroid.big img');
  if (SHOTS) await B.screenshot({ path: `${SHOTS}/album.png` });
  await B.click('button:has-text("Enmarcar en casa")');
  check(await until(A, () => Object.values(window.__nc.useGame.getState().memories).some((m) => m.hung && m.image && m.title)), 'enmarcar conserva la foto y llega a Ana');
  await B.click('button:has-text("Quitar")'); await B.click('.btn.danger');
  check(await until(A, () => !Object.values(window.__nc.useGame.getState().memories).some((m) => m.cam)), 'borrar la quita para los dos');
  check((await A.evaluate(() => [window.__camTarget.zoom, window.__camTarget.photo])).join() === '50,false', 'al salir de la cámara vuelve el zoom');
  }
  check(errA.length + errB.length === 0, `sin errores (${[...errA, ...errB].slice(0, 4).join(' | ')})`);
} finally { await browser.close(); await vite.close(); }
if (failures.length) { console.log(`\n${failures.length} fallo(s)`); process.exit(1); }
