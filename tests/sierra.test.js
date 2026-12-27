// La Sierra: el Valle no cambia, se llega a todo y cada atajo se abre donde toca.
import { describe, it, expect } from 'vitest';
import { generateWorld, idx, tileAt } from '../src/game/worldGen';
import { GRID, MAP, NODE_DEFS, TILE } from '../src/game/constants';
import { BRIDGE_FIX, EDEL, LADDERS, LAKE_X, SIERRA, SIERRA_POIS, SPOT, SPOT2, groundY, hitGround, inSierra, progress, sierraWoods, slopeSpeed, valleyPass } from '../src/game/sierra';
import { findPath, rebuildCollision, tileBlocked } from '../src/game/movement';
import { isPlantable, validateBuilding } from '../src/game/logic';

const open = { sierra: { bridge: 1 } }, SEEDS = ['abc123', 'xk9q', 'pareja-77', 'zz'];
const w = generateWorld('abc123', {});
const go = (a, b, r = 1.3) => findPath(a.x, a.z, Math.floor(b.x), Math.floor(b.z), r);
/** Andando o, si está en una repisa, bajándose a mitad de una escala. */
const reach = (p, r) => go(SPOT.gate, p, r) || LADDERS.some((l) => go({ x: l.x, z: l.z[1] }, p, r) || go({ x: l.x, z: l.z[2] }, p, r));
describe('La Sierra', () => {
  it('el Valle sigue plano y sus casillas no se tocan', () => {
    for (const [x, z] of [[0, 0], [20, 30], [119, 119], [224, 84]]) expect(groundY(x, z)).toBe(0);
    for (const n of w.nodes) if (n.z >= MAP) expect(inSierra(n.x, n.z)).toBe(true);
    for (let z = MAP; z < GRID; z++) for (let x = 0; x < GRID; x++) if (!inSierra(x, z)) expect(w.tiles[idx(x, z)]).toBe(TILE.VOID);
  });
  it('con el puente roto se llega al refugio, y no al otro lado', () => {
    rebuildCollision(w, {}, {}, 0);
    for (const k of ['chest', 'caveE', 'bridgeE', 'falls']) expect(go(SPOT.gate, SPOT[k]), k).toBeTruthy();
    for (const k of ['bridgeW', 'caveW', 'lamp', 'view']) expect(go(SPOT.gate, SPOT[k]), k).toBeNull();
  });
  it('con el puente arreglado se llega a todo: sitios, flores y recursos', () => {
    rebuildCollision(w, {}, {}, 0, open);
    for (const [k, p] of Object.entries(SPOT)) expect(go(SPOT.gate, p), k).toBeTruthy();
    for (const p of SIERRA_POIS) expect(go(SPOT.gate, p), p.id).toBeTruthy();
    LADDERS.forEach((l) => { for (const z of [l.z[0], l.z[3]]) expect(go(SPOT.gate, { x: l.x, z }, 0.65), `escala ${l.x} ${z}`).toBeTruthy(); });
    const nodes = w.nodes.filter((n) => inSierra(n.x, n.z) && n.x < LAKE_X); /* el segundo tramo: sierra2.test.js */ expect(nodes.length).toBeGreaterThan(25);
    for (const n of nodes) { expect(NODE_DEFS[n.type]).toBeTruthy(); expect(reach({ x: n.x + 0.5, z: n.z + 0.5 }, 1.5), n.key).toBeTruthy(); }
    expect(EDEL).toHaveLength(8);
    for (const p of EDEL) expect(reach(p, 1.3), JSON.stringify(p)).toBeTruthy();
  });
  it('los árboles y las piedras que se recogen: se llega a todos y ninguna clave choca', () => {
    const list = [...sierraWoods(w.tiles).values()], keys = new Set(w.nodes.map((n) => n.key));
    for (const q of ['tree', 'rock', 'heather']) expect(list.filter((n) => n.key.startsWith(q)).length, q).toBeGreaterThan(100);
    expect(new Set(list.map((n) => n.key)).size).toBe(list.length);
    rebuildCollision(w, {}, {}, 0, { sierra: { bridge: 1, lake: 1 } });
    const bad = list.filter((n) => { const p = { x: n.x + 0.5, z: n.z + 0.5 }; return keys.has(n.key) || !(reach(p, 1.5) || go(SPOT2.tunE, p, 1.5)); });
    expect(bad.map((n) => n.key)).toEqual([]);
    expect(sierraWoods(generateWorld('zz', {}).tiles)).toEqual(sierraWoods(w.tiles)); // igual en todas las partidas
  });
  it('se sube andando: ningún escalón imposible entre casillas vecinas', () => {
    rebuildCollision(w, {}, {}, 0, open);
    let top = 0;
    for (let z = SIERRA.z0; z < SIERRA.z1 - 1; z++) for (let x = SIERRA.x0; x < SIERRA.x1 - 1; x++) {
      if (tileBlocked(x, z)) continue;
      const y = groundY(x + 0.5, z + 0.5); top = Math.max(top, y);
      for (const [a, b] of [[1, 0], [0, 1]]) if (!tileBlocked(x + a, z + b)) expect(Math.abs(groundY(x + a + 0.5, z + b + 0.5) - y)).toBeLessThan(1.3);
    }
    expect(top).toBeGreaterThan(13);
    expect(slopeSpeed(20, 20, 1, 0)).toBe(1); expect(groundY(SPOT.view.x, SPOT.view.z)).toBeGreaterThan(13);
  });
  it('las escalas suben de verdad', () => { for (const l of LADDERS) for (const k of [0, 2]) expect(groundY(l.x, l.z[k + 1]) - groundY(l.x, l.z[k])).toBeGreaterThan(1.5); });
  it('un clic en la ladera da el punto que se ve', () => {
    const p = SPOT.view, y = groundY(p.x, p.z), d = { x: -0.56, y: -0.61, z: -0.56 }, q = hitGround({ origin: { x: p.x - d.x * 50, y: y - d.y * 50, z: p.z - d.z * 50 }, direction: d });
    expect(Math.hypot(q.x - p.x, q.z - p.z)).toBeLessThan(0.1);
  });
  it('no se construye ni se cultiva', () => { const x = Math.floor(SPOT.gate.x) + 3, z = Math.floor(SPOT.gate.z); expect(validateBuilding(w, { buildings: {}, decor: {}, nodes: {} }, 'greenhouse', x, z, 0).ok).toBe(false); expect(isPlantable(w, {}, x, z)).toBe(false); expect([TILE.GRASS, TILE.MEADOW]).not.toContain(tileAt(w, x, z)); });
  it('el paso del Valle es alcanzable en cualquier partida', () => {
    for (const s of SEEDS) { const v = generateWorld(s, {}), p = valleyPass(v); rebuildCollision(v, {}, {}, 0); expect(findPath(60, 23.5, Math.floor(p.x), 1, 1.9), s).toBeTruthy(); expect(tileBlocked(Math.floor(p.x), 2), s).toBe(false); }
  });
  it('una partida guardada sin Sierra empieza de cero', () => { expect(progress({})).toEqual({ bridge: false, rope: false, lamp: false, l: [false, false], fl: Array(8).fill(false) }); expect(BRIDGE_FIX.wood).toBeGreaterThan(0); });
});
