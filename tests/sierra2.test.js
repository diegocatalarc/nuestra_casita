// La Laguna Espejo (segundo tramo de la Sierra): se llega a todo por donde toca, el primer tramo y el Valle no cambian y nadie queda atrapado.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
vi.mock('../src/services/backend', async (f) => ({ ...(await f()), getBackend: vi.fn() }));
import { generateWorld } from '../src/game/worldGen';
import { AVATAR_LOCKS, CROPS, GRID, MOUNTS, NODE_DEFS, UPGRADES, ZONES } from '../src/game/constants';
import { ALL_LADDERS, BATH_ENERGY, BRIDGE_FIX, CHUNKS, EDEL, GATE_FIX, HITO, SLED_FIX, TRACK_LEN, bathSeat, hitoInfo, hitoStones, hitoTop, rescueSpot, sledSpeed, stoneOf, trackAt, trackNear, LADDER3, LAKE, LAKE_POIS, LAKE_X, LAMPS2, SIERRA, SPOT, SPOT2, TREES, closedTiles, groundY, hitGround, inCirque, inSierra, isCauseway, onSierra, progress2 } from '../src/game/sierra';
import { INVEST, STALL } from '../src/game/market';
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

// ---------- Lo que se hace allí: acciones de verdad contra un guardado de mentira ----------
const settle = () => new Promise((r) => { setTimeout(r, 0); });
const { useGame } = await import('../src/store/gameStore');
const back = await import('../src/services/backend');
const A = await import('../src/game/actions');
const { me, others, currentAnim, getUp } = await import('../src/game/runtime');
const setDot = (o, k, f) => { const p = k.split('.'); let q = o; for (const x of p.slice(0, -1)) q = q[x] ||= {}; q[p.at(-1)] = f(q[p.at(-1)]); };
const day = new Date().toISOString().slice(0, 10);
/** Una pareja con ese avance y esa mochila; `snap` permite que cada persona actúe sin haber visto aún lo del otro. */
function pair(sierra, inventory, uid = 'ana') {
  const db = { members: ['ana', 'beto'], players: { ana: { name: 'Ana' }, beto: { name: 'Beto' } }, inventory: { ...inventory }, coins: 0, ...(sierra ? { sierra } : {}) };
  const write = async (_, ops) => { for (const o of ops) { if (o.op === 'inc') setDot(db, o.field, (v) => (v || 0) + o.by); if (o.op === 'patch') for (const [k, v] of Object.entries(o.data)) setDot(db, k, () => structuredClone(v)); } };
  back.getBackend.mockReturnValue({ write, transact: async (_, plan) => { const r = plan(structuredClone(db)); if (typeof r === 'string') return r; await write(_, r); return 'ok'; } });
  const as = (u) => useGame.setState({ user: { uid: u }, coupleId: 'c', couple: structuredClone(db), world: w, toast: (m) => says.push(m), partner: { uid: u === 'ana' ? 'beto' : 'ana', name: u === 'ana' ? 'Beto' : 'Ana' } });
  as(uid); return { db, as };
}
const says = [], stand = (p) => { Object.assign(me, { x: p.x, z: p.z, path: [], pending: null, soak: null, sled: null, climb: null, mount: null, moving: false }); };
let clock = 1e6;
describe('La Laguna Espejo: compuerta, hito, termas y trineo', () => {
  beforeEach(() => { vi.spyOn(performance, 'now').mockImplementation(() => clock); clock += 60000; says.length = 0; for (const k in others) delete others[k]; world({ lake: 1 }); });
  afterEach(() => vi.restoreAllMocks());

  it('la compuerta: sin materiales avisa de lo que falta y no cobra; con ellos, una sola vez', async () => {
    const { db, as } = pair(null, { wood: 4, stone: 8 }); stand(SPOT2.sluice);
    A.openSluice(); expect(says.at(-1)).toContain('🪵 6'); expect(says.at(-1)).not.toContain('🪨 0'); expect(db.sierra).toBeUndefined(); expect(db.inventory.wood).toBe(4);
    db.inventory.wood = 30; as('ana'); A.openSluice(); A.openSluice(); await settle(); // doble toque, sin haber visto lo guardado
    expect(db.sierra.lake).toBeGreaterThan(0); expect(db.inventory).toMatchObject({ wood: 30 - GATE_FIX.wood, stone: 0 });
    as('beto'); clock += 9000; A.openSluice(); await settle(); expect(db.inventory.wood).toBe(20);
  });
  it('si los dos pagan a la vez, sin haberse visto, se cobra una vez (compuerta, trineo y puente)', async () => {
    for (const [fn, key, cost, spot] of [['openSluice', 'lake', GATE_FIX, SPOT2.sluice], ['useSled', 'sled', SLED_FIX, SPOT2.sled], ['fixBridge', 'bridge', BRIDGE_FIX, SPOT.bridgeE]]) {
      const { db } = pair(null, { wood: 15, stone: 10, cloth: 4 }), snap = structuredClone(db); stand(spot); says.length = 0;
      A[fn](); await settle(); const left = { ...db.inventory }; expect(db.sierra[key]).toBeGreaterThan(0); for (const k in cost) expect(left[k]).toBe(snap.inventory[k] - cost[k]);
      useGame.setState({ user: { uid: 'beto' }, couple: snap }); clock += 9000; stand(spot); A[fn](); await settle();
      expect(db.inventory).toEqual(left); expect(says.at(-1)).toContain('no se os cobra otra vez'); expect(me.sled).toBeNull();
    }
    // el inventario que ve esta pantalla está anticuado: ni cobra ni queda en negativo
    const { db } = pair(null, { wood: 15, stone: 10 }); db.inventory.wood = 3; stand(SPOT2.sluice); clock += 9000; A.openSluice(); await settle();
    expect(db.inventory).toEqual({ wood: 3, stone: 10 }); expect(db.sierra).toBeUndefined();
  });
  it('terrenos y monturas: si los dos compran a la vez, se cobra una vez; sin monedas, nada', async () => {
    const zone = Object.keys(ZONES).find((k) => !ZONES[k].free && !ZONES[k].needs), z = ZONES[zone], m = MOUNTS.donkey;
    for (const [fn, id, col, price] of [['buyZone', zone, 'zones', z.coins], ['buyMount', 'donkey', 'mounts', m.coins]]) {
      const { db, as } = pair(null, Object.fromEntries(Object.entries(z.items).map(([k, n]) => [k, n * 2]))); db.coins = price * 2; const snap = structuredClone(db); as('ana');
      A[fn](id); await settle(); expect(db[col][id]).toBeTruthy(); expect(db.coins).toBe(price); const inv = { ...db.inventory };
      useGame.setState({ user: { uid: 'beto' }, couple: snap }); A[fn](id); await settle(); expect(db.coins).toBe(price); expect(db.inventory).toEqual(inv); expect(says.at(-1)).toContain('no se os cobra otra vez');
      const p = pair(null, snap.inventory); p.db.coins = price; p.as('ana'); p.db.coins = price - 1; A[fn](id); await settle(); expect(p.db.coins).toBe(price - 1); expect(p.db[col]).toBeUndefined();
    }
  });
  it('mejoras, desbloqueos, puesto e inversión: a la vez se cobra una vez; la mejora siguiente sí se puede comprar', async () => {
    const both = async (start, price, buy) => {
      const { db, as } = pair(null, {}); Object.assign(db, structuredClone(start), { coins: price * 2 }); const snap = structuredClone(db); as('ana');
      buy(); await settle(); expect(db.coins).toBe(price); const seen = structuredClone(db);
      useGame.setState({ user: { uid: 'beto' }, couple: snap }); buy(); await settle(); expect(db).toEqual(seen); expect(says.at(-1)).toContain('no se os cobra otra vez'); return { db, as };
    };
    const [c1, c2, c3] = UPGRADES.rod.costs;
    const { db, as } = await both({ upgrades: { rod: 1 } }, c2, () => A.buyUpgrade('rod')); expect(db.upgrades.rod).toBe(2);
    db.coins = c3; as('ana'); A.buyUpgrade('rod'); await settle(); expect(db.upgrades.rod).toBe(3); expect(db.coins).toBe(0);
    expect((await both({}, c1, () => A.buyUpgrade('rod'))).db.upgrades.rod).toBe(1);
    await both({}, AVATAR_LOCKS['hat:4'].coins, () => A.buyUnlock('hat:4'));
    const rare = Object.keys(CROPS).find((k) => CROPS[k].price); await both({}, CROPS[rare].price, () => A.buyUnlock('crop:' + rare));
    await both({}, STALL.cost, () => A.buyStall());
    expect((await both({ invest: null }, INVEST.min, () => A.invest(INVEST.min))).db.invest.amount).toBe(INVEST.min);
  });
  it('pedidos, caja del puesto e inversión: a la vez se pagan una vez; el bonus del día no se pierde ni se repite', async () => {
    const past = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
    const race = async (start, act) => {
      const { db, as } = pair(null, start.inventory || {}); Object.assign(db, { seed: 'abc', startedAt: Date.now() - 40 * 864e5 }, structuredClone(start)); const snap = structuredClone(db); as('ana');
      act('ana'); await settle(); const seen = structuredClone(db); useGame.setState({ user: { uid: 'beto' }, couple: snap }); act('beto'); await settle(); return { db, seen };
    };
    let r = await race({ stall: { at: 1, last: past(2) } }, () => A.collectStall()); expect(r.seen.coins).toBeGreaterThan(0); expect(r.db).toEqual(r.seen); expect(says.at(-1)).toContain('ya está recogida');
    r = await race({ invest: { week: 100, amount: 200 } }, () => A.claimInvest()); expect(r.seen.coins).toBeGreaterThan(0); expect(r.seen.invest).toBeNull(); expect(r.db).toEqual(r.seen); expect(says.at(-1)).toContain('ya está recogida');
    pair(null, {}); useGame.setState((s) => ({ couple: { ...s.couple, seed: 'abc', startedAt: Date.now() - 40 * 864e5 } })); const all = A.ordersToday(), bag = {};
    for (const o of all) for (const [k, n] of Object.entries(o.need)) bag[k] = (bag[k] || 0) + n * 3;
    r = await race({ inventory: bag }, () => A.completeOrder(all[0].slot)); expect(r.seen.coins).toBeGreaterThan(0); expect(r.db).toEqual(r.seen); expect(says.at(-1)).toContain('ya está entregado');
    // los dos últimos, uno cada uno y a la vez: los dos cuentan y el bonus llega una vez
    const doneBut2 = { [day]: Object.fromEntries(all.slice(0, -2).map((o) => [o.slot, 'ana'])) }, [p, q] = all.slice(-2);
    r = await race({ inventory: bag, orders: doneBut2 }, (u) => A.completeOrder((u === 'ana' ? p : q).slot)); expect(r.seen.orders[day].bonus).toBeUndefined();
    expect(r.db.orders[day]).toMatchObject({ [p.slot]: 'ana', [q.slot]: 'beto', bonus: true }); expect(r.db.orderStreak.n).toBe(1); expect(r.db.coins - r.seen.coins).toBeGreaterThan(q.coins);
  });
  it('una piedra al día por persona; al día siguiente, otra', () => {
    const { db, as } = pair({ lake: 1 }, { stone: 5 }); stand(SPOT2.hito);
    A.putStone(); as('ana'); clock += 9000; A.putStone();
    expect(db.sierra.hito.ana).toEqual({ n: 1, d: day }); expect(db.inventory.stone).toBe(4);
    as('beto'); clock += 9000; A.putStone(); expect(db.sierra.hito.beto.n).toBe(1); expect(says.at(-1)).toContain('subía una piedra');
    db.sierra.hito.ana.d = '2020-01-01'; as('ana'); clock += 9000; A.putStone(); expect(db.sierra.hito.ana).toEqual({ n: 2, d: day }); expect(says.at(-1)).toContain('Beto también ha pasado hoy');
    db.sierra.hito.ana.d = '2020-01-01'; db.inventory.stone = 0; as('ana'); clock += 9000; A.putStone(); expect(db.sierra.hito.ana.n).toBe(2); expect(db.inventory.stone).toBe(0);
  });
  it('el farolillo llega a las 10, una vez, aunque los dos pulsen a la vez o la cuenta se cruce', () => {
    const old = { n: 0, d: '2020-01-01' };
    let { db, as } = pair({ lake: 1, hito: { ana: { ...old, n: 5 }, beto: { ...old, n: 4 } } }, { stone: 9 }); stand(SPOT2.hito);
    const snap = structuredClone(db); A.putStone();
    useGame.setState({ user: { uid: 'beto' }, couple: snap }); clock += 9000; A.putStone(); // Beto no había visto la de Ana
    expect(hitoInfo(db, day).total).toBe(11); expect(db.inventory.d_stonelantern).toBe(1);
    db.inventory.d_stonelantern = 0; as('ana'); clock += 9000; A.putStone(); expect(db.inventory.d_stonelantern).toBe(0); // ya colocado: no vuelve
    // con 8, cada uno cree ser el noveno: nadie lo recibe, pero el siguiente toque lo entrega
    ({ db, as } = pair({ lake: 1, hito: { ana: { ...old, n: 4 }, beto: { ...old, n: 4 } } }, { stone: 9 })); const s8 = structuredClone(db); clock += 9000; A.putStone();
    useGame.setState({ user: { uid: 'beto' }, couple: s8 }); clock += 9000; A.putStone(); expect(db.inventory.d_stonelantern).toBeUndefined();
    as('ana'); clock += 9000; A.putStone(); expect(db.inventory.d_stonelantern).toBe(1); expect(hitoInfo(db, day).total).toBe(10);
  });
  it('el montón: de 1 a 60 piedras, cada color en su cuenta, y no se dibujan más de 60', () => {
    expect(hitoStones([0, 0, 0])).toEqual([]);
    for (const by of [[1, 0, 0], [2, 1, 0], [5, 7, 0], [30, 30, 0], [59, 1, 0]]) { const l = hitoStones(by); expect(l.length).toBe(by[0] + by[1]); expect(l.filter((q) => q[5] === 0).length).toBe(by[0]); expect(Math.max(...l.map((q) => q[1]))).toBeLessThan(hitoTop(l.length)); }
    const big = hitoStones([400, 200, 0]); expect(big.length).toBe(HITO.max); expect(big.filter((q) => q[5] === 0).length).toBe(40); expect(big.flat().every(Number.isFinite)).toBe(true);
    expect([stoneOf({ members: ['a', 'b'] }, 'a'), stoneOf({ members: ['a', 'b'] }, 'b'), stoneOf({ members: ['a', 'b'] }, 'z')]).toEqual([0, 1, 2]);
    expect(hitoInfo({ members: ['a'] }, day)).toEqual({ total: 0, by: [0, 0, 0], today: {} });
  });
  it('el baño: energía una vez al día y sin pasar de 100; se sale a la orilla', () => {
    const { db, as } = pair({}, {}), now = Date.now(); Object.assign(db.players.ana, { energy: 50, energyAt: now, full: 50, fullAt: now }); as('ana'); stand(SPOT2.bath);
    A.takeBath(); expect(me.soak).toBeTruthy(); expect(currentAnim()).toBe('soak'); expect(db.players.ana.energy).toBeCloseTo(50 + BATH_ENERGY, 0); expect(db.players.ana.full).toBeCloseTo(50, 0); expect(db.sierra.bath.ana).toBe(day);
    getUp(); expect([me.x, me.z]).toEqual([SPOT2.bath.x, SPOT2.bath.z]); as('ana'); clock += 9000; A.takeBath(); expect(db.players.ana.energy).toBeCloseTo(50 + BATH_ENERGY, 0);
    getUp(); db.sierra.bath.ana = '2020-01-01'; db.players.ana.energy = 95; as('ana'); clock += 9000; A.takeBath(); expect(db.players.ana.energy).toBe(100); getUp();
    expect(Math.hypot(bathSeat(0).x - bathSeat(1).x, bathSeat(0).z - bathSeat(1).z)).toBeGreaterThan(0.9);
  });
  it('el trineo: se arregla una vez, baja en unos 10 s y termina siempre en el prado', async () => {
    const { db, as } = pair({ lake: 1 }, { wood: 8, cloth: 1 }); stand(SPOT2.sled); A.useSled(); expect(says.at(-1)).toContain('🧶 1'); expect(db.sierra.sled).toBeUndefined();
    db.inventory.cloth = 2; as('ana'); clock += 9000; A.useSled(); await settle(); expect(db.sierra.sled).toBeGreaterThan(0); expect(db.inventory).toMatchObject({ wood: 8 - SLED_FIX.wood, cloth: 0 });
    as('ana'); clock += 9000; A.useSled(); expect(me.sled.go).toBe(false); let t = 0;
    for (; me.sled && t < 40; t += 1 / 30) { clock += 33; A.updateSled(1 / 30, false); if (me.sled?.s > 40) { expect(getUp()).toBe(false); A.walkTo(146, 185); expect(me.sled).toBeTruthy(); } }
    expect(t).toBeGreaterThan(8); expect(t).toBeLessThan(13); expect(tileBlocked(Math.floor(me.x), Math.floor(me.z))).toBe(false); expect(go(SPOT.gate, me, 1.2)).toBeTruthy();
    stand(SPOT2.sled); A.useSled(); clock += 5000; A.updateSled(0.1, false); expect(me.sled.go).toBe(true); A.landSled(true); expect(me.sled).toBeNull(); expect(Math.hypot(me.x - SPOT2.goal.x, me.z - SPOT2.goal.z)).toBeLessThan(1);
    stand(SPOT2.sled); A.useSled(); A.updateSled(0.1, true); expect(me.sled).toBeNull(); expect(tileBlocked(Math.floor(me.x), Math.floor(me.z))).toBe(false); // antes de salir, moverse lo cancela
  });
  it('juntos en el trineo: quien llega después va detrás; si el otro se va, baja igual', () => {
    pair({ lake: 1, sled: 1 }, {}); stand(SPOT2.sled); others.beto = { online: true, x: SPOT2.sled.x, z: SPOT2.sled.z, anim: 'idle' };
    A.useSled(); expect(me.sled.role).toBe('a'); A.updateSled(0.05, false); expect(me.sled.go).toBe(false); expect(currentAnim()).toBe('sledw');
    others.beto.anim = 'sledb'; A.updateSled(0.05, false); expect(me.sled.go).toBe(true); A.landSled(true);
    stand(SPOT2.sled); others.beto.anim = 'sledw'; A.useSled(); expect(me.sled.role).toBe('b'); expect(currentAnim()).toBe('sledb');
    delete others.beto; clock += 5000; A.updateSled(0.05, false); expect(me.sled).toMatchObject({ role: 'a', go: true }); A.landSled(true);
    others.beto = { online: true, x: 0, z: 0, anim: 'sled' }; stand(SPOT2.sled); A.useSled(); expect(me.sled).toBeNull(); // está ocupado
  });
  it('la pista: punto más cercano, rumbo continuo y ladeo suave', () => {
    for (let s = 0; s <= TRACK_LEN; s += 1.3) { const p = trackAt(s), q = trackAt(Math.min(TRACK_LEN, s + 0.3)); expect(Math.abs(trackNear(p.x, p.z) - s)).toBeLessThan(0.2); expect(Math.abs(q.yaw - p.yaw)).toBeLessThan(0.2); expect(Math.abs(p.roll)).toBeLessThanOrEqual(0.3); expect(p.pitch).toBeLessThan(0.6); expect(sledSpeed(s)).toBeGreaterThan(2); }
  });
  it('nadie se queda atrapado al pasar a una casita con la laguna cerrada', () => {
    expect(rescueSpot({ sierra: { lamp: 1, lake: 1, bridge: 1 } }, SPOT2.hito.x, SPOT2.hito.z)).toBeNull();
    const L = { sierra: { lamp: 1 } }; expect(rescueSpot(L, SPOT2.hito.x, SPOT2.hito.z)).toEqual(SPOT2.sluice); expect(rescueSpot(L, trackAt(40).x, trackAt(40).z)).toEqual(SPOT2.goal);
    for (const p of Object.values(SPOT2)) if (p !== SPOT2.hito) expect(rescueSpot(L, p.x, p.z)).toBeNull();
    // sin farol no se sale del circo: a la boca de fuera
    for (const p of Object.values(SPOT2)) expect(rescueSpot({}, p.x, p.z)).toEqual(inCirque(p.x, p.z) ? SPOT2.tunW : null);
    pair({ lamp: 1 }, {}); stand(SPOT2.hito); A.sierraTick(); expect([me.x, me.z]).toEqual([SPOT2.sluice.x, SPOT2.sluice.z]); expect(ALL_LADDERS[2]).toBe(LADDER3);
  });
});
