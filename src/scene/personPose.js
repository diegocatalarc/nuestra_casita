// Poses de los personajes, sin React ni three. Dos pasos:
// 1. pose(): el gesto en grueso (brazos y piernas de una pieza, cabeza, salto…).
// 2. limbs(): lo reparte entre los huesos (codos, rodillas, espalda) y calcula a qué altura va el cuerpo para que pise el suelo.
// OJO con los lados: en pose() «R» es el lado +x del modelo; en los huesos ese lado se llama «L» (es su izquierda).

// Gestos sueltos cuando el personaje lleva un rato quieto (solo visuales: cada pantalla los ve a su ritmo)
const IDLE_CYCLE = 11, IDLE_START = 8.4; // cada 11 s, un gesto de ~2.6 s
const idleKind = (k) => (((Math.imul(k | 0, 2654435761) >>> 0) % 997) % 5);
/** busy: lleva algo en la mano derecha → no se rasca la cabeza con ella. */
function idleFidget(p, t, phase, busy) {
  const tt = t + phase * 7, u = tt % IDLE_CYCLE;
  if (u < IDLE_START) return;
  const e = u - IDLE_START, w = Math.sin(Math.PI * Math.min(1, e / (IDLE_CYCLE - IDLE_START)));
  const kind = idleKind(Math.floor(tt / IDLE_CYCLE));
  switch (busy && kind === 3 ? 0 : kind) {
    case 0: p.headY = Math.sin(e * 2.4) * 0.65 * w; break; // mira a un lado y a otro
    case 1: p.armLz = -1.4 * w; p.armRz = 1.4 * w; p.headX = -0.3 * w; p.squash += 0.03 * w; p.yawn = w; break; // bosteza y se estira
    case 2: p.legR = -Math.max(0, Math.sin(e * 14)) * 0.3 * w; p.headZ = 0.08 * w; break; // golpea el suelo con el pie
    case 3: p.armR = -2.5 * w; p.armRz = -0.35 * w; p.headZ = 0.16 * w; break; // se rasca la cabeza
    default: p.headX = 0.25 * w; p.lean = 0.08 * w; p.headY = Math.sin(e * 1.3) * 0.2 * w; // mira al suelo, curiosa/o
  }
}

// Poses por animación. head*: cabeza (asentir, mirar a los lados, ladear); turn: giro del cuerpo entero.
export function pose(anim, t, phase = 0, calm = false, busy = false) {
  const p = { armL: 0, armR: 0, armLz: 0, armRz: 0, legL: 0, legR: 0, legLz: 0, legRz: 0, bob: 0, lean: 0, jump: 0, squash: 0, hair: 0, lie: 0, sit: 0, headX: 0, headY: 0, headZ: 0, turn: 0, yawn: 0 };
  switch (anim) {
    case 'walk': {
      const s = Math.sin(t * 11);
      p.legL = s * 0.8; p.legR = -s * 0.8; p.armL = -s * 0.7; p.armR = s * 0.7;
      p.bob = Math.abs(Math.cos(t * 11)) * 0.06; p.squash = Math.cos(t * 22) * 0.035; p.hair = 0.05; p.lean = 0.06;
      break;
    }
    case 'water': p.armR = -1.3; p.armL = -0.2; p.lean = 0.2 + Math.sin(t * 8) * 0.06; break;
    case 'harvest': case 'dig': p.lean = 0.5 + Math.sin(t * 9) * 0.15; p.armL = -1.0; p.armR = -1.0; break;
    case 'build': p.armR = -1.7 + Math.sin(t * 14) * 0.9; p.armL = -0.4; p.squash = Math.sin(t * 14) * 0.03; break;
    case 'emo_sleep': case 'sleep': p.lie = 1; p.armL = 0.15; p.armR = -0.15; p.bob = Math.sin(t * 1.4) * 0.012; break;
    case 'eat': p.armR = -2.0 + Math.sin(t * 9) * 0.3; p.armL = -0.5; p.lean = 0.1; p.bob = Math.abs(Math.sin(t * 9)) * 0.015; break;
    case 'fish': p.armR = -1.35; p.armL = -1.15; p.lean = -0.05 + Math.sin(t * 2) * 0.02; p.bob = Math.sin(t * 1.6) * 0.01; break;
    case 'reel': p.armR = -1.5 + Math.sin(t * 16) * 0.4; p.armL = -1.2; p.lean = -0.18; p.squash = Math.sin(t * 16) * 0.025; break;
    case 'row': p.armL = -0.9 + Math.sin(t * 6) * 0.7; p.armR = -0.9 - Math.sin(t * 6) * 0.7; p.legL = -1.45; p.legR = -1.45; p.lean = 0.12 + Math.sin(t * 6) * 0.08; p.sit = 1; break;
    case 'ride': { const g = Math.abs(Math.sin(t * 9)); p.legL = -0.35; p.legR = -0.35; p.legLz = -0.55; p.legRz = 0.55; p.armL = -0.75; p.armR = -0.75; p.bob = g * 0.06; p.lean = 0.12 + g * 0.05; p.hair = 0.06; break; } // a lomos, al trote
    case 'rideStop': p.legL = -0.35; p.legR = -0.35; p.legLz = -0.55; p.legRz = 0.55; p.armL = -0.6; p.armR = -0.6; p.bob = Math.sin(t * 1.5) * 0.008; p.hair = 0.015; break;
    case 'sled': case 'sledb': p.lean = -0.1; p.hair = 0.06; p.legL = -1.45; p.legR = -1.45; p.bob = Math.abs(Math.sin(t * 13)) * 0.02; p.sit = 1; break; // cuesta abajo
    case 'soak': case 'sledw': case 'bench': case 'sit': p.legL = -1.45; p.legR = -1.45; p.armL = -0.5; p.armR = -0.5; p.bob = Math.sin(t * 1.5) * 0.01; p.sit = 1; break;
    case 'wave': case 'emo_wave': p.armRz = -2.6 + Math.sin(t * 12) * 0.35; p.bob = Math.abs(Math.sin(t * 6)) * 0.02; break;
    // Emotes (src/game/emotes.js): mismos huesos que las demás poses
    case 'emo_dance': { const s = Math.sin(t * 6); p.bob = Math.abs(s) * 0.07; p.armLz = 1.1 + s * 0.5; p.armRz = -1.1 - s * 0.5; p.legL = s * 0.35; p.legR = -s * 0.35; p.lean = s * 0.08; break; }
    case 'emo_clap': { const c = Math.abs(Math.sin(t * 12)); p.armL = -1.25; p.armR = -1.25; p.armLz = -(0.3 + c * 0.5); p.armRz = 0.3 + c * 0.5; p.bob = c * 0.015; break; }
    case 'emo_hug': p.armL = -0.9; p.armR = -0.9; p.armLz = -0.5; p.armRz = 0.5; p.lean = 0.12; p.squash = Math.sin(t * 2) * 0.012; break;
    case 'emo_laugh': { const s = Math.sin(t * 10); p.bob = Math.abs(s) * 0.05; p.squash = Math.sin(t * 20) * 0.03; p.lean = 0.1; p.armL = -0.9 + s * 0.2; p.armR = -0.9 - s * 0.2; break; }
    case 'emo_surprise': p.jump = Math.abs(Math.sin(t * 5)) * 0.12; p.armL = -2.8; p.armR = -2.8; p.lean = -0.04; break;
    case 'emo_heart': case 'love': p.jump = Math.abs(Math.sin(t * 6)) * 0.25; p.armLz = 2.4; p.armRz = -2.4; p.squash = Math.cos(t * 12) * 0.05; break;
    // Animaciones de pareja (src/game/duo.js): 'a' lleva y 'b' acompaña. De lado, 'b' va a la derecha de la pantalla de 'a' (brazo R);
    // cara a cara, el brazo R de 'a' queda frente al L de 'b'.
    case 'duo_hands_a': case 'duo_hands_b': { const s = Math.sin(t * 2.2) * 0.1; if (anim.endsWith('a')) { p.armRz = 0.68; p.armR = s; p.headY = 0.22; } else { p.armLz = -0.68; p.armL = s; p.headY = -0.22; } p.bob = Math.sin(t * 2) * 0.012; p.hair = 0.015; break; }
    case 'duo_handsw_a': case 'duo_handsw_b': {
      const s = Math.sin(t * 11), sw = Math.sin(t * 5.5) * 0.35;
      p.legL = s * 0.8; p.legR = -s * 0.8; p.bob = Math.abs(Math.cos(t * 11)) * 0.06; p.hair = 0.05; p.lean = 0.04;
      if (anim.endsWith('a')) { p.armRz = 0.68; p.armR = sw; p.armL = -s * 0.6; } else { p.armLz = -0.68; p.armL = sw; p.armR = s * 0.6; }
      break;
    }
    case 'duo_hug_a': case 'duo_hug_b': { const lo = anim.endsWith('b') ? 0.3 : 0; p.armL = -1.45 + lo; p.armR = -1.45 + lo; p.armLz = 0.22; p.armRz = -0.22; p.lean = 0.1; p.headZ = 0.16; p.turn = Math.sin(t * 1.8) * 0.05; p.squash = Math.sin(t * 2.4) * 0.015; break; }
    case 'duo_kiss_a': case 'duo_kiss_b': { const k = 0.5 + 0.5 * Math.sin(t * 2.6); p.lean = 0.04 + k * 0.08; p.headZ = 0.15; p.armL = -0.95; p.armR = -0.95; if (anim.endsWith('b')) { p.legL = 0.9 * k; p.jump = 0.03 * k; } p.hair = 0.02; break; }
    case 'duo_five_a': case 'duo_five_b': { /* con las dos manos: así se ve desde cualquier lado */ const k = Math.abs(Math.sin(t * 4.2)); const x = -1.25 - k * 0.75; p.armL = x; p.armR = x; p.jump = k * 0.13; p.squash = Math.cos(t * 8.4) * 0.03; p.headX = -0.1; break; }
    case 'duo_dance_a': case 'duo_dance_b': {
      const s = Math.sin(t * 4.5);
      if (anim.endsWith('a')) { p.armR = -1.35; p.armRz = 0.55; p.armL = -1.0; p.armLz = 0.2; } else { p.armL = -1.35; p.armLz = -0.55; p.armR = -1.0; p.armRz = -0.2; }
      p.legL = s * 0.4; p.legR = -s * 0.4; p.bob = Math.abs(s) * 0.05; p.headZ = s * 0.09; p.lean = 0.03; p.hair = 0.04; break;
    }
    case 'duo_spin_a': case 'duo_spin_b': { const s = Math.sin(t * 9); p.armL = -1.5; p.armR = -1.5; p.armLz = 0.1; p.armRz = -0.1; p.lean = -0.14; p.legL = s * 0.5; p.legR = -s * 0.5; p.bob = Math.abs(s) * 0.05; p.headX = -0.12; p.hair = 0.1; break; }
    case 'duo_brow_a': case 'duo_brow_b': { p.lean = 0.13 + Math.sin(t * 1.4) * 0.012; p.headX = 0.14; p.armL = -0.95; p.armR = -0.95; p.armLz = -0.25; p.armRz = 0.25; p.bob = Math.sin(t * 1.4) * 0.008; p.hair = 0.012; break; }
    case 'emo_kiss': { // mano a la boca y lanza el beso
      const c = (t * 1.1) % 1;
      if (c < 0.45) { p.armR = -2.35; p.armRz = -0.45; p.headX = 0.08; }
      else { const k = Math.min(1, (c - 0.45) / 0.2); p.armR = -2.35 + k * 0.95; p.armRz = -0.45 + k * 0.9; p.lean = -0.05 * k; p.jump = Math.sin(k * Math.PI) * 0.05; }
      p.headZ = 0.14; p.armL = -0.3; break;
    }
    case 'emo_cheer': { const j = Math.abs(Math.sin(t * 7)); p.jump = j * 0.3; p.armLz = -2.15 - Math.sin(t * 14) * 0.25; p.armRz = 2.15 + Math.sin(t * 14) * 0.25; p.armL = -0.3; p.armR = -0.3; p.turn = (t * 4.5) % (Math.PI * 2); p.legL = -j * 0.4; p.legR = -j * 0.4; p.squash = Math.cos(t * 14) * 0.04; p.hair = 0.08; break; }
    case 'emo_sad': p.headX = 0.3; p.lean = 0.16; p.armL = 0.12; p.armR = 0.12; p.armLz = -0.08; p.armRz = 0.08; p.squash = -0.035; p.bob = Math.sin(t * 1.2) * 0.01; p.headY = Math.sin(t * 0.9) * 0.08; break;
    case 'emo_think': p.armR = -2.15; p.armRz = -0.55; p.armL = -0.6; p.armLz = 0.45; p.headZ = 0.2 + Math.sin(t * 1.5) * 0.05; p.headX = -0.1; p.headY = Math.sin(t * 0.8) * 0.15; p.legL = -Math.max(0, Math.sin(t * 7)) * 0.22; break;
    case 'emo_stretch': { const s = Math.sin(t * 2.2); p.armLz = -2.2 - s * 0.15; p.armRz = 2.2 - s * 0.15; p.armL = -0.35; p.armR = -0.35; p.lean = s * 0.12; p.squash = 0.05 + s * 0.01; p.headX = -0.25; p.turn = s * 0.1; p.jump = 0.02; break; }
    case 'emo_bow': { const b = 0.5 - 0.5 * Math.cos(t * 2.6); p.lean = 0.7 * b; p.headX = 0.25 * b; p.armR = -0.9; p.armRz = -0.65; p.armL = 0.35; p.armLz = -0.15; break; }
    case 'emo_point': p.armR = -1.65; p.armRz = -0.1; p.armL = -0.2; p.headY = 0.12 + Math.sin(t * 3) * 0.05; p.headX = -0.08; p.lean = -0.04; p.jump = Math.max(0, Math.sin(t * 6)) * 0.05; break;
    case 'emo_angry': { const s = Math.sin(t * 10); p.legL = -Math.max(0, s) * 0.55; p.legR = -Math.max(0, -s) * 0.55; p.armL = 0.35; p.armR = 0.35; p.armLz = -0.55; p.armRz = 0.55; p.bob = Math.abs(s) * 0.03; p.turn = Math.sin(t * 22) * 0.06; p.headX = 0.12; p.squash = Math.abs(s) * 0.025; break; }
    default: p.bob = Math.sin(t * 2) * 0.012; p.armL = Math.sin(t * 2) * 0.05; p.armR = -Math.sin(t * 2) * 0.05; p.squash = Math.sin(t * 2) * 0.012; p.hair = 0.015;
      if (!calm && (anim === 'idle' || anim == null)) idleFidget(p, t, phase, busy);
  }
  if (anim === 'walk') p.headX = Math.abs(Math.sin(t * 11)) * 0.05;
  return p;
}

/** Medidas del esqueleto (tools/blender/persona.py): cadera, muslo, espinilla y tobillo. */
export const BODY = { hip: 0.44, thigh: 0.211, shin: 0.154, foot: 0.075, shoulder: 0.742, head: 0.842 };
const NAMES = ['hips', 'skirt', 'spine', 'chest', 'neck', 'head', 'armL', 'armR', 'foreL', 'foreR', 'handL', 'handR', 'legL', 'legR', 'shinL', 'shinR', 'footL', 'footR'];
export const newLimbs = () => { const o = { y: 0 }; for (const n of NAMES) o[n] = [0, 0, 0]; return o; };
const S = Math.sin, C = Math.cos, PI = Math.PI, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k;
const set = (a, x, y, z) => { a[0] = x; a[1] = y; a[2] = z; };
/** Los dos lados a la vez: `z` hacia fuera. */
const arms = (o, x, z, fx, fz = 0) => { set(o.armL, x, 0, z); set(o.armR, x, 0, -z); set(o.foreL, fx, 0, fz); set(o.foreR, fx, 0, -fz); };
/** Un brazo: (hombro, hacia fuera, codo, antebrazo hacia fuera). s = 1 lado +x (huesos L), −1 el otro. */
const one = (o, s, x, z, fx, fz = 0, hz = 0) => { const q = s > 0 ? 'L' : 'R'; set(o['arm' + q], x, 0, z * s); set(o['fore' + q], fx, 0, fz * s); o['hand' + q][2] = hz * s; };
/** Brazo recto → hombro y codo: lo que pasa de la horizontal lo pone el codo, y se abre para no atravesar la cabeza. */
function bend(o, s, x, zOut) {
  const up = Math.max(0, -x - 1.1), a = x + up * 0.62, e = Math.min(0, -0.2 - Math.abs(Math.min(x, 0)) * 0.18) - up * 0.62;
  one(o, s, a, zOut + 0.05 + up * 0.16, e, 0);
}
/** Zancada: q = fase; k = 0 paseo, 1 carrera. */
function stride(o, q, L, k) {
  const A = mix(0.5, 0.86, k), u = Math.max(0, C(q)), back = Math.max(0, -S(q));
  o['leg' + L][0] = -S(q) * A - 0.04 - k * 0.1; o['shin' + L][0] = u * mix(0.95, 1.55, k) + 0.1 + back * mix(0.12, 0.35, k); o['foot' + L][0] = S(q) * 0.2 - u * 0.1 + back * 0.25;
}
const reach = (o, L) => { const a = o['leg' + L][0], b = a + o['shin' + L][0]; return (BODY.thigh * C(a) + BODY.shin * C(b)) * C(o['leg' + L][2]) + BODY.foot * Math.max(0.55, C(b + o['foot' + L][0])); };

/**
 * Rellena `o` con los giros de cada hueso para la animación.
 * e.ph: fase del paso · e.run: 0–1 · e.ground: altura del cuerpo sobre el suelo (para doblar la rodilla al sentarse) · e.holdL/holdR: lleva algo en ese lado de pose().
 */
export function limbs(o, anim, t, p, e = {}) {
  for (const n of NAMES) set(o[n], 0, 0, 0);
  const ph = e.ph ?? t * 8, run = e.run || 0;
  const name = anim || 'idle', duo = name.startsWith('duo_') ? name.slice(4).split('_') : null, lead = duo?.[1] === 'a';
  // --- de partida: lo que diga pose()
  set(o.spine, p.lean * 0.5, 0, 0); set(o.chest, p.lean * 0.5, 0, 0); set(o.head, p.headX - 0.05 * (1 - p.lie), p.headY, p.headZ);
  bend(o, 1, p.armR, p.armRz); bend(o, -1, p.armL, -p.armLz);
  for (const [L, x, z] of [['L', p.legR, p.legRz], ['R', p.legL, p.legLz]]) { set(o['leg' + L], x * 0.8, 0, z); o['shin' + L][0] = Math.max(0, -x) * 0.9 + Math.max(0, x) * 0.5; o['foot' + L][0] = -Math.max(0, -x) * 0.15; }

  // --- cada gesto, con sus codos y rodillas
  if (name === 'walk' || duo?.[0] === 'handsw') {
    stride(o, ph, 'L', run); stride(o, ph + PI, 'R', run);
    const A = mix(0.42, 0.8, run), s = S(ph), f = mix(0.35, 1.25, run);
    one(o, 1, s * A, 0.09, -f - Math.max(0, -s) * 0.35, -run * 0.2); one(o, -1, -s * A, 0.09, -f - Math.max(0, s) * 0.35, -run * 0.2);
    set(o.hips, 0.02, s * 0.14, C(ph) * 0.045); set(o.spine, mix(0.03, 0.12, run), 0, 0); set(o.chest, mix(0.01, 0.08, run), -s * 0.24, -C(ph) * 0.035);
    set(o.head, mix(-0.03, -0.15, run), s * 0.08, 0);
    if (duo) { const sw = S(ph * 0.5) * 0.28; one(o, lead ? 1 : -1, sw, 0.72, -0.12, 0.1); o.head[1] = lead ? 0.25 : -0.25; o.chest[1] *= 0.5; }
  } else switch (duo ? duo[0] : name) {
    case 'idle': case 'wait': { const b = S(t * 2); if (Math.abs(p.legR) < 0.02) { set(o.hips, 0, 0, -0.045); set(o.legL, 0, 0.12, 0.085); set(o.legR, -0.07, -0.22, 0.01); o.shinR[0] = 0.12; } o.chest[2] += 0.04; o.chest[0] += b * 0.014; o.foreL[2] = -0.08; o.foreR[2] = 0.08; break; }
    case 'water': one(o, 1, -0.75, 0.05, -0.55, -0.1); one(o, -1, -0.35, 0.1, -0.95, -0.35); break;
    case 'harvest': { // rodilla en tierra
      const w = S(t * 9); set(o.legL, -1.75, 0.15, 0.12); o.shinL[0] = 1.95; o.footL[0] = -0.15; set(o.legR, -0.25, -0.1, -0.1); o.shinR[0] = 1.85; o.footR[0] = 0.6;
      set(o.spine, 0.28, 0, 0); set(o.chest, 0.26 + w * 0.03, 0, 0); o.head[0] = -0.08; one(o, 1, -0.8 + w * 0.12, -0.05, -0.35, -0.25); one(o, -1, -0.8 - w * 0.12, -0.05, -0.35, -0.25); break;
    }
    case 'dig': { const w = S(t * 9); for (const q of ['L', 'R']) { o['leg' + q][0] = -0.55; o['shin' + q][0] = 0.95; o['foot' + q][0] = -0.4; } o.legL[2] = 0.14; o.legR[2] = -0.14; set(o.spine, 0.3 + w * 0.08, 0, 0); set(o.chest, 0.25 + w * 0.1, -0.15, 0); o.head[0] = -0.2; one(o, 1, -0.95 - w * 0.25, -0.05, -0.35, -0.2); one(o, -1, -0.7 - w * 0.25, -0.05, -0.75, -0.4); break; }
    case 'build': if (!e.holdR) { const w = S(t * 14); one(o, 1, -1.25 + w * 0.45, 0.15, -1.0 + w * 0.55, -0.1); one(o, -1, -0.5, 0.05, -0.9, -0.35); } else o.foreL[0] -= 0.35; break;
    case 'eat': { const w = S(t * 9) * 0.12; one(o, 1, -0.85, 0.25, -1.7 + w, -0.55); one(o, -1, -0.45, 0.1, -1.1, -0.45); break; }
    case 'fish': one(o, 1, -0.6, 0.02, -0.75, -0.1); one(o, -1, -0.65, -0.05, -0.75, -0.45); o.legL[2] = 0.08; o.legR[2] = -0.08; break;
    case 'reel': { const w = S(t * 16); one(o, 1, -0.7 + w * 0.18, 0.05, -0.85 + w * 0.2, -0.1); one(o, -1, -0.75, 0, -0.85 - w * 0.25, -0.5); for (const q of ['L', 'R']) { o['leg' + q][0] = -0.25; o['shin' + q][0] = 0.4; o['foot' + q][0] = -0.15; } o.legL[2] = 0.12; o.legR[2] = -0.12; break; }
    case 'row': { const w = S(t * 6); one(o, 1, -0.65 - w * 0.35, 0.1, -0.7 + w * 0.45, -0.1); one(o, -1, -0.65 + w * 0.35, 0.1, -0.7 - w * 0.45, -0.1); break; }
    case 'ride': case 'rideStop': arms(o, -0.55, 0.06, -0.75 + (p.bob || 0) * 1.5, -0.3); break;
    case 'sled': arms(o, -0.95, 0.12, -0.45, -0.1); o.spine[0] = -0.12; o.head[0] = 0.08; break;
    case 'sledb': arms(o, -1.2, 0.3, -0.35, -0.75); o.spine[0] = 0.05; break;
    case 'soak': case 'sledw': case 'bench': case 'sit': arms(o, -0.5, 0.06, -0.7, -0.35); o.spine[0] = 0.06; break;
    case 'wave': case 'emo_wave': { const w = S(t * 12); one(o, 1, -0.2, 1.95, -0.1, 0.45 + w * 0.32, w * 0.2); one(o, -1, 0.12, 0.42, -1.2, -1.0); set(o.hips, 0, 0, 0.06); set(o.legR, -0.05, -0.25, 0); o.shinR[0] = 0.1; o.chest[2] = -0.09; o.head[2] = -0.13; break; }
    case 'emo_dance': case 'dance': { const w = S(t * 6), u = C(t * 6);
      if (duo) { if (lead) { one(o, 1, -1.05, 0.5, -0.55, -0.1); one(o, -1, -0.75, 0.2, -0.75, -0.55); } else { one(o, -1, -1.05, 0.5, -0.55, -0.1); one(o, 1, -1.0, 0.25, -0.7, -0.35); } }
      else { one(o, 1, -0.4, 0.9 + w * 0.25, -0.9, 0.9 * w); one(o, -1, -0.4, 0.9 - w * 0.25, -0.9, -0.9 * w); }
      const kk = duo ? S(t * 4.5) : w; set(o.hips, 0, kk * 0.2, kk * 0.1); set(o.chest, 0.02, -kk * 0.2, -kk * 0.12); set(o.legL, -0.12 - Math.max(0, kk) * 0.55, 0, 0.08); o.shinL[0] = 0.2 + Math.max(0, kk) * 0.95; set(o.legR, -0.12 - Math.max(0, -kk) * 0.55, 0, -0.08); o.shinR[0] = 0.2 + Math.max(0, -kk) * 0.95; o.head[2] = -kk * 0.08; o.head[1] = duo ? 0 : u * 0.12; break; }
    case 'emo_clap': { const c = Math.abs(S(t * 12)); arms(o, -0.8, 0.12, -1.0, -0.42 - c * 0.34); break; }
    case 'emo_hug': arms(o, -1.15, 0.38, -0.45, -0.95); o.spine[0] = 0.08; break;
    case 'emo_laugh': { const w = S(t * 10); arms(o, 0.05, 0.35, -1.25, -0.95); set(o.spine, -0.05 + w * 0.05, 0, 0); set(o.chest, 0.05 + w * 0.06, 0, 0); o.head[0] = -0.2 + w * 0.05; for (const q of ['L', 'R']) { o['leg' + q][0] = -0.2; o['shin' + q][0] = 0.35; } break; }
    case 'emo_surprise': arms(o, -0.95, 0.5, -1.75, -0.3); o.head[0] = -0.1; break;
    case 'emo_heart': case 'love': arms(o, -0.25, 1.95 + S(t * 12) * 0.12, -0.1, 0.5); o.shinL[0] = o.shinR[0] = p.jump * 2.2; o.legL[0] = o.legR[0] = -p.jump; break;
    case 'hands': one(o, lead ? 1 : -1, S(t * 2.2) * 0.1, 0.74, -0.12, 0.1); o.hips[2] = lead ? 0.04 : -0.04; break;
    case 'hug': if (lead) { arms(o, -1.5, 0.36, -0.35, -0.95); o.spine[0] = 0.1; o.shinR[0] = 0.12; } else { arms(o, -0.95, 0.42, -0.6, -1.0); o.spine[0] = 0.08; o.legR[0] = 0.2; o.shinR[0] = 0.85; o.footR[0] = 0.3; } o.chest[0] = 0.02; set(o.head, 0.06, 0.24, 0.24); break;
    case 'kiss': { const k = 0.5 + 0.5 * S(t * 2.6); arms(o, -0.95, 0.15, -0.45, -0.35); o.spine[0] = 0.08 + k * 0.07; o.chest[0] = 0.06 + k * 0.05; set(o.head, 0.02, 0, 0.18); if (!lead) { o.legR[0] = 0.25 * k; o.shinR[0] = 1.3 * k; o.footR[0] = 0.4 * k; } break; }
    case 'five': { const k = Math.abs(S(t * 4.2)); arms(o, -1.15 - k * 0.45, 0.22, -0.95 + k * 0.55, -0.12); o.shinL[0] = o.shinR[0] = 0.15 + k * 0.4; o.legL[0] = o.legR[0] = -0.08 - k * 0.2; break; }
    case 'spin': { const w = S(t * 9); arms(o, -1.4, 0.02, -0.1, 0); set(o.legL, -0.1 - Math.max(0, w) * 0.5, 0, 0.05); o.shinL[0] = 0.15 + Math.max(0, w) * 0.9; set(o.legR, -0.1 - Math.max(0, -w) * 0.5, 0, -0.05); o.shinR[0] = 0.15 + Math.max(0, -w) * 0.9; break; }
    case 'brow': arms(o, -0.7, 0.08, -0.7, -0.3); o.spine[0] = 0.12; o.chest[0] = 0.08; o.head[0] = 0.12; break;
    case 'emo_kiss': { const c = (t * 1.1) % 1, k = c < 0.45 ? 0 : Math.min(1, (c - 0.45) / 0.2); one(o, 1, mix(-0.9, -1.25, k), mix(0.25, 0.4, k), mix(-1.8, -0.3, k), mix(-0.55, 0.1, k)); one(o, -1, 0.1, 0.3, -1.1, -0.8); o.legR[0] = 0.12; o.shinR[0] = 0.35; break; }
    case 'emo_cheer': { const w = S(t * 14) * 0.18; arms(o, -0.2, 1.95 + w, -0.1, 0.4); o.legL[0] = o.legR[0] = -p.jump * 1.6; o.shinL[0] = o.shinR[0] = p.jump * 3.6; break; }
    case 'emo_sad': arms(o, -0.3, -0.02, -0.35, -0.3); set(o.spine, 0.14, 0, 0); set(o.chest, 0.12, 0, 0); break;
    case 'emo_think': one(o, 1, -0.8, 0.12, -1.85, -0.5); one(o, -1, -0.45, 0.05, -1.25, -1.05); o.hips[2] = -0.04; break;
    case 'emo_stretch': arms(o, -0.25, 2.25 + S(t * 2.2) * 0.12, 0, 0.5); o.spine[0] = -0.06; o.chest[0] = -0.08; break;
    case 'emo_bow': { const b = 0.5 - 0.5 * C(t * 2.6); set(o.spine, 0.35 * b, 0, 0); set(o.chest, 0.35 * b, 0, 0); set(o.hips, 0.2 * b, 0, 0); o.legL[0] = o.legR[0] = -0.2 * b; one(o, 1, -0.4, 0.1, -1.45, -1.1); one(o, -1, 0.45, 0.3, -0.5, -0.4); break; }
    case 'emo_point': one(o, 1, -1.3, 0.12, -0.15, 0); one(o, -1, 0.2, 0.55, -0.7, -1.25); break;
    case 'emo_angry': { const w = S(t * 10); one(o, 1, 0.3, 0.72, -0.55, -1.5); one(o, -1, 0.3, 0.72, -0.55, -1.5); for (const [q, u] of [['L', Math.max(0, -w)], ['R', Math.max(0, w)]]) { o['leg' + q][0] = -u * 0.6; o['shin' + q][0] = u * 1.0; } break; }
    default:
  }
  // --- piernas al sentarse, montar o tumbarse, y altura del cuerpo
  const rides = name === 'ride' || name === 'rideStop';
  if (p.sit) {
    const h = Math.max(0, (e.ground || 0) + 0.12), hang = Math.acos(clamp((h - 0.02) / (BODY.shin + BODY.foot), 0, 1)), w = S(t * 2.1) * 0.08 * (hang < 0.2 ? 1 : 0);
    for (const [q, s] of [['L', 1], ['R', -1]]) { set(o['leg' + q], -1.5, 0.1 * s, 0.05 * s); set(o['shin' + q], 1.5 - hang + w * s, 0, 0); o['foot' + q][0] = hang * 0.35; }
    if (name === 'soak' || name.startsWith('sled')) for (const q of ['L', 'R']) { o['leg' + q][0] = -1.62; o['shin' + q][0] = 0.4; o['foot' + q][0] = -0.1; } // piernas estiradas
    o.y = 0.12 - BODY.hip;
  } else if (rides) {
    for (const [q, s] of [['L', 1], ['R', -1]]) { set(o['leg' + q], -0.95, 0.25 * s, 0.62 * s); set(o['shin' + q], 1.0, 0, -0.35 * s); o['foot' + q][0] = -0.15; }
    o.y = 0.26 - BODY.hip;
  } else if (p.lie) { for (const q of ['L', 'R']) { o['leg' + q][0] = -0.12; o['shin' + q][0] = 0.22; o['foot' + q][0] = 0.35; } arms(o, -0.12, 0.12, -0.5, -0.5); o.y = 0; }
  else if (name === 'harvest') o.y = Math.max(BODY.thigh * C(0.25) + 0.06, reach(o, 'L')) - BODY.hip;
  else o.y = Math.max(reach(o, 'L'), reach(o, 'R')) - BODY.hip;
  return o;
}
