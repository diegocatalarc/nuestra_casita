import { describe, it, expect, beforeEach } from 'vitest';
import { EMOTES, EMOTE_MS, EMOTE_PREFIX, emojiForAnim, playEmote } from '../src/game/emotes';
import { me } from '../src/game/runtime';

// Estado limpio antes de cada prueba: nada de pesca, bote ni sueño.
beforeEach(() => {
  me.act = null; me.actUntil = 0;
  me.fish = null; me.boat = false; me.sleeping = false;
});

describe('lista de emotes', () => {
  it('tiene entre 6 y 16 gestos con id, emoji y animación válidos y sin repetir', () => {
    expect(EMOTES.length).toBeGreaterThanOrEqual(6);
    expect(EMOTES.length).toBeLessThanOrEqual(16);
    const ids = new Set(EMOTES.map((e) => e.id));
    const anims = new Set(EMOTES.map((e) => e.anim));
    expect(ids.size).toBe(EMOTES.length);
    expect(anims.size).toBe(EMOTES.length);
    for (const e of EMOTES) {
      expect(typeof e.id).toBe('string');
      expect(e.emoji.length).toBeGreaterThan(0);
      expect(e.anim.startsWith(EMOTE_PREFIX)).toBe(true);
    }
  });

  it('incluye los gestos pedidos: saludar, bailar, aplaudir, abrazo, reír, corazón, sorpresa y dormir', () => {
    const ids = EMOTES.map((e) => e.id);
    for (const id of ['wave', 'dance', 'clap', 'hug', 'laugh', 'heart', 'surprise', 'sleep']) expect(ids).toContain(id);
  });

  it('emojiForAnim devuelve el emoji de un gesto y null para lo que no lo es', () => {
    expect(emojiForAnim('emo_dance')).toBe('💃');
    expect(emojiForAnim('idle')).toBeNull();
    expect(emojiForAnim('wave')).toBeNull(); // el saludo antiguo no lleva globo
    expect(emojiForAnim(undefined)).toBeNull();
    expect(emojiForAnim('emo_inexistente')).toBeNull();
  });
});

describe('playEmote', () => {
  it('no falla sin pareja conectada: hace el gesto en nuestro avatar', () => {
    expect(() => playEmote('wave')).not.toThrow();
    expect(playEmote('wave')).toBe(true);
    expect(me.act).toBe('emo_wave');
    expect(me.actUntil).toBeGreaterThan(performance.now());
    expect(me.actUntil - performance.now()).toBeLessThanOrEqual(EMOTE_MS + 50);
  });

  it('rechaza un id desconocido sin tocar el avatar', () => {
    expect(playEmote('no-existe')).toBe(false);
    expect(me.act).toBeNull();
  });

  it('no interrumpe al pescar, en el bote ni durmiendo', () => {
    me.fish = { x: 0, z: 0, state: 'wait' };
    expect(playEmote('clap')).toBe(false);
    me.fish = null; me.boat = true;
    expect(playEmote('clap')).toBe(false);
    me.boat = false; me.sleeping = true;
    expect(playEmote('clap')).toBe(false);
    expect(me.act).toBeNull();
  });
});

describe('gestos nuevos (v35)', () => {
  it('cada gesto tiene su duración y los largos duran más', async () => {
    const { emoteMs } = await import('../src/game/emotes');
    expect(emoteMs('emo_wave')).toBe(EMOTE_MS);
    expect(emoteMs('emo_sad')).toBeGreaterThan(EMOTE_MS);
  });
  it('los gestos cariñosos se hacen mirando a la pareja si está cerca', async () => {
    const { faceNearestPartner } = await import('../src/game/emotes');
    const { others } = await import('../src/game/runtime');
    me.x = 10; me.z = 10; me.rot = 0; me.mount = null; me.moving = false;
    others.p1 = { online: true, x: 12, z: 10 };
    expect(playEmote('kiss')).toBe(true);
    expect(me.rot).toBeCloseTo(Math.PI / 2, 5);
    others.p1 = { online: true, x: 30, z: 10 }; // lejos: no gira
    me.rot = 0;
    expect(faceNearestPartner()).toBe(false);
    expect(me.rot).toBe(0);
    delete others.p1;
  });
});
