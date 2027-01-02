import { describe, it, expect } from 'vitest';
import { faceOf } from '../src/scene/Face';
import { EMOTES } from '../src/game/emotes';

describe('expresiones de la cara', () => {
  it('cada gesto cambia la cara respecto al reposo', () => {
    const rest = JSON.stringify(faceOf('idle', 1));
    EMOTES.forEach((e) => expect(JSON.stringify(faceOf(e.anim, 1)), e.id).not.toBe(rest));
  });
  it('en reposo respeta la boca elegida y al hablar la abre', () => {
    expect(faceOf('idle', 1).mouth).toBe(null);
    expect(faceOf('idle', 1, { talk: true }).mouth).toBe('open');
  });
  it('enfado y pena mueven las cejas en sentidos opuestos; dormido cierra los ojos', () => {
    expect(faceOf('emo_angry', 1).brow).toBeLessThan(0); expect(faceOf('emo_sad', 1).brow).toBeGreaterThan(0);
    expect(faceOf('sleep', 1, { talk: false }).eyes).toBe('closed');
  });
  it('hablar no pisa el gesto ni deja bostezar', () => {
    expect(faceOf('emo_angry', 1, { talk: true }).mouth).not.toBe('open'); expect(faceOf('emo_sad', 1, { talk: true }).mouth).toBe('sad');
    expect(faceOf('idle', 1, { talk: true, yawn: 1 }).eyes).toBe('open');
  });
  it('pena y enfado no comparten boca y abren los ojos aunque sean felices', () => {
    expect(faceOf('emo_sad', 1).mouth).not.toBe(faceOf('emo_angry', 1).mouth);
    for (const a of ['emo_sad', 'emo_angry', 'emo_surprise']) expect(faceOf(a, 1).wide).toBe(true);
    expect(faceOf('idle', 1).wide).toBe(false);
  });
  it('siempre da números válidos', () => { for (let t = 0; t < 20; t += 0.37) for (const a of ['idle', 'walk', 'eat', 'emo_laugh', 'sleep']) { const f = faceOf(a, t, { talk: t > 10 }); expect([f.brow, f.lift, f.open, f.scale, f.skew].every(Number.isFinite)).toBe(true); } });
});
