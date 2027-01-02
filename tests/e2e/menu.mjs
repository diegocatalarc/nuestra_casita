// e2e: el menú de madera. En seis pantallas: seis botones de 44 puntos o más, nada tapado, los tableros caben y todo se abre; con dedo, ratón y teclado, en español e inglés.
// Uso: npm run menu   (ONLY=movil,pc por partes · SHOTS=carpeta guarda capturas)
import { startVite, launch, newContext, watchErrors, startGame } from './harness.mjs';

const SHOTS = process.env.SHOTS, failures = [], check = (ok, msg) => { if (!ok) failures.push(msg); console.log(`${ok ? 'OK  ' : 'FAIL'} ${msg}`); };
const SCREENS = { chico: [360, 640], movil: [390, 844], ipadv: [768, 1024], ipad: [1024, 768], pc: [1280, 800], tumbado: [844, 390] }, only = process.env.ONLY?.split(',') || Object.keys(SCREENS);
const PANEL = { build: 'build', decor: 'decor', land: 'land', inv: 'inventory', food: 'food', avatar: 'avatar', today: 'today', story: 'story', orders: 'orders', quests: 'quests', love: 'love', mem: 'memories', album: 'album', mail: 'mailbox', explore: 'explore', market: 'market', animals: 'animals', fish: 'fishing', events: 'events', minigames: 'minigames', family: 'family' };

/** Parejas de piezas de la pantalla que se pisan (más de 3 puntos) y las que se salen. */
const clash = (page) => page.evaluate(() => {
  const sel = ['.top-left > *', '.top-right > *', '.ob-wrap', '.toolbar', '.chatfab', '.emotes > .medal', '.touchctl button', '.signout.gear', '.modebar', '.menu-pop'], menu = !!document.querySelector('.menu-pop');
  const all = sel.flatMap((s) => [...document.querySelectorAll(s)].map((e) => [s, e.getBoundingClientRect()])).filter(([s, r]) => r.width && r.height && !(menu && /chatfab|emotes|touchctl|gear|ob-wrap|top-/.test(s))), out = [];
  all.forEach(([s, r], i) => { if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) out.push(`${s} se sale`); for (const [q, o] of all.slice(i + 1)) if (Math.min(r.right, o.right) - Math.max(r.left, o.left) > 3 && Math.min(r.bottom, o.bottom) - Math.max(r.top, o.top) > 3) out.push(`${s} × ${q}`); });
  return [...new Set(out)];
});
const emoji = (page, sel) => page.evaluate((q) => [...document.querySelectorAll(q)].map((e) => e.innerText).join(' ').match(/\p{Extended_Pictographic}/gu) || [], sel);

const vite = await startVite(), browser = await launch();
try {
  for (const n of only) {
    const [width, height] = SCREENS[n], mouse = n === 'pc', ctx = await newContext(browser, { viewport: { width, height }, hasTouch: !mouse, isMobile: !mouse }), page = await ctx.newPage(), errors = watchErrors(page), press = (q) => (mouse ? page.click(q) : page.tap(q));
    const shot = (k) => SHOTS && page.screenshot({ path: `${SHOTS}/menu-${n}-${k}.png` }), panel = () => page.evaluate(() => window.__nc.useGame.getState().panel), clear = () => page.evaluate(() => window.__nc.useGame.getState().setTool('interact', { panel: null }));
    await startGame(page, vite.url, { name: 'Ana' });
    await page.waitForTimeout(600); { const a = (await clash(page)).filter((x) => !/modebar/.test(x)); check(!a.length, `${n}: a solas, con el código para invitar, nada se pisa ${a.join(' · ')}`); await shot('solas'); }
    // partida con otra persona, cartas y familia: todo lo que puede salir
    await page.evaluate(async () => { const { useGame, backend } = window.__nc, g = useGame.getState(), u = g.user.uid, now = Date.now(); localStorage.setItem(`nc_tut_${u}`, 'skip');
      await backend.getBackend().write(g.coupleId, [{ op: 'patch', data: { members: [u, 'beto'], 'players.beto': { name: 'Beto' }, coins: 12345, 'inventory.wood': 250, 'inventory.stone': 180 } }, { op: 'set', col: 'mailbox', id: 'l1', data: { from: 'beto', to: u, text: 'Hola', at: now, createdAt: now, readAt: null } }, { op: 'set', col: 'children', id: 'c1', data: { name: 'Pía', bornAt: now - 9e8, fedAt: now, playedAt: 0, home: { x: 26, z: 26 }, gender: 'f' } }]); });
    await page.waitForFunction(() => Object.keys(window.__nc.useGame.getState().mailbox).length > 0);
    if (height > 480) { await page.evaluate(() => window.__nc.useGame.getState().setTool('plant', { panel: null })); await page.waitForTimeout(400); if (await page.locator('.tutorial').count()) { const o = await page.evaluate(() => { const [a, b] = ['.tutorial', '.modebar'].map((s) => document.querySelector(s).getBoundingClientRect()); return Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2; }); check(!o, `${n}: al plantar se ve entero el tutorial`); await shot('tutorial'); } await clear(); }
    await page.evaluate(() => document.querySelector('.tutorial .link')?.click()); await page.waitForTimeout(700);
    const tabs = await page.evaluate(() => [...document.querySelectorAll('.toolbar .tb')].map((b) => { const r = b.getBoundingClientRect(), s = b.querySelector('small').getBoundingClientRect(); return { n: b.innerText.trim(), w: r.width, h: r.height, cut: s.width > r.width + 1 }; }));
    check(tabs.length === 6 && tabs.every((b) => b.w >= 44 && b.h >= 44 && !b.cut), `${n}: seis botones de 44 o más, con su nombre entero (${tabs.map((b) => `${Math.round(b.w)}×${Math.round(b.h)}`).join(' ')})`);
    let c = await clash(page); check(!c.length, `${n}: nada se pisa ni se sale ${c.join(' · ')}`); await shot('base');
    await page.waitForFunction(() => !document.querySelector('.res .emo'), null, { timeout: 25000 }).catch(() => {}); // los materiales se retratan al arrancar
    await page.evaluate(() => { const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => setTimeout(() => raf(f), 4000); }); // aquí solo importa la interfaz: el jardín casi no se redibuja
    const em = await emoji(page, '.toolbar, .plank, .medal, .chatfab, .touchctl'); check(!em.length, `${n}: sin emojis en barra, letreros y medallas ${em.join('')}`);
    check(await page.locator('[data-menu="diario"] .seal').count() === 1 && await page.locator('[data-menu="valle"] .seal').count() === 0, `${n}: el sello sale por la carta sin leer, y solo ahí`);
    for (const m of ['construir', 'mochila', 'diario', 'valle']) { // de uno a otro sin cerrar
      await press(`[data-menu="${m}"]`); await page.waitForTimeout(200); c = await clash(page);
      const fit = await page.evaluate(() => { const r = document.querySelector('.menu-pop').getBoundingClientRect(), l = document.querySelector('.menu-list'); return { in: r.top >= 0 && r.left >= 0 && r.right <= innerWidth, scroll: l.scrollHeight > l.clientHeight + 2, cut: [...l.querySelectorAll('.mrow b')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.innerText) }; });
      check(fit.in && !fit.cut.length && !c.length && (height < 700 || !fit.scroll) && !(await emoji(page, '.menu-pop')).length, `${n}: el tablón «${m}» cabe ${JSON.stringify(fit)} ${c.join()}`); await shot(m);
    }
    await press('[data-menu="valle"]');
    if (n === 'movil' || n === 'pc') { // todo se abre, y «Dormir» no se queda sin sitio
      const items = {}; for (const m of ['construir', 'mochila', 'diario', 'valle']) { await press(`[data-menu="${m}"]`); items[m] = await page.evaluate(() => [...document.querySelectorAll('.menu-pop .mrow')].map((e) => e.dataset.item)); await press(`[data-menu="${m}"]`); }
      check(Object.values(items).flat().length === 22, `${n}: 22 opciones en los cuatro tableros (${JSON.stringify(items)})`);
      const bad = await page.evaluate(async ([items, PANEL]) => { const g = window.__nc.useGame.getState, wait = (ms) => new Promise((r) => setTimeout(r, ms)), out = []; for (const [m, l] of Object.entries(items)) for (const id of l.filter((x) => x !== 'sleep')) { document.querySelector(`[data-menu="${m}"]`).click(); await wait(30); document.querySelector(`[data-item="${id}"]`).click(); await wait(30); if (g().panel !== PANEL[id]) out.push(`${id} → ${g().panel}`); g().setTool('interact', { panel: null }); await wait(30); } return out; }, [items, PANEL]);
      check(!bad.length, `${n}: cada nota abre lo suyo ${bad.join()}`);
      await press('.emotes > .medal'); check(await page.locator('.emotes-pop [data-item="photo"]').count() === 1 && await page.locator('.emotes-pop [data-item="gifts"]').count() === 1, `${n}: la cámara y los regalos, en la medalla de gestos`); await shot('gestos'); await press('.emotes > .medal'); check(!(await page.locator('.emotes-pop').count()), `${n}: la misma medalla los cierra`);
      await press('.emotes > .medal'); await page.keyboard.press('Escape'); await page.waitForTimeout(100); check(!(await page.locator('.emotes-pop').count()), `${n}: Escape también cierra los gestos`);
      await press('[data-menu="diario"]'); await page.evaluate(() => window.__nc.useGame.getState().set({ panel: 'market' })); await page.waitForTimeout(150); check(!(await page.locator('.menu-pop').count()), `${n}: si se abre una ventana, el tablón se cierra`); await clear();
      await page.click('.meter.hambre'); check(await panel() === 'food', `${n}: tocar el pan abre Comer`); await shot('ventana'); await clear();
    }
    await press('[data-menu="plant"]'); await page.waitForTimeout(300); c = (await clash(page)).filter((x) => !/menu-pop/.test(x)); check(!c.length, `${n}: al plantar, nada se pisa ${c.join(' · ')}`); await shot('plantar'); await clear();
    if (mouse) { // solo con el teclado
      await page.focus('[data-menu="hand"]'); await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await page.keyboard.press('Enter'); await page.waitForTimeout(200); check(await page.evaluate(() => document.activeElement?.dataset.item) === 'build', 'teclado: Intro abre el tablón y pasa a su primera nota');
      await page.keyboard.press('Escape'); await page.waitForTimeout(150); check(!(await page.locator('.menu-pop').count()) && await page.evaluate(() => document.activeElement?.dataset.menu) === 'construir', 'teclado: Escape cierra y vuelve al botón');
      await page.evaluate(() => localStorage.setItem('nc_lang', 'en')); await page.reload(); await page.waitForSelector('.toolbar', { timeout: 60000 }); await page.waitForTimeout(800); const en = (await page.innerText('.toolbar')).replace(/\s+/g, ' '); check(/Hand Plant Build Backpack Diary Valley/.test(en), `inglés: ${en}`); await press('[data-menu="valle"]'); await page.waitForTimeout(200); await shot('en');
    }
    check(!errors.length, `${n}: sin errores ${errors.slice(0, 2).join(' | ')}`); await ctx.close();
  }
} finally { await browser.close(); await vite.close(); }
if (failures.length) { console.log(`\n${failures.length} fallo(s):\n- ${failures.join('\n- ')}`); process.exit(1); } console.log('\nTodo OK');
