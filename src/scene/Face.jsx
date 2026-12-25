import { useMemo, useRef, useImperativeHandle, forwardRef } from 'react';
import * as THREE from 'three';
import { geo, basicMat, toonVC } from './toon';
import { Mesher } from './mesher';

/**
 * Cara expresiva. Ojos, cejas y boca cambian solos con la animación (`faceOf`), por encima de los rasgos elegidos en el
 * Vestidor (que son la cara en reposo). Todo se mueve con refs: ningún render por fotograma.
 * La cabeza es un elipsoide de 0,34 × 0,316 × 0,33; `at` coloca cada rasgo pegado a su superficie.
 */
const INK = '#2b1c22';
const SPH = (w = 14, h = 10) => new THREE.SphereGeometry(1, w, h);
const at = (x, y, d = 0) => { const q = Math.sqrt(Math.max(0, 1 - (x / 0.34) ** 2 - (y / 0.316) ** 2)); return [x, y, 0.33 * q + d]; };
const EX = 0.128, EY = -0.022; // centro de los ojos
/** Orientación de un rasgo: mira hacia fuera de la cara. */
const face = (x, y) => [-Math.atan2(-y, 0.33) * -0.5, Math.atan2(x, 0.33) * 0.85, 0];

const IRIS = { 0: '#7a4a36', 2: '#4f86dc', 3: '#6b4638' };
// Vista desde arriba, la curva de la frente sube lo que queda hacia fuera: por eso las pestañas exteriores se dibujan más bajas de lo que parece.
/** Los dos ojos abiertos en una malla: globo oscuro, iris con luz por abajo, párpado o pestaña. */
function eyesOpen(kind) {
  const m = new Mesher(), hi = new Mesher(), big = kind === 2 ? 1.12 : 1, ry = kind === 3 ? 0.066 : 0.088 * big, rx = 0.062 * big;
  for (const s of [-1, 1]) {
    const x = s * EX, r = face(x, EY), y = kind === 3 ? EY - 0.018 : EY;
    m.add(SPH(18, 12), { p: at(x, y, -0.012), r, s: [rx, ry, 0.026], color: INK });
    // iris: media luna clara en la parte de abajo
    m.add(SPH(14, 10), { p: at(x, y - ry * 0.34, 0.0), r, s: [rx * 0.76, ry * 0.52, 0.021], color: IRIS[kind] || IRIS[0], tone: (a, b) => 1.25 - (b - y) * 6 });
    m.add(SPH(12, 8), { p: at(x, y + ry * 0.05, 0.004), r, s: [rx * 0.52, ry * 0.5, 0.02], color: '#1a1014' });
    // línea de pestañas (o párpado caído)
    const w = rx * 1.12, top = kind === 3 ? y + ry * 0.45 : y + ry * 0.82;
    m.lock(kind === 3
      ? [at(x - s * w * 0.72, top + ry * 0.3, 0.008), at(x - s * w * 0.1, top + ry * 0.34, 0.013), at(x + s * w * 0.6, top - ry * 0.2, 0.012), at(x + s * w * 1.16, top - ry * 0.95, 0.004)] // párpado caído hacia fuera: sueño, no enfado
      : [at(x - s * w * 0.6, top + ry * 0.08, 0.009), at(x - s * w * 0.1, top + ry * 0.22, 0.013), at(x + s * w * 0.6, top - ry * 0.02, 0.012), at(x + s * w * 1.24, top - ry * 0.36, 0.004)], kind === 3 ? 0.017 : 0.011, { th: 0.007, n: 8, k: 5, prof: (t) => 0.45 + 0.55 * Math.sin(Math.min(1, t * 1.15) * Math.PI), tone: () => 1, color: INK });
    hi.add(SPH(10, 8), { p: at(x + 0.02, y + ry * 0.36, 0.012), s: [rx * 0.33, ry * 0.28, 0.014], r });
    hi.add(SPH(8, 6), { p: at(x - 0.02, y - ry * 0.4, 0.014), s: [rx * 0.17, ry * 0.13, 0.01], r });
    if (kind === 2) hi.add(SPH(8, 6), { p: at(x + 0.026, y - ry * 0.12, 0.014), s: [rx * 0.13, ry * 0.1, 0.01], r });
  }
  return { ink: m.build(), hi: hi.build() };
}
/** Ojos cerrados: arcos hacia arriba (contento) o hacia abajo (dormido). */
function eyesArc(up) {
  const m = new Mesher();
  for (const s of [-1, 1]) {
    const x = s * EX, w = 0.062, h = up ? 0.042 : -0.03, y = EY + (up ? -0.018 : 0.0);
    m.lock([at(x - w, y, 0.006), at(x - w * 0.5, y + h * 0.8, 0.008), at(x, y + h, 0.009), at(x + w * 0.5, y + h * 0.8, 0.008), at(x + w, y, 0.006)], 0.0125, { th: 0.009, n: 10, k: 5, prof: (t) => 0.55 + 0.45 * Math.sin(t * Math.PI), tone: () => 1, color: INK });
  }
  return m.build();
}
const MY = -0.128; // altura de la boca
const line = (m, pts, w = 0.0095) => m.lock(pts.map(([x, y]) => at(x, y, 0.004)), w, { th: 0.008, n: 10, k: 5, prof: (t) => 0.5 + 0.5 * Math.sin(t * Math.PI), tone: () => 1, color: '#8a3f45' });
const MOUTHS = {
  smile: (m) => line(m, [[-0.045, MY + 0.012], [-0.022, MY - 0.008], [0.022, MY - 0.008], [0.045, MY + 0.012]]),
  cat: (m) => { line(m, [[-0.05, MY + 0.01], [-0.026, MY - 0.01], [0, MY + 0.008]]); line(m, [[0, MY + 0.008], [0.026, MY - 0.01], [0.05, MY + 0.01]]); },
  flat: (m) => { line(m, [[-0.038, MY - 0.002], [0, MY + 0.004], [0.038, MY - 0.002]], 0.012); }, // apretada
  sad: (m) => line(m, [[-0.04, MY - 0.014], [-0.018, MY + 0.004], [0.018, MY + 0.004], [0.04, MY - 0.014]]),
  // abierta: media luna con lengua y dientes; se estira en vertical al hablar o reír
  open: (m) => {
    m.add(SPH(16, 10), { p: at(0, MY, -0.006), s: [0.05, 0.036, 0.018], color: '#6e2430' });
    m.add(SPH(12, 8), { p: at(0, MY - 0.016, 0.004), s: [0.03, 0.016, 0.012], color: '#ee8088' });
    m.add(SPH(12, 6), { p: at(0, MY + 0.022, 0.002), s: [0.034, 0.01, 0.012], color: '#fff6ee' });
  },
  o: (m) => m.add(SPH(14, 10), { p: at(0, MY, -0.004), s: [0.024, 0.03, 0.016], color: '#6e2430' }),
};
const cache = new Map();
const once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
const mouthGeo = (k) => once('m' + k, () => { const m = new Mesher(); MOUTHS[k](m); return m.build(); });
const BASE_MOUTH = ['smile', 'open', 'cat'];
const browGeo = () => once('brow', () => { const m = new Mesher(); m.lock([[-0.05, -0.006, 0], [-0.015, 0.008, 0.006], [0.02, 0.008, 0.006], [0.05, -0.006, 0]], 0.014, { th: 0.008, up: [0, 0, -1], n: 7, k: 5, prof: (t) => 0.5 + 0.5 * Math.sin(t * Math.PI), tone: () => 1 }); return m.build(); });

const NEUTRAL = { eyes: 'open', scale: 1, brow: 0, lift: 0, skew: 0, mouth: null, open: 0.5, wide: false, tear: false };
const F = { ...NEUTRAL };
/** Expresión para una animación. brow > 0 = cejas de pena, < 0 = de enfado; skew = una ceja más alta; wide = ojos abiertos aunque su reposo sea el arco feliz. Devuelve un objeto reutilizado. */
export function faceOf(anim, t, { talk = false, yawn = 0 } = {}) {
  Object.assign(F, NEUTRAL);
  const beat = Math.abs(Math.sin(t * 9) * Math.cos(t * 5.3));
  if (yawn > 0.1 && !talk) { F.eyes = 'closed'; F.mouth = 'o'; F.open = 0.6 + yawn; F.lift = 0.02 * yawn; return F; }
  switch (anim) {
    case 'sleep': case 'emo_sleep': F.eyes = 'closed'; F.mouth = 'o'; F.open = 0.35 + 0.15 * Math.sin(t * 1.4); break;
    case 'emo_laugh': F.eyes = 'happy'; F.mouth = 'open'; F.open = 0.8 + 0.4 * Math.abs(Math.sin(t * 10)); F.lift = 0.015; break;
    case 'emo_sad': F.brow = 0.5; F.lift = -0.004; F.mouth = 'sad'; F.scale = 0.86; F.wide = F.tear = true; break;
    case 'emo_angry': F.brow = -0.5; F.lift = -0.02; F.mouth = 'flat'; F.scale = 0.88; F.wide = true; break;
    case 'emo_surprise': F.wide = true; F.scale = 1.14; F.lift = 0.035; F.mouth = 'o'; F.open = 1.15; break;
    case 'emo_point': F.wide = true; F.scale = 1.08; F.lift = 0.02; F.mouth = 'open'; F.open = 0.6; break;
    case 'emo_think': F.skew = 0.03; F.brow = -0.12; F.lift = -0.012; F.mouth = 'o'; F.open = 0.5; F.wide = true; break;
    case 'duo_spin_a': case 'duo_spin_b': case 'emo_heart': case 'love': case 'emo_cheer': case 'duo_five_a': case 'duo_five_b': F.eyes = 'happy'; F.mouth = 'open'; F.open = 0.9; F.lift = 0.015; break;
    case 'emo_hug': case 'duo_hug_a': case 'duo_hug_b': case 'emo_bow': F.eyes = 'happy'; F.mouth = 'smile'; break;
    case 'duo_brow_a': case 'duo_brow_b': F.eyes = 'closed'; F.mouth = 'smile'; break;
    case 'emo_kiss': case 'duo_kiss_a': case 'duo_kiss_b': F.eyes = 'closed'; F.mouth = 'o'; F.open = 0.42; break;
    case 'emo_dance': case 'duo_dance_a': case 'duo_dance_b': case 'emo_clap': case 'emo_wave': case 'wave': F.mouth = 'open'; F.open = 0.75; F.lift = 0.012; break;
    case 'emo_stretch': F.eyes = 'closed'; F.mouth = 'smile'; break;
    case 'eat': F.mouth = 'open'; F.open = 0.25 + 0.6 * Math.abs(Math.sin(t * 9)); break;
    case 'dig': case 'build': case 'harvest': case 'reel': F.brow = -0.16; F.lift = -0.006; break; // concentración
    default:
  }
  if (talk && !F.mouth) { F.mouth = 'open'; F.open = 0.2 + 0.85 * beat; F.lift += 0.012 * Math.max(0, Math.sin(t * 2.1)); }
  return F;
}

const Face = forwardRef(function Face({ a, skin }, ref) {
  const kind = a.eyes ?? 0, base = BASE_MOUTH[a.mouth ?? 0] || 'smile';
  const g = useMemo(() => once('e' + (kind === 1 ? 0 : kind), () => eyesOpen(kind === 1 ? 0 : kind)), [kind]);
  const dark = (a.glasses ?? 0) >= 2; // gafas de sol o de corazón: los ojos no se dibujan
  const open = useRef(), tear = useRef(), happy = useRef(), closed = useRef(), bL = useRef(), bR = useRef(), mouths = useRef({});
  useImperativeHandle(ref, () => (f, blink, t = 0) => {
    const st = dark ? 'none' : f.eyes === 'open' && kind === 1 && !f.wide ? 'happy' : f.eyes; // ojos «felices»: su reposo ya es el arco
    const shut = st === 'open' && blink;
    if (open.current) { open.current.visible = st === 'open'; open.current.scale.set(shut ? 1 : f.scale, shut ? 0.1 : f.scale, 1); open.current.position.y = EY * (1 - open.current.scale.y); }
    if (happy.current) happy.current.visible = st === 'happy';
    if (closed.current) closed.current.visible = st === 'closed';
    if (bL.current) { bL.current.rotation.z = 0.2 + f.brow; bL.current.position.y = 0.106 + f.lift; }
    if (bR.current) { bR.current.rotation.z = -0.2 - f.brow; bR.current.position.y = 0.106 + f.lift + f.skew; }
    if (tear.current) { tear.current.visible = f.tear; if (f.tear) { const k = (t * 0.55) % 1; tear.current.position.set(...at(0.15, -0.085 - k * 0.1, 0.012)); tear.current.scale.setScalar(Math.sin(Math.min(1, k * 1.25) * Math.PI) * 0.9 + 0.1); } }
    const want = f.mouth || base;
    for (const k in mouths.current) {
      const m = mouths.current[k]; if (!m) continue;
      m.visible = k === want;
      if (k === want) { const sy = f.mouth && (k === 'open' || k === 'o') ? f.open : 1; m.scale.y = sy; m.position.y = MY * (1 - sy); }
    }
  }, [kind, base, dark]);
  const ink = toonVC('#ffffff'), k2 = a.cheeks === 2;
  return (
    <group>
      <group ref={open} visible={!dark && kind !== 1}><mesh geometry={g.ink} material={ink} /><mesh geometry={g.hi} material={basicMat('#ffffff')} /></group>
      <mesh ref={tear} visible={false} geometry={geo('Sphere', 0.02, 8, 6)} material={basicMat('#8fd0f5')} />
      <mesh ref={happy} visible={false} geometry={once('happy', () => eyesArc(true))} material={ink} />
      <mesh ref={closed} visible={false} geometry={once('closed', () => eyesArc(false))} material={ink} />
      {[-1, 1].map((s) => <group key={s} ref={s < 0 ? bL : bR} position={[s * EX, 0.106, at(EX, 0.106, 0.014)[2]]} rotation={[-0.3, s * 0.32, 0]}><mesh geometry={browGeo()} material={toonVC(INK)} /></group>)}
      {Object.keys(MOUTHS).map((k) => <mesh key={k} ref={(o) => { mouths.current[k] = o; }} visible={k === base} geometry={mouthGeo(k)} material={ink} />)}
      {/* nariz: un punto de piel más tostada */}
      <mesh geometry={geo('Sphere', 0.018, 8, 6)} material={basicMat(skinShade(skin), { transparent: true, opacity: 0.75 })} position={at(0, -0.066, -0.006)} scale={[1.25, 0.8, 0.7]} />
      {[-1, 1].map((s) => <mesh key={'c' + s} geometry={geo('Circle', k2 ? 0.066 : 0.052, 16)} material={basicMat('#f08a8a', { transparent: true, opacity: k2 ? 0.85 : 0.5 })} position={at(s * 0.212, -0.108, 0.006)} rotation={[0.3, s * 0.72, 0]} scale={[1.1, 0.8, 1]} />)}
      {a.cheeks === 1 && [[-0.19, -0.082], [-0.15, -0.102], [-0.225, -0.108], [0.19, -0.082], [0.15, -0.102], [0.225, -0.108]].map(([x, y], i) => (
        <mesh key={i} geometry={geo('Sphere', 0.011, 6, 5)} material={basicMat(skinShade(skin))} position={at(x, y, 0.003)} />
      ))}
    </group>
  );
});
export default Face;
const skinShade = (c) => '#' + new THREE.Color(c).multiplyScalar(0.62).getHexString();
