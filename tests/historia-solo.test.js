// La historia entera (13 capítulos, 39 pasos) se puede acabar en solitario y también entre dos, y las partidas a medias no pierden nada.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const h = vi.hoisted(() => ({ state: null, toasts: [] }));
const setDot = (o, path, v) => { const ks = path.split('.'); let c = o; for (const k of ks.slice(0, -1)) c = c[k] ||= {}; c[ks.at(-1)] = v; };
const getDot = (o, path) => path.split('.').reduce((c, k) => c?.[k], o);
vi.mock('../src/game/actions/core', () => {
  const commit = (ops) => {
    for (const o of ops) {
      if (o.op === 'inc') setDot(h.state.couple, o.field, (getDot(h.state.couple, o.field) || 0) + o.by);
      else if (o.op === 'patch') for (const [k, v] of Object.entries(o.data)) setDot(h.state.couple, k, JSON.parse(JSON.stringify(v)));
    }
    return Promise.resolve();
  };
  return {
    st: () => h.state, commit, taken: () => ({}),
    once: (_, plan) => { const r = plan(JSON.parse(JSON.stringify(h.state.couple))); if (typeof r !== 'string') commit(r); return Promise.resolve(typeof r !== 'string'); },
    coinOp: (n) => ({ op: 'inc', field: 'coins', by: n }), gain: (i, n) => ({ op: 'inc', field: `inventory.${i}`, by: n }),
    heartOps: (n) => [{ op: 'inc', field: 'heartsTotal', by: n }], toast: (m) => h.toasts.push(m), logActivity: () => {},
  };
});
vi.mock('../src/game/audio', () => ({ sfx: () => {} }));

import { CHAPTERS } from '../src/game/story/chapters';
import { PLACES, placeOf, presenceWho } from '../src/game/story/conditions';
import { chapterStatus, currentChapter, storyFinished } from '../src/game/story/engine';
import { objectiveFor, sceneCast, scenePages, SCENES } from '../src/game/story/director';
import { lineFor, storyAnswer } from '../src/game/story/dialogue';
import { valleyDock } from '../src/game/austral';
import { generateWorld } from '../src/game/worldGen';
import { me, others, npcPos, company } from '../src/game/runtime';
import { claimStoryChapter, completeStep, resetStoryInflight, startStory, storyTalk, tickStory } from '../src/game/actions/story';

const world = generateWorld('abc123', {}), dock = valleyDock(world), FAR = { x: 16, z: 40 };
const mk = (couple = {}, members = ['u1']) => ({ user: { uid: 'u1' }, coupleId: 'c', world, partner: { uid: members[1] || null, online: false }, env: { hour: 12 }, chatOpen: false,
  couple: { members, inventory: {}, stats: { w: {} }, friends: {}, discovered: {}, projects: {}, ...couple } });
const story = (chapter, extra = {}) => ({ chapter, steps: {}, base: {}, claimed: {}, pieces: 0, flags: {}, ...extra });
const stat = (k, n) => { h.state.couple.stats.w[k] = (h.state.couple.stats.w[k] || 0) + n; };
const put = (who, p) => Object.assign(who, { x: p.x, z: p.z });
/** Pasa el tiempo como en el juego: un tick por segundo. */
const secs = (n) => { for (let i = 0; i < n; i++) { vi.advanceTimersByTime(1000); tickStory(); } };
const emote = (id) => { me.act = `emo_${id}`; me.actUntil = performance.now() + 2000; };
const row = (id) => chapterStatus(h.state, currentChapter(h.state)).steps.find((r) => r.step.id === id);
const mark = (c, s) => h.state.couple.story.steps[c]?.[s];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'performance', 'setTimeout', 'setInterval', 'clearTimeout', 'clearInterval'] });
  resetStoryInflight(); h.toasts = []; h.state = mk(); put(me, FAR); me.act = null; me.actUntil = 0; me.duo = null;
  for (const o of [others, npcPos]) for (const k of Object.keys(o)) delete o[k];
});
afterEach(() => vi.useRealTimers());

/** Hace un paso con lo que el juego ofrece, sin cartas ni abrazos entre jugadores. */
function play(ch, step) {
  const c = step.cond, other = others.u2;
  switch (c.type) {
    case 'talk': expect(storyTalk(c.npc)).toBe(true); break;
    case 'talks': for (const n of c.npcs) expect(storyTalk(n)).toBe(true); break;
    case 'stat': stat(c.metric, c.n); break;
    case 'deliver': h.state.couple.inventory[c.item] = c.n; expect(completeStep(step.id)).toBe(true); break;
    case 'friend': h.state.couple.friends[c.npc] = { pts: 1000 }; break;
    case 'project': h.state.couple.projects[c.id] = { done: true }; break;
    case 'discover': for (let i = 0; i < c.n; i++) h.state.couple.discovered[`aus_${i}`] = true; break;
    case 'gesture':
      if (other) { put(me, FAR); put(other, { x: FAR.x + 1, z: FAR.z }); } else { npcPos.rosa = { x: FAR.x + 1, z: FAR.z }; put(me, FAR); }
      for (const g of ['wave', 'dance']) { emote(g); secs(3); }
      break;
    default: { // together / dusk
      h.state.env.hour = c.type === 'dusk' ? 19 : c.what === 'stars' ? 22 : 12;
      const p = placeOf(c, dock);
      put(me, p); if (other) put(other, p);
      secs(6);
    }
  }
  secs(1);
}

for (const duo of [false, true]) describe(duo ? 'entre dos' : 'en solitario', () => {
  it('se recorren los 39 pasos y se acaban los dos libros', () => {
    if (duo) { h.state = mk({}, ['u1', 'u2']); others.u2 = { online: true, ...FAR }; h.state.partner.online = true; }
    startStory();
    let n = 0;
    for (const ch of CHAPTERS) {
      expect(currentChapter(h.state).id).toBe(ch.id);
      for (const step of ch.steps) {
        const o = objectiveFor(h.state); expect(o.step.id, `${ch.id}: la guía va por orden`).toBe(step.id);
        play(ch, step);
        const m = mark(ch.id, step.id); expect(m?.done, `${ch.id}.${step.id}`).toBe(true); n++;
        if (['together', 'dusk'].includes(step.cond.type)) { expect(m.duo, ch.id).toBe(duo || undefined); expect(m.solo, ch.id).toBe(duo ? undefined : step.cond.host); }
      }
      vi.advanceTimersByTime(20000); expect(claimStoryChapter(ch.id)).toBe(true);
    }
    expect(n).toBe(39); expect(storyFinished(h.state)).toBe(true);
    expect(h.state.couple.stats.w.letter).toBeUndefined(); expect(h.state.couple.stats.w.hug).toBeUndefined();
    expect(h.state.couple.heartsTotal).toBe(CHAPTERS.reduce((a, c) => a + c.reward.hearts, 0));
  });
});

describe('presencia', () => {
  const at3 = () => ({ a: { done: true }, b: { done: true } });
  it('si la otra persona vive en la casita pero no está conectada, vale en solitario', () => {
    h.state = mk({ story: story(3, { steps: { c3: at3() } }) }, ['u1', 'u2']); others.u2 = { online: false, ...FAR };
    put(me, PLACES.plaza); secs(6); expect(mark('c3', 'c').solo).toBe('tomas');
  });
  it('si está conectada en otro sitio, se la espera; al llegar, cuenta en compañía', () => {
    h.state = mk({ story: story(3, { steps: { c3: at3() } }) }, ['u1', 'u2']); others.u2 = { online: true, ...FAR };
    put(me, PLACES.plaza); secs(10); expect(mark('c3', 'c')).toBeUndefined(); expect(company.host).toBeNull();
    put(others.u2, PLACES.plaza); secs(1); expect(mark('c3', 'c').duo).toBe(true);
  });
  it('conectada pero aún sin posición: no se da por ausente', () => {
    h.state = mk({ story: story(3, { steps: { c3: at3() } }) }, ['u1', 'u2']); h.state.partner.online = true;
    put(me, PLACES.plaza); secs(10); expect(mark('c3', 'c')).toBeUndefined();
  });
  it('en solitario va el último: pasar por casa al empezar el capítulo no abre la maleta', () => {
    h.state = mk({ story: story(13) }); put(me, PLACES.home); secs(10); expect(mark('d6', 'c')).toBeUndefined(); expect(company.host).toBeNull();
  });
  it('el vecino espera en el sitio al acercarse, se queda un rato y luego se va', () => {
    h.state = mk({ story: story(3, { steps: { c3: at3() } }) }); put(me, { x: 60, z: 34 }); secs(1);
    expect(company.host.npc).toBe('tomas'); expect(Math.hypot(company.host.x - PLACES.plaza.x, company.host.z - PLACES.plaza.z)).toBeLessThan(PLACES.plaza.r);
    put(me, PLACES.plaza); secs(6); expect(mark('c3', 'c').done).toBe(true); secs(5); expect(company.host).not.toBeNull(); secs(40); expect(company.host).toBeNull();
  });
  it('el capítulo 7 exige el atardecer y estar en la plaza o la torre', () => {
    const d = CHAPTERS[6].steps[2].cond, o = (me, hour) => presenceWho(d, { me, hour, others: [] });
    expect(o(PLACES.home, 19)).toBeNull(); expect(o(PLACES.plaza, 12)).toBeNull(); expect(o(PLACES.plaza, 19)).toBe('solo'); expect(o(PLACES.clock, 20)).toBe('solo');
  });
});

describe('gestos y preguntas', () => {
  it('un gesto repetido al mismo vecino cuenta una vez; el vecino lo devuelve', () => {
    h.state = mk({ story: story(13) }); npcPos.rosa = { x: FAR.x + 1, z: FAR.z };
    emote('wave'); secs(3); vi.advanceTimersByTime(10000); emote('wave'); secs(3); expect(row('b').progress).toBe(1);
    expect(h.toasts.some((x) => x.includes('Rosa'))).toBe(true); emote('hug'); secs(1); expect(company.back.npc).toBe('rosa'); secs(1); expect(mark('d6', 'b').done).toBe(true);
  });
  it('lejos de todo el mundo, o un gesto de enfado, no cuenta', () => {
    h.state = mk({ story: story(13) }); emote('wave'); secs(3); npcPos.rosa = { x: FAR.x + 1, z: FAR.z }; emote('angry'); secs(3); expect(row('b').progress).toBe(0);
  });
  it('chocar las manos entre dos cuenta, y el abrazo no se cuenta doble', () => {
    h.state = mk({ story: story(13) }, ['u1', 'u2']); others.u2 = { online: true, ...FAR };
    me.duo = { kind: 'hug', state: 'on' }; secs(2); stat('hug', 1); me.duo = null; secs(1); expect(row('b').progress).toBe(1);
    me.duo = { kind: 'five', state: 'on' }; secs(2); expect(mark('d6', 'b').done).toBe(true);
  });
  it('Marta, Pablo e Íñigo contestan a la pregunta; la guía pasa de uno a otro', () => {
    h.state = mk({ story: story(3) }); const seen = [];
    for (let i = 0; i < 3; i++) { const o = objectiveFor(h.state); seen.push(o.npc); expect(o.progress).toBe(i); storyTalk(o.npc); expect(lineFor(o.npc, { couple: h.state.couple, hour: 12 }).id).toBe('story'); }
    expect(seen).toEqual(['marta', 'pablo', 'inigo']); secs(2); expect(mark('c3', 'a').done).toBe(true); expect(storyAnswer('marta', h.state.couple)).toBeTruthy();
    expect(lineFor('marta', { couple: h.state.couple, hour: 12, n: 1 }).id).not.toBe('story'); expect(storyAnswer('marta', { story: story(4) })).toBeNull();
  });
});

describe('partidas a medias', () => {
  it('quien ya cumplía lo antiguo (cartas, abrazos) lo tiene hecho, contando desde la base del capítulo', () => {
    h.state = mk({ story: story(3, { base: { letter: 5 } }) }); stat('letter', 8); secs(1); expect(mark('c3', 'a').done).toBe(true);
    resetStoryInflight(); h.state = mk({ story: story(11) }); stat('letter', 2); secs(1); expect(mark('d4', 'a').done).toBe(true);
    resetStoryInflight(); h.state = mk({ story: story(13) }); stat('hug', 2); secs(1); expect(mark('d6', 'b').done).toBe(true);
  });
  it('lo contado a medias se conserva: cada carta vale por un vecino y cada abrazo por un gesto', () => {
    h.state = mk({ story: story(3) }); stat('letter', 2); expect(row('a').progress).toBe(2); storyTalk('pablo'); secs(1); expect(mark('c3', 'a').done).toBe(true);
    resetStoryInflight(); h.state = mk({ story: story(13) }); stat('hug', 1); npcPos.rosa = { x: FAR.x + 1, z: FAR.z }; emote('wave'); secs(2); expect(mark('d6', 'b').done).toBe(true);
  });
  it('una sola carta no basta para la sopa, y un paso ya hecho sigue hecho', () => {
    h.state = mk({ story: story(11) }); stat('letter', 1); expect(row('a').done).toBe(false);
    h.state = mk({ story: story(11, { steps: { d4: { a: { done: true, at: 1, by: 'u2' } } } }) }); secs(1); expect(mark('d4', 'a')).toEqual({ done: true, at: 1, by: 'u2' });
  });
});

describe('guion', () => {
  it('las escenas cambian con la compañía y nunca se quedan vacías', () => {
    const solo = { members: ['u1'], story: { steps: { c3: { c: { done: true, solo: 'tomas' } } } } }, dos = { members: ['u1', 'u2'], story: { steps: { c3: { c: { done: true, duo: true } } } } };
    const who = (id, c) => scenePages(id, sceneCast(id, c)).map((p) => p.who);
    expect(who('c3.c', solo)).toContain('tomas'); expect(who('c3.c', dos)).not.toContain('tomas');
    expect(sceneCast('c3.c', { ...solo, members: ['u1', 'u2'] })).toEqual({ many: true, duo: false });
    for (const id of Object.keys(SCENES)) for (const many of [true, false]) for (const duo of [true, false]) expect(scenePages(id, { many, duo }).length, id).toBeGreaterThan(0);
    for (const [id, sc] of Object.entries(SCENES)) for (const p of sc.pages) if (p.text.includes('{suCiudad}') || p.text.includes('{diferencia}')) expect(p.many, `${id}: solo con más gente en la casita`).toBe(true);
  });
  it('ni pareja, ni «los dos», ni órdenes en plural: vale para una o varias personas', () => {
    const texts = [...CHAPTERS.flatMap((c) => [c.title, c.letter, ...c.steps.map((s) => s.text)]), ...Object.values(SCENES).flatMap((s) => s.pages.filter((p) => !p.duo && !p.many).map((p) => p.text))];
    const bad = /(?<!\p{L})(parejas?|parejita|bes[oa]s?|amor|vosotr\p{L}+|vuestr\p{L}+|ustedes|forasteros|queridos|habéis|estáis|tenéis|sois|os|los dos|(presentad|plantad|cosechad|entregad|llevad|cocinad|guardad|hablad|encontraos|escrib[íi]os|daos|mirad|venid|traed|pescad|vended)(?:l[aeo]s?|os)?)(?!\p{L})/iu;
    expect(texts.filter((x) => bad.test(x))).toEqual([]);
  });
});
