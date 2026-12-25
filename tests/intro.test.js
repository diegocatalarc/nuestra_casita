import { afterEach, describe, expect, it } from 'vitest';
import { intro, startCover, leaveCover, introMix, coverPose, COVER_MS, ENTER_MS } from '../src/game/intro';

afterEach(() => { intro.phase = 'off'; });
describe('portada', () => {
  it('manda del todo hasta pulsar «Entrar», baja sin saltos y acaba sola', () => {
    expect(introMix(0)).toBe(0);
    startCover(0); expect(introMix(99999)).toBe(1);
    const a = coverPose(1000, 640, 3000); expect(leaveCover(false, 3000)).toBe(ENTER_MS);
    const b = coverPose(1000, 640, 3000); expect(b.x).toBeCloseTo(a.x); expect(b.zoom).toBeCloseTo(a.zoom); expect(introMix(3000)).toBe(1);
    expect(introMix(3000 + ENTER_MS / 2)).toBeCloseTo(0.5);
    expect(introMix(3000 + ENTER_MS)).toBe(0); expect(intro.phase).toBe('off');
  });
  it('lejos de la casita entra sin vuelo', () => { startCover(0); expect(leaveCover(true, 10)).toBe(0); expect(introMix(10)).toBe(0); });
  it('la casita (unas 9 unidades de ancho) cabe en móvil, iPad y monitor', () => {
    startCover(0);
    for (const [w, h] of [[390, 844], [844, 390], [820, 1180], [1920, 1080]]) { const p = coverPose(w, h, COVER_MS); expect(w / p.zoom).toBeGreaterThan(10); expect(h / p.zoom).toBeGreaterThan(12); }
  });
});
