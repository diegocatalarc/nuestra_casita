// Pistas (💡 y la ayuda que sale sola): prioridad, que todo lo sugerido se pueda hacer ya y que cada paso de la historia se explique.
import { readFileSync, readdirSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { CHAPTERS } from '../src/game/story/chapters';
import { stepHint } from '../src/game/story/stepHints';
import { FAILS, RULES, cardHints, countFail, failHint, failOf, hintsFor, mayOffer, memoryOf, offered, pickOffer, skipped, used } from '../src/game/hints';
import { hintLabel } from '../src/ui/Hints';
import { generateWorld } from '../src/game/worldGen';
import { SITES } from '../src/game/sites';
import { ISLE_DOCK } from '../src/game/austral';
import { SPOT } from '../src/game/sierra';
import { weekKey } from '../src/game/logic';

const now = Date.UTC(2026, 11, 28, 12), HOUR = 3600000;
const world = generateWorld(4242, ['east', 'south']);
const kitchen = { k: { type: 'kitchen', x: 5, z: 5, w: 4, d: 3 } };
function game({ chapter = 1, steps = {}, stats = {}, region = 'valley', ...c } = {}, rest = {}) {
  return { user: { uid: 'u' }, region, world, env: { season: 0, hour: 12 }, crops: {}, buildings: {}, decor: {}, animals: {}, crafts: {}, nodes: {}, soil: {},
    couple: { seed: 4242, startedAt: now - HOUR, coins: 100, inventory: {}, seeds: { lettuce: 5 }, members: ['u'], players: { u: { energy: 90, energyAt: now, full: 80, fullAt: now } }, stats: { [weekKey(now)]: stats },
      story: { chapter, base: {}, claimed: {}, steps: { [CHAPTERS[chapter - 1]?.id]: steps } }, ...c }, ...rest };
}
const ctx = (o = {}) => ({ now, hour: 12, uid: 'u', me: { x: 22, z: 23 }, npcPos: {}, sites: [], unlocked: () => true, company: false, ...o });
const crop = (type, x, z, age, extra) => ({ type, x, z, plantedAt: now - age, wateredAt: now - age, rate: 1, ...extra });
const ripe = { '12_20': crop('lettuce', 12, 20, 40 * HOUR) };
const ids = (l) => l.map((h) => h.id);

describe('pistas: orden', () => {
  it('primero lo urgente, luego la historia, lo listo, lo que falta por probar y explorar', () => {
    const st = game({ coins: 500, players: { u: { energy: 5, energyAt: now, full: 5, fullAt: now } }, inventory: { carrot: 1, wood: 40, stone: 40, clay: 40 } }, { crops: ripe });
    const l = hintsFor(st, ctx()), rank = ['urgent', 'story', 'ready', 'try', 'explore', 'secret'].reduce((o, k, i) => ({ ...o, [k]: i }), {});
    expect(ids(l).slice(0, 3)).toEqual(['energy', 'hunger', 'story.c1.a']);
    expect(l.map((h) => Math.min(rank[h.kind], 4))).toEqual([...l.map((h) => Math.min(rank[h.kind], 4))].sort((a, b) => a - b));
    expect(ids(l)).toContain('harvest'); expect(ids(l)).toContain('try.kitchen');
  });
  it('sin urgencias, la primera es la de la historia, y la tarjeta enseña como mucho tres', () => {
    const l = hintsFor(game(), ctx()); expect(l[0].id).toBe('story.c1.a'); expect(cardHints(l).length).toBe(3);
  });
  it('es determinista y no repite la misma acción', () => {
    const st = game({ steps: { a: { done: true } } }, { crops: ripe }), a = hintsFor(st, ctx()), b = hintsFor(st, ctx());
    expect(a).toEqual(b); expect(a[0], JSON.stringify(a[0])).toMatchObject({ action: { key: '12_20' } }); expect(ids(a)).not.toContain('harvest');
  });
  it('siempre hay algo que se pueda hacer, también con los libros terminados', () => {
    for (const st of [game(), game({ chapter: CHAPTERS.length + 1 }), game({ story: null })]) expect(cardHints(hintsFor(st, ctx())).some((h) => h.action)).toBe(true);
  });
});

describe('pistas: solo lo posible', () => {
  it('no manda a lo que está cerrado', () => {
    const shut = new Set(['market', 'build', 'food', 'fish', 'animals', 'explore', 'today', 'vitals', 'land']);
    const l = hintsFor(game({ coins: 900, inventory: { carrot: 9, wood: 99, stone: 99, clay: 99 }, players: { u: { energy: 1, energyAt: now, full: 1, fullAt: now } } }), ctx({ unlocked: (id) => !shut.has(id) }));
    for (const h of l) if (h.action?.type === 'panel') expect(['story', 'orders']).toContain(h.action.panel);
    expect(ids(l)).not.toContain('energy');
  });
  it('ni a comprar sin dinero, construir sin materiales o cocinar sin ingredientes', () => {
    const l = ids(hintsFor(game({ coins: 5, inventory: { wood: 3 } }, { buildings: kitchen }), ctx()));
    for (const id of ['try.hens', 'try.kitchen', 'try.cook', 'try.build', 'try.craft', 'jobs', 'order']) expect(l).not.toContain(id);
  });
  it('lo que ya está recogido no se ofrece', () => { expect(ids(hintsFor(game({}, { crops: { '12_20': { ...ripe['12_20'], harvested: true } } }), ctx()))).not.toContain('harvest'); });
});

describe('cada paso de la historia se explica', () => {
  const rows = CHAPTERS.flatMap((ch) => ch.steps.map((step) => ({ ch, step, id: `${ch.id}.${step.id}` })));
  const cases = { 'con todo': { inventory: Object.fromEntries(['carrot', 'lettuce', 'egg', 'strawberry', 'wood', 'stone', 'clay', 'cloth', 'crystal', 'omelette', 'pavlova', 'carrotsoup'].map((k) => [k, 99])) }, 'sin nada': { inventory: {}, seeds: {}, coins: 0 }, 'a medias': { inventory: { carrot: 1, egg: 1, wood: 4 } } };
  const places = { valle: { x: 22, z: 23 }, isla: { x: ISLE_DOCK.x, z: ISLE_DOCK.z }, sierra: { x: SPOT.gate.x, z: SPOT.gate.z } };
  for (const { ch, step, id } of rows) it(`${id}: dónde y cómo, en todos los casos`, () => {
    for (const [k, c] of Object.entries(cases)) for (const [p, at] of Object.entries(places)) for (const company of [false, true]) for (const hour of [3, 12, 19]) {
      const h = stepHint(ch, step, game({ chapter: CHAPTERS.indexOf(ch) + 1, ...c }), ctx({ me: at, company, hour }), 0), tag = `${id} ${k} ${p}`;
      expect(h.how?.length, tag).toBeGreaterThan(20); expect(h.how, tag).not.toMatch(/undefined|NaN|\{\d\}|null|  /); expect(h.how.length, tag).toBeLessThan(260);
      if (!h.wait && k !== 'sin nada' && step.cond.type !== 'gesture') expect(h.action || c.seeds, `${tag}: ${h.how}`).toBeTruthy();
      if (h.action) expect(hintLabel(h.action), tag).toBeTruthy();
    }
  });
  const say = (chId, sId, c, rest, x) => { const ch = CHAPTERS.find((q) => q.id === chId); return stepHint(ch, ch.steps.find((s) => s.id === sId), game({ chapter: CHAPTERS.indexOf(ch) + 1, ...c }, rest), ctx(x)); };
  it('dice qué falta, cuánto y de dónde sale', () => {
    expect(say('c2', 'b', { inventory: { carrot: 1 }, seeds: { carrot: 3 } }).how).toMatch(/^Falta: 3 🥕 Zanahorias\. .*Plantar/);
    const omelette = say('c2', 'c', { inventory: { wood: 15 } }); expect(omelette.how).toMatch(/Cocina\. Falta por reunir: 12 .*Piedra.*8 .*Arcilla/); expect(omelette.action).toMatchObject({ type: 'node', node: 'rock' });
    expect(say('c2', 'c', { inventory: {}, coins: 20 }, { buildings: kitchen }).how).toMatch(/Tortilla falta: 2 🥚.*faltan 40/);
    expect(say('c2', 'c', { inventory: { egg: 2 } }, { buildings: kitchen }).action).toEqual({ type: 'pot', dish: 'omelette' });
    expect(say('c2', 'c', { inventory: { omelette: 1 } }).action).toEqual({ type: 'panel', panel: 'story' });
    expect(say('c1', 'b', {}, { crops: { '12_20': crop('lettuce', 12, 20, 0, { wateredAt: 0 }) } }).how).toMatch(/regar/);
  });
  it('a solas dice quién acompaña; con compañía, que hay que coincidir', () => {
    expect(say('c3', 'c', {}, {}, {}).how).toMatch(/acompañará/); expect(say('c3', 'c', {}, {}, { company: true }).how).toMatch(/a la vez/);
    expect(say('c3', 'c', {}, {}, { last: false }).how).toMatch(/para el final/);
    expect(say('d4', 'c', {}, {}, { hour: 12, me: places.isla })).toMatchObject({ wait: true });
  });
  it('desde otra región, primero cómo cruzar', () => {
    expect(say('d2', 'a').action.type).toBe('ferry'); expect(say('c1', 'a', {}, {}, { me: places.sierra }).action.type).toBe('pass'); expect(say('c1', 'a', {}, {}, { me: places.isla }).action.type).toBe('ferry');
  });
  it('quien está en casa no se puede ir a ver: se dice cuándo sale', () => { const h = say('c1', 'a', {}, {}, { npcPos: { remedios: { x: 60, z: 17, hidden: true } } }); expect(h).toMatchObject({ wait: true, action: null }); expect(h.how).toMatch(/entre las 8 y las 22/); });
});

describe('rincones secretos', () => {
  it('solo se da a entender que existen: ni nombre, ni sitio, ni camino', () => {
    const h = hintsFor(game(), ctx({ sites: SITES.map((s) => s.id) })).find((q) => q.id === 'secret');
    expect(h.action).toBeNull(); for (const s of SITES) expect(h.how + h.title).not.toContain(s.name);
    expect(hintsFor(game({ sites: Object.fromEntries(SITES.map((s) => [s.id, 1])) }), ctx({ sites: SITES.map((s) => s.id) })).some((q) => q.id === 'secret')).toBe(false);
  });
});

describe('ayuda sola', () => {
  const day = '2026-12-28', L = [{ id: 'w', wait: true, action: null }, { id: 'a', action: {} }, { id: 'b', action: {} }];
  it('cuatro minutos entre globos, sin repetir en el día y callada tras tres descartes', () => {
    let m = memoryOf(null, day); expect(mayOffer(m, now)).toBe(true); expect(pickOffer(L, m).id).toBe('a');
    m = offered(m, 'a', now); expect(mayOffer(m, now + RULES.gap - 1)).toBe(false); expect(mayOffer(m, now + RULES.gap)).toBe(true); expect(pickOffer(L, m).id).toBe('b');
    expect(memoryOf(m, '2026-12-29').shown).toEqual([]);
    for (let i = 0; i < 3; i++) m = skipped(m);
    expect(mayOffer(m, now + HOUR)).toBe(false); expect(mayOffer(used(m), now + HOUR)).toBe(true);
    expect(memoryOf('roto', day)).toMatchObject({ shown: [], skips: 0, once: {} });
  });
  it('un fallo cuenta a la tercera y dentro de dos minutos', () => {
    const log = {}, hit = (s, at) => countFail(log, s, at)?.id || null, x = 'Faltan recursos';
    expect([hit(x, 0), hit(x, 100), hit(x, 1000), hit(x, 2000)]).toEqual([null, null, null, 'fail.mats']);
    expect([hit(x, 5000), hit('Aquí no se puede plantar', 6000), hit(x, 7000), hit(x, 8000), hit(x, 9000)]).toEqual([null, null, null, null, 'fail.mats']);
    expect([hit(x, 10000), hit(x, 11000), hit(x, 200000)]).toEqual([null, null, null]);
    expect(failOf('💬 Charla agradable: +5 de amistad')).toBeNull(); expect(failOf('Una semilla de rosas cuesta 9 🪙 y no os llega.').id).toBe('fail.coins');
  });
  it('los textos de fallo son los que dice de verdad el juego, y todos dan una pista', () => {
    const files = (d) => readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(`${d}/${f.name}`) : [`${d}/${f.name}`]));
    const src = files('src').filter((f) => /\.jsx?$/.test(f) && !/i18n|hints\.js/.test(f)).map((f) => readFileSync(f, 'utf8')).join('\n');
    for (const f of FAILS) {
      for (const k of f.keys()) expect(src.includes(`t("${k}"`), k).toBe(true);
      const h = failHint(f, game({ inventory: { wood: 2 } }), ctx()); expect(h?.title && h.how, f.id).toBeTruthy(); if (h.action) expect(hintLabel(h.action)).toBeTruthy();
    }
  });
});
