import { describe, expect, it } from 'vitest';
import { CHAIN, LANES, MILL, SERVICE_IDS, SPOT, TOWER, beamGoal, beamNow, beamStart, chainGame, fieldGame, millCost, millPick, millPlan, millStock, packArg, readArg, schoolPick, schoolPlan, schoolStage, serviceBlocks, serviceFrame, serviceState, sharedLanes, towerBoost, towerDur, towerPick, towerPlan, towerUse, touchesService, unproject, vaneGame, wrap } from '../src/game/services';
import { project, forgePlan, KNACK } from '../src/game/fogones';
import { craftDur, dayUTC, weekIdx } from '../src/game/logic';
import { ALL_RECIPES } from '../src/game/constants';
import { servicesReady, touchesService } from '../src/game/services';
import { hintsFor } from '../src/game/hints';
import { generateWorld } from '../src/game/worldGen';
import { ctx, findPath, parkedAt, rebuildCollision, tileBlocked } from '../src/game/movement';
import { SCHEDULES, buildRoutines, nudgeFree, positionAt } from '../src/game/story/routines';
import { TOWN_BUILDINGS } from '../src/game/exploreData';
import { parsePlay, encodePlay } from '../src/game/play';

const now = Date.UTC(2026, 4, 13, 12), DAY = 86400000; // miércoles
const done = { school_garden: { done: true }, store: { done: true }, clock: { done: true } };
const base = (o = {}) => ({ projects: done, inventory: { carrot: 5, tomato: 2, lettuce: 3, rose: 1, scraps: 2, slate: 2, compost: 1 }, premium: { carrot: 2, tomato: 1, lettuce: 3 }, ...o });
/** Aplica las ops como el servidor. */
const apply = (c, ops) => { const q = structuredClone(c); const set = (p, f) => { const k = p.split('.'), last = k.pop(); const o = k.reduce((a, x) => (a[x] ||= {}), q); o[last] = f(o[last]); }; for (const o of ops) { if (o.op === 'inc') set(o.field, (v) => (v || 0) + o.by); if (o.op === 'patch') for (const [k, v] of Object.entries(o.data)) set(k, () => v); } return q; };

describe('escuela', () => {
  const go = (c, o = {}) => schoolPlan(c, { crops: ['lettuce', 'carrot', 'tomato'], uids: ['a'], now, ...o });
  it('tres ⭐ distintas por seis de compost, y el gesto añade una', () => {
    expect(schoolPick(base())).toHaveLength(3);
    const c = apply(base(), go(base()));
    expect(c.inventory).toMatchObject({ carrot: 4, tomato: 1, lettuce: 2, compost: 7 }); expect(c.premium).toMatchObject({ carrot: 1, tomato: 0, lettuce: 2 });
    expect(c.services.school).toMatchObject({ week: weekIdx(now), day: '2026-05-13', n: 6 }); expect(c.knack).toBeUndefined();
    const g = apply(base(), go(base(), { good: true, uids: ['a', 'b'] })); expect(g.inventory.compost).toBe(8); expect(g.knack).toEqual({ a: { school: 1 }, b: { school: 1 } });
  });
  it('una vez por semana, sin repetir cultivo ni gastar lo que no hay', () => {
    const c = apply(base(), go(base())); expect(go(c)).toBe('done');
    expect(go(c, { now: now + 5 * DAY })).toBe('poor'); // el lunes vuelve, pero ya no queda tomate ⭐
    expect(serviceState(c, 'school', now).back).toBe(Date.UTC(2026, 4, 18) - now); expect(serviceState(c, 'school', Date.UTC(2026, 4, 18)).done).toBe(false);
    for (const crops of [['carrot', 'carrot', 'tomato'], ['carrot', 'tomato'], ['carrot', 'tomato', 'wood'], null]) expect(go(base(), { crops })).toBe('pick');
    expect(go(base(), { crops: ['carrot', 'tomato', 'rose'] })).toBe('poor'); expect(go({ ...base(), projects: {} })).toBe('locked');
  });
  it('de memoria, solo tras tres buenos', () => {
    expect(go(base(), { memory: true })).toBe('no');
    const c = base({ knack: { a: { school: KNACK } } }), r = apply(c, go(c, { memory: true })); expect(r.inventory.compost).toBe(8); expect(r.knack.a.school).toBe(KNACK);
  });
  it('lo entregado crece con los días', () => { const s = { day: '2026-05-13' }; expect([0, 1, 2, 6].map((d) => schoolStage(s, now + d * DAY))).toEqual([1, 2, 3, 3]); });
});

describe('molino', () => {
  const herd = (n) => Array.from({ length: n }, (_, i) => [`h${i}`, { type: 'chicken', fedAt: 1, bond: 4 }]);
  it('cuesta una cosa por animal, entre 3 y 8; primero restos y nunca ⭐ sin elegirlo', () => {
    expect([1, 3, 5, 8, 12].map(millCost)).toEqual([3, 3, 5, 8, 8]);
    expect(millPick(base(), 4)).toEqual({ scraps: 2, carrot: 2 });
    expect(millPick(base(), 8)).toEqual({ scraps: 2, carrot: 3, tomato: 1, rose: 1 }); // faltaría una: las ⭐ no se tocan solas
    expect(millStock(base()).filter(([k]) => k.endsWith('*')).map(([k]) => k)).toEqual(expect.arrayContaining(['carrot*', 'lettuce*', 'tomato*']));
  });
  it('da de comer a todos; con buen gesto, +1 de cariño a cada uno', () => {
    const c = base(), plain = millPlan(c, herd(4), { pay: millPick(c, 4), uids: ['a'], now }), good = millPlan(c, herd(4), { pay: { scraps: 2, 'carrot*': 2 }, good: true, uids: ['a'], now });
    expect(plain.filter((o) => o.op === 'set').map((o) => o.data)).toEqual(Array(4).fill({ fedAt: now })); expect(good.find((o) => o.id === 'h2').data).toEqual({ fedAt: now, bond: 4 + MILL.bond });
    const r = apply(c, good); expect(r.inventory).toMatchObject({ scraps: 0, carrot: 3 }); expect(r.premium.carrot).toBe(0); expect(apply(c, plain).premium.carrot).toBe(2);
    expect(millPlan(r, herd(4), { pay: { carrot: 3, rose: 1 }, uids: ['a'], now })).toBe('done'); expect(serviceState(r, 'mill', now + DAY).done).toBe(false);
  });
  it('sin animales no cobra; ni de menos, ni de más, ni inventado', () => {
    const go = (pay, l = herd(3)) => millPlan(base(), l, { pay, uids: ['a'], now });
    expect(go({ scraps: 2, carrot: 1 }, [])).toBe('empty'); expect(go({ scraps: 2, carrot: 1 }, [['x', null]])).toBe('empty');
    for (const p of [{ scraps: 2 }, { scraps: 2, carrot: 2 }, { scraps: 4, carrot: -1 }, { carrot: 1.5, scraps: 1.5 }, {}]) expect(go(p)).toBe('pick');
    expect(go({ wood: 3 })).toBe('poor'); expect(go({ carrot: 3 })).toBeInstanceOf(Array); expect(go({ carrot: 4 }, herd(4))).toBe('poor'); // dos de las cinco son ⭐
  });
  it('el viento del día es el mismo para todas las personas y la viga empieza lejos', () => {
    for (let i = 0; i < 60; i++) { const d = dayUTC(now + i * DAY), gap = Math.abs(wrap(beamGoal(7, d) - beamStart(7, d))); expect(gap).toBeGreaterThan(1.2); expect(beamGoal(7, d)).toBe(beamGoal(7, d)); }
    expect(beamNow({ services: { mill: { day: dayUTC(now) } } }, 7, now)).toBe(beamGoal(7, dayUTC(now)));
  });
});

describe('torre', () => {
  const r = ALL_RECIPES[Object.keys(ALL_RECIPES).find((k) => !ALL_RECIPES[k].simple && ALL_RECIPES[k].dur >= 60)], tiny = { dur: 6, simple: true };
  it('alerce, pizarra o cristales', () => {
    expect(towerPick(base())).toBe('slate'); expect(towerPick({ inventory: { crystal: 3 } })).toBe('crystal'); expect(towerPick({ inventory: { larch: 1, crystal: 2 } })).toBe(null);
    for (const [k, n] of Object.entries(TOWER.cost)) { const c = base({ inventory: { [k]: n } }); expect(apply(c, towerPlan(c, { pay: k, uids: ['a'], now })).inventory[k]).toBe(0); }
    expect(towerPlan(base(), { pay: 'larch', uids: ['a'], now })).toBe('poor'); expect(towerPlan(base(), { pay: 'wood', uids: ['a'], now })).toBe('pick'); expect(towerPlan(base(), { pay: 'toString', uids: ['a'], now })).toBe('pick');
  });
  it('cinco fabricaciones a la mitad; la primera, a un tercio con buen gesto; la sexta, normal', () => {
    for (const good of [false, true]) {
      let c = apply(base(), towerPlan(base(), { pay: 'slate', good, uids: ['a'], now })); const full = craftDur(base(), r, now), got = [];
      for (let i = 0; i < 6; i++) { got.push(craftDur(c, r, now)); c = apply(c, towerUse(c, now)); }
      const half = Math.round(full / 2); expect(got).toEqual([good ? Math.round(full / 3) : half, half, half, half, half, full]); expect(c.services.tower.left).toBe(0); expect(towerUse(c, now)).toEqual([]);
      expect(towerPlan(c, { pay: 'slate', uids: ['a'], now })).toBe('done');
    }
  });
  it('se acaba el lunes y nunca baja de 5 s', () => {
    const c = base({ services: { tower: { week: weekIdx(now), left: 3 } } }); expect(towerBoost(c, now).left).toBe(3); expect(towerBoost(c, now + 5 * DAY)).toBe(null);
    expect(craftDur(c, tiny, now)).toBe(5); expect(towerDur(c, 4, now)).toBe(4); expect(towerDur(c, 15, now)).toBe(8);
    const forge = Object.keys(ALL_RECIPES).find((k) => ALL_RECIPES[k].station === 'forge'), j = { recipe: forge, state: 'work', end: now + 7000, tower: true };
    expect(forgePlan(c, j, { uid: 'a', id: 'j', hits: 4, now })[0].data.end).toBe(now + 5000); expect(forgePlan(c, { ...j, end: now + 3000 }, { uid: 'a', id: 'j', hits: 4, now })[0].data.end).toBe(now + 3000);
  });
});

describe('gestos', () => {
  const trace = (g, l, { ms = 800, z = 0, steps = 24, back = false } = {}) => { const a = back ? l.x1 : l.x0, b = back ? l.x0 : l.x1; g.press(a, l.z); for (let i = 1; i <= steps; i++) { g.step(ms / steps); g.move(a + ((b - a) * i) / steps, l.z + z); } g.release(); };
  it('surcos: despacio y por la raya, en los dos sentidos; deprisa o torcido, a repetir', () => {
    let g = fieldGame(); LANES.forEach((l, i) => trace(g, l, { back: i % 2 === 1 })); expect(g).toMatchObject({ phase: 'end', good: true, dots: 3 });
    g = fieldGame(); LANES.forEach((l) => trace(g, l, { ms: 120, steps: 6 })); expect(g).toMatchObject({ phase: 'end', good: false, why: 'fast' });
    g = fieldGame(); LANES.forEach((l) => trace(g, l, { z: 0.21 })); expect(g).toMatchObject({ good: false, why: 'off' });
    g = fieldGame(); trace(g, LANES[0], { z: 0.21 }); trace(g, LANES[1]); trace(g, LANES[2]); expect(g.good).toBe(true); // uno torcido se perdona
  });
  it('surcos: se puede levantar el dedo y seguir; tocar lejos no hace nada', () => {
    const g = fieldGame(); expect(g.press(0, 0.5)).toBe(false); g.press(-0.42, -0.5); for (let i = 1; i <= 10; i++) { g.step(40); g.move(-0.42 + i * 0.04, -0.5); } g.release(); const p = g.lanes[0].p; expect(p).toBeGreaterThan(0.4); expect(g.lanes[0].ok).toBe(null);
    expect(g.press(...g.tip())).toBe(true); for (let i = 1; i <= 12; i++) { g.step(40); g.move(-0.02 + i * 0.04, -0.5); } expect(g.lanes[0].ok).toBe(true);
  });
  it('surcos en compañía: entre las dos mitades salen los tres, y si una se va la otra los acaba', () => {
    const a = fieldGame({ lanes: sharedLanes('a') }), b = sharedLanes('b'); sharedLanes('a').forEach((l) => trace(a, l, { ms: 600 })); expect(a.phase).toBe('end');
    a.adopt(b.map((l) => ({ ...l, p: 0 }))); expect(a.phase).toBe('play'); b.forEach((l) => trace(a, l, { ms: 600 })); expect(a).toMatchObject({ phase: 'end', good: true });
    const k = fieldGame(); for (let i = 0; i < 18; i++) { k.step(100); k.key(); } expect(k).toMatchObject({ phase: 'end', good: true });
  });
  it('viga: se suelta en línea; tres veces fuera, a repetir; un toque suelto no cuenta', () => {
    const turn = (g, to) => { g.press(0); let a = 0; const d = wrap(to - g.angle()); for (let i = 0; i < 20; i++) { a += d / 20; g.move(a); } g.release(); };
    let g = vaneGame({ start: -1, goal: 1 }); g.press(0); g.release(); expect(g.tries).toBe(0); turn(g, 0.2); expect(g.last).toBe('miss'); turn(g, 1.1); expect(g).toMatchObject({ phase: 'end', good: true });
    g = vaneGame({ start: -1, goal: 1 }); [0, -2, 2].forEach((a) => turn(g, a)); expect(g).toMatchObject({ phase: 'end', good: false, why: 'off' });
    g = vaneGame({ start: -1, goal: 1 }); for (let i = 0; i < 9; i++) g.key(1); g.release(); expect(g.good).toBe(true);
    g = vaneGame({ start: 3, goal: -3 }); expect(Math.abs(g.gap())).toBeLessThan(0.3);
  });
  it('viga en compañía: cada persona empuja la mitad', () => {
    const g = vaneGame({ start: -1, goal: 1, duo: true }); g.press(0); for (let i = 1; i <= 20; i++) g.move(i * 0.1); expect(g.own).toBeCloseTo(1); g.release(); expect(g.phase).toBe('play'); g.step(900); expect(g.phase).toBe('play'); g.other = 1; for (let i = 0; i < 10; i++) g.step(100); expect(g.good).toBe(true);
  });
  const pull = (g, ms = 500, to = 1, free = true) => { while (g.v > 0) g.step(50); g.press(); for (let i = 1; i <= 10; i++) { g.step(ms / 10); g.move((to * i) / 10); } if (free) g.release(); };
  it('cadena: tres tirones hasta el clic; brusco o a medias, a repetir', () => {
    let g = chainGame(); pull(g); pull(g); expect(g.dots).toBe(2); pull(g); expect(g).toMatchObject({ phase: 'end', good: true });
    g = chainGame(); pull(g, 60); pull(g, 60); expect(g).toMatchObject({ phase: 'end', good: false, why: 'fast' });
    g = chainGame(); pull(g, 500, 0.6); expect(g).toMatchObject({ phase: 'play', miss: 1, last: 'early' }); pull(g, 500, 0.15); expect(g.miss).toBe(1); pull(g); pull(g); pull(g); expect(g.good).toBe(true);
    g = chainGame(); for (let i = 0; i < CHAIN.pulls; i++) { for (let j = 0; j < 5; j++) { g.step(60); g.key(); } g.release(); while (g.v > 0) g.step(50); } expect(g.good).toBe(true);
  });
  it('cadena en compañía: no cuenta hasta que la otra persona encaja el trinquete', () => {
    const g = chainGame({ role: 'a' }); g.latch(); expect(g.n).toBe(0); pull(g, 500, 1, false); expect(g.waits()).toBe(true); g.latch(); expect(g.n).toBe(1); pull(g); expect(g.n).toBe(1); for (let i = 0; i < 2; i++) { pull(g, 500, 1, false); g.latch(); } expect(g.good).toBe(true);
    const b = chainGame({ role: 'b' }); b.press(); expect(b.down).toBe(false);
  });
});

describe('sitio, encuadre e invitación', () => {
  it('solo ocupa casillas cuando está abierto, y nadie espera ni entra dentro de una', () => {
    expect(serviceBlocks({ projects: {} })).toEqual([]); const all = new Set(serviceBlocks(base()));
    for (const id of SERVICE_IDS) for (const p of [SPOT[id].go, SPOT[id].host]) expect(all.has(`${Math.floor(p[0])}_${Math.floor(p[1])}`), id).toBe(false);
    expect(touchesService(66, 20, 2, 2)).toBe(true); expect(touchesService(60, 30, 3, 3)).toBe(false); expect(touchesService(56, 17, 2, 1.5)).toBe(false); // el sitio del expediente
  });
  it('del mundo a la pantalla y vuelta', () => {
    for (const id of SERVICE_IDS) for (const [w, h] of [[390, 844], [844, 390], [1180, 820]]) { const f = serviceFrame(id, w, h, false), [px, py] = project(f, [0.3, 0.5, -0.2]), [x, z] = unproject(f, px, py, 0.5); expect(x).toBeCloseTo(0.3); expect(z).toBeCloseTo(-0.2); expect(f.u).toBeGreaterThan(90); }
  });
  it('lo que se paga viaja en la invitación', () => {
    for (const [id, pay] of [['school', ['carrot', 'rose', 'tomato']], ['mill', { scraps: 3, 'carrot*': 2 }], ['tower', 'slate']]) { const a = packArg(id, pay); expect(readArg(a)).toEqual({ id, pay }); expect(parsePlay(encodePlay({ id: 'z', kind: 'serv', state: 'ask', arg: a })).arg).toBe(a); }
    expect(readArg('otra:x')).toBe(null);
  });
  it('con los tres en pie, nadie del pueblo se queda sin camino ni cruza por encima, y se llega a todas las puertas', () => {
    for (const seed of [1, 7, 99, 1234, 4242]) {
      const world = generateWorld(seed, { east: true }); rebuildCollision(world, {}, {}, now, { projects: done });
      const R = buildRoutines(findPath, tileBlocked); expect(R.issues, seed).toEqual([]);
      for (const id of Object.keys(SCHEDULES)) for (const rain of [false, true]) for (let h = 0; h < 24; h += 0.05) { const q = {}; positionAt(R.npcs[id], h, rain, q); if (!q.hidden) expect(tileBlocked(Math.floor(q.x), Math.floor(q.z)), `${seed} ${id} ${h}`).toBe(false); }
      const from = [59.5, 23.5], way = (x, z, r) => expect(findPath(...from, Math.floor(x), Math.floor(z), r), `${seed} ${x},${z}`).toBeTruthy();
      for (const b of TOWN_BUILDINGS.filter((q) => q.z < 30)) way(b.x + b.w / 2, b.z + b.d + 1.8, 2.5); for (const id of SERVICE_IDS) { way(...SPOT[id].go, 1); expect(nudgeFree({ x: SPOT[id].host[0], z: SPOT[id].host[1] }, tileBlocked).x, id).toBe(SPOT[id].host[0]); }
      for (const k of serviceBlocks({ projects: done })) { const [x, z] = k.split('_').map(Number), p = parkedAt({ x: x + 0.5, z: z + 0.5 }); expect(tileBlocked(Math.floor(p.x), Math.floor(p.z))).toBe(false); expect(findPath(p.x, p.z, 59, 23, 1), k).toBeTruthy(); }
      expect(ctx.services).not.toBe('');
    }
  });
  it('ni los modelos ni el sitio desde el que se usan se pueden tapar', () => {
    for (const id of SERVICE_IDS) for (const [x, z] of [...serviceBlocks({ projects: done }).map((k) => k.split('_').map(Number)), SPOT[id].go, SPOT[id].host]) expect(touchesService(Math.floor(x), Math.floor(z), 1, 1), `${id} ${x},${z}`).toBe(true);
    expect(touchesService(60, 24, 1, 1)).toBe(false);
  });
  it('💡 lo ofrece solo si se puede hacer ahora', () => {
    const hen = { h: { type: 'chicken', name: 'Pía', fedAt: now - 9 * 3600000, bornAt: 1, home: { x: 20, z: 20 } } }, c = base();
    expect(servicesReady(c, hen, now)).toEqual(['school', 'mill', 'tower']); expect(servicesReady(c, { h: { ...hen.h, fedAt: now } }, now)).toEqual(['school', 'tower']); expect(servicesReady({ ...c, inventory: {}, projects: done }, hen, now)).toEqual([]);
    expect(servicesReady({ ...c, projects: {} }, hen, now)).toEqual([]); expect(servicesReady({ ...c, services: { tower: { week: weekIdx(now), left: 0 } } }, {}, now)).toEqual(['school']);
    const st = { user: { uid: 'u' }, world: generateWorld(4242, { east: true }), env: { season: 0, hour: 12 }, crops: {}, buildings: {}, decor: {}, animals: hen, crafts: {}, nodes: {}, soil: {}, couple: { ...c, seed: 4242, startedAt: 1, coins: 9, members: ['u'], players: {} } };
    const h = hintsFor(st, { now, hour: 12, uid: 'u', me: { x: 60, z: 22 }, npcPos: {}, sites: [], unlocked: () => true }).find((q) => q.id.startsWith('service.')); expect(h.action).toMatchObject({ type: 'service', id: 'school' });
  });
});
