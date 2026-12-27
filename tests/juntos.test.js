// La casita ya no es «de una pareja»: una partida de antes abre igual, el renombre sale de lo que se hace por el valle y a solas no falta nada.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
vi.mock('../src/services/backend', async (f) => ({ ...(await f()), getBackend: vi.fn() }));
import { generateWorld } from '../src/game/worldGen';
import { FESTIVAL_TIERS, GOALS } from '../src/game/constants';
import { COLLECTIONS } from '../src/game/initialState';
import { dayUTC, eventsFor, hasFamily, weekKey, weeklyGoals, weeklyStatus } from '../src/game/logic';
import { coupleLevel, lovePerk, RENOWN, workRenown, LOVE_LEVELS } from '../src/game/love';
import { RENOWN_SCENES } from '../src/game/renownScenes';
import { speakerById } from '../src/game/story/speakers';
import { CHAPTERS } from '../src/game/story/chapters';
import { WORKS } from '../src/game/story/works';
import { PROJECTS } from '../src/game/story/projects';
import { useGame } from '../src/store/gameStore';
import { me, others } from '../src/game/runtime';
import * as A from '../src/game/actions';
import { getBackend } from '../src/services/backend';
import { buildPages } from '../src/ui/StoryScene';
import { currentTutorialStep, tutorialSteps } from '../src/ui/Tutorial';

const world = generateWorld('abc', {}), clone = (x) => structuredClone(x);
const settle = () => new Promise((r) => { setTimeout(r, 5); });
const setDot = (o, k, f) => { const p = k.split('.'); let q = o; for (const x of p.slice(0, -1)) q = q[x] ||= {}; q[p.at(-1)] = f(q[p.at(-1)]); };
let db;
const EMPTY = Object.fromEntries(COLLECTIONS.map((c) => [c, {}]));
const show = () => useGame.setState({ ...EMPTY, ...clone(db) });
const write = async (_, ops) => {
  for (const o of clone(ops)) {
    if (o.op === 'inc') setDot(db.couple, o.field, (v) => (v || 0) + o.by);
    else if (o.op === 'patch') for (const [k, v] of Object.entries(o.data)) setDot(db.couple, k, () => v);
    else if (o.op === 'del') delete db[o.col]?.[o.id];
    else (db[o.col] ||= {})[o.id] = { ...(db[o.col]?.[o.id] || { id: o.id }), ...o.data };
  }
  show();
};
const transact = async (_, plan, at) => { const r = plan(clone(db.couple), at ? clone(db[at[0]]?.[at[1]] || null) : null); if (typeof r === 'string') return r; await write(_, r); return 'ok'; };
/** Una persona sola en la casita. */
function solo(couple = {}, cols = {}) {
  db = clone({ couple: { seed: 'abc', startedAt: Date.now() - 40 * 864e5, members: ['ana'], players: { ana: { name: 'Ana' } }, inventory: {}, coins: 1000, heartsTotal: 0, ...couple }, ...cols });
  for (const k in others) delete others[k];
  Object.assign(me, { x: 30, z: 30, sleeping: false, boat: false, mount: null, soak: null, insideId: null, act: null, path: [], pending: null });
  useGame.setState({ ...EMPTY, user: { uid: 'ana' }, coupleId: 'c', world, loaded: {}, env: { hour: 12, season: 0 }, partner: { uid: null, name: 'X', online: false }, toast: () => {}, addFx: () => {} });
  show();
}
const renown = () => db.couple.heartsTotal;
beforeEach(() => { vi.restoreAllMocks(); getBackend.mockReturnValue({ write, transact }); });

describe('una partida de antes', () => {
  const old = {
    couple: { heartsTotal: 1250, hearts: 40, members: ['ana', 'beto'], players: { ana: { name: 'Ana' }, beto: { name: 'Beto' } }, date: { kind: 'picnic', by: 'beto', state: 'invited', at: 5 }, datesDone: { '2026-12-01': 2 }, lastDinner: '2026-12-01', goalsClaimed: { '2026-11-30': { quest7: true, letter5: true } }, family: {} },
    mailbox: { l1: { id: 'l1', from: 'beto', to: 'ana', text: 'Hola', at: 1, readAt: null }, l2: { id: 'l2', from: 'ana', to: 'beto', text: 'Hey', at: 2, readAt: 3 } },
    questLog: { q: { id: 'q', answers: { ana: { text: 'sí' } } } },
    children: { c1: { id: 'c1', name: 'Pía', bornAt: 1, fedAt: 1 } },
  };
  it('conserva nivel, ventajas, cartas, familia y todo lo guardado', async () => {
    solo(old.couple, old);
    db.couple = { ...db.couple, ...clone(old.couple) }; show();
    const before = clone(db);
    expect(coupleLevel(db.couple)).toBe(7);
    expect([lovePerk(db.couple, 'harvest'), lovePerk(db.couple, 'seeds'), lovePerk(db.couple, 'energy'), lovePerk(db.couple, 'pests')]).toEqual([0.15, 0.15, 0.5, 0]);
    expect(hasFamily(useGame.getState())).toBe(true);
    A.datesTick(); await settle();
    expect(db.couple.date).toBeNull(); // la cita que quedó a medias se cierra; lo demás, igual
    expect({ ...db, couple: { ...db.couple, date: before.couple.date } }).toEqual(before);
    A.readLetter('l1'); await settle();
    expect(db.mailbox.l1).toMatchObject({ text: 'Hola' }); expect(db.mailbox.l1.readAt).toBeGreaterThan(0);
    expect(renown()).toBe(1250);
    for (const c of ['mailbox', 'questLog', 'children', 'gifts']) expect(COLLECTIONS).toContain(c);
  });
  it('los umbrales de nivel son los de siempre', () => {
    expect(LOVE_LEVELS.map((l) => l.at)).toEqual([0, 60, 150, 300, 500, 800, 1200, 1700, 2400, 3200]);
    expect(LOVE_LEVELS.map((l) => l.scene).filter(Boolean)).toEqual(['love.2', 'love.5', 'love.8', 'love.10']);
  });
  it('la familia solo aparece si ya la hay (o viene en camino)', () => {
    expect(hasFamily({ children: {}, couple: {} })).toBe(false); expect(hasFamily({ couple: { family: { plan: null, due: null } } })).toBe(false);
    expect(hasFamily({ children: {}, couple: { family: { due: { startedAt: 1 } } } })).toBe(true); expect(hasFamily({ children: { a: {} }, couple: {} })).toBe(true);
  });
});

describe('de dónde sale el renombre (a solas)', () => {
  it('pedidos: cada uno, y un extra con el cuarto del día', async () => {
    solo();
    const list = A.ordersToday(); db.couple.inventory = Object.fromEntries(list.flatMap((o) => Object.keys(o.need)).map((k) => [k, 99])); show();
    for (const [i, o] of list.entries()) { await A.completeOrder(o.slot); expect(renown()).toBe(RENOWN.order * (i + 1) + (i === 3 ? RENOWN.ordersDay : 0)); }
    await A.completeOrder(0); expect(renown()).toBe(36);
  });
  it('el pedido grande no exige a nadie más', async () => {
    solo(); const w = weeklyStatus(db.couple, Date.now(), 0); db.couple.inventory = { ...w.need }; show();
    for (const k of Object.keys(w.need)) await A.contributeWeekly(k);
    expect(renown()).toBe(RENOWN.week);
  });
  it('festival, obra y proyecto del pueblo', async () => {
    let at; for (let i = 0; i < 14; i++) if (eventsFor('abc', Date.now() + i * 864e5, 0).festival) { at = Date.now() + i * 864e5; break; }
    vi.spyOn(Date, 'now').mockReturnValue(at);
    solo({ events: { [dayUTC(at)]: { score: { ana: FESTIVAL_TIERS.at(-1).score } } } });
    await A.claimFestival(); expect(renown()).toBe(27); vi.restoreAllMocks(); getBackend.mockReturnValue({ write, transact });
    const w = WORKS[0]; solo({ inventory: { ...w.need }, story: { chapter: CHAPTERS.length, steps: {}, base: {}, claimed: {}, flags: {} } });
    await A.assembleWork(w.id); expect(renown()).toBe(workRenown(w));
    const cost = PROJECTS.fountain.cost; solo({ inventory: { ...cost } });
    for (const [k, n] of Object.entries(cost)) await A.contribute('fountain', k, n);
    expect(renown()).toBe(RENOWN.project); A.syncProjects(); await settle(); expect(renown()).toBe(RENOWN.project);
  });
  it('un proyecto que ya estaba hecho no lo paga ahora', async () => {
    solo({ heartsTotal: 100, projects: { fountain: { done: true, have: { ...PROJECTS.fountain.cost } } }, story: { chapter: 2, flags: {} } });
    A.syncProjects(); await settle(); expect(db.couple.story.flags['town:fountain']).toBe(true); expect(renown()).toBe(100);
  });
  it('una semana normal a solas se parece al ritmo de antes (≈45 al día)', () => {
    const week = 7 * (4 * RENOWN.order + RENOWN.ordersDay) + RENOWN.week + FESTIVAL_TIERS.reduce((a, x) => a + x.hearts, 0);
    expect(week / 7).toBeGreaterThan(40); expect(week / 7).toBeLessThan(50);
    expect(week).toBeLessThan(500); // las reglas de Firestore no dejan sumar más de 500 en una escritura
  });
  it('cartas, metas, estrellas y regalos no dan renombre', async () => {
    solo({ stats: { [weekKey(Date.now())]: { harvest: 99 } } }, { gifts: { g1: { id: 'g1', from: 'beto', x: 30, z: 30, kind: 'coins', n: 5, foundBy: null } } });
    await A.claimGoal(GOALS[0]); A.checkGifts(); await settle();
    expect(db.gifts.g1.foundBy).toBe('ana'); expect(db.couple.coins).toBe(1000 + 100 + 5); expect(renown()).toBe(0);
    for (const gone of ['sendLetter', 'submitQuest', 'inviteDate', 'cookDinner']) expect(A[gone]).toBeUndefined();
  });
});

describe('metas de la semana', () => {
  const files = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(d, e.name)) : [path.join(d, e.name)]));
  const src = files('src').filter((f) => /\.jsx?$/.test(f));
  it('todas se cuentan en algún sitio, ninguna pide a otra persona y no reutilizan ids retirados', () => {
    const counted = new Set(src.flatMap((f) => [...fs.readFileSync(f, 'utf8').matchAll(/statOp\('(\w+)'/g)].map((m) => m[1])));
    for (const g of GOALS) { expect(counted.has(g.metric), g.id).toBe(true); expect(['hug', 'gift', 'letter', 'date', 'quest', 'sleepTogether']).not.toContain(g.metric); }
    const ids = GOALS.map((g) => g.id); expect(new Set(ids).size).toBe(ids.length);
    for (const id of ['quest7', 'hug3', 'sleep2', 'date2', 'gift2', 'letter5']) expect(ids).not.toContain(id);
    for (let w = 0; w < 60; w++) expect(weeklyGoals(Date.UTC(2026, 11, 1) + w * 7 * 864e5)).toHaveLength(3);
  });
  it('charlar con un vecino cuenta', async () => { solo(); await A.talkNeighbor('rosa'); expect(db.couple.stats[weekKey(Date.now())].talk).toBe(1); });
  it('en la interfaz no queda «pareja» (salvo la historia y lo que lleva otra tarea)', () => {
    const skip = /i18n|game[\\/]story|actions[\\/]story|ui[\\/]news|HelpPanel|App\.jsx|services/;
    const bad = src.filter((f) => !skip.test(f)).flatMap((f) => [...fs.readFileSync(f, 'utf8').matchAll(/\bt\((["'])((?:(?!\1).)*)\1/g)].map((m) => m[2]).filter((x) => /\bparejas?\b|romántic|mi amor|vuestro vínculo/i.test(x)).map((x) => `${f}: ${x}`));
    expect(bad).toEqual([]);
  });
});

describe('a solas', () => {
  it('el tutorial se completa entero sin nadie más', () => {
    const s = { user: { uid: 'ana' }, crops: {}, nodes: {}, buildings: {}, crafts: {}, couple: { members: ['ana'], players: { ana: {} }, stats: {}, orders: {}, fishLog: {}, heartsTotal: 20 } };
    const play = {
      plant: () => { s.crops.c = { by: 'ana' }; }, water: () => { s.crops.c.wateredAt = 1; }, gather: () => { s.nodes.n = {}; }, build: () => { s.buildings.b = { type: 'terrace' }; },
      sell: () => { s.couple.stats.w = { sell: 1 }; }, order: () => { s.couple.orders.d = { 0: 'ana' }; }, fish: () => { s.couple.fishLog.carp = 1; }, eat: () => { s.couple.players.ana.lastEatAt = 1; }, craft: () => { s.couple.stats.w.craft = 1; },
    };
    let steps = 0;
    for (let st; (st = currentTutorialStep(s, true)); steps++) { expect(play[st.id], st.id).toBeTruthy(); play[st.id](); expect(currentTutorialStep(s, true)?.id).not.toBe(st.id); }
    expect(steps).toBe(tutorialSteps(s).length - 1); // «Muévete» ya estaba hecho
  });
  it('las escenas de nivel tienen texto propio, con personajes que existen', () => {
    for (const l of LOVE_LEVELS) if (l.scene) {
      expect(buildPages(l.scene).length).toBeGreaterThan(2);
      for (const p of RENOWN_SCENES[l.scene].pages) { expect(p.who === 'narrator' || speakerById[p.who]).toBeTruthy(); expect(p.text).not.toMatch(/abrazo|beso|para siempre/i); }
    }
  });
});
