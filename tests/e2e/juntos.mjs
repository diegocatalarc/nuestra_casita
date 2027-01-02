// e2e: la casita sin «pareja». A solas no falta nada; una partida de antes (renombre, cartas, familia) lo conserva; y todos los paneles abren sin textos de pareja.
// Uso: npm run juntos   (SHOTS=carpeta guarda capturas)
import fs from 'node:fs';
import { startVite, launch, newContext, watchErrors, startGame, ROOT } from './harness.mjs';

const SHOTS = process.env.SHOTS, failures = [];
const check = (ok, msg) => { if (!ok) failures.push(msg); console.log(`${ok ? 'OK  ' : 'FAIL'} ${msg}`); };
const vite = await startVite(), browser = await launch();
try {
  const page = await (await newContext(browser, { viewport: { width: 860, height: 600 } })).newPage(), errors = watchErrors(page);
  const shot = (n) => SHOTS && page.screenshot({ path: `${SHOTS}/${n}.png` });
  const open = (id) => page.evaluate((x) => window.__nc.useGame.getState().set({ panel: x }), id);
  const close = async () => { await page.keyboard.press('Escape'); await page.waitForTimeout(200); };
  // «Metas» y «Cartas guardadas» están en el Diario; los gestos y los regalos, en la medalla de gestos
  const menu = async () => { await page.click('[data-menu="diario"]'); await page.waitForTimeout(300); const a = await page.innerText('.menu-pop'); await close(); await page.click('.emotes > .medal'); await page.waitForTimeout(300); const b = await page.innerText('.emotes-pop'); return [['Abrazo de dos', b], ['Regalos', b], ['Cartas guardadas', a], ['Saludar', b], ['Metas', a]].filter(([k, x]) => x.includes(k)).map(([k]) => k).join(); };
  await startGame(page, vite.url, { name: 'Ana' });
  await shot('hud');
  let m = await menu(); check(m === 'Saludar,Metas', `a solas, sin gestos de dos ni cartas (${m})`); await shot('juntos-solo'); await close();

  await page.evaluate(async () => {
    const { useGame, backend } = window.__nc, g = useGame.getState(), u = g.user.uid, now = Date.now();
    await backend.getBackend().write(g.coupleId, [
      { op: 'patch', data: { members: [u, 'beto'], 'players.beto': { name: 'Beto' }, date: { kind: 'picnic', by: 'beto', state: 'invited', at: now } } }, { op: 'inc', field: 'heartsTotal', by: 1230 },
      { op: 'set', col: 'mailbox', id: 'l1', data: { from: 'beto', to: u, text: 'Una carta de hace tiempo', at: now - 9e8, createdAt: now - 9e8, readAt: null } },
      { op: 'set', col: 'children', id: 'c1', data: { name: 'Pía', bornAt: now - 9e8, fedAt: now, playedAt: 0, home: { x: 26, z: 26 }, gender: 'f' } },
    ]);
  });
  const old = await page.waitForFunction(() => { const c = window.__nc.useGame.getState().couple; return c.date === null && c.heartsTotal === 1250; }, null, { timeout: 8000 }).then(() => true).catch(() => false);
  check(old, 'partida de antes: conserva los 1250 puntos y cierra la cita que quedó a medias');
  m = await menu(); check(m.includes('Cartas guardadas') && m.includes('Abrazo de dos') && m.includes('Regalos'), `con más gente y cartas, salen (${m})`); await shot('juntos'); await close();

  // «project» necesita un edificio elegido (lo prueba story.mjs)
  // HelpPanel queda fuera a propósito: lo lleva otra tarea
  const ids = [...new Set([...fs.readFileSync(`${ROOT}/src/ui/HUD.jsx`, 'utf8').matchAll(/\{panel === '(\w+)' && </g)].map((x) => x[1]))].filter((x) => x !== 'project'), bad = [], empty = [];
  for (const id of ids) {
    await open(null); await page.waitForFunction(() => !document.querySelector('.modal'), null, { timeout: 5000, polling: 50 }).catch(() => {});
    await open(id); await page.waitForSelector('.modal, .drawer, .panel', { timeout: 6000 }).catch(() => empty.push(id));
    const text = await page.evaluate(() => [...document.querySelectorAll('.modal, .drawer, .panel')].map((e) => e.innerText).join('\n'));
    if (id !== 'help' && /pareja|💗|Citas|Misiones/i.test(text)) bad.push(id);
    if (id === 'mailbox') check(text.includes('Una carta de hace tiempo') && !/Escribir|Enviar/.test(text), 'las cartas se leen y no se escriben');
    if (id === 'family') check(await page.locator('.modal input').first().inputValue() === 'Pía', 'la familia sigue');
    if (['love', 'mailbox'].includes(id)) await shot(`panel-${id}`);
  }
  check(!bad.length, `${ids.length} paneles sin textos de pareja (${bad})`); if (empty.length) console.log('sin ventana propia:', empty.join());
  check(!errors.length, `sin errores (${errors.slice(0, 2)})`);
} finally { await browser.close(); await vite.close(); }
process.exit(failures.length ? 1 : 0);
