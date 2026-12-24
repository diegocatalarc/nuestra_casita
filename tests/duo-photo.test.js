import { describe, it, expect } from 'vitest';
import { DUO_IDS, DUO, encodeDuo, parseDuo, duoFacing, duoSlot, duoRewardReady } from '../src/game/duo';
import { frameRect, albumPhotos, onShelf } from '../src/game/photo';

describe('animaciones de pareja', () => {
  it('el campo de presencia va y vuelve, y se rechaza lo que no es válido', () => {
    for (const kind of DUO_IDS) expect(parseDuo(encodeDuo({ state: 'on', kind, id: 'abc' }))).toEqual({ state: 'on', kind, id: 'abc' });
    for (const bad of [null, 3, '', 'on:hug', 'x:hug:1', 'on:toString:1', 'on:hug:' + 'z'.repeat(60)]) expect(parseDuo(bad)).toBeNull();
  });
  it('cara a cara: a la distancia justa y mirándose; de la mano: al lado y mirando igual', () => {
    for (const rot of [0, 1, -2.5]) for (const kind of DUO_IDS) {
      const a = { x: 10, z: 20, rot }, b = duoSlot(kind, a);
      expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeCloseTo(DUO[kind].sep, 5);
      const fwd = Math.sin(rot) * (b.x - a.x) + Math.cos(rot) * (b.z - a.z);
      expect(fwd).toBeCloseTo(DUO[kind].front ? DUO[kind].sep : 0, 5);
      expect(Math.cos(b.rot - rot)).toBeCloseTo(DUO[kind].front ? -1 : 1, 5);
    }
  });
  it('cara a cara se ponen de perfil a la cámara, por el lado de la pareja, salvo que no quepan', () => {
    const a = { x: 10, z: 10 }, yaw = Math.PI / 4;
    const rot = duoFacing('hug', a, { x: 12, z: 9 }, () => true);
    expect(Math.cos(rot - yaw)).toBeCloseTo(0, 5);
    expect(Math.sin(rot) * 2 - Math.cos(rot)).toBeGreaterThan(0);
    expect(duoFacing('hug', a, { x: 12, z: 10 }, () => false)).toBeCloseTo(Math.PI / 2, 5);
  });
  it('premio: abrazo cada 30 min; el resto una vez al día por tipo', () => {
    const now = 20000 * 86400000 + 5000;
    expect(duoRewardReady({ lastHug: now - 60000 }, 'hug', now)).toBe(false);
    expect(duoRewardReady({ lastHug: now - 31 * 60000 }, 'hug', now)).toBe(true);
    expect(duoRewardReady({ duoDay: { kiss: 20000 } }, 'kiss', now)).toBe(false);
    expect(duoRewardReady({ duoDay: { kiss: 20000 } }, 'dance', now)).toBe(true);
    expect(duoRewardReady({}, 'kiss', now)).toBe(true);
  });
});

describe('cámara y álbum', () => {
  it('el marco es 4:3 y cabe en pantallas de móvil, iPad y escritorio', () => {
    for (const [w, h] of [[390, 844], [844, 390], [820, 1180], [1280, 800]]) {
      const r = frameRect(w, h);
      expect(r.w / r.h).toBeCloseTo(4 / 3, 1);
      expect(r.x).toBeGreaterThanOrEqual(0); expect(r.x + r.w).toBeLessThanOrEqual(w);
      expect(r.y).toBeGreaterThanOrEqual(0); expect(r.y + r.h).toBeLessThanOrEqual(h);
    }
  });
  it('el álbum solo tiene fotos de la cámara; en la sala salen los recuerdos de siempre y las enmarcadas', () => {
    const m = { a: { id: 'a', kind: 'photo', at: 1 }, b: { id: 'b', kind: 'photo', cam: true, at: 2 }, c: { id: 'c', kind: 'photo', cam: true, hung: true, at: 3 }, d: { id: 'd', kind: 'note', at: 4 } };
    expect(albumPhotos(m).map((x) => x.id)).toEqual(['c', 'b']);
    expect(Object.values(m).filter(onShelf).map((x) => x.id)).toEqual(['a', 'c', 'd']);
  });
});
