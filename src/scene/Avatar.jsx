import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal, useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { AVATAR_OPTS, normAvatar } from '../game/constants';
import * as THREE from 'three';
import { P, geo, skinOutline, toonSkin, toonVC } from './toon';
import { hairModel, hairTint, hatFlattens } from './hairGeo';
import Face, { faceOf } from './Face';
import { bodyPart } from './bodyGeo';
import { limbs, newLimbs, pose } from './personPose';
import { setPerson3D } from './personExport';
import { loadPerson, newSkeleton, personGeometry, personReady } from './personGeo';
import { kitOf } from './kitGeo';
import { STRAW_HAT, STRAW_BAND } from '../game/sculptModels';

const SPH = (r, w = 22, h = 16) => geo('Sphere', r, w, h);
// Modelos hechos con Sculta (tools/sculta): geometría compartida, normales suaves calculadas aquí
const sculptGeo = (m) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(m.p, 3));
  g.setIndex(m.i); g.computeVertexNormals(); g.computeBoundingSphere();
  return g;
};
let HAT_GEO = null;
const hatGeo = () => HAT_GEO || (HAT_GEO = { hat: sculptGeo(STRAW_HAT), band: sculptGeo(STRAW_BAND) });

/** Ajuste del complemento al volumen del peinado: sobre un afro sube a la superficie; los auriculares se abren con bob y ondas. */
const hatFit = (hat, hair, flat) => {
  if (hair === 8 && !flat) return hat === 7 ? { scale: 1.2, position: [0, 0.2, -0.1] } : hat === 9 ? { scale: [1.24, 1.3, 1.24], position: [0, 0.03, -0.11] } : hat === 4 || hat === 5 ? { scale: 1.3, position: [0, 0.18, -0.1] } : { scale: 1.27, position: [0, 0.05, -0.09] };
  if (hat === 8 && (hair === 1 || hair === 9 || hair === 2)) return { scale: [1.13, 1.04, 1] };
  return {};
};
const TIE = '#e86a8a';
/** Pelo: el casquete va fijo a la cabeza; lo que cuelga (coletas, melena, trenza) se registra en `tails` para balancearse. */
function Hair({ style, color, flat, tails }) {
  const h = hairModel(style, flat), mat = toonVC(hairTint(color));
  return (
    <group>
      <P g={h.cap} material={mat} />
      {h.ties.map((t, i) => <P key={'t' + i} g={geo('Torus', 0.09, 0.026, 6, 14)} color={TIE} p={t.p} r={t.r} out={0} />)}
      {h.tails.map((t, i) => (
        <group key={style + '-' + i + flat} position={t.p} ref={(o) => { tails.current[i] = o && { o, k: t.k, s: h.tails.length > 1 ? (i ? 1 : -1) : 0 }; }}>
          <P g={t.g} material={mat} />
          {t.tie && <P g={geo('Torus', 0.058, 0.026, 6, 12)} color={TIE} p={t.tie === 'back' ? [0, 0.02, -0.03] : [Math.sign(t.p[0]) * 0.03, 0.01, 0]} r={t.tie === 'back' ? [-0.6, 0, 0] : [0, Math.PI / 2, 0]} out={0} />}
          {t.tieAt && <P g={geo('Torus', 0.03, 0.02, 6, 10)} color={TIE} p={t.tieAt} r={[Math.PI / 2, 0, 0]} out={0} />}
        </group>
      ))}
    </group>
  );
}

// ---------- Vestidor: complementos ----------
function HatWear({ kind, hairC }) {
  switch (kind) {
    case 1: return (
      <group position={[0, 0.25, 0]} rotation={[-0.08, 0, 0.05]}>
        <P g={hatGeo().hat} color="#e8c987" />
        <P g={hatGeo().band} color="#d9695f" out={0} />
      </group>
    );
    case 2: return (
      <group position={[0.22, 0.3, 0.14]} rotation={[0, 0, -0.3]}>
        {[-1, 1].map((s) => <P key={s} g={geo('Cone', 0.08, 0.17, 8)} color="#f06a8a" p={[s * 0.09, 0, 0]} r={[0, 0, -s * 1.57]} />)}
        <P g={SPH(0.05, 10, 8)} color="#c9446a" />
      </group>
    );
    case 3: return (
      <group position={[0, 0.2, -0.02]}>
        {Array.from({ length: 9 }, (_, i) => {
          const a = (i / 9) * Math.PI * 2;
          return <P key={i} g={SPH(0.05, 8, 6)} color={['#f4a6c0', '#fff2a8', '#ffffff', '#c9a6f0'][i % 4]} p={[Math.cos(a) * 0.365, 0, Math.sin(a) * 0.365]} out={0.12} />;
        })}
      </group>
    );
    case 4: return (<group>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.2, 0.33, 0.0]} rotation={[0, 0, -s * 0.35]}>
          <P g={geo('Cone', 0.11, 0.24, 4)} color={hairC} />
          <P g={geo('Cone', 0.06, 0.14, 4)} color="#f4a6c0" p={[0, -0.02, 0.05]} out={0} />
        </group>
      ))}
    </group>);
    case 5: return (<group>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.13, 0.5, -0.04]} rotation={[0.1, 0, -s * 0.22]}>
          <P g={geo('Capsule', 0.065, 0.3, 6, 10)} color="#f6efe6" />
          <P g={geo('Capsule', 0.032, 0.22, 4, 8)} color="#f4a6c0" p={[0, 0, 0.04]} out={0} />
        </group>
      ))}
    </group>);
    case 6: return (
      <group position={[0, 0.115, -0.03]} rotation={[-0.08, 0, 0]}>
        <P g={geo('Sphere', 0.4, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.55)} color="#d9695f" p={[0, 0.02, 0]} />
        <P g={geo('Torus', 0.38, 0.05, 8, 24)} color="#f6efe6" p={[0, 0.0, 0]} r={[Math.PI / 2, 0, 0]} out={0.05} />
        <P g={SPH(0.09, 10, 8)} color="#f6efe6" p={[0, 0.4, 0]} />
      </group>
    );
    case 7: return (
      <group position={[0, 0.335, 0]}>
        <P g={geo('Cylinder', 0.26, 0.24, 0.1, 16)} color="#f2c94c" />
        {Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * Math.PI * 2; return <P key={i} g={geo('Cone', 0.06, 0.16, 6)} color="#f2c94c" p={[Math.cos(a) * 0.24, 0.12, Math.sin(a) * 0.24]} />; })}
        {[0, 2, 4].map((i) => { const a = (i / 5) * Math.PI * 2; return <P key={'g' + i} g={SPH(0.035, 8, 6)} color={['#e0524a', '#4aa3e0', '#5bd18a'][i % 3]} p={[Math.cos(a) * 0.255, 0.01, Math.sin(a) * 0.255]} out={0} />; })}
      </group>
    );
    case 8: return (<group>
      <P g={geo('Torus', 0.38, 0.03, 6, 20, Math.PI)} color="#3a3a46" p={[0, 0.0, 0]} r={[0, 0, 0]} out={0.05} />
      {[-1, 1].map((s) => <P key={s} g={geo('Cylinder', 0.1, 0.1, 0.08, 14)} color="#e86a8a" p={[s * 0.38, -0.02, 0]} r={[0, 0, Math.PI / 2]} />)}
    </group>);
    case 9: return (
      <group position={[0, 0.17, 0]}>
        <P g={geo('Torus', 0.352, 0.055, 8, 28)} color="#e0524a" r={[Math.PI / 2 - 0.12, 0, 0]} p={[0, 0, -0.01]} out={0.05} />
        <P g={SPH(0.07, 8, 6)} color="#e0524a" p={[0, 0.0, -0.4]} s={[1.3, 1, 0.8]} out={0.05} />
        <P g={geo('Cone', 0.05, 0.14, 4)} color="#e0524a" p={[0.07, -0.08, -0.41]} r={[Math.PI, 0, 0.3]} out={0} />
      </group>
    );
    default: return null;
  }
}

function GlassesWear({ kind }) {
  if (kind === 1) return (
    <group position={[0, -0.02, 0.335]}>
      {[-0.125, 0.125].map((x) => <P key={x} g={geo('Torus', 0.098, 0.012, 8, 22)} color="#3a3a46" p={[x, 0, 0]} r={[0, Math.sign(x) * 0.3, 0]} out={0} />)}
      <P g={geo('Box', 0.06, 0.012, 0.012)} color="#3a3a46" out={0} />
    </group>
  );
  if (kind === 2) return (
    <group position={[0, -0.01, 0.335]}>
      {[-0.125, 0.125].map((x) => <P key={x} g={geo('Box', 0.215, 0.135, 0.022)} color="#1d1d26" p={[x, 0, 0]} r={[0, Math.sign(x) * 0.3, 0]} out={0} />)}
      <P g={geo('Box', 0.07, 0.016, 0.016)} color="#1d1d26" out={0} />
    </group>
  );
  if (kind === 3) return (
    <group position={[0, -0.01, 0.34]}>
      {[-0.125, 0.125].map((x) => (
        <group key={x} position={[x * 1.05, 0, 0]} rotation={[0, Math.sign(x) * 0.3, 0]} scale={[1.36, 1.36, 0.6]}>
          <P g={SPH(0.055, 10, 8)} color="#ff6f9c" p={[-0.035, 0.03, 0]} s={[1, 1, 0.3]} out={0} />
          <P g={SPH(0.055, 10, 8)} color="#ff6f9c" p={[0.035, 0.03, 0]} s={[1, 1, 0.3]} out={0} />
          <P g={geo('Cone', 0.085, 0.13, 4)} color="#ff6f9c" p={[0, -0.04, 0]} r={[0, 0.78, Math.PI]} s={[1, 1, 0.3]} out={0} />
        </group>
      ))}
      <P g={geo('Box', 0.07, 0.012, 0.012)} color="#e86a8a" out={0} />
    </group>
  );
  return null;
}

function NeckWear({ kind }) {
  switch (kind) {
    case 1: return (<group position={[0, -0.34, 0]}>
      <P g={geo('Torus', 0.21, 0.075, 10, 20)} color="#e07a5f" r={[Math.PI / 2, 0, 0]} />
      <P g={geo('Box', 0.12, 0.3, 0.05)} color="#e07a5f" p={[0.13, -0.17, 0.2]} r={[0, 0, 0.12]} />
    </group>);
    case 2: return (<group position={[0, -0.35, 0]}>
      {Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return <P key={i} g={SPH(0.035, 8, 6)} color="#fbf6ee" p={[Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2 + 0.02]} out={0.1} />; })}
    </group>);
    case 3: return (<group position={[0, -0.36, 0.2]}>
      {[-1, 1].map((s) => <P key={s} g={geo('Cone', 0.09, 0.14, 4)} color="#d9453f" p={[s * 0.09, 0, 0]} r={[0, 0, -s * 1.57]} />)}
      <P g={SPH(0.04, 8, 6)} color="#b3302c" out={0} />
    </group>);
    case 4: return (<group position={[0, -0.34, 0]}>
      <P g={geo('Torus', 0.2, 0.04, 8, 20)} color="#d9453f" r={[Math.PI / 2, 0, 0]} />
      <P g={geo('Cone', 0.1, 0.18, 4)} color="#d9453f" p={[0, -0.1, 0.19]} r={[Math.PI, Math.PI / 4, 0]} />
    </group>);
    default: return null;
  }
}

/** z: espalda de la prenda (la sudadera abulta más); long: con vestido la capa cae por fuera de la falda. */
function BackWear({ kind, z, long }) {
  switch (kind) {
    case 1: return (<group position={[0, 0.2, z - 0.02]}>
      <P g={geo('Box', 0.3, 0.38, 0.14)} color="#c97b4a" />
      <P g={geo('Box', 0.3, 0.14, 0.16)} color="#a8603a" p={[0, 0.13, 0]} />
      <P g={geo('Box', 0.12, 0.1, 0.03)} color="#f2c27a" p={[0, -0.05, -0.085]} out={0} />
      {[-0.09, 0.09].map((x) => <P key={x} g={geo('Torus', 0.12, 0.018, 6, 14, Math.PI)} color="#a8603a" p={[x, 0.07, 0.07]} r={[0, -Math.PI / 2, 0]} out={0} />)}
    </group>);
    case 2: return (<group position={[0, 0.22, z]}>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.16, 0, 0]} rotation={[0, s * 0.5, s * 0.35]}>
          <P g={SPH(0.2, 12, 8)} color="#bfe8ff" s={[0.6, 1.1, 0.12]} out={0.05} />
          <P g={SPH(0.13, 10, 8)} color="#e4f6ff" p={[s * 0.02, -0.2, 0]} s={[0.6, 0.9, 0.12]} out={0.05} />
        </group>
      ))}
    </group>);
    case 3: return (<group position={[0, 0.17, z - 0.005]} rotation={[long ? 0.42 : 0.14, 0, 0]}>
      <P g={geo('Box', 0.46, 0.5, 0.04)} color="#c9446a" p={[0, -0.05, 0]} />
      <P g={geo('Box', 0.5, 0.06, 0.07)} color="#f2c94c" p={[0, 0.22, 0.01]} out={0.04} />
    </group>);
    default: return null;
  }
}

function Zzz({ getAnim }) {
  const [on, setOn] = useState(false);
  useFrame(() => { const a = getAnim ? getAnim() : null; const s = a === 'sleep' || a === 'emo_sleep'; if (s !== on) setOn(s); });
  return on ? <Html position={[0, 1.25, -0.8]} center style={{ pointerEvents: 'none' }} zIndexRange={[4, 0]}><div className="zzz"><span>z</span><span>z</span><span>Z</span></div></Html> : null;
}

const HS = 0.8; // la cabeza de siempre, algo más pequeña: cuerpo más alto
const ORDER = 'YXZ';
export default function Avatar({ id, avatar, getAnim, getTalk, calm, mood, kit, name, showName, status, spin }) {
  const root = useRef(), face = useRef(), tails = useRef([]), rod = useRef(), phase = useRef(Math.random() * 5);
  const run = useRef({ x: 0, z: 0, v: 0, ph: 0 }).current, L = useMemo(newLimbs, []);
  const [ok, setOk] = useState(personReady());
  useEffect(() => { // si la descarga falla, se reintenta: sin el modelo no hay cuerpo
    if (ok) return undefined;
    let on = true, id; const go = () => loadPerson().then((r) => { if (!on) return; if (r) setOk(true); else id = setTimeout(go, 3000); });
    go(); return () => { on = false; clearTimeout(id); };
  }, [ok]);
  const a = normAvatar(avatar);
  const K = kitOf(kit), B = K.build; // vecinos: complexión y objetos propios
  const O = AVATAR_OPTS;
  const skin = O.skin[a.skin ?? 0] || O.skin[0];
  const hairC = O.hairColor[a.hairColor ?? 0] || O.hairColor[0];
  const top = O.top[a.top ?? 0] || O.top[0];
  const bottom = O.bottom[a.bottom ?? 0] || O.bottom[0];
  const shoe = O.shoes[a.shoes ?? 0] || O.shoes[0];
  const ts = O.topStyles[a.topStyle] ? a.topStyle : 0, bs = O.bottomStyles[a.bottomStyle] ? a.bottomStyle : 0;
  const FLAT = hatFlattens(a.hat ?? 0, a.hair ?? 0);
  const skirted = ts === 1 || bs === 1;

  const rig = useMemo(() => {
    if (!ok) return null;
    const k = newSkeleton(), g = new THREE.Group(), body = new THREE.SkinnedMesh(undefined, toonSkin()), line = new THREE.SkinnedMesh(undefined, skinOutline(0.07));
    g.add(k.root, body, line); body.castShadow = true;
    for (const m of [body, line]) { m.bind(k.skeleton, new THREE.Matrix4()); m.raycast = () => null; }
    for (const b of Object.values(k.bone)) b.rotation.order = ORDER;
    return { ...k, g, body, line, hipY: k.bone.hips.position.y };
  }, [ok]);
  useEffect(() => () => rig?.skeleton.dispose(), [rig]);
  useEffect(() => { // vuestros personajes también salen en los minijuegos de Godot
    if (!id || !rig) return undefined;
    setPerson3D(id, { ...rig, skin, smile: () => face.current?.(faceOf('wave', 0), false, 0) });
    return () => setPerson3D(id, null);
  }, [id, rig, skin]);
  const geom = useMemo(() => ok && personGeometry({ ts, bs, skin, top, bottom, shoe }, K, kit), [ok, ts, bs, skin, top, bottom, shoe, K, kit]);
  if (rig && rig.body.geometry !== geom) for (const m of [rig.body, rig.line]) { m.geometry = geom; m.boundingSphere = geom.boundingSphere; }

  useFrame((s, dt) => {
    const r = root.current;
    if (!r || !rig) return;
    const t = s.clock.elapsedTime, anim = getAnim ? getAnim() : 'idle', talk = !!getTalk && !!getTalk();
    const p = pose(anim, t, phase.current, calm || talk, !!K.armR);
    if (/dance|laugh|cheer|clap/.test(anim)) p.hair = Math.max(p.hair, 0.045);
    if (talk && (!anim || anim === 'idle')) { p.armR = -0.45 + Math.sin(t * 3.1) * 0.35; p.armRz = 0.25; p.headX = Math.sin(t * 4.3) * 0.06; p.headZ = Math.sin(t * 1.7) * 0.06; } // gesticula al hablar
    if (K.armR || K.armL) { // con algo en la mano no se la lleva a la cabeza
      if (K.armR && anim === 'build') { p.armR = -0.95 + Math.sin(t * 6) * 0.35; p.armRz = -0.12 + Math.sin(t * 3) * 0.12; p.squash = Math.sin(t * 6) * 0.015; p.lean = 0.1; } // amasa, pinta, repasa
      if (K.armR) p.armR = Math.max(p.armR, -1.45); if (K.armL) p.armL = Math.max(p.armL, -1.45);
    }
    // paso: despacio se pasea, deprisa se corre (según lo que avanza de verdad)
    const m = r.matrixWorld.elements, d = Math.min(0.1, dt) || 0.016, v = Math.hypot(m[12] - run.x, m[14] - run.z) / d;
    run.x = m[12]; run.z = m[14]; if (v < 12) run.v += (v - run.v) * Math.min(1, d * 8);
    const fast = Math.min(1, Math.max(0, (run.v - 1.7) / 2.2)); run.ph += d * (7.4 + fast * 4.2);
    limbs(L, anim, t, p, { ph: run.ph, run: fast, ground: m[13] - r.position.y * (r.parent ? 1 : 0), holdR: !!K.armR });
    r.rotation.x = (-Math.PI / 2) * p.lie;
    const steps = anim === 'walk' || /^duo_handsw/.test(anim || '');
    r.position.y = (steps ? Math.abs(Math.sin(run.ph)) * 0.045 * fast : p.bob * 0.6) + p.jump + (anim === 'emo_sleep' ? 0.13 : 0.74) * p.lie + L.y * B.h * (p.lie ? 0 : 1);
    const q = steps ? Math.cos(run.ph * 2) * 0.02 : p.squash;
    r.scale.set((1 - q * 0.6) * B.w, (1 + q) * B.h, (1 - q * 0.6) * B.w);
    r.rotation.y = spin ? t * 0.8 : p.turn;
    // huesos: se suavizan para que un gesto enlace con el siguiente
    const e = 1 - Math.exp(-d * (steps ? 26 : 18));
    for (const n in rig.bone) { if (n === 'skirt') continue; const o = rig.bone[n].rotation, w = L[n]; o.x += (w[0] - o.x) * e; o.y += (w[1] - o.y) * e; o.z += (w[2] - o.z) * e; }
    // melena, coletas y trenza: siguen al cuerpo con retraso (al andar quedan atrás y rebotan)
    const sw = p.hair * 3, tilt = 1 - p.lie, f = 1 - Math.exp(-Math.min(0.1, dt) * 14);
    for (const c of tails.current) if (c) {
      const beat = anim === 'walk' || p.hair > 0.03 ? 11 : 2;
      const rx = (sw * 0.9 + Math.sin(t * beat * 2 + phase.current) * sw * 1.05 - p.headX * 0.5) * c.k * tilt;
      const rz = (Math.sin(t * beat + phase.current) * sw * 0.5 - p.headZ * 0.6 + c.s * sw * 0.5) * c.k * tilt;
      c.o.rotation.x += (rx - c.o.rotation.x) * f; c.o.rotation.z += (rz - c.o.rotation.z) * f;
    }
    if (skirted || K.skirt) { // la falda se abre con el movimiento (los muslos ya la empujan: tiene parte de su peso)
      const o = rig.bone.skirt, w = p.hair * 2.2, beat = p.hair > 0.03 ? 11 : 2, step = steps ? 0.06 + fast * 0.05 : 0, wide = Math.min(0.3, Math.abs(p.legLz) * 0.45);
      o.rotation.x += (Math.sin(t * beat * 2 + phase.current) * w * 0.25 * tilt - (p.sit ? 0.45 : 0) - o.rotation.x) * f;
      o.rotation.z += (Math.sin(t * beat + phase.current) * w * 0.4 * tilt - o.rotation.z) * f;
      o.scale.x += (1 + w * 0.15 + wide + step - o.scale.x) * f; o.scale.z += (1 + w * 0.15 + step * 1.6 - o.scale.z) * f;
    }
    if (rod.current) rod.current.visible = anim === 'fish' || anim === 'reel';
    // parpadeo cada ~3.5 s
    if (face.current) face.current(faceOf(mood || anim, t + phase.current, { talk, yawn: p.yawn }), (t + phase.current) % 3.5 < 0.13, t);
  });

  const VC = toonVC('#ffffff');
  return (
    <>
    <group ref={root}>
      {rig && <primitive object={rig.g} />}
      {rig && createPortal(
        <group position={[0, 0.212, 0.012]} scale={[(HS * B.head) / B.w, (HS * B.head) / B.h, (HS * B.head) / B.w]}>
          <P g={bodyPart('head', { skin })} material={VC} />
          {K.head && <P g={K.head} material={VC} />}
          <Face ref={face} a={a} skin={skin} />
          <Hair style={a.hair ?? 0} color={hairC} flat={FLAT} tails={tails} />
          {/* sobre un afro, los complementos suben a la superficie del pelo */}
          <group {...hatFit(a.hat ?? 0, a.hair ?? 0, FLAT)}><HatWear kind={a.hat ?? 0} hairC={hairC} /></group>
          <GlassesWear kind={a.glasses ?? 0} />
        </group>, rig.bone.head)}
      {/* un solo portal por hueso: R3F usa el hueso como clave */}
      {rig && (a.neck > 0 || a.back > 0) && createPortal(<>
        {a.neck > 0 && <group position={[0, 0.27, ts === 2 ? 0.02 : 0.004]} scale={ts === 2 ? 0.76 : 0.66}><NeckWear kind={a.neck} /></group>}
        {a.back > 0 && <group position={[0, -0.16, ts === 2 ? 0.035 : 0.05]} scale={0.9}><BackWear kind={a.back} z={ts === 2 ? -0.235 : -0.2} long={skirted} /></group>}
      </>, rig.bone.chest)}
      {rig && createPortal(
        <group ref={rod} visible={false} position={[0, -0.565, 0.55]} rotation={[2.33, 0, 0]}>
          <P g={geo('Cylinder', 0.012, 0.022, 1.5, 6)} color="#8a5e3c" out={0.15} />
          <P g={SPH(0.03, 6, 5)} color="#e0524a" p={[0, 0.75, 0]} out={0} />
        </group>, rig.bone.handL)}
      {showName && (
        <Html position={[0, 1.62, 0]} center style={{ pointerEvents: 'none' }} zIndexRange={[5, 0]}>
          <div className="nametag">{name}{status ? <span className="nt-status">{status}</span> : null}</div>
        </Html>
      )}
    </group>
    <Zzz getAnim={getAnim} />
    </>
  );
}
