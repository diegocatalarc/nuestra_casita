import { describe, it, expect } from 'vitest';
import { currentTutorialStep, lateStep, tutorialSteps } from '../src/ui/Tutorial';

// Estado mínimo de ejemplo: solo los campos que leen los pasos del tutorial.
const ME = 'me';
const baseState = () => ({
  user: { uid: ME },
  crops: {}, nodes: {}, buildings: {}, crafts: {},
  couple: { players: { [ME]: {} }, stats: {}, orders: {}, fishLog: {}, heartsTotal: 0 },
});

// Cada paso del tutorial y el cambio mínimo en el estado que lo completa, en orden.
const PROGRESS = {
  plant: (s) => { s.crops.c1 = { by: ME }; },
  water: (s) => { s.crops.c1.wateredAt = 1; },
  gather: (s) => { s.nodes.n1 = { until: 1 }; },
  build: (s) => { s.buildings.b1 = { type: 'terrace' }; },
  sell: (s) => { s.couple.stats = { '2026-W46': { sell: 2 } }; },
  order: (s) => { s.couple.orders = { 20261119: { 1: ME } }; },
  fish: (s) => { s.couple.fishLog = { carp: 1 }; },
  eat: (s) => { s.couple.players[ME].lastEatAt = 123; },
};
const ORDER = ['move', 'plant', 'water', 'gather', 'order', 'build', 'eat', 'sell', 'fish'];

describe('currentTutorialStep', () => {
  it('empieza en "move" y pasa a "plant" cuando la persona se ha movido', () => {
    const s = baseState();
    expect(currentTutorialStep(s, false).id).toBe('move');
    expect(currentTutorialStep(s, true).id).toBe('plant');
  });

  it('avanza paso a paso según se completa el estado del juego', () => {
    const s = baseState();
    expect(currentTutorialStep(s, true).id).toBe('plant');
    for (let i = 1; i < ORDER.length - 1; i++) {
      PROGRESS[ORDER[i]](s);
      expect(currentTutorialStep(s, true).id).toBe(ORDER[i + 1]);
    }
    PROGRESS[ORDER[ORDER.length - 1]](s);
    expect(currentTutorialStep(s, true)).toBeUndefined();
  });

  it('un pedido o una pesca de otra persona no completan los pasos de la persona', () => {
    const s = baseState();
    s.couple.orders = { 20261119: { 1: 'partner' } };
    s.couple.stats = { '2026-W46': { sell: 0 } };
    expect(currentTutorialStep(s, true).id).toBe('plant');
    // Llegamos al paso de pedidos sin completar nada antes.
    Object.assign(s, { crops: { c1: { by: ME, wateredAt: 1 } }, nodes: { n1: {} } });
    s.couple.stats = { '2026-W46': { sell: 1 } };
    expect(currentTutorialStep(s, true).id).toBe('order');
    s.couple.orders = { 20261119: { 1: 'partner' } };
    expect(currentTutorialStep(s, true).id).toBe('order');
  });
});

describe('lo que se abre más tarde', () => {
  const late = (chapter) => { const s = baseState(); s.couple.startedAt = Date.UTC(2027, 0, 1); s.couple.story = { chapter }; return s; };
  it('en el capítulo 1 solo se enseña lo del capítulo 1, y fabricar lo enseña su lección', () => {
    expect(tutorialSteps(late(1)).map((x) => x.id)).toEqual(['move', 'plant', 'water', 'gather', 'order']);
    expect(lateStep(late(1))).toBeUndefined();
  });
  it('con el tutorial ya cerrado, cada cosa nueva espera a su capítulo y se puede quitar', () => {
    const s = late(2);
    expect(lateStep(s).id).toBe('build');
    expect(lateStep(s, ['build']).id).toBe('eat');
    PROGRESS.build(s); PROGRESS.eat(s);
    expect(lateStep(s)).toBeUndefined();
    s.couple.story.chapter = 3; expect(lateStep(s).id).toBe('sell');
    PROGRESS.sell(s); s.couple.story.chapter = 5; expect(lateStep(s).id).toBe('fish');
  });
  it('a una casita de antes, con todo abierto, no le sale nada nuevo', () => {
    const s = late(1); s.couple.startedAt = Date.UTC(2026, 0, 1);
    expect(lateStep(s)).toBeUndefined();
  });
});
