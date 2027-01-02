import { boot, useBoot } from '../game/boot';
import { lazy, memo, Suspense, useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useGame, setQualityTier } from '../store/gameStore';
import { parkedAt, rebuildCollision } from '../game/movement';
import { serverNow } from '../game/time';
import { landSled } from '../game/actions/laguna';
import Lighting from './Lighting';
import Grade from './Grade';
import { Backdrop, CloudShadows } from './Sky';
import BootProbe from './BootProbe';
import QualityGovernor from './QualityGovernor';
import { DPR_CAP } from '../game/quality';
import Weather from './Weather';
import LightPool from './LightPool';
import Halos from './Halos';
import Life from './Life';
import { OutlineSync } from './toon';
import Terrain from './Terrain';
import Valley from './Valley';
import Rim from './Rim';
import Nature from './Nature';
import Grass from './Grass';
import Details from './Details';
import Props from './Props';
import Buildings from './Buildings';
import Crops from './Crops';
import DecorLayer from './Decor';
import Animals from './Animals';
import Children from './Children';
import Memories from './Memories';
import Players from './Players';
import Events from './Events';
import Gifts from './Gifts';
import Explore from './Explore';
import Mushrooms from './Mushrooms';
import Expediente from './Expediente';
import { FRONT, TILES } from '../game/expedienteSite';
import { townOf } from '../game/townLayout';
import Discover from './Discover';
import Plaza from './Plaza';
import Austral from './Austral';
import Sierra from './Sierra';
import { TilledSoil, LockedZones } from './Land';
import { MooredBoat, FishingGear, BiteMark } from './Boat';
import { ParkedMounts, Waystones } from './Mount';
import Mesa from './Mesa';
import PlotHand from './PlotHand';
import LessonMarks from './LessonMarks';
import PinMarks from './PinMarks';
import Sites from './Sites';
import { activeSites, stepOut } from '../game/sites';
import { me } from '../game/runtime';
import ThumbBaker from './ThumbBaker';
import { useMesa } from '../store/mesaStore';
import { useFogon } from '../store/fogonStore';
import { serviceBlocks, serviceKey } from '../game/services';
import Fogones from './Fogones';
import Services from './Services';
import CameraRig from './CameraRig';
import PhotoCapture from './PhotoCapture';
import Interaction from './Interaction';
import FloatingFx from './FloatingFx';
import Ambient from './Ambient';
// El postproceso (bloom, tilt-shift…) es una librería grande: solo se descarga si los efectos están activos.
const Effects = lazy(() => import('./Effects'));

/** Mantiene la rejilla de colisión sincronizada con nodos agotados y edificios. */
function CollisionSync() {
  const world = useGame((s) => s.world);
  const nodes = useGame((s) => s.nodes);
  const buildings = useGame((s) => s.buildings);
  const sierra = useGame((s) => (s.couple?.sierra?.bridge ? 1 : 0) + (s.couple?.sierra?.lake ? 2 : 0)); // puente y calzada: abren casillas
  const tick = useGame((s) => Math.floor(s.now / 4000));
  const mesa = useGame((s) => (s.couple?.mesa ? `${s.couple.mesa.x},${s.couple.mesa.z}` : ''));
  const sites = useGame(activeSites), services = useGame(serviceKey), town = useGame(townOf);
  useEffect(() => {
    rebuildCollision(world, nodes, buildings, serverNow(), useGame.getState().couple, sites, town);
    // había alguien donde ha salido un rincón: a pie, a su entrada; en el bote, al agua libre más cercana
    const w = me.boat && !me.passenger && parkedAt({ x: me.x, z: me.z }, true), p = me.boat ? w && (w.x !== me.x || w.z !== me.z) && w : stepOut(sites, me.x, me.z), here = `${Math.floor(me.x)}_${Math.floor(me.z)}`, [hx, hz] = town.off('hall');
    if (p) Object.assign(me, p, { path: [], pending: null });
    else if (!me.boat && TILES.some(([x, z]) => here === `${x + hx}_${z + hz}`)) Object.assign(me, { x: FRONT.x + hx, z: FRONT.z + hz, path: [], pending: null }); // en la mesa del Ayuntamiento: delante
    else if (!me.boat && !me.passenger && (town.solid.has(here) || serviceBlocks(useGame.getState().couple, town).includes(here))) { const q = parkedAt({ x: me.x, z: me.z }); Object.assign(me, { x: q.x, z: q.z, path: [], pending: null }); } // un edificio del pueblo ha cambiado de sitio o acaba de abrirse un servicio justo ahí
  }, [world, nodes, buildings, tick, sierra, mesa, sites, services, town]);
  return null;
}

/**
 * Precalentamiento: sube a la GPU todas las geometrías y compila los shaders UNA vez (un dibujado sin descarte por
 * visibilidad) mientras la pantalla de carga sigue encima. Si no, cada objeto nuevo que entra en cámara al caminar
 * o hacer zoom provoca su subida y compilación en pleno juego: tirones.
 */
function Prewarm() {
  const { gl, scene, camera } = useThree();
  const n = useRef(0);
  useFrame(() => {
    n.current++;
    if ((n.current !== 60 && n.current !== 150) || useBoot.getState().entered) return; // solo mientras la pantalla de carga sigue encima
    const off = [];
    scene.traverse((o) => { if (o.frustumCulled && (o.isMesh || o.isPoints || o.isLine)) { o.frustumCulled = false; off.push(o); } });
    try { gl.compile(scene, camera); gl.render(scene, camera); } catch { /* sin precalentar: no pasa nada */ } finally { off.forEach((o) => { o.frustumCulled = true; }); boot.smoothRun = 0; if (n.current === 150) boot.prewarmed = true; } // el fotograma largo del precalentamiento no cuenta para medir la fluidez
  });
  return null;
}

// memo: App se vuelve a renderizar cada segundo (reloj); sin memo se reconciliaba toda la escena 3D cada vez.
export default memo(function GameCanvas() {
  const fx = useGame((s) => s.quality);
  const calm = useFogon((s) => !s.open), free = useMesa((s) => !s.open) && calm; // en la mesa: sin gente, mariposas, pétalos ni lluvia tapando el tablero
  const tier = useGame((s) => s.qualityTier);
  const paused = useGame((s) => !!s.miniPlaying); // con un minijuego abierto el mundo deja de dibujarse (todo el rendimiento para Godot)
  useEffect(() => { if (paused) landSled(true); }, [paused]); // sin fotogramas el trineo no avanza: se baja ya, y la pareja no se queda esperando
  return (
    <>
    <Canvas
      frameloop={paused ? 'never' : 'always'}
      shadows={{ type: THREE.PCFSoftShadowMap }}
      orthographic
      dpr={[1, DPR_CAP[tier] || 1.5]} /* tope por escalón: se reaplica en cada reconfiguración del lienzo (redimensionar, cambiar de monitor) */
      camera={{ zoom: 50, position: [40, 40, 40], near: 0.1, far: 1000 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={(state) => { try { state.gl.debug.onShaderError = () => { setQualityTier('normal'); /* solo en memoria: puede ser transitorio */ }; } catch { /* sin depuración de shaders */ } if (location.search.includes('debug')) { window.__cam = state.camera; window.__gl = state.gl; window.__r3f = state; } }}
    >
      <color attach="background" args={['#bfe3f2']} />
      <CollisionSync />
      <BootProbe />
      <QualityGovernor />
      <Prewarm />
      <Lighting />
      <LightPool />
      <Backdrop />
      <CloudShadows />
      <Suspense fallback={null}>
        <Terrain />
        <Nature />
        <Grass />
        <Details />
        <Props />
        <Buildings />
        <Mesa />
        <PlotHand />
        <LessonMarks />
        <PinMarks />
        <Fogones />
        <Services />
        <Sites />
        <TilledSoil />
        <LockedZones />
        <Crops />
        <DecorLayer />
        <Animals />
        <Children />
        <Memories />
        <Events />
        <Gifts />
        <Explore />
        <Valley />
        <Rim />
        <Mushrooms />
        <Discover />
        <Plaza />
        <Expediente />
        <Austral />
        <Sierra />
        <MooredBoat />
        <ParkedMounts />
        <Waystones />
        <group visible={free}><Players /></group>
        <FishingGear />
        <BiteMark />
        <Interaction />
        <FloatingFx />
        <group visible={free}><Life /></group>
      </Suspense>
      <Halos />
      <OutlineSync />
      <group visible={free}><Weather /><Ambient /></group>
      <ThumbBaker />
      <CameraRig />
      <PhotoCapture />
      {fx && <Suspense fallback={null}><Effects /></Suspense>}
    </Canvas>
    <Grade vignette={tier !== 'alta'} />
    </>
  );
});
