// e2e: una sola persona hace el capítulo 3 (las cartas de Tomás) y el último del Libro II (la maleta), con el vecino que la acompaña.
// Uso: npm run solo. SHOTS=carpeta guarda capturas.
import { launch, startVite, newContext, watchErrors, startGame } from './harness.mjs';

const SHOTS = process.env.SHOTS || '';
const server = await startVite(), browser = await launch();
let ok = true;
const check = (c, msg) => { console.log((c ? 'OK: ' : 'FALLO: ') + msg); if (!c) ok = false; };
try {
  const ctx = await newContext(browser, { viewport: { width: 1024, height: 700 } }), page = await ctx.newPage(), errors = watchErrors(page);
  await startGame(page, server.url, { name: 'Ana' });
  const until = (f, arg, ms = 25000) => page.waitForFunction(f, arg, { timeout: ms }).then(() => true, () => false);
  const write = (ops) => page.evaluate(async (ops) => { const { useGame, backend } = window.__nc; await backend.getBackend().write(useGame.getState().coupleId, ops); }, ops);
  const stat = (k, n) => page.evaluate(async ([k, n]) => { const { useGame, backend, logic } = window.__nc; await backend.getBackend().write(useGame.getState().coupleId, [{ op: 'inc', field: `stats.${logic.weekKey(Date.now())}.${k}`, by: n }]); }, [k, n]);
  const step = (c, s, ms) => until(([c, s]) => !!window.__nc.useGame.getState().couple.story.steps?.[c]?.[s]?.done, [c, s], ms);
  const mark = (c, s) => page.evaluate(([c, s]) => window.__nc.useGame.getState().couple.story.steps?.[c]?.[s] || null, [c, s]);
  const go = (x, z) => page.evaluate(([x, z]) => { const m = window.__nc.runtime.me; m.x = x; m.z = z; m.path = []; }, [x, z]);
  const talk = (n) => page.evaluate(async (n) => (await import('/src/ui/DialogueModal.jsx')).openDialogue(n), n);
  const close = () => page.evaluate(async () => (await import('/src/ui/DialogueModal.jsx')).closeDialogue());
  const host = () => page.evaluate(() => { const { company, npcPos, me } = window.__nc.runtime, h = company.host, p = h && npcPos[h.npc]; return h && { npc: h.npc, hidden: p.hidden, d: Math.hypot(p.x - me.x, p.z - me.z) }; });
  const shot = async (n, zoom) => { if (!SHOTS) return; if (zoom) { await page.evaluate((z) => { window.__camTarget.zoom = z; }, zoom); await page.waitForTimeout(3500); } await page.screenshot({ path: `${SHOTS}/${n}.png` }); };
  const scene = async (id, n) => { // la escena, tal y como la ve quien juega
    await page.evaluate(async (id) => (await import('/src/game/story/director.js')).replayScene(id), id); await page.waitForSelector('.story-scene');
    let text = '';
    // página a página, como quien juega: un toque completa el texto, se lee y solo entonces otro pasa a la siguiente
    for (let i = 0; i < 20 && await page.locator('.story-scene').count(); i++) {
      await page.evaluate(() => { const q = document.querySelector('.ss-next'); if (q && !q.textContent) document.querySelector('.story-scene').click(); });
      await page.waitForFunction(() => !document.querySelector('.ss-say') || document.querySelector('.ss-next')?.textContent, null, { timeout: 10000 });
      text += await page.locator('.ss-body').innerText({ timeout: 10000 }) + '\n';
      if (i === 1) await shot(n);
      await page.evaluate(() => { window.__page = document.querySelector('.ss-body'); document.querySelector('.story-scene').click(); });
      await page.waitForFunction(() => document.querySelector('.ss-body') !== window.__page, null, { timeout: 10000 });
    }
    return text;
  };
  await until(() => !!window.__nc.useGame.getState().couple?.story);
  await page.evaluate(() => window.__nc.useGame.getState().set({ tutorialSkip: true, panel: null }));

  // --- Capítulo 3 ---
  await write([{ op: 'patch', data: { 'story.chapter': 3, 'story.claimed.c1': true, 'story.claimed.c2': true } }]);
  check(await until(() => document.querySelector('.objective')?.textContent.includes('Marta, Pablo e Íñigo')), 'c3: la guía pide preguntar a Marta, Pablo e Íñigo');
  for (const [n, word] of [['marta', 'Anselmo'], ['pablo', 'río'], ['inigo', 'boca abajo']]) {
    await talk(n); await page.waitForTimeout(700);
    check((await page.locator('[role="dialog"] .say').innerText()).includes(word), `c3: ${n} contesta si espera carta`);
    if (n === 'marta') await shot('solo-c3-marta');
    await close(); await page.waitForTimeout(300);
  }
  check(await step('c3', 'a'), 'c3.a: hablar con los tres basta (sin escribir cartas)');
  await go(60, 20.5); await page.waitForTimeout(6000); check(!(await mark('c3', 'c')), 'c3.c: en solitario el reparto espera a que esté hecho lo demás');
  await go(16.5, 22.5); await stat('sell', 6); check(await step('c3', 'b'), 'c3.b: seis ventas');
  await go(60, 20.5); await until(() => !!window.__nc.runtime.company.host?.placed, null, 8000); await page.waitForTimeout(600);
  const h1 = await host(); check(h1?.npc === 'tomas' && !h1.hidden && h1.d < 4, `c3.c: Tomás está en la plaza (${JSON.stringify(h1)})`);
  check(await step('c3', 'c') && (await mark('c3', 'c')).solo === 'tomas', 'c3.c: repartir las cartas en solitario, con Tomás'); await shot('solo-c3-plaza', 85);
  check((await scene('c3.c', 'solo-c3-escena')).includes('He cerrado la tienda'), 'c3.c: la escena cuenta que ha venido Tomás');
  await page.evaluate(() => window.__nc.actions.claimStoryChapter('c3')); check(await until(() => window.__nc.useGame.getState().couple.story.chapter === 4), 'c3: capítulo cobrado');

  // --- La maleta (d6) ---
  await write([{ op: 'patch', data: { 'story.chapter': 13, 'zones.austral': true, ...Object.fromEntries(['c4', 'c5', 'c6', 'c7', 'd1', 'd2', 'd3', 'd4', 'd5'].map((c) => [`story.claimed.${c}`, true])) } }]);
  await stat('order', 3); check(await step('d6', 'a'), 'd6.a: tres pedidos');
  await page.evaluate(() => { const { me, npcPos } = window.__nc.runtime; me.x = npcPos.rosa.x + 1.2; me.z = npcPos.rosa.z + 0.6; me.path = []; });
  await talk('rosa'); await page.waitForSelector('text=Un gesto de cariño');
  await page.click('[role="dialog"] button[aria-label="Saludar"]'); await page.waitForTimeout(1800); await shot('solo-d6-gesto', 85); await page.waitForTimeout(1500);
  check(!(await mark('d6', 'b'))?.done, 'd6.b: un gesto no basta'); await page.click('[role="dialog"] button[aria-label="Abrazo"]');
  check(await step('d6', 'b'), 'd6.b: dos gestos distintos con Rosa'); await close();
  await go(17, 23); check(await step('d6', 'c') && (await mark('d6', 'c')).solo === 'remedios', 'd6.c: abrir la maleta en casa, con Remedios');
  const h2 = await host(); check(h2?.npc === 'remedios' && !h2.hidden && h2.d < 5, `d6.c: Remedios está en casa (${JSON.stringify(h2)})`); await shot('solo-d6-casa', 85);
  check((await scene('d6.c', 'solo-d6-escena')).includes('He traído pastas'), 'd6.c: la escena cuenta su visita');
  const c6 = await scene('c6.outro', 'solo-c6-reloj'); check(!c6.includes('dos horas a la vez') && c6.includes('guardan sitio'), 'c6: sin nadie más en la casita, el reloj no enseña una segunda ciudad vacía');
  await page.evaluate(() => window.__nc.actions.claimStoryChapter('d6')); check(await until(() => window.__nc.useGame.getState().couple.story.chapter === 14), 'd6: Libro II terminado en solitario');
  check(errors.length === 0, `sin errores de página ${errors.slice(0, 2).join(' | ')}`);
} finally { await browser.close(); await server.close(); }
process.exit(ok ? 0 : 1);
