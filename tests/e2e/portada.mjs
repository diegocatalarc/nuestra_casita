// Entrada: imagen de la casita al atardecer, portada en vivo con vuelo y paso al juego a la hora real. Uso: npm run portada:test (SHOTS=carpeta, SIZE=ancho×alto)
import { startVite, launch, newContext, watchErrors, startGame } from './harness.mjs';

const failures = [];
const check = (ok, msg) => { if (!ok) failures.push(msg); console.log(`${ok ? 'OK  ' : 'FAIL'} ${msg}`); };
const [width, height] = (process.env.SIZE || '1000x640').split('x').map(Number), D = process.env.SHOTS;
const vite = await startVite(), browser = await launch();
try {
  const ctx = await newContext(browser, { viewport: { width, height }, boot: true });
  const page = await ctx.newPage(), errors = watchErrors(page);
  const shot = (n) => D && page.screenshot({ path: `${D}/${n}-${width}.png`, timeout: 60_000 });
  const intro = () => page.evaluate(async () => { const m = await import('/src/game/intro.js'), { L } = await import('/src/game/lighting.js'); return { phase: m.intro.phase, hour: L.hour, cover: document.body.className }; });
  await page.goto(vite.url, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.login .cover-art'); await page.waitForFunction(() => { const i = document.querySelector('.cover-art'); return i.complete && i.naturalWidth > 800; });
  check(true, 'la entrada enseña la casita al atardecer'); await shot('1-login');
  const inView = await page.evaluate(() => { const r = [...document.querySelectorAll('.login input, .login button')].map((e) => e.getBoundingClientRect()); return r.every((q) => q.top >= 0 && q.bottom <= innerHeight && q.left >= 0 && q.right <= innerWidth); });
  check(inView, 'el nombre y los botones caben en pantalla');
  await startGame(page, vite.url, { onLoading: async () => {
    await shot('2-carga');
    await page.waitForSelector('.loading-screen.live button', { timeout: 90_000 }); await page.waitForTimeout(1500);
    const seen = await page.evaluate(() => [...document.querySelectorAll('.toolbar, .modal, .chatfab-wrap')].some((e) => e.checkVisibility({ opacityProperty: true })));
    check(!seen, 'la portada no enseña ni la barra ni paneles');
    const a = await intro(); check(a.phase === 'cover' && /cover/.test(a.cover) && Math.abs(a.hour - 18.4) < 0.01, `portada en vivo al atardecer ${JSON.stringify(a)}`);
    await shot('3-vuelo'); await page.waitForTimeout(6000); await shot('4-portada');
    await page.click('.loading-screen button'); await page.waitForTimeout(1200); await shot('5-bajando'); await page.waitForTimeout(2600);
    const b = await intro(); check(b.phase === 'off' && !/cover/.test(b.cover) && Math.abs(b.hour - 12) < 0.01, `en el juego: hora real y sin portada ${JSON.stringify(b)}`);
  }, beforeAvatar: async () => { await page.waitForSelector('text=Empezar', { timeout: 30_000 }); } });
  await page.waitForTimeout(1500); await shot('6-juego');
  check(errors.length === 0, `sin errores de página ${errors.slice(0, 2).join(' | ')}`);
} finally { await browser.close(); await vite.close(); }
if (failures.length) { console.log(`\n${failures.length} fallo(s)`); process.exit(1); }
console.log('\nTodo OK');
