import { beforeAll, describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { bodyPart, cachedParts } from '../src/scene/bodyGeo';
import { cachedPeople, newSkeleton, personGeometry, setPerson } from '../src/scene/personGeo';
import { BODY, limbs, newLimbs, pose } from '../src/scene/personPose';
import { kitOf, KIT_IDS } from '../src/scene/kitGeo';
import { AVATAR_OPTS } from '../src/game/constants';
import { DUO_IDS } from '../src/game/duo';
import { EMOTES } from '../src/game/emotes';

const ok = (g, k = ['position', 'normal', 'color', 'skinWeight']) => k.every((n) => g.attributes[n].array.every(Number.isFinite));
const C = { skin: '#fddbc0', top: '#e58a8a', bottom: '#5b6b8c', shoe: '#5a4038' };
const FILE = 'src/assets/animals/persona.glb';
beforeAll(async () => {
  globalThis.self ??= globalThis;
  const b = fs.readFileSync(FILE), r = await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '');
  setPerson(r.scene);
});
const each = (f) => AVATAR_OPTS.topStyles.forEach((_, ts) => AVATAR_OPTS.bottomStyles.forEach((_, bs) => f(ts, bs)));

describe('cuerpo y ropa', () => {
  it('todas las combinaciones de prendas salen bien, dentro del presupuesto y pisando el suelo', () => {
    expect(fs.statSync(FILE).size).toBeLessThan(700 * 1024);
    each((ts, bs) => {
      const g = personGeometry({ ts, bs, ...C }), w = g.attributes.skinWeight.array;
      expect(ok(g), `${ts}/${bs}`).toBe(true);
      expect(g.index.count / 3, `${ts}/${bs}`).toBeLessThan(8500);
      for (let i = 0; i < w.length; i += 4) expect(Math.abs(w[i] + w[i + 1] + w[i + 2] + w[i + 3] - 1)).toBeLessThan(0.02);
      let low = 1; const p = g.attributes.position; for (let i = 0; i < p.count; i++) low = Math.min(low, p.getY(i));
      expect(Math.abs(low)).toBeLessThan(0.02);
    });
  });
  it('los objetos de cada vecino se cuelgan de huesos que existen', () => {
    const n = newSkeleton().skeleton.bones.length;
    for (const id of KIT_IDS) for (const ts of [0, 2]) { const g = personGeometry({ ts, bs: 0, ...C }, kitOf(id), id); expect(ok(g), id).toBe(true); expect(Math.max(...g.attributes.skinIndex.array.slice(-4000)), id).toBeLessThan(n); }
  });
  it('el mismo conjunto se comparte y probar colores no acumula mallas sin fin', () => {
    expect(personGeometry({ ts: 0, bs: 0, ...C })).toBe(personGeometry({ ts: 0, bs: 0, ...C }));
    for (let i = 0; i < 80; i++) { personGeometry({ ts: 0, bs: 0, ...C, top: '#' + (0x100000 + i).toString(16) }); bodyPart('head', { skin: '#' + (0x100000 + i).toString(16) }); }
    expect(cachedPeople()).toBeLessThanOrEqual(60); expect(cachedParts()).toBeLessThanOrEqual(60);
  });
});

describe('poses con huesos', () => {
  const ANIMS = ['idle', 'walk', 'water', 'harvest', 'dig', 'build', 'eat', 'fish', 'reel', 'row', 'ride', 'rideStop', 'sit', 'wave', 'love', 'sleep', ...EMOTES.map((e) => e.anim), ...DUO_IDS.flatMap((d) => [`duo_${d}_a`, `duo_${d}_b`]), 'duo_handsw_a', 'duo_handsw_b'];
  it('ningún gesto rompe el esqueleto ni dobla codos o rodillas al revés', () => {
    const o = newLimbs();
    for (const a of ANIMS) for (const run of [0, 1]) for (let t = 0; t < 6; t += 0.13) {
      limbs(o, a, t, pose(a, t, 0.3), { run, ph: t * 9 });
      for (const [k, v] of Object.entries(o)) for (const x of [v].flat()) { expect(Number.isFinite(x), `${a} ${k}`).toBe(true); expect(Math.abs(x), `${a} ${k}`).toBeLessThan(3.2); }
      for (const s of ['L', 'R']) { expect(o['shin' + s][0], a).toBeGreaterThan(-0.05); expect(o['fore' + s][0], a).toBeLessThan(0.05); }
    }
  });
  it('de pie no se hunde en el suelo ni flota', () => {
    const o = newLimbs();
    for (const a of ['idle', 'walk', 'dig', 'emo_think', 'duo_hug_a']) for (let t = 0; t < 4; t += 0.1) {
      limbs(o, a, t, pose(a, t, 0), { ph: t * 9 });
      const foot = (s) => { const x = o['leg' + s][0], y = x + o['shin' + s][0]; return BODY.hip + o.y - BODY.thigh * Math.cos(x) - BODY.shin * Math.cos(y) - BODY.foot; };
      const low = Math.min(foot('L'), foot('R')); expect(low, a).toBeGreaterThan(-0.045); expect(low, a).toBeLessThan(0.03);
    }
  });
});
