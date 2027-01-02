import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { L, isWet } from '../game/lighting';
import { me } from '../game/runtime';

const FF = 40, DUST = 20, SPL = 70;
/** Pétalos/hojas: ~150 en escritorio, la mitad en táctil. */
const PET = (() => { try { return window.matchMedia('(pointer: coarse)').matches ? 75 : 150; } catch { return 150; } })();
/** Viento fijo (dirección de la lluvia) y paletas por estación. */
const WIND_X = 0.9, WIND_Z = 0.45;
const PET_COLS = { 0: ['#ffc2d4', '#ffd9e4', '#fff3f6', '#ff9fbd'], 2: ['#e8873c', '#a8512b', '#d9a441'] };
const petTex = (() => {
  try {
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  } catch { return null; }
})();
/** Pinta la silueta blanca (pétalo o hoja con nervio) en la textura; el color va por instancia. */
function paintPetal(leaf) {
  if (!petTex) return;
  const g = petTex.image.getContext('2d');
  g.clearRect(0, 0, 32, 32);
  g.fillStyle = '#fff';
  g.beginPath();
  if (leaf) {
    g.moveTo(16, 2); g.bezierCurveTo(30, 8, 30, 24, 16, 30); g.bezierCurveTo(2, 24, 2, 8, 16, 2);
    g.fill();
    g.globalCompositeOperation = 'source-atop'; g.strokeStyle = 'rgba(150,150,150,1)'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(16, 3); g.lineTo(16, 30); g.stroke(); g.globalCompositeOperation = 'source-over';
  } else {
    g.moveTo(16, 3); g.bezierCurveTo(31, 6, 28, 26, 16, 30); g.bezierCurveTo(4, 26, 1, 6, 16, 3);
    g.fill();
  }
  petTex.needsUpdate = true;
}
const col = new THREE.Color(), ax = new THREE.Vector3(), eul = new THREE.Euler();
/** Punto de luz redondo y suave (textura de 32² pintada una vez) para las luciérnagas. */
const glowTex = (() => {
  try {
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const g = c.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
    return new THREE.CanvasTexture(c);
  } catch { return null; }
})();
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3();

/** Luciérnagas (noche), pétalos/hojas (primavera/otoño) y polvo al caminar. */
export default function Ambient() {
  const ff = useRef(), pet = useRef(), dust = useRef(), spl = useRef();
  const d = useMemo(() => ({
    ff: Array.from({ length: FF }, () => ({ a: Math.random() * 40, x: Math.random(), z: Math.random(), y: 0.5 + Math.random() * 1.8, ph: Math.random() * 6, sp: 0.3 + Math.random() * 0.5 })),
    pet: Array.from({ length: PET }, () => ({ x: Math.random(), z: Math.random(), y: Math.random() * 16, v: 0.5 + Math.random() * 0.6, ph: Math.random() * 6, sz: 0.11 + Math.random() * 0.05, sp: 1.5 + Math.random() * 3, a: Math.random() * 6, ax: new THREE.Vector3(Math.random() - 0.5, Math.random() + 0.3, Math.random() - 0.5).normalize(), ci: Math.random() })),
    season: -1,
    dust: Array.from({ length: DUST }, () => ({ life: 0, x: 0, z: 0 })), dt: 0, di: 0,
    spl: Array.from({ length: SPL }, () => ({ life: 0, x: 0, z: 0 })), si: 0, sacc: 0,
  }), []);
  const ffGeo = useMemo(() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(FF * 3), 3)); return g; }, []);

  useFrame((s, dt) => {
    dt = Math.min(dt, 0.05);
    const t = s.clock.elapsedTime;
    // luciérnagas
    const fm = ff.current.material;
    const on = L.night > 0.35 && !isWet(L.weather) && L.weather !== 'snow' && L.season !== 3;
    fm.opacity += ((on ? 0.95 : 0) - fm.opacity) * Math.min(1, dt * 2);
    ff.current.visible = fm.opacity > 0.02;
    if (ff.current.visible) {
      const p = ffGeo.attributes.position.array;
      d.ff.forEach((f, i) => {
        const blink = Math.sin(t * f.sp * 3 + f.ph) > -0.3;
        p[i * 3] = me.x + (f.x - 0.5) * 30 + Math.sin(t * f.sp + f.ph) * 1.5;
        p[i * 3 + 1] = blink ? f.y + Math.sin(t * 0.8 + f.ph) * 0.3 : -20;
        p[i * 3 + 2] = me.z + (f.z - 0.5) * 30 + Math.cos(t * f.sp * 0.8 + f.ph) * 1.5;
      });
      ffGeo.attributes.position.needsUpdate = true;
    }
    // pétalos (primavera) / hojas (otoño): quads con textura, caen girando y derivan con el viento
    const pm = pet.current.material;
    const petOn = (L.season === 0 || L.season === 2) && (L.weather === 'clear' || L.weather === 'fog');
    pm.opacity += ((petOn ? 0.95 * (1 - L.night) : 0) - pm.opacity) * Math.min(1, dt * 2);
    pet.current.visible = pm.opacity > 0.02;
    if (pet.current.visible) {
      if (d.season !== L.season) {
        d.season = L.season;
        paintPetal(L.season === 2);
        const cols = PET_COLS[L.season === 2 ? 2 : 0];
        d.pet.forEach((f, i) => pet.current.setColorAt(i, col.set(cols[Math.floor(f.ci * cols.length)])));
        pet.current.instanceColor.needsUpdate = true;
      }
      d.pet.forEach((f, i) => {
        f.y -= 0.7 * f.v * dt;
        if (f.y < 0) { f.y = 14 + Math.random() * 3; f.x = Math.random(); f.z = Math.random(); }
        f.a += f.sp * dt;
        const sw = Math.sin(t * 0.9 + f.ph) * 1.2;
        const dr = (t * 0.3) % 1;
        v3.set(me.x + (f.x - 0.5) * 40 + sw * WIND_X + dr * WIND_X, f.y, me.z + (f.z - 0.5) * 40 + Math.cos(t * 0.7 + f.ph) * 1.2 + sw * WIND_Z * 0.5 + dr * WIND_Z);
        q.setFromAxisAngle(f.ax, f.a);
        s3.setScalar(f.sz);
        m4.compose(v3, q, s3);
        pet.current.setMatrixAt(i, m4);
      });
      pet.current.instanceMatrix.needsUpdate = true;
    }
    // charcos: ondas sobre el suelo mojado
    const wet = isWet(L.weather);
    d.sacc += dt * (wet ? (L.weather === 'storm' ? 80 : 40) : 0);
    while (d.sacc > 1) { d.sacc -= 1; const u = d.spl[d.si++ % SPL]; u.life = 1; u.x = me.x + (Math.random() - 0.5) * 26; u.z = me.z + (Math.random() - 0.5) * 26; }
    d.spl.forEach((u, i) => {
      u.life = Math.max(0, u.life - dt * 2.4);
      const k = 1 - u.life, sc = u.life > 0 ? 0.04 + k * 0.14 : 0.0001;
      m4.compose(v3.set(u.x, 0.03, u.z), q.setFromEuler(eul.set(-Math.PI / 2, 0, 0)), s3.set(sc, sc, sc));
      spl.current.setMatrixAt(i, m4);
      spl.current.setColorAt(i, col.setScalar(u.life * u.life)); // aditivo: el color escala el brillo = fundido
    });
    spl.current.instanceMatrix.needsUpdate = true;
    if (spl.current.instanceColor) spl.current.instanceColor.needsUpdate = true;
    q.identity();
    // polvo al caminar
    d.dt += dt;
    if (me.moving && d.dt > 0.17) {
      d.dt = 0;
      const u = d.dust[d.di++ % DUST];
      u.life = 1; u.x = me.x - Math.sin(me.rot) * 0.15 + (Math.random() - 0.5) * 0.15; u.z = me.z - Math.cos(me.rot) * 0.15 + (Math.random() - 0.5) * 0.15;
    }
    d.dust.forEach((u, i) => {
      u.life = Math.max(0, u.life - dt * 2.2);
      const k = u.life, sc = k > 0 ? (1 - k) * 0.22 + 0.05 : 0.0001;
      m4.compose(v3.set(u.x, 0.08 + (1 - k) * 0.25, u.z), q.identity(), s3.set(sc * k * 2, sc * k * 2, sc * k * 2));
      dust.current.setMatrixAt(i, m4);
    });
    dust.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <points ref={ff} geometry={ffGeo} frustumCulled={false}>
        <pointsMaterial color="#eaff7a" map={glowTex} size={16} sizeAttenuation={false} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </points>
      <instancedMesh ref={pet} args={[null, null, PET]} frustumCulled={false}>
        <planeGeometry args={[1, 1]} />
        <meshLambertMaterial map={petTex} side={THREE.DoubleSide} transparent alphaTest={0.5} opacity={0} depthWrite={false} />
      </instancedMesh>
      <instancedMesh ref={spl} args={[null, null, SPL]} frustumCulled={false}>
        <ringGeometry args={[0.82, 1, 14]} />
        <meshBasicMaterial color="#cfe4ff" transparent opacity={0.35} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={dust} args={[null, null, DUST]} frustumCulled={false}>
        <icosahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color="#f1e6d0" transparent opacity={0.55} depthWrite={false} />
      </instancedMesh>
    </>
  );
}
