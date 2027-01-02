// El pueblo con sitio entre edificios: dónde está cada uno, que se llega a todo y que una partida antigua manda.
import { beforeEach, describe, expect, it } from 'vitest';
import { DECOR, HOUSE, NEIGHBORS, TILE, TOWN_BUILDINGS, TOWN_LANDMARKS, ZONES } from '../src/game/constants';
import { CAST } from '../src/game/story/characters';
import { PLACES, placeOf, presenceMet } from '../src/game/story/conditions';
import { objectivePos } from '../src/game/story/director';
import { buildRoutines, positionAt } from '../src/game/story/routines';
import { BARE, FRONT, TILES } from '../src/game/expedienteSite';
import { SERVICE_IDS, SPOT, serviceBlocks, serviceSpot, touchesService } from '../src/game/services';
import { GROUPS, TOWN_NOW, WAS, layoutOf, stopAt, touchesDesk, touchesTown, townOf } from '../src/game/townLayout';
import { PATHS, TOWN_PATHS } from '../src/game/townPaths';
import { SITES, openWorld } from '../src/game/sites';
import { generateWorld, idx } from '../src/game/worldGen';
import { blockedPoint, findPath, parkedAt, rebuildCollision, tileBlocked } from '../src/game/movement';
import { validateBuilding, validateDecor } from '../src/game/logic';
import { pavingKey } from '../src/scene/paving';
import { NEW_TREES, TOWN_PROPS, hiddenProps, orchardKey, propRect } from '../src/game/townProps';

const SEEDS = Array.from({ length: 200 }, (_, i) => 1 + i * 7919), FEW = SEEDS.slice(0, 6);
const done = Object.fromEntries(['fountain', 'bakery', 'store', 'school_garden', 'clock', 'cafe', 'festival'].map((k) => [k, { done: true }]));
const empty = (o = {}) => ({ buildings: {}, decor: {}, soil: {}, crops: {}, gifts: {}, nodes: {}, couple: { projects: done }, ...o });
const gap = (a, b) => Math.max(a.x - b.x - b.w, b.x - a.x - a.w, a.z - b.z - b.d, b.z - a.z - a.d);
const rect = (id, [x0, z0, x1, z1]) => ({ id, x: x0, z: z0, w: x1 - x0, d: z1 - z0 });
const tile = ([x, z]) => ({ x, z, w: 1, d: 1 }), xz = (k) => k.split('_').map(Number);
const HOME = [HOUSE.x + HOUSE.w / 2, HOUSE.z + HOUSE.d + 1.5];
/** Todo lo que se alcanza a pie desde la casita. */
function walked() {
  const q = [HOME.map(Math.floor)], seen = new Set([q[0].join('_')]);
  for (let i = 0; i < q.length; i++) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = q[i][0] + a, z = q[i][1] + b, k = `${x}_${z}`; if (!seen.has(k) && !tileBlocked(x, z)) { seen.add(k); q.push([x, z]); } }
  return seen;
}

describe('el pueblo, con sitio', () => {
  it('al menos cuatro casillas libres entre cada par de edificios y casas', () => {
    const P = TOWN_NOW.prints; expect(P.length).toBe(TOWN_BUILDINGS.length + NEIGHBORS.length);
    for (const a of P) for (const b of P) if (a.id < b.id) expect(gap(a, b), `${a.id}-${b.id}`).toBeGreaterThanOrEqual(4);
  });
  it('ninguno pisa los adornos de los vecinos, la mesa del Ayuntamiento, un servicio ni la fuente', () => {
    const other = [...TILES.map((q) => ['hall', tile(q)]), ['hall', rect('bare', BARE)], ...SERVICE_IDS.flatMap((id) => [...SPOT[id].block.map((k) => [id, tile(xz(k))]), ...SPOT[id].bare.map((r) => [id, rect('bare', r)])]), ['', { x: 58, z: 18, w: 4, d: 3 }]];
    for (const p of TOWN_NOW.prints) for (const [id, q] of other) expect(gap(p, q), `${p.id} ${id}`).toBeGreaterThanOrEqual(0);
    // el cobertizo, junto al molino
    const mill = TOWN_NOW.prints.find((p) => p.id === 'windmill'); expect(Math.min(...SPOT.mill.block.map((k) => gap(mill, tile(xz(k)))))).toBe(0);
  });
  it('en 200 semillas: sobre tierra, lejos de los puntos de interés (que no se mueven) y de los rincones', () => {
    for (const seed of SEEDS) {
      const w = openWorld(seed, {}), g = generateWorld(seed, {}); expect(w.pois).toEqual(g.pois); expect(Buffer.from(w.tiles.buffer).equals(Buffer.from(g.tiles.buffer)), seed).toBe(true);
      for (const p of TOWN_NOW.prints) for (let z = p.z; z < p.z + p.d; z++) for (let x = p.x; x < p.x + p.w; x++) {
        expect([TILE.GRASS, TILE.MEADOW, TILE.FOREST].includes(w.tiles[idx(x, z)]), `${seed} ${p.id}`).toBe(true); expect(w.byTile.has(`${x}_${z}`)).toBe(false);
      }
      // mirador, santuario, cerezos y zorrera: ni ellos ni su alrededor
      for (const o of w.pois) for (const p of TOWN_NOW.prints) expect(gap(p, { x: o.x - 1.2, z: o.z - 1.2, w: 2.4, d: 2.4 }), `${seed} ${p.id} ${o.id}`).toBeGreaterThanOrEqual(1);
      for (const s of SITES) { const [x0, z0, x1, z1] = ZONES[s.zone].rect; for (const p of TOWN_NOW.prints) expect(gap(p, rect('', [x0, z0, x1, z1])), `${p.id} ${s.zone}`).toBeGreaterThanOrEqual(1); }
      for (const [x, z] of TOWN_PATHS) for (const o of w.pois) expect(Math.hypot(x + 0.5 - o.x, z + 0.5 - o.z), `camino ${o.id}`).toBeGreaterThan(2.4);
    }
  });
  it('los caminos llegan a cada puerta sin pisar un edificio', () => {
    for (const [id, p] of Object.entries(PATHS)) {
      const b = TOWN_NOW.prints.find((q) => q.id === id), south = p.now.some(([x, z]) => x >= b.x && x < b.x + b.w && (z === b.z + b.d || z === b.z - 1)); expect(south, id).toBe(true);
      for (const [x, z] of p.now) for (const q of TOWN_NOW.prints) expect(gap(q, tile([x, z])), `${id} ${x},${z} ${q.id}`).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('se llega andando', () => {
  const places = (town) => [...town.prints.map((p) => [p.id, p.x + p.w / 2, p.z + p.d + 0.5]), ...SERVICE_IDS.flatMap((id) => { const s = serviceSpot(id, town); return [[`${id}.go`, ...s.go], [`${id}.host`, ...s.host]]; }),
    ...CAST.filter((c) => c.stops).flatMap((c) => Object.values(c.stops).map((p) => [c.id, stopAt(town, c.id, p).x, stopAt(town, c.id, p).z])).filter(([id]) => id !== 'matilda'), ['mesa', FRONT.x + town.off('hall')[0], FRONT.z + town.off('hall')[1]], ['parque', town.park.x, town.park.z]];
  it('en 200 semillas: a cada puerta, puesto, servicio, obra y mesa', () => {
    for (const seed of SEEDS) {
      const w = openWorld(seed, {}); rebuildCollision(w, {}, {}, 0, { projects: done }, w.sites); const seen = walked();
      for (const [id, x, z] of places(TOWN_NOW)) { const X = Math.floor(x), Z = Math.floor(z); expect(tileBlocked(X, Z), `${seed} ${id}`).toBe(false); expect(seen.has(`${X}_${Z}`), `${seed} ${id}`).toBe(true); }
    }
  }, 60000);
  it('en 200 semillas: nadie pasa por dentro de un edificio en todo el día, con sol o con lluvia', () => {
    for (const seed of SEEDS) {
      const w = openWorld(seed, {}); rebuildCollision(w, {}, {}, 0, { projects: done }, w.sites); const R = buildRoutines(findPath, tileBlocked); expect(R.issues, seed).toEqual([]); expect(R.moved).toEqual([]);
      for (const [id, n] of Object.entries(R.npcs)) for (const rain of [false, true]) for (let h = 0; h < 24; h += 1 / 30) { const p = positionAt(n, h, rain); if (!p.hidden && tileBlocked(Math.floor(p.x), Math.floor(p.z))) throw new Error(`${seed} ${id} ${h}`); }
    }
  }, 60000);
  it('con parte del pueblo en su sitio de antes también, en cualquier mezcla', () => {
    for (const g of [...GROUPS.map((q) => [q]), ['hall', 'luna'], ['school', 'windmill', 'marta'], ['clock', 'store'], GROUPS]) {
      const town = layoutOf(g);
      for (const a of town.prints) for (const b of town.prints) if (a.id < b.id) expect(gap(a, b), `${town.key}: ${a.id}-${b.id}`).toBeGreaterThanOrEqual(1);
      for (const seed of FEW) {
        const w = openWorld(seed, {}); rebuildCollision(w, {}, {}, 0, { projects: done }, w.sites, town);
        const seen = walked(), on = (x, z) => seen.has(`${x}_${z}`);
        // el molino de antes se usaba desde la casilla de al lado (la suya la tapaba la casita de campo): cuenta llegar a su alcance
        for (const [id, x, z] of places(town)) { const X = Math.floor(x), Z = Math.floor(z); expect(on(X, Z) || (id === 'mill.go' && (on(X + 1, Z) || on(X - 1, Z) || on(X, Z + 1))), `${town.key} ${id}`).toBe(true); }
        const R = buildRoutines(findPath, tileBlocked, undefined, town); expect(R.issues, town.key).toEqual([]); expect(R.moved, town.key).toEqual([]);
        for (const n of Object.values(R.npcs)) for (let h = 0; h < 24; h += 1 / 20) { const p = positionAt(n, h, false); if (!p.hidden) expect(tileBlocked(Math.floor(p.x), Math.floor(p.z)), `${town.key} ${n.id}`).toBe(false); }
      }
    }
  }, 60000);
});

describe('partidas guardadas', () => {
  const was = { hall: [57, 12], clock: [65, 16], school: [68, 16], store: [52, 26], cafe: [58, 26], cottageA: [63, 26], cottageB: [67, 26], windmill: [73, 27], marta: [40, 13], pablo: [45, 13], luna: [46, 19] };
  const pos = (town, id) => { const p = town.prints.find((q) => q.id === id); return [p.x, p.z]; };
  it('el sitio de antes es exactamente el que tenían', () => { const all = layoutOf(GROUPS); for (const g of GROUPS) expect(pos(all, g), g).toEqual(was[g]); expect(all.park).toEqual({ x: 75.5, z: 20 }); });
  it('algo del jugador en el sitio nuevo: ese edificio se queda, y con él todo lo suyo; al quedar libre, se muda', () => {
    for (const g of GROUPS) {
      const n = TOWN_NOW.prints.find((p) => p.id === g), x = n.x + 1, z = n.z + 1, k = `${x}_${z}`;
      for (const o of [{ buildings: { b: { type: 'terrace', x, z, w: 2, d: 2 } } }, { soil: { [k]: { x, z } } }, { crops: { [k]: { type: 'carrot', x, z } } }, { decor: { d: { type: 'sofa', x: x + 0.5, z: z + 0.5, rot: 0 } } }, { gifts: { g: { x: x + 0.3, z: z + 0.4, foundBy: null } } }, { couple: { mesa: { x, z } } }]) {
        const town = townOf(empty(o)); expect(pos(town, g), g).toEqual(was[g]); expect(townOf(empty({ gifts: {} }))).toBe(TOWN_NOW);
        expect(town.solid.has(`${was[g][0]}_${was[g][1]}`)).toBe(true);
      }
      expect(townOf(empty({ gifts: { g: { x, z, foundBy: 'a' } } }))).toBe(TOWN_NOW); expect(townOf(empty({ crops: { [k]: { harvested: true } } }))).toBe(TOWN_NOW);
    }
  });
  it('mismo objeto mientras no cambie nada, y lo mismo en los dos dispositivos', () => {
    const a = empty({ soil: { '56_10': { x: 56, z: 10 } } }); expect(townOf(a)).toBe(townOf({ ...a, now: 5 })); expect(townOf(JSON.parse(JSON.stringify(a)))).toBe(townOf(a)); expect(townOf({})).toBe(TOWN_NOW); expect(townOf(undefined)).toBe(TOWN_NOW);
  });
  it('un edificio que se queda atrás no choca con otro ya mudado: ese se queda también', () => {
    const only = (g) => [...layoutOf([g]).old].sort();
    expect(only('marta')).toEqual(['marta', 'pablo']); expect(only('school')).toEqual(['clock', 'school']); expect(only('cottageB')).toEqual(expect.arrayContaining(['cottageA', 'cottageB'])); expect(only('luna')).toEqual(['luna']);
  });
  it('mesa, servicios, vecinos, historia, mapa y guía usan esa misma posición', () => {
    const town = layoutOf(['hall', 'clock', 'school', 'windmill', 'store']), d = (id) => town.discoveries.find((q) => q.id === id);
    expect(serviceSpot('tower', town).go).toEqual([64.3, 18.6]); expect(serviceSpot('school', town).go).toEqual([70.5, 22.4]); expect(serviceSpot('mill', town).go).toEqual([69.5, 28.6]);
    expect(serviceBlocks({ projects: done }, town)).toEqual(expect.arrayContaining(['62_16', '69_21', '69_30']));
    expect(d('hall')).toMatchObject({ x: 60, z: 17.4 }); expect(d('playground')).toMatchObject({ x: 75.5, z: 20 }); expect(d('square')).toMatchObject({ x: 60, z: 19.5 });
    expect(objectivePos({ npc: 'remedios' }, {}, town)).toMatchObject({ x: 60, z: 17.6 }); expect(objectivePos({ place: 'clock' }, {}, town)).toMatchObject({ x: 65, z: 16 });
    expect(placeOf({ what: 'clock' }, null, town)).toMatchObject({ x: 65, z: 16, r: 6 }); expect(PLACES.clock).toMatchObject({ x: 67, z: 16 });
    const obs = { me: { x: 59.5, z: 14 }, others: [], hour: 12 }; expect(presenceMet({ type: 'together', what: 'clock' }, obs)).toBe(false); expect(presenceMet({ type: 'together', what: 'clock' }, { ...obs, town })).toBe(true);
    expect(pavingKey(empty())).toBe('|'); expect(pavingKey(empty({ soil: { '43_29': { x: 43, z: 29 } } }))).toBe('luna|');
  });
  it('quien estuviera donde ahora hay un edificio (a pie o con la montura aparcada) sale a una casilla libre', () => {
    for (const seed of FEW) { const w = openWorld(seed, {}); rebuildCollision(w, {}, {}, 0, { projects: done }, w.sites); const seen = walked();
      for (const p of TOWN_NOW.prints) for (let i = 0; i < p.w * p.d; i++) { const q = parkedAt({ x: p.x + 0.5 + (i % p.w), z: p.z + 0.5 + Math.floor(i / p.w) }); expect(blockedPoint(q.x, q.z), `${seed} ${p.id}`).toBe(false); expect(seen.has(`${Math.floor(q.x)}_${Math.floor(q.z)}`)).toBe(true); } }
  });
});

describe('no se tapa el pueblo', () => {
  let w; beforeEach(() => { w = openWorld(1, {}); });
  it('ni construir ni decorar encima de un edificio, una casa o su puerta', () => {
    for (const p of TOWN_NOW.prints) {
      const st = empty(), b = validateBuilding(w, st, 'terrace', p.x, p.z, 0), o = validateDecor(w, st, 'sofa', p.x + 1, p.z + 1, 0, null, 0), door = validateBuilding(w, st, 'terrace', Math.floor(p.x + p.w / 2), p.z + p.d, 0);
      expect([b.ok, o.ok, door.ok], p.id).toEqual([false, false, false]); expect(b.reason).toBe('Aquí hay una casa o un edificio del pueblo'); expect(o.reason).toBe(b.reason);
    }
    expect(validateBuilding(w, empty(), 'terrace', 46, 27, 0).reason).not.toBe('Aquí hay una casa o un edificio del pueblo');
  });
  it('mientras uno siga en su sitio de antes se guardan los dos, y lo ya construido se respeta', () => {
    const st = empty({ buildings: { mio: { type: 'terrace', x: 42, z: 28, w: 2, d: 2 } } });
    expect(touchesTown(47, 20, 1, 1, st)).toBe(true); expect(touchesTown(43, 29, 1, 1, st)).toBe(true); expect(touchesTown(47, 20, 1, 1, empty())).toBe(false);
    expect(Object.keys(st.buildings)).toEqual(['mio']);
  });
  it('todo lo que haría quedarse a un edificio está reservado: nada nuevo lo echa atrás', () => {
    for (let z = 2; z < 48; z++) for (let x = 36; x < 79; x++) if (townOf(empty({ soil: { [`${x}_${z}`]: { x, z } } })).key) expect(touchesTown(x, z, 1, 1) || touchesDesk(x, z, 1, 1) || touchesService(x, z, 1, 1), `${x},${z}`).toBe(true);
  });
  it('ningún objeto que se acepte cambia la disposición: cada media casilla, todos los tamaños y los dos giros', () => {
    const sizes = [...new Map(Object.entries(DECOR).flatMap(([k, q]) => [[`${q.w}x${q.d}`, [k, 0]], [`${q.d}x${q.w}`, [k, 1]]])).values()]; expect(sizes.length).toBeGreaterThan(10); // cada rectángulo distinto, una vez
    const bare = { ...w, nodes: [], byTile: new Map(), byKey: new Map() }, bad = []; let near = 0, ok = 0, i = 0;
    for (const stay of [null, '76_29', '74_17']) { // con todo en su sitio de ahora y con alguien en el de antes
      const soil = stay ? { [stay]: { x: 0, z: 0 } } : {}, st = empty({ soil }), before = townOf(st).key, moves = new Set();
      for (let z = 2; z < 48; z++) for (let x = 36; x < 79; x++) if (townOf({ ...st, soil: { ...soil, [`${x}_${z}`]: {} } }).key !== before) moves.add(`${x}_${z}`); // casillas que no se pueden ocupar
      expect(moves.size).toBeGreaterThan(100);
      for (const [type, rot] of sizes) for (let z = 4; z < 46; z += 0.5) for (let x = 38; x < 79; x += 0.5) {
        const q = DECOR[type], [W, D] = rot ? [q.d, q.w] : [q.w, q.d]; let hit = false;
        for (let j = Math.floor(z - D / 2); j < z + D / 2; j++) for (let k = Math.floor(x - W / 2); k < x + W / 2; k++) hit ||= moves.has(`${k}_${j}`);
        if (!hit && i++ % 40) continue; // de los que no rozan ninguna, una muestra
        if (hit) near++; if (!validateDecor(bare, st, type, x, z, rot, null, 0).ok) continue;
        ok++; if (townOf({ ...st, decor: { n: { type, x, z, rot } } }).key !== before) bad.push(`${stay} ${type} ${x},${z},${rot}`);
      }
    }
    expect(near).toBeGreaterThan(5000); expect(ok).toBeGreaterThan(1000); expect(bad).toEqual([]);
  }, 120000);
  it('los tres sitios del informe: bancos de la torre, bancales y cobertizo; lo que ya estaba se respeta', () => {
    for (const [x, z] of [[65, 16], [75, 21], [72, 30.5]]) expect(validateDecor(w, empty(), 'lamp', x, z, 0, null, 0).ok, `${x},${z}`).toBe(false);
    const st = empty({ decor: { l: { type: 'lamp', x: 65, z: 16, rot: 0 } } }); expect(townOf(st).old.has('clock')).toBe(true); expect(Object.keys(st.decor)).toEqual(['l']);
  });
  it('en un sitio guardado y todavía vacío, el aviso lo dice', () => {
    const KEPT = 'Este sitio está guardado para un edificio del pueblo.', st = empty({ soil: { '43_29': { x: 43, z: 29 } } }), all = empty({ soil: Object.fromEntries(TOWN_NOW.prints.map((p) => [`${p.x}_${p.z}`, {}])) });
    expect(validateBuilding(w, st, 'terrace', 43, 28, 0).reason).not.toBe('Aquí hay una casa o un edificio del pueblo'); expect(validateDecor(w, st, 'lamp', 44.5, 30.5, 0, null, 0).reason).toBe(KEPT);
    expect(validateDecor(w, st, 'lamp', 47.5, 20.5, 0, null, 0).reason).toBe('Aquí hay una casa o un edificio del pueblo'); // donde sí está ahora
    expect(validateDecor(w, all, 'lamp', 72.5, 20.5, 0, null, 0).reason).toBe('Aquí trabaja la gente del pueblo: hay que dejarlo libre'); // sitio nuevo de los bancales, pero ahí sigue la mesa de la escuela de antes
    expect(validateDecor(w, all, 'lamp', 77.5, 20.6, 0, null, 0).reason).toBe(KEPT);
  });
  it('los lugares con nombre siguen teniendo su edificio', () => { expect(TOWN_LANDMARKS.map((l) => l.id)).toEqual(['square', 'orchard', 'playground']); expect(Object.keys(WAS).sort()).toEqual([...GROUPS].sort()); });
});

describe('los adornos no se dibujan encima de nada', () => {
  const mid = (r) => [Math.floor((r[0] + r[2]) / 2), Math.floor((r[1] + r[3]) / 2)];
  it('con algo de la partida debajo, ese adorno se esconde y los demás no', () => {
    expect(hiddenProps(empty())).toBe('');
    for (const id of TOWN_PROPS) {
      const q = propRect(id, TOWN_NOW), [x, z] = mid(q), k = `${x}_${z}`;
      const table = [0, 1, 2].map((d) => ({ x: x - d, z })).find((m) => townOf(empty({ couple: { mesa: m } })) === TOWN_NOW); // la mesa, de tres casillas, sin tocar ninguna casa
      for (const o of [{ soil: { [k]: { x, z } } }, { crops: { [k]: { type: 'carrot' } } }, { buildings: { b: { x, z, w: 1, d: 1 } } }, { decor: { d: { type: 'lamp', x: (q[0] + q[2]) / 2, z: (q[1] + q[3]) / 2, rot: 0 } } }, { couple: { mesa: table } }]) {
        const st = empty(o), off = hiddenProps(st).split(','); expect(off, `${id} ${Object.keys(o)}`).toContain(id); expect(off.length).toBeLessThan(TOWN_PROPS.length);
      }
      expect(hiddenProps(empty({ crops: { [k]: { harvested: true } } }))).toBe('');
    }
  });
  it('en 200 semillas: ni recursos en el huerto de Marta y los árboles, ni manzanos sobre uno', () => {
    for (const seed of SEEDS) {
      const world = openWorld(seed, {}), st = empty({ world });
      for (const id of TOWN_PROPS) { const [x0, z0, x1, z1] = propRect(id, TOWN_NOW), c = id === 'garden' ? [0, 0] : [0.5, 0.5]; for (const n of world.nodes) expect(c[0] ? n.x + 0.5 > x0 && n.x + 0.5 < x1 && n.z + 0.5 > z0 && n.z + 0.5 < z1 : n.x < x1 && n.x + 1 > x0 && n.z < z1 && n.z + 1 > z0, `${seed} ${id} ${n.key}`).toBe(false); }
      const on = orchardKey(st).split(' ').map((q) => q.split(',').map(Number)), fresh = on.filter(([x, z]) => NEW_TREES.some((q) => q[0] === x && q[1] === z)); expect(fresh.length, seed).toBeGreaterThanOrEqual(4);
      for (const [x, z] of fresh) for (const n of world.nodes) expect(Math.hypot(n.x + 0.5 - x, n.z + 0.5 - z), `${seed} ${x},${z}`).toBeGreaterThanOrEqual(0.85);
    }
  }, 60000);
  it('los selectores no se recalculan si no cambia lo que leen', () => {
    for (const f of [pavingKey, orchardKey, hiddenProps]) { let n = 0; const st = empty({ soil: new Proxy({}, { get: (o, k) => { n++; return o[k]; } }), world: openWorld(1, {}) }); f(st); const first = n; f({ ...st, now: 1 }); f({ ...st, now: 2 }); expect(first).toBeGreaterThan(0); expect(n).toBe(first); }
  });
});
