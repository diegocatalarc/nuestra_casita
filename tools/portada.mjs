// Hace la imagen de la entrada (src/assets/portada.jpg) con el propio juego: la casita al atardecer y el huerto crecido. Uso: npm run portada
import { startVite, launch, newContext, startGame, ROOT } from '../tests/e2e/harness.mjs';

const out = process.env.OUT || `${ROOT}/src/assets/portada.jpg`;
const [w, h] = (process.env.SIZE || '1600x1000').split('x').map(Number);
const vite = await startVite(), browser = await launch();
try {
  const page = await (await newContext(browser, { viewport: { width: w, height: h } })).newPage();
  await startGame(page, vite.url);
  await page.evaluate(async () => {
    const { useGame, backend, runtime } = window.__nc, now = Date.now(), ops = [];
    const { CROPS } = await import('/src/game/constants.js'), { DEBUG } = await import('/src/game/time.js'), { setQualityTier } = await import('/src/store/gameStore.js');
    ['pumpkin', 'strawberry', 'lavender', 'tomato'].forEach((type, j) => { for (let i = 0; i < 10; i++) ops.push({ op: 'set', col: 'crops', id: `${12 + i}_${25 + j}`, data: { type, x: 12 + i, z: 25 + j, plantedAt: now - 9e6, wateredAt: now - [1.2, 1.2, 0.7][(i * 7 + j) % 3] * CROPS[type].growMin * 6e4, rate: 1, harvested: false, waters: 0, by: 'x' } }); });
    await backend.getBackend().write(useGame.getState().coupleId, ops);
    Object.assign(DEBUG, { hour: 18.4, weather: 'clear', season: 1 }); setQualityTier('alta');
    useGame.getState().set({ tutorialSkip: true, panel: null }); Object.assign(runtime.me, { x: 60, z: 40, path: [] }); // fuera de cuadro
    const { intro, COVER_MS } = await import('/src/game/intro.js'); intro.phase = 'cover'; intro.t0 = performance.now() - COVER_MS; document.body.classList.add('cover');
    setInterval(() => { intro.t0 = performance.now() - COVER_MS; }, 50);
  });
  await page.waitForTimeout(9000);
  await page.screenshot({ path: out, type: 'jpeg', quality: 84, timeout: 60_000 });
} finally { await browser.close(); await vite.close(); }
