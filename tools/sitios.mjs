// Comprueba en muchas semillas dónde caen los veinte rincones (src/game/sites.js) y que se llega al Corro de setas y a la Cima: node tools/sitios.mjs [semillas] [procesos]
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
const N = +(process.argv[2] || 200), P = +(process.argv[3] || 4), part = process.argv[4];
if (part == null) {
  const got = await Promise.all(Array.from({ length: P }, (_, i) => new Promise((res) => fork(fileURLToPath(import.meta.url), [N, P, i]).on('message', res))));
  const sum = {}; for (const g of got) for (const [id, r] of Object.entries(g.rows)) { const o = (sum[id] ||= { puesto: 0, cumple: 0, llega: 0, lejos: [] }); o.puesto += r.puesto; o.cumple += r.cumple; o.llega += r.llega; o.lejos.push(...r.lejos); }
  console.table(Object.fromEntries(Object.entries(sum).map(([id, r]) => { const l = r.lejos.sort((a, b) => a - b); return [id, { puesto: r.puesto, cumple: r.cumple, llega: r.llega, 'a su ancla (mediana)': l[l.length >> 1], 'a su ancla (máx.)': l.at(-1) }]; })));
  const bad = got.flatMap((g) => g.bad); console.log(`ms por mundo: ${(got.reduce((a, g) => a + g.ms, 0) / N).toFixed(1)} · fallos: ${bad.length}`, bad.slice(0, 12));
  process.exit(bad.length ? 1 : 0);
}
const vite = await createServer({ logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom' });
const { SITES, openTrails, openWorld, placeSites, siteFits } = await vite.ssrLoadModule('/src/game/sites.js'), { generateWorld } = await vite.ssrLoadModule('/src/game/worldGen.js');
const { ctx, findPath, rebuildCollision, tileBlocked } = await vite.ssrLoadModule('/src/game/movement.js'), { waystonesFor } = await vite.ssrLoadModule('/src/game/travel.js');
const ALL = { southeast: true, coast: true, deepwood: true, lake: true, peak: true }, rows = Object.fromEntries(SITES.map((s) => [s.id, { puesto: 0, cumple: 0, llega: 0, lejos: [] }])), bad = []; let ms = 0;
for (let i = +part; i < N; i += P) {
  const seed = [123456, 4242, 777001][i] ?? (i * 7919 + 13), t0 = performance.now(), w = openWorld(seed, ALL); ms += performance.now() - t0;
  const base = generateWorld(seed, ALL), sig = (l) => JSON.stringify(l.map((s) => [s.id, s.x, s.z, s.rot]));
  for (const z of ['coast', 'lake', 'deepwood', 'peak']) if (sig(placeSites(generateWorld(seed, { [z]: true }))) !== sig(w.sites.filter((s) => s.zone === z))) bad.push([seed, z, 'cambia al comprar otra zona']);
  rebuildCollision(w, {}, {}, 0, null, w.sites);
  const posts = waystonesFor(w, { zones: ALL });
  for (const [id, zone] of [['mushring', 'deepwood'], ['summit', 'peak']]) { // paso entre árboles
    const o = (rows[`paso:${id}`] ||= { puesto: 0, cumple: 0, llega: 0, lejos: [] }), q = w.pois.find((k) => k.id === id), post = posts.find((k) => k.id === zone), cut = openTrails(base, zone).length;
    if (cut) { o.puesto++; o.lejos.push(cut); } if (cut <= 4) o.cumple++; else bad.push([seed, id, `${cut} árboles`]); if (findPath(post.x, post.z, Math.floor(q.x), Math.floor(q.z), 2.2)) o.llega++; else bad.push([seed, id, 'no se llega']);
  }
  for (const def of SITES) {
    const s = w.sites.find((q) => q.id === def.id), r = rows[def.id];
    if (!s) { bad.push([seed, def.id, 'sin sitio']); continue; }
    r.puesto++; r.lejos.push(+Math.hypot(s.x - def.at[0], s.z - def.at[1]).toFixed(1));
    if (siteFits(base, s, undefined, w.sites.filter((o) => o !== s && o.zone === s.zone))) r.cumple++; else bad.push([seed, def.id, 'no cumple']);
    const p = posts.find((q) => q.id === def.zone), goal = s.deck.length ? s.deck.at(-1).split('_').map(Number) : s.front;
    if (!tileBlocked(...goal) && findPath(p.x, p.z, goal[0], goal[1])) r.llega++; else bad.push([seed, def.id, 'no se llega']);
  }
}
void ctx; process.send({ rows, bad, ms }, () => vite.close().then(() => process.exit(0)));
