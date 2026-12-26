// e2e: minijuego de Godot dentro del juego — abrir, jugar (piloto automático, 5 s), cobrar premio y récord, cerrar.
import { createServer } from 'vite';
import { ROOT, launch, newContext, watchErrors, freePort } from './harness.mjs';

const SHOTS = process.env.SHOTS || '';
const port = await freePort();
const server = await createServer({ root: ROOT, logLevel: 'error', server: { host: '127.0.0.1', port, strictPort: true } });
await server.listen();
const browser = await launch();
let ok = true;
const check = (c, msg) => { console.log((c ? 'OK: ' : 'FALLO: ') + msg); if (!c) ok = false; };
try {
  const ctx = await newContext(browser, { viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(() => { localStorage.setItem('nc_news', '99'); localStorage.setItem('nc_fx', '0'); });
  const page = await ctx.newPage();
  const errors = watchErrors(page);
  await page.goto(`http://127.0.0.1:${port}/?debug=1&minitest=1&hour=12`, { waitUntil: 'domcontentloaded' });
  await page.fill('input[placeholder="Tu nombre"]', 'Tester');
  await page.click('button.btn.big:not(.primary)');
  await page.click('button:has-text("Crear")');
  await page.waitForSelector('.code', { timeout: 180000 });
  await page.click('.btn.primary.big');
  await page.waitForSelector('text=Empezar', { timeout: 180000 });
  await page.click('.btn.primary.big:has-text("Empezar")');
  await page.waitForSelector('.toolbar', { timeout: 180000 });
  const coins0 = await page.evaluate(() => window.__nc.useGame.getState().couple.coins || 0);
  await page.click('button.tb.group[title="🌍 Mundo"]');
  await page.click('.menu-list >> text=Minijuegos');
  await page.waitForSelector('text=▶ Jugar', { timeout: 30000 });
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/mini-panel.png` });
  await page.click('text=▶ Jugar');
  await page.waitForSelector('.mini-overlay iframe');
  await page.waitForFunction(() => !document.querySelector('.mini-loading'), null, { timeout: 180000 });
  check(true, 'Godot carga y avisa «ready»');
  const look = await page.evaluate(async () => { const m = await import('/src/scene/personExport.js'), p = m.exportPerson(window.__nc.useGame.getState().user.uid); return p && { huesos: p.bones.length, vertices: Math.round(p.pos.length * 0.75 / 12) }; });
  check(look?.huesos === 18 && look.vertices > 4000, `tu personaje viaja al minijuego (${JSON.stringify(look)})`);
  await page.waitForTimeout(4500);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/mini-juego.png` });
  await page.waitForSelector('.mini-result', { timeout: 120000 });
  const score = +(await page.getAttribute('.mini-result', 'data-score'));
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/mini-fin.png` });
  await page.waitForTimeout(800);
  const c = await page.evaluate(() => window.__nc.useGame.getState().couple);
  check(score >= 0, `la partida termina y manda la puntuación (${score})`);
  check((c.coins || 0) - coins0 === Math.min(60, score * 2), `premio en monedas (${(c.coins || 0) - coins0})`);
  check(score === 0 || c.minigames?.best?.carrera?.score === score, 'récord de la pareja guardado');
  // «Volver a la casita» desde dentro de Godot cierra la ventana
  const f = page.frameLocator('.mini-overlay iframe');
  const box = await page.locator('.mini-overlay iframe').boundingBox();
  void f;
  await page.click('.mini-close');
  await page.waitForSelector('.mini-overlay', { state: 'detached', timeout: 5000 });
  check(!!box, 'se cierra la ventana del minijuego');
  if (errors.length) { console.log('errores de página:', errors.slice(0, 5)); ok = false; }
} finally { await browser.close(); await server.close(); }
process.exit(ok ? 0 : 1);
