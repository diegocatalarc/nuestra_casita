// Tierra Austral: el terreno guardado no cambia, se puede recorrer entera a pie y lo que hay en ella funciona.
import { describe, it, expect } from 'vitest';
import { generateWorld, idx, tileAt } from '../src/game/worldGen';
import { GRID, TILE, NODE_DEFS, MAP } from '../src/game/constants';
import { ISLE, ISLE_DOCK, ISLE_POIS, WILD, WILD_SLOTS, wildAt, valleyDock, seasonAt, localEnv, BLOCKED, KOALA_TREES } from '../src/game/austral';
import { waystonesFor } from '../src/game/travel';
import { rateAt, validateBuilding } from '../src/game/logic';
import { rebuildCollision, tileBlocked, findPath } from '../src/game/movement';
import { hashStr } from '../src/game/rng';
import { austral, AUSTRAL_KINDS } from '../src/scene/australGeo';

const Z = { austral: true };
const print = (w) => { let s = ''; for (let z = ISLE.z0; z < ISLE.z1; z++) for (let x = ISLE.x0; x < ISLE.x1; x++) s += w.tiles[idx(x, z)]; return `${hashStr(s)}-${hashStr(w.nodes.filter((n) => n.far).map((n) => n.key + n.v.toFixed(5)).join('|'))}`; };
describe('Tierra Austral', () => {
  it('el terreno y los recursos de las partidas guardadas no cambian', () => expect(['abc123', 'xk9q'].map((s) => print(generateWorld(s, Z)))).toMatchInlineSnapshot(`
    [
      "3483012255-1673710239",
      "3483012255-1994259454",
    ]
  `));
  it('sin comprarla no existe, y tenerla no altera el Valle', () => {
    const a = generateWorld('abc123', {}), b = generateWorld('abc123', Z);
    expect(tileAt(a, 224, 84)).toBe(TILE.VOID); expect(a.pois.some((p) => p.isle)).toBe(false);
    for (let z = 0; z < MAP; z++) expect(b.tiles.subarray(z * GRID, z * GRID + MAP)).toEqual(a.tiles.subarray(z * GRID, z * GRID + MAP));
    expect(b.nodes.filter((n) => !n.far)).toEqual(a.nodes);
  });
  for (const seed of ['abc123', 'xk9q', 'pareja-77', 'zz']) it(`desde el embarcadero se llega a todo (${seed})`, () => {
    const w = generateWorld(seed, Z); rebuildCollision(w, {}, {}, 0);
    expect(tileBlocked(Math.floor(ISLE_DOCK.x + 0.9), Math.floor(ISLE_DOCK.z))).toBe(false);
    const go = (x, z, r) => findPath(ISLE_DOCK.x + 0.9, ISLE_DOCK.z, Math.floor(x), Math.floor(z), r);
    for (const p of ISLE_POIS) expect(go(p.x, p.z, 1.5), p.id).toBeTruthy();
    WILD_SLOTS.forEach((s, i) => { for (const t of [0, 5e6, 9.13e8]) { const p = wildAt(i, t); expect(go(p.x, p.z, 2.1), s.sp + i).toBeTruthy(); } });
    const ws = waystonesFor(w, { zones: Z }).find((x) => x.id === 'austral'); expect(go(ws.x, ws.z, 1.5)).toBeTruthy();
    const n = w.nodes.filter((q) => q.far); for (const k of ['tree', 'rock', 'crystal', 'flower', 'clay']) expect(n.filter((q) => q.type === k).length, k).toBeGreaterThan(5);
    expect(n.every((q) => NODE_DEFS[q.type] && !BLOCKED.has(`${q.x}_${q.z}`))).toBe(true);
  });
  it('los animales nunca pisan el agua ni las construcciones y van en línea continua', () => {
    const w = generateWorld('abc123', Z);
    WILD_SLOTS.forEach((s, i) => { if (s.tree != null) return; let q = null; for (let t = 0; t < 400000; t += 250) { const p = wildAt(i, 1.7e12 + t); expect(tileAt(w, Math.floor(p.x), Math.floor(p.z))).not.toBe(TILE.WATER); if (q) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeLessThan(1.6); q = { x: p.x, z: p.z }; } });
    expect(new Set(WILD_SLOTS.map((s) => s.sp))).toEqual(new Set(Object.keys(WILD))); expect(KOALA_TREES).toHaveLength(2);
  });
  it('hay embarcadero en el Valle, sobre tierra y junto al agua', () => { for (const s of ['abc123', 'xk9q', 'pareja-77', 'zz', '1', '2']) { const w = generateWorld(s, {}), d = valleyDock(w); expect(d, s).toBeTruthy(); expect(w.tiles[idx(Math.floor(d.x), Math.floor(d.z))]).not.toBe(TILE.WATER); expect(w.tiles[idx(Math.floor(d.x) + 1, Math.floor(d.z))]).toBe(TILE.WATER); } });
  it('las estaciones van al revés: tomates en pleno invierno del Valle', () => {
    expect(seasonAt(3, 20)).toBe(3); expect(seasonAt(3, 224)).toBe(1);
    expect(rateAt('tomato', 3, {}, 20, 20)).toBe(0.5); expect(rateAt('tomato', 3, {}, 224, 84)).toBe(1);
    expect(localEnv({ season: 3, weather: 'snow' }, 224)).toEqual({ season: 1, weather: 'clear' }); expect(localEnv({ season: 3, weather: 'snow' }, 20).weather).toBe('snow');
  });
  it('en la isla no se construyen edificios', () => { const w = generateWorld('abc123', Z); expect(validateBuilding(w, { buildings: {}, decor: {}, nodes: {} }, 'greenhouse', 222, 80, 0).ok).toBe(false); });
  it('todas las formas se modelan sin números rotos', () => { for (const k of AUSTRAL_KINDS) { const g = austral(k); expect(g.attributes.position.count, k).toBeGreaterThan(20); for (const a of ['position', 'normal', 'color']) expect(g.attributes[a].array.every(Number.isFinite), `${k} ${a}`).toBe(true); } });
});
