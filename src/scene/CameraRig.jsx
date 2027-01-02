import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { me, others, cam, currentAnim } from '../game/runtime';
import { keys } from '../game/input';
import { clamp } from '../game/rng';
import { introMix, coverPose } from '../game/intro';
import { camTarget, gesture, MAX_OFF, PAN_MAX, clampZoom } from '../game/cameraControl';
import { groundY, trackAt } from '../game/sierra';
import { frameRect } from '../game/photo';
import { useGame } from '../store/gameStore';
import { mesaRun, useMesa } from '../store/mesaStore';
import { fogonRun, useFogon } from '../store/fogonStore';
import { closeFogon, closeMesa } from '../game/actions';
import { DIST as FOGON_DIST, PITCH as FOGON_PITCH, focusOf as fogonFocus } from '../game/fogones';
import { mesaCenter } from '../game/mesaSite';
import { DIST as MESA_DIST, PITCH as MESA_PITCH, focusOf } from '../game/mesaView';

const BASE_YAW = Math.PI / 4;
const PITCH = 0.66;
const DIST = 70;
const focus = new THREE.Vector3(me.x, 0, me.z);
/** Punto del suelo al que mira la cámara (lo usa la luz para centrar el mapa de sombras en lo que se ve). */
export const camFocus = new THREE.Vector3(me.x, 0, me.z);
// Sensación de cámara: se adelanta un poco hacia donde camina el personaje y se acerca levemente en las acciones
const ACT_ZOOM = new Set(['harvest', 'water', 'dig', 'build', 'love', 'emo_hug', 'emo_heart', 'reel', 'eat']);
const photo = { x: 0, y: 0, z: 0, d: 0 }; // cámara de fotos: sube el encuadre a la altura de la cara y, si la pareja está cerca, centra a los dos
const still = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const lead = { x: 0, z: 0, px: me.x, pz: me.z, punch: 1 };

const standY = () => (me.sled ? trackAt(me.sled.s).y : groundY(me.x, me.z));

export default function CameraRig() {
  const { gl } = useThree();
  const target = useRef(camTarget);
  if (typeof window !== 'undefined' && location.search.includes('debug')) window.__camTarget = target.current;

  useEffect(() => {
    const el = gl.domElement;
    const onWheel = (e) => {
      e.preventDefault();
      target.current.zoom = clampZoom(target.current.zoom * Math.exp(-e.deltaY * 0.0012));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    // Táctil (eventos touch: `e.touches` siempre refleja los dedos reales, así no quedan dedos «fantasma»).
    // Un dedo arrastrando = mover la cámara por el mapa; dos dedos = pellizco (zoom), giro y arrastre.
    const T = { two: false, panning: false, sx: 0, sy: 0, lx: 0, ly: 0, d0: 1, a0: 0, z0: 46, o0: 0, cx: 0, cy: 0 };
    const info = (ts) => { const a = ts[0], b = ts[1]; return { d: Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY) || 1, ang: Math.atan2(b.clientY - a.clientY, b.clientX - a.clientX), x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 }; };
    const hold = (ms) => { gesture.until = performance.now() + ms; };
    const pan = (dx, dy) => {
      const k = 1 / Math.max(1, camTarget.zoom), y = cam.yaw;
      // la pantalla «arrastra» el mapa: el desplazamiento de la cámara va en sentido contrario
      camTarget.px += -dx * k * Math.cos(y) + dy * k / Math.sin(PITCH) * -Math.sin(y);
      camTarget.pz += dx * k * Math.sin(y) + dy * k / Math.sin(PITCH) * -Math.cos(y);
      const r = Math.hypot(camTarget.px, camTarget.pz);
      if (r > PAN_MAX) { camTarget.px *= PAN_MAX / r; camTarget.pz *= PAN_MAX / r; }
    };
    const canPan1 = () => { const g = useGame.getState(); return (g.tool === 'interact' || g.tool === 'plant' || g.tool === 'fish') && !g.dragId && !g.moveMode; };
    const ts = (e) => {
      if (e.touches.length >= 2) { const i = info(e.touches); T.two = true; T.panning = false; T.d0 = i.d; T.a0 = i.ang; T.z0 = camTarget.zoom; T.o0 = camTarget.off; T.cx = i.x; T.cy = i.y; hold(400); }
      else if (e.touches.length === 1) { const t0 = e.touches[0]; T.sx = T.lx = t0.clientX; T.sy = T.ly = t0.clientY; if (!T.two) T.panning = false; }
    };
    const tm = (e) => {
      if (e.touches.length >= 2) {
        const i = info(e.touches);
        let da = i.ang - T.a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
        camTarget.zoom = clampZoom(T.z0 * (i.d / T.d0));
        camTarget.off = clamp(T.o0 + da, -MAX_OFF, MAX_OFF);
        pan(i.x - T.cx, i.y - T.cy); T.cx = i.x; T.cy = i.y; hold(400);
      } else if (e.touches.length === 1 && !T.two) {
        const t0 = e.touches[0];
        if (!T.panning && canPan1() && Math.hypot(t0.clientX - T.sx, t0.clientY - T.sy) > 12) { T.panning = true; T.lx = t0.clientX; T.ly = t0.clientY; }
        if (T.panning) { pan(t0.clientX - T.lx, t0.clientY - T.ly); T.lx = t0.clientX; T.ly = t0.clientY; hold(400); }
      }
    };
    const te = (e) => {
      if (e.touches.length === 0) { if (T.two || T.panning) hold(350); T.two = false; T.panning = false; }
      else if (e.touches.length === 1) { const t0 = e.touches[0]; T.lx = t0.clientX; T.ly = t0.clientY; T.sx = t0.clientX; T.sy = t0.clientY; hold(350); }
    };
    el.addEventListener('touchstart', ts, { passive: true }); el.addEventListener('touchmove', tm, { passive: true });
    el.addEventListener('touchend', te, { passive: true }); el.addEventListener('touchcancel', te, { passive: true });
    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('touchstart', ts); el.removeEventListener('touchmove', tm);
      el.removeEventListener('touchend', te); el.removeEventListener('touchcancel', te);
    };
  }, [gl]);

  useFrame((state, dt) => {
    const t = target.current;
    if (keys.KeyQ) t.off = clamp(t.off + dt * 1.0, -MAX_OFF, MAX_OFF);
    if (keys.KeyE) t.off = clamp(t.off - dt * 1.0, -MAX_OFF, MAX_OFF);
    const k = Math.min(1, dt * 5);
    cam.yaw += (BASE_YAW + t.off - cam.yaw) * k;
    cam.zoom += (t.zoom - cam.zoom) * k;
    if (me.moving && (camTarget.px || camTarget.pz)) { const d = Math.min(1, dt * 1.2); camTarget.px -= camTarget.px * d; camTarget.pz -= camTarget.pz * d; } // al caminar, la cámara vuelve al personaje
    if (dt > 0) {
      // velocidad suavizada → adelanto de hasta ~1,2 casillas; se pierde al parar (o tras un salto de posición)
      let vx = (me.x - lead.px) / dt, vz = (me.z - lead.pz) / dt;
      if (!me.moving || vx * vx + vz * vz > 400) { vx = 0; vz = 0; }
      const kl = Math.min(1, dt * 2.5);
      lead.x += (clamp(vx * 0.3, -1.2, 1.2) - lead.x) * kl; lead.z += (clamp(vz * 0.3, -1.2, 1.2) - lead.z) * kl;
    }
    lead.px = me.x; lead.pz = me.z;
    lead.punch += ((ACT_ZOOM.has(currentAnim()) ? 1.07 : 1) - lead.punch) * Math.min(1, dt * 3);
    let ox = 0, oz = 0;
    if (t.photo) for (const o of Object.values(others)) if (o.online && Math.hypot(o.x - me.x, o.z - me.z) < 4) { ox = (o.x - me.x) / 2; oz = (o.z - me.z) / 2; }
    const kp = Math.min(1, dt * 4);
    photo.x += (ox - photo.x) * kp; photo.z += (oz - photo.z) * kp; photo.y += ((t.photo ? 0.65 : 0) - photo.y) * kp;
    if (Math.hypot(me.x - focus.x, me.z - focus.z) > 60) { focus.x = me.x; focus.z = me.z; focus.y = standY(); } // viaje largo (transbordador, poste): sin barrer el mapa entero
    focus.x += (me.x + lead.x + camTarget.px - focus.x) * Math.min(1, dt * 4);
    focus.z += (me.z + lead.z + camTarget.pz - focus.z) * Math.min(1, dt * 4);
    focus.y += (standY() - focus.y) * Math.min(1, dt * 4); // la Sierra tiene alturas
    const c = state.camera;
    // el marco de la foto está más arriba que el centro de la pantalla: se baja la vista para que los personajes queden en medio
    const fr = t.photo ? frameRect(state.size.width, state.size.height) : null;
    const drop = ((fr ? state.size.height / 2 - (fr.y + fr.h / 2) : 0) / cam.zoom - photo.d) * kp; photo.d += drop;
    const px = photo.x + Math.sin(cam.yaw) * Math.sin(PITCH) * photo.d, py = focus.y + photo.y - Math.cos(PITCH) * photo.d, pz = photo.z + Math.cos(cam.yaw) * Math.sin(PITCH) * photo.d;
    c.position.set(
      focus.x + px + Math.sin(cam.yaw) * Math.cos(PITCH) * DIST,
      py + Math.sin(PITCH) * DIST,
      focus.z + pz + Math.cos(cam.yaw) * Math.cos(PITCH) * DIST,
    );
    c.zoom = cam.zoom * lead.punch;
    camFocus.set(focus.x, focus.y, focus.z);
    const kc = introMix();
    if (kc > 0) { // portada: se mezcla su encuadre con el del juego
      const q = coverPose(state.size.width, state.size.height), m = (a, b) => a + (b - a) * kc;
      const x = m(focus.x + px, q.x), y = m(py, q.y), z = m(focus.z + pz, q.z), yaw = m(cam.yaw, q.yaw), pitch = m(PITCH, q.pitch);
      c.position.set(x + Math.sin(yaw) * Math.cos(pitch) * DIST, y + Math.sin(pitch) * DIST, z + Math.cos(yaw) * Math.cos(pitch) * DIST);
      c.zoom = m(c.zoom, q.zoom); c.lookAt(x, y, z); camFocus.set(x, 0, z);
    } else c.lookAt(focus.x + px, py, focus.z + pz);
    const M = useMesa.getState(), site = useGame.getState().couple?.mesa;
    if (M.open && me.moving) closeMesa(); // echar a andar es irse de la mesa
    const goal = M.open && M.frame && site ? 1 : 0;
    if (mesaRun.k !== goal) mesaRun.k = still() ? goal : goal ? Math.min(1, mesaRun.k + dt / 0.6) : Math.max(0, mesaRun.k - dt / 0.6);
    if (mesaRun.k > 0 && M.frame && site) { // la cámara baja a la mesa: se mezcla su encuadre con el del juego
      const e = mesaRun.k * mesaRun.k * (3 - 2 * mesaRun.k), m = (a, b) => a + (b - a) * e, at = mesaCenter(site), [qx, qy, qz] = focusOf(M.frame);
      const x = m(focus.x + px, at.x + qx), y = m(py, groundY(at.x, at.z) + qy), z = m(focus.z + pz, at.z + qz), yaw = m(cam.yaw, 0), pitch = m(PITCH, MESA_PITCH), dist = m(DIST, MESA_DIST);
      c.position.set(x + Math.sin(yaw) * Math.cos(pitch) * dist, y + Math.sin(pitch) * dist, z + Math.cos(yaw) * Math.cos(pitch) * dist);
      c.zoom = Math.exp(m(Math.log(c.zoom), Math.log(M.frame.u))); c.lookAt(x, y, z); camFocus.set(x, 0, z);
    }
    // la olla y la fragua, igual que la mesa; con su giro y su escala, y en pantallas estrechas pasa del fuelle al yunque
    const G = useFogon.getState();
    if (G.open && me.moving) closeFogon();
    const on = G.open && G.frame && G.at ? 1 : 0, R = fogonRun;
    if (on) { const f = fogonFocus(G.frame), kf = R.k > 0 && R.at === G.at && !still() ? Math.min(1, dt * 6) : 1; R.f = R.f && R.at === G.at ? R.f.map((v, i) => v + (f[i] - v) * kf) : f; R.at = G.at; R.u = G.frame.u; }
    if (R.k !== on) R.k = still() ? on : on ? Math.min(1, R.k + dt / 0.6) : Math.max(0, R.k - dt / 0.6);
    if (R.k > 0 && R.f && R.at) {
      const e = R.k * R.k * (3 - 2 * R.k), m = (a, b) => a + (b - a) * e, A = R.at, [fx, fy, fz] = R.f, cs = Math.cos(A.yaw), sn = Math.sin(A.yaw);
      const turn = Math.atan2(Math.sin(A.yaw - cam.yaw), Math.cos(A.yaw - cam.yaw));
      const x = m(focus.x + px, A.x + (fx * cs + fz * sn) * A.s), y = m(py, A.y + fy * A.s), z = m(focus.z + pz, A.z + (fz * cs - fx * sn) * A.s), yaw = cam.yaw + turn * e, pitch = m(PITCH, FOGON_PITCH), dist = m(DIST, (A.dist || FOGON_DIST) * A.s);
      c.position.set(x + Math.sin(yaw) * Math.cos(pitch) * dist, y + Math.sin(pitch) * dist, z + Math.cos(yaw) * Math.cos(pitch) * dist);
      c.zoom = Math.exp(m(Math.log(c.zoom), Math.log(R.u / A.s))); c.lookAt(x, y, z); camFocus.set(x, A.float ? A.y : 0, z);
    }
    c.updateProjectionMatrix();
  });
  return null;
}
