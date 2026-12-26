// La Laguna Espejo (segundo tramo de la Sierra): se llega a todo por donde toca, el primer tramo y el Valle no cambian y nadie queda atrapado.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { generateWorld } from '../src/game/worldGen';
import { GRID, NODE_DEFS } from '../src/game/constants';
import { CHUNKS, EDEL, LADDER3, LAKE, LAKE_POIS, LAKE_X, LAMPS2, SIERRA, SPOT, SPOT2, TREES, closedTiles, groundY, hitGround, inCirque, inSierra, isCauseway, onSierra, progress2 } from '../src/game/sierra';
import { findPath, rebuildCollision, tileBlocked } from '../src/game/movement';
import { guidePos } from '../src/game/story/director';
import D from '../src/game/sierraData';
import D2 from '../src/game/sierra2Data';

const w = generateWorld('abc123', {}), sha = (x) => createHash('sha256').update(x).digest('hex');
const go = (a, b, r = 1.3) => findPath(a.x, a.z, Math.floor(b.x), Math.floor(b.z), r);
const world = (s = {}) => rebuildCollision(w, {}, {}, 0, { sierra: s });
const h1 = (i, j) => { const s = atob(D.h), k = j * (D.w * 2 + 1) + i; return (s.charCodeAt(k * 2) + s.charCodeAt(k * 2 + 1) * 256) / 500 - 30; };
/** Todas las casillas a las que se llega andando desde un punto. */
function flood(p) {
  const k0 = Math.floor(p.z) * GRID + Math.floor(p.x), seen = new Set([k0]), q = [k0];
  while (q.length) { const k = q.pop(), x = k % GRID, z = (k / GRID) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = (z + b) * GRID + x + a; if (!seen.has(n) && !tileBlocked(x + a, z + b)) { seen.add(n); q.push(n); } } }
  return seen;
}
const len = (a, p) => p.reduce((o, q) => ({ x: q.x, z: q.z, l: o.l + Math.hypot(q.x - o.x, q.z - o.z) }), { ...a, l: 0 }).l;
const has = (s, p) => s.has(Math.floor(p.z) * GRID + Math.floor(p.x));

describe('La Laguna Espejo', () => {
  it('el primer tramo está congelado: datos y modelo, byte a byte', () => {
    expect(sha(readFileSync('src/game/sierraData.js'))).toBe('464b13ffa72ce5a2abcd60b8b9c9ee91c56802a215dfd99635c069b6d4a03e14');
    expect(sha(readFileSync('src/assets/places/sierra.glb'))).toBe('fe0a2d5fca9e300e8e8fedc9de9a43b88d15b216c48e38dc0acf4466a2f4a71e');
    expect(EDEL.map((p) => [p.x, p.z])).toEqual(D.flowers.map(([x, z]) => [x + 40, z + 180]));
  });
  it('el Valle, los recursos y los rincones de antes salen idénticos', () => {
    const hash = (s) => { const g = generateWorld(s, {}); return createHash('sha256').update(Buffer.from(g.tiles.slice(0, GRID * 180))).update(JSON.stringify([g.nodes.filter((n) => n.z < 180), g.nodes.filter((n) => n.z >= 180 && n.x < 106), g.pois.filter((p) => !p.sierra).map((p) => [p.id, p.x, p.z])])).digest('hex'); };
    expect(['abc123', 'xk9q', 'zz'].map(hash)).toEqual(['dc56fa86f8402b27ab2e8cc201a82561b57c4d2e2c248f6782e7c22e02210566', 'cf78438bda7455e8250c10f58c8a9b1f68a53a01b685f48b730d35bddb9905cd', '16e3a0224c68ce7bd6ede8a7fec69611f87ea808cc5d329ebec55f16075418c4']);
  });
  it('las casillas del primer tramo solo cambian para abrir el prado y despejar el túnel', () => {
    for (let z = 0; z < D.d; z++) for (let x = 0; x < D.w; x++) {
      const k = (180 + z) * GRID + 40 + x, was = D.t[z * D.w + x], now = w.tiles[k];
      if (now === { 0: 4, 3: 8 }[was] || now === +was) continue;
      expect(was).toBe('8'); expect(D2.open.some(([a, b]) => a === x && b === z)).toBe(true); expect(x >= 57).toBe(true);
    }
  });
  it('la costura casa: misma altura a los dos lados de x = 106', () => {
    for (let j = 0; j <= 120; j++) expect(Math.abs(groundY(LAKE_X, 180 + Math.min(j / 2, 59.99)) - (j < 120 ? h1(132, j) : h1(132, 120)))).toBeLessThan(0.03);
    for (let z = 180.3; z < 240; z += 0.7) expect(Math.abs(groundY(LAKE_X - 0.02, z) - groundY(LAKE_X + 0.02, z))).toBeLessThan(0.25);
    expect(LAKE_X).toBe(106); expect(SIERRA.x1).toBe(158); expect(CHUNKS.some((k) => /^b[789]x/.test(k))).toBe(false);
  });
  it('sin abrir nada: la orilla entera, las termas y el Balcón; la isla no', () => {
    world();
    const up = flood(SPOT2.tunE);
    for (const k of ['tunE', 'sluice', 'bath', 'top', 'sled']) { expect(has(up, SPOT2[k]), k).toBe(true); expect(go(SPOT2.tunE, SPOT2[k], 1.2), k).toBeTruthy(); }
    for (const z of LADDER3.z) expect(has(up, { x: LADDER3.x, z }), `escala ${z}`).toBe(true);
    expect(has(up, SPOT2.hito)).toBe(false); expect(go(SPOT2.tunE, SPOT2.hito)).toBeNull();
  });
  it('con la compuerta abierta se pasa a la isla y se cruza al norte', () => {
    const far = (() => { world(); return len(SPOT2.tunE, go(SPOT2.tunE, SPOT2.top)); })();
    world({ lake: 1 });
    expect(go(SPOT2.tunE, SPOT2.hito, 1.2)).toBeTruthy(); expect(go(SPOT2.hito, SPOT2.top, 1.2)).toBeTruthy();
    expect(len(SPOT2.tunE, go(SPOT2.tunE, SPOT2.top))).toBeLessThan(far - 10);
    let under = 0; expect(LAKE.hi - LAKE.lo).toBeGreaterThan(0.7);
    for (let z = 180; z < 240; z++) for (let x = LAKE_X; x < SIERRA.x1; x++) if (isCauseway(x, z)) { const y = groundY(x + 0.5, z + 0.5); expect(y).toBeGreaterThan(LAKE.lo + 0.2); under += y < LAKE.hi; }
    expect(under).toBeGreaterThan(8); // y con el agua alta queda tapada
  });
  it('el circo y el prado no se comunican a pie, ni con todo abierto', () => {
    world({ bridge: 1, lake: 1, lamp: 1, sled: 1, l0: 1, l1: 1, l2: 1 });
    const up = flood(SPOT2.tunE), down = flood(SPOT.gate);
    for (const k of up) expect(down.has(k)).toBe(false);
    for (const k of ['tunW', 'goal']) { expect(has(down, SPOT2[k]), k).toBe(true); expect(go(SPOT.gate, SPOT2[k], 1.2), k).toBeTruthy(); }
    expect(has(down, { x: 115, z: 232 })).toBe(true); // el prado nuevo, a pie desde la puerta
    for (const k of up) { const x = k % GRID, z = (k / GRID) | 0; expect(inCirque(x + 0.5, z + 0.5)).toBe(true); }
    for (const k of down) expect(inCirque((k % GRID) + 0.5, ((k / GRID) | 0) + 0.5)).toBe(false);
    // y no hay ninguna casilla abierta a la que no se llegue
    for (let z = SIERRA.z0; z < SIERRA.z1; z++) for (let x = LAKE_X; x < SIERRA.x1; x++) if (!tileBlocked(x, z)) expect(up.has(z * GRID + x) || down.has(z * GRID + x), `${x} ${z}`).toBe(true);
  });
  it('ningún escalón imposible, y las rampas suben hasta 16 m', () => {
    world({ bridge: 1, lake: 1 });
    for (let z = SIERRA.z0; z < SIERRA.z1 - 1; z++) for (let x = LAKE_X - 2; x < SIERRA.x1 - 1; x++) {
      if (tileBlocked(x, z)) continue;
      const y = groundY(x + 0.5, z + 0.5);
      for (const [a, b] of [[1, 0], [0, 1]]) if (!tileBlocked(x + a, z + b)) expect(Math.abs(groundY(x + a + 0.5, z + b + 0.5) - y), `${x} ${z}`).toBeLessThan(1.3);
    }
    expect(groundY(SPOT2.top.x, SPOT2.top.z)).toBeCloseTo(16, 0); expect(groundY(SPOT2.tunE.x, SPOT2.tunE.z)).toBeCloseTo(9, 0);
    for (const k of [0, 2]) expect(groundY(LADDER3.x, LADDER3.z[k + 1]) - groundY(LADDER3.x, LADDER3.z[k])).toBeGreaterThan(1.5);
  });
  it('se llega a los recursos y a los rincones nuevos', () => {
    world({ bridge: 1, lake: 1 });
    const from = (p) => (inCirque(p.x, p.z) ? SPOT2.tunE : SPOT.gate), nodes = w.nodes.filter((n) => inSierra(n.x, n.z) && n.x >= LAKE_X);
    expect(nodes.length).toBe(D2.nodes.length); expect(nodes.length).toBeGreaterThan(15);
    for (const n of nodes) { expect(NODE_DEFS[n.type]).toBeTruthy(); const p = { x: n.x + 0.5, z: n.z + 0.5 }; expect(go(from(p), p, 1.5), n.key).toBeTruthy(); }
    expect(LAKE_POIS).toHaveLength(5);
    for (const p of LAKE_POIS) { expect(go(from(p), p), p.id).toBeTruthy(); expect(w.pois.find((q) => q.id === p.id)?.sierra).toBe(true); }
  });
  it('la pista baja siempre y termina donde se puede andar', () => {
    const T = LAKE.track; world();
    expect(Math.hypot(T[0][0] - LAKE.sled.p[0], T[0][2] - LAKE.sled.p[2])).toBeLessThan(0.1);
    for (let i = 1; i < T.length; i++) { expect(T[i][1] - T[i - 1][1], `${i}`).toBeLessThan(0.25); expect(Math.hypot(T[i][0] - T[i - 1][0], T[i][2] - T[i - 1][2])).toBeLessThan(0.8); }
    const end = T.at(-1); expect(tileBlocked(Math.floor(end[0]), Math.floor(end[2]))).toBe(false); expect(end[1]).toBeLessThan(0.4);
  });
  it('un clic en el Balcón da el punto que se ve, y la zona no llega a la isla austral', () => {
    const p = SPOT2.top, y = groundY(p.x, p.z), d = { x: -0.56, y: -0.61, z: -0.56 }, q = hitGround({ origin: { x: p.x - d.x * 50, y: y - d.y * 50, z: p.z - d.z * 50 }, direction: d });
    expect(Math.hypot(q.x - p.x, q.z - p.z)).toBeLessThan(0.1); expect(onSierra(157.9, 200)).toBe(true);
  });
  it('la flecha lleva a la salida que toca', () => {
    expect(guidePos(null, {}, w, SPOT2.top.x, SPOT2.top.z)).toEqual({ ...SPOT2.tunE, pass: true });
    expect(guidePos(null, {}, w, SPOT2.goal.x, SPOT2.goal.z)).toEqual({ ...SPOT.gate, pass: true });
  });
  it('una partida guardada sin los campos nuevos empieza con todo cerrado', () => {
    for (const c of [undefined, null, {}, { sierra: { bridge: 1, lamp: 1 } }]) { expect(progress2(c)).toEqual({ lake: false, sled: false, l2: false }); expect(closedTiles(c).length).toBeGreaterThan(20); }
    expect(closedTiles({ sierra: { bridge: 1, lake: 1 } })).toEqual([]);
    expect(LAMPS2.length).toBe(D2.lamps.length); expect(TREES.every((q) => q.x > 0 && Number.isFinite(q.y))).toBe(true);
  });
});
