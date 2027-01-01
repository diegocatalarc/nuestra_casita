import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGame, partnerUid } from '../store/gameStore';
import { me, others, occupied, cam, currentAnim, getUp } from '../game/runtime';
import { keys } from '../game/input';
import { blockedPoint, boatBlockedPoint } from '../game/movement';
import { wake, updateFishing, leaveBoat, boatSpeedMult, leaveMount, updateDuo, updateClimb } from '../game/actions';
import { buildingAt } from '../game/logic';
import { landSled, updateBench, updateSled, updateSoak } from '../game/actions';
import { useFogon } from '../store/fogonStore';
import { getBackend } from '../services/backend';
import { defaultAvatar, BOAT, MOUNTS } from '../game/constants';
import { duoSlot, encodeDuo, parseDuo } from '../game/duo';
import { encodePlay } from '../game/play';
import { updatePlay } from '../game/actions';
import { serverNow } from '../game/time';
import { BENCH_Y } from '../game/monte';
import { SOAK_Y, groundY, slopeSpeed, trackAt, trackNear } from '../game/sierra';
import Avatar from './Avatar';
import { SledBody } from './SierraLake';
import EmoteBubble from './EmoteBubble';
import { BoatBody } from './Boat';
import { MountBody, SEAT_Y } from './Mount';
import { Html } from '@react-three/drei';
import { step, sfx } from '../game/audio';
import { t } from '../i18n';

const SPEED = 4.3;
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

function tryMove(nx, nz) {
  const bp = me.boat ? boatBlockedPoint : blockedPoint;
  const stuck = bp(me.x, me.z); // si ya estás atrapado, deja moverte para salir
  let moved = false;
  if (stuck || !bp(nx, me.z)) { if (nx !== me.x) moved = true; me.x = nx; }
  if (stuck || !bp(me.x, nz)) { if (nz !== me.z) moved = true; me.z = nz; }
  return moved;
}

/** Muestra la montura bajo quien la lleva y sube el asiento. kind/role: montura y papel (1 lleva, 2 detrás). */
function mountVisuals(refs, seat, kind, role) {
  for (const k of Object.keys(MOUNTS)) if (refs[k].current) refs[k].current.visible = role === 1 && kind === k;
  if (seat && kind) { seat.position.y = SEAT_Y[kind] || 0.5; seat.position.z = role === 1 ? -0.05 : 0; }
  else if (seat) seat.position.y = 0;
}

/** ¿Acaba de escribir en el chat? Mueve la boca unos segundos, según lo largo del mensaje. */
const lastSaid = new Map(); let saidRef = null;
function isTalking(uid) {
  const { chat } = useGame.getState();
  if (chat !== saidRef) { saidRef = chat; lastSaid.clear(); for (const m of Object.values(chat)) if (!lastSaid.has(m.from) || m.at > lastSaid.get(m.from).at) lastSaid.set(m.from, m); }
  const m = lastSaid.get(uid); if (!m) return false;
  const dt = serverNow() - m.at;
  return dt > -4000 && dt < Math.min(5000, 1200 + (m.text?.length || 0) * 60);
}

/** Globo de texto sobre la cabeza durante unos segundos tras escribir en el chat. */
function ChatBubble({ uid, y = 2.1 }) {
  const msg = useGame((s) => { let b = null; for (const m of Object.values(s.chat)) if (m.from === uid && (!b || m.at > b.at)) b = m; return b; });
  const now = useGame((s) => (msg ? s.now : 0)); // el reloj solo importa mientras hay un mensaje visible
  if (!msg || now - msg.at > 7000 || now - msg.at < -4000) return null;
  const txt = msg.text.length > 70 ? msg.text.slice(0, 68) + '…' : msg.text;
  const big = /^\p{Extended_Pictographic}{1,3}$/u.test(msg.text.replace(/\uFE0F/g, ''));
  return <Html position={[0, y, 0]} center style={{ pointerEvents: 'none' }} zIndexRange={[7, 0]}><div className={`speech ${big ? 'big' : ''}`}>{txt}</div></Html>;
}

/** Coloca a alguien en el trineo, en la poza o en el banco y devuelve true; si no, deja el cuerpo derecho. `s`: metros de pista; `solo`: va sin nadie detrás. */
function rideVisuals(g, tilt, sled, seat, anim, p, s, solo, own) {
  const on = !!anim?.startsWith('sled'), T = tilt.current;
  if (sled.current) sled.current.visible = on && own;
  if (!T) return false;
  if (on) {
    const q = trackAt(s);
    g.position.set(q.x, q.y, q.z); g.rotation.y = q.yaw; T.rotation.set(q.pitch, 0, q.roll);
    if (seat) { seat.position.y = 0.45; seat.position.z = anim === 'sledb' ? -0.62 : solo ? -0.15 : 0.2; }
    return true;
  }
  T.rotation.set(0, 0, 0);
  if (anim !== 'soak' && anim !== 'bench') return false;
  g.position.set(p.x, anim === 'soak' ? SOAK_Y : BENCH_Y, p.z); g.rotation.y = p.rot; if (seat) { seat.position.y = 0; seat.position.z = 0; }
  return true;
}
const sledPal = (a) => Object.values(others).some((o) => o.online && o.anim === a);

function LocalPlayer() {
  const g = useRef(), tilt = useRef(), sled = useRef();
  useEffect(() => () => { landSled(true); getUp(); }, []); // cambio de casita a mitad de la bajada: queda en la meta
  const boatRef = useRef(), seat = useRef();
  const mountRefs = { donkey: useRef(), horse: useRef() };
  const stepT = useRef(0);
  const user = useGame((s) => s.user);
  const avatar = useGame((s) => s.couple?.players?.[s.user.uid]?.avatar) || defaultAvatar(0);

  useFrame(({ size }, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const { yaw } = cam;
    if (g.current) g.current.visible = useFogon.getState().open !== 'school' || size.width > size.height; // en vertical, la cabeza tapaba los surcos de la escuela
    const fwd = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
    const rgt = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    // visuales del bote
    const driver = me.boat && !me.passenger;
    if (boatRef.current) boatRef.current.visible = driver;
    if (seat.current) seat.current.position.z = driver ? 0.4 : 0;
    mountVisuals(mountRefs, seat.current, me.mount, me.mount ? (me.mountPassenger ? 2 : 1) : 0);
    updateFishing();
    if (me.mount && me.mountPassenger) {
      // detrás de tu pareja: se va con su montura
      const o = others[me.mountPassenger];
      if (!o || !o.online || o.mount !== me.mount || o.mountRole !== 1) leaveMount(true);
      else {
        const k = Math.min(1, dt * 10);
        me.x += (o.x - Math.sin(o.rot) * 0.42 - me.x) * k; me.z += (o.z - Math.cos(o.rot) * 0.42 - me.z) * k;
        me.rot = o.rot; me.moving = false; me.mountMoving = o.anim === 'ride';
      }
      if (fwd || rgt) leaveMount();
      if (g.current) { g.current.position.set(me.x, groundY(me.x, me.z), me.z); g.current.rotation.y = me.rot; }
      return;
    }
    if (me.boat && me.passenger) {
      // pasajera/o: se mueve con el bote de su pareja
      const o = others[me.passenger];
      if (!o || !o.online || o.boat !== 1) { leaveBoat(true); if (me.boat) { me.boat = false; me.passenger = null; useGame.setState({ boating: 0 }); } }
      else {
        const k = Math.min(1, dt * 10);
        me.x += (o.x - Math.sin(o.rot) * 0.5 - me.x) * k; me.z += (o.z - Math.cos(o.rot) * 0.5 - me.z) * k;
        me.rot = o.rot; me.moving = false;
      }
      if (g.current) { g.current.position.set(me.x, groundY(me.x, me.z), me.z); g.current.rotation.y = me.rot; }
      return;
    }
    if (me.sleeping) {
      // dormido: no hay movimiento; cualquier tecla de movimiento despierta
      me.moving = false;
      if (fwd || rgt || keys.Space || keys.Enter) wake();
      if (g.current) { g.current.position.set(me.x, groundY(me.x, me.z), me.z); g.current.rotation.y = me.rot; }
      return;
    }
    if (updateSled(rawDt, !!(fwd || rgt)) || updateSoak(!!(fwd || rgt))) {
      if (g.current) { const m = me.sled, r = m?.role; if (!rideVisuals(g.current, tilt, sled, seat.current, currentAnim(), me, m?.s || 0, !sledPal('sledb'), r === 'a' || !(sledPal('sled') || sledPal('sledw')))) g.current.position.set(me.x, groundY(me.x, me.z), me.z); }
      return;
    }
    if (updateBench(!!(fwd || rgt))) {
      const bd = buildingAt(useGame.getState().buildings, me.x, me.z);
      me.insideId = bd && bd.type !== 'terrace' && bd.type !== 'garden' ? bd.id : null;
      occupied.clear();
      if (me.insideId) occupied.add(me.insideId);
      for (const o of Object.values(others)) if (o.online && o.inside) occupied.add(o.inside);
      if (g.current) rideVisuals(g.current, tilt, sled, seat.current, currentAnim(), me, 0);
      return;
    }
    if (g.current) rideVisuals(g.current, tilt, sled, null, '', me, 0);
    if (updateClimb(dt, !!(fwd || rgt || me.path.length))) { // escala de cuerda
      stepT.current += dt; if (stepT.current > 0.3) { stepT.current = 0; step(); }
      if (g.current) { g.current.position.set(me.x, groundY(me.x, me.z), me.z); g.current.rotation.y = me.rot; }
      return;
    }
    // animación de pareja: puede llevar ella la posición (acompañar de la mano, abrazo, baile…)
    if (updateDuo(dt, !!(fwd || rgt))) {
      const bd = buildingAt(useGame.getState().buildings, me.x, me.z);
      me.insideId = bd && bd.type !== 'terrace' && bd.type !== 'garden' ? bd.id : null;
      occupied.clear();
      if (me.insideId) occupied.add(me.insideId);
      for (const o of Object.values(others)) if (o.online && o.inside) occupied.add(o.inside);
      if (me.moving) { stepT.current += dt; if (stepT.current > 0.3) { stepT.current = 0; step(); } }
      if (g.current) { g.current.position.set(me.x, groundY(me.x, me.z), me.z); g.current.rotation.y = me.rot; }
      return;
    }
    // El movimiento se calcula con el tiempo real (hasta 250 ms) en pasos de ≤ 50 ms: con pocos fotogramas
    // por segundo (iPad, móviles) el personaje no se ralentiza, y las colisiones siguen funcionando.
    const total = Math.min(rawDt, 0.5), nSteps = Math.max(1, Math.ceil(total / 0.05)), h = total / nSteps;
    me.moving = false;
    for (let i = 0; i < nSteps; i++) {
      let dx = 0, dz = 0;
      if (fwd || rgt) {
        dx = -Math.sin(yaw) * fwd + Math.cos(yaw) * rgt;
        dz = -Math.cos(yaw) * fwd - Math.sin(yaw) * rgt;
        me.path = []; me.pending = null;
      } else if (me.path.length) {
        const t = me.path[0];
        const vx = t.x - me.x, vz = t.z - me.z, d = Math.hypot(vx, vz);
        if (d < 0.12) me.path.shift();
        else { dx = vx / d; dz = vz / d; }
      }
      const len = Math.hypot(dx, dz);
      if (len <= 0.01) break;
      me.moving = true;
      dx /= len; dz /= len;
      const sp = me.boat ? BOAT.speed * boatSpeedMult(useGame.getState().couple) : me.mount ? SPEED * (MOUNTS[me.mount]?.speed || 1) : me.tired ? SPEED * 0.6 : SPEED, up = sp * slopeSpeed(me.x, me.z, dx, dz);
      const moved = tryMove(me.x + dx * up * h, me.z + dz * up * h);
      if (!moved) { me.path = []; me.pending = null; me.moving = false; break; }
      me.rot += angDiff(me.rot, Math.atan2(dx, dz)) * Math.min(1, h * 14);
    }
    // llegada → ejecutar acción pendiente
    if (!me.path.length && me.pending && !(fwd || rgt)) {
      const p = me.pending; me.pending = null;
      if (Math.hypot(p.tx - me.x, p.tz - me.z) <= p.reach + 0.4) { me.rot = Math.atan2(p.tx - me.x, p.tz - me.z); p.fn(); }
    }
    if (me.moving) { stepT.current += dt; if (stepT.current > 0.3) { stepT.current = 0; step(); } } else stepT.current = 0.2;
    const b = me.boat || me.mount ? null : buildingAt(useGame.getState().buildings, me.x, me.z);
    me.insideId = b && b.type !== 'terrace' && b.type !== 'garden' ? b.id : null;

    // quién está dentro de qué edificio (para techos)
    occupied.clear();
    if (me.insideId) occupied.add(me.insideId);
    for (const o of Object.values(others)) if (o.online && o.inside) occupied.add(o.inside);

    if (g.current) { g.current.position.set(me.x, groundY(me.x, me.z), me.z); g.current.rotation.y = me.rot; }
  });

  return (
    <group ref={g}>
      <group ref={boatRef} visible={false}><BoatBody getRow={() => me.moving} /></group>
      {Object.keys(MOUNTS).map((k) => <group key={k} ref={mountRefs[k]} visible={false}><MountBody kind={k} getRun={() => me.moving} /></group>)}
      <group ref={tilt}>
        <group ref={sled} visible={false}><SledBody /></group>
        <group ref={seat}><Avatar id={user.uid} avatar={avatar} getAnim={currentAnim} getTalk={() => isTalking(user.uid)} name={user?.name} /></group>
      </group>
      <ChatBubble uid={user.uid} />
      <EmoteBubble getAnim={currentAnim} />
    </group>
  );
}

function RemotePlayer({ uid }) {
  const g = useRef(), boatRef = useRef(), seat = useRef(), tilt = useRef(), sled = useRef();
  const mountRefs = { donkey: useRef(), horse: useRef() };
  const avatar = useGame((s) => s.couple?.players?.[uid]?.avatar) || defaultAvatar(3);
  const name = useGame((s) => s.couple?.players?.[uid]?.name) || t("La otra persona");
  useFrame((_, dt) => {
    const p = others[uid];
    if (!p || !g.current) return;
    const d = me.duo;
    if (d?.state === 'on' && d.role === 'a' && p.online && parseDuo(p.duo)?.id === d.id) {
      // va contigo: se coloca respecto a tu posición real, sin esperar a la red (si no, iría siempre un paso atrás)
      const s = duoSlot(d.kind, me), q = d.snap >= 1 ? 1 : Math.min(1, dt * 12);
      p.x += (s.x - p.x) * q; p.z += (s.z - p.z) * q; p.rot += angDiff(p.rot, s.rot) * q;
      g.current.visible = true; g.current.position.set(p.x, groundY(p.x, p.z), p.z); g.current.rotation.y = p.rot;
      return;
    }
    const k = Math.min(1, dt * 12);
    p.x += (p.tx - p.x) * k; p.z += (p.tz - p.z) * k;
    p.rot += angDiff(p.rot, p.trot) * k;
    g.current.visible = !!p.online;
    g.current.position.set(p.x, groundY(p.x, p.z), p.z);
    g.current.rotation.y = p.rot;
    if (boatRef.current) boatRef.current.visible = p.boat === 1;
    if (seat.current) seat.current.position.z = p.boat === 1 ? 0.4 : 0;
    mountVisuals(mountRefs, seat.current, p.mount, p.mountRole || 0);
    // en el trineo solo llega x, z: la altura y la inclinación salen de la pista. Si vais juntos, va con el tuyo, sin esperar a la red
    const m = me.sled, mate = m && (m.role === 'a' ? p.anim === 'sledb' : p.anim === 'sled' || p.anim === 'sledw');
    rideVisuals(g.current, tilt, sled, seat.current, p.anim, p, p.anim?.startsWith('sled') ? (mate ? m.s : trackNear(p.x, p.z)) : 0, !(mate && m.role === 'b'), p.anim !== 'sledb' || !mate);
  });
  return (
    <group ref={g}>
      <group ref={boatRef} visible={false}><BoatBody getRow={() => others[uid]?.anim === 'row'} /></group>
      {Object.keys(MOUNTS).map((k) => <group key={k} ref={mountRefs[k]} visible={false}><MountBody kind={k} getRun={() => others[uid]?.anim === 'ride'} /></group>)}
      <group ref={tilt}>
        <group ref={sled} visible={false}><SledBody /></group>
        <group ref={seat}><Avatar id={uid} avatar={avatar} getAnim={() => others[uid]?.anim || 'idle'} getTalk={() => isTalking(uid)} name={name} showName /></group>
      </group>
      <ChatBubble uid={uid} y={2.4} />
      <EmoteBubble getAnim={() => others[uid]?.anim} />
    </group>
  );
}

/** Emite y recibe presencia (RTDB / BroadcastChannel). Los remotos se interpolan fuera de React. */
function PresenceSync() {
  const pUid = useGame(partnerUid);
  const user = useGame((s) => s.user);
  const coupleId = useGame((s) => s.coupleId);

  useEffect(() => {
    const be = getBackend();
    be.presence.connect(coupleId, user.uid);
    const unsub = be.presence.subscribe((uid, d) => {
      if (!d) return;
      let p = others[uid];
      if (!p) { p = others[uid] = { x: d.x ?? 0, z: d.z ?? 0, rot: d.rot || 0 }; }
      if (p.anim !== d.anim && ['water', 'harvest', 'dig', 'build', 'love', 'wave'].includes(d.anim)) sfx(d.anim, 0.35);
      p.tx = d.x ?? p.x; p.tz = d.z ?? p.z; p.trot = d.rot || 0;
      p.anim = d.anim || 'idle'; p.inside = d.inside || null; p.flag = d.online !== false; p.t = d.t || 0; p.lastSeen = d.lastSeen || d.t || 0;
      p.boat = d.boat || 0; p.mount = d.mount || null; p.mountRole = d.mountRole || 0; p.duo = d.duo || null; p.play = d.play || null; p.fx = d.fx ?? null; p.fz = d.fz ?? null;
      if ((p.cam || 0) !== (d.cam || 0)) { p.cam = d.cam || 0; useGame.setState({ partnerCam: p.cam }); }
      p.online = p.flag && serverNow() - p.t < 20000;
      updatePlay();
    });
    let last = null, lastAt = 0;
    const id = setInterval(() => {
      const now = performance.now();
      updatePlay();
      const data = { x: +me.x.toFixed(2), z: +me.z.toFixed(2), rot: +me.rot.toFixed(2), anim: currentAnim(), inside: me.insideId || null, name: user.name, boat: me.boat ? (me.passenger ? 2 : 1) : null, mount: me.mount || null, mountRole: me.mount ? (me.mountPassenger ? 2 : 1) : 0, duo: encodeDuo(me.duo), play: encodePlay(me.play), cam: me.cam || null, fx: me.fish ? +me.fish.x.toFixed(2) : null, fz: me.fish ? +me.fish.z.toFixed(2) : null };
      const changed = !last || Math.abs(last.x - data.x) > 0.02 || Math.abs(last.z - data.z) > 0.02 || Math.abs(last.rot - data.rot) > 0.05 || last.anim !== data.anim || last.inside !== data.inside || last.boat !== data.boat || last.mount !== data.mount || last.mountRole !== data.mountRole || last.fx !== data.fx || last.duo !== data.duo || last.play !== data.play || last.cam !== data.cam;
      if (changed || now - lastAt > 4000) { be.presence.publish(data); last = data; lastAt = now; }
    }, 100);
    return () => { clearInterval(id); unsub && unsub(); be.presence.disconnect(); for (const k in others) delete others[k]; };
  }, [coupleId, user.uid, user.name]);

  return pUid ? <RemotePlayer uid={pUid} /> : null;
}

export default function Players() {
  return (<><LocalPlayer /><PresenceSync /></>);
}
