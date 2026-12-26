import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGame } from '../store/gameStore';
import { place, usePlaces } from './placeGeo';
import { LAMPMAT } from './nightmats';
import { applySnow } from './snow';
import { riverX } from '../game/worldGen';

// El valle que rodea el mapa y el río (tools/blender/valle.py). Solo dibujo: no se toca, no choca y no cambia ninguna casilla.
// La cámara gira ±30° alrededor de la vista base, así que el norte y el oeste quedan siempre al fondo y las montañas nunca tapan.
const VALLEY = ['esq', ...[0, 1, 2, 3, 4, 5].flatMap((i) => [`n${i}`, `o${i}`])];
const none = () => null;
export const riverMat = applySnow(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), { lo: 0.5, hi: 0.9, max: 0.8 });
export const foamMat = new THREE.MeshStandardMaterial({ color: '#f4fbfb', roughness: 0.8, emissive: '#cfeef2', emissiveIntensity: 0.3, transparent: true, opacity: 0.85 });
const uFall = { value: 0 };
export const fallMat = new THREE.MeshStandardMaterial({ color: '#8fd6dc', roughness: 0.35, emissive: '#7fd0dc', emissiveIntensity: 0.18, side: THREE.DoubleSide });
fallMat.onBeforeCompile = (s) => {
  s.uniforms.uFall = uFall;
  s.vertexShader = 'varying vec3 vFall;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vFall = (modelMatrix * vec4(position, 1.0)).xyz;');
  s.fragmentShader = `uniform float uFall; varying vec3 vFall;
float fh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
float fn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(fh(i), fh(i + vec2(1, 0)), f.x), mix(fh(i + vec2(0, 1)), fh(i + vec2(1, 1)), f.x), f.y); }
` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  float run = vFall.y - vFall.z * .8;
  float ff = fn(vec2(vFall.x * 5., run * .55 + uFall * 2.2)) * .6 + fn(vec2(vFall.x * 11., run * 1.1 + uFall * 3.)) * .4;
  diffuseColor.rgb = mix(vec3(.22, .62, .68), vec3(.96, 1., 1.), smoothstep(.3, .8, ff) * .8 + .1);`);
};

/** La misma agua en los tramos llanos: menos espuma. */
export const calmMat = fallMat.clone();
calmMat.onBeforeCompile = (s) => { fallMat.onBeforeCompile(s); s.fragmentShader = s.fragmentShader.replace('smoothstep(.3, .8, ff) * .8 + .1', 'smoothstep(.45, .95, ff) * .45 + .06'); };
calmMat.customProgramCacheKey = () => 'calma';

export default function Valley() {
  const valley = usePlaces('valle'), river = usePlaces('rio');
  useFrame((s) => { uFall.value = s.clock.elapsedTime % 1000; });
  return (
    <group>
      {valley && VALLEY.map((k) => <mesh key={k} geometry={place(k, 'valle')} material={riverMat} receiveShadow raycast={none} />)}
      {river && <>
        <mesh geometry={place('agua', 'rio')} material={fallMat} raycast={none} />
        <mesh geometry={place('espuma', 'rio')} material={foamMat} raycast={none} />
        <mesh geometry={place('puente', 'rio')} material={riverMat} castShadow receiveShadow raycast={none} />
        <mesh geometry={place('orilla', 'rio')} material={riverMat} castShadow receiveShadow raycast={none} />
        {LAMPS.map((p, i) => <mesh key={i} position={p} material={LAMPMAT} raycast={none}><boxGeometry args={[0.15, 0.2, 0.15]} /></mesh>)}
        <Dock />
      </>}
    </group>
  );
}
const LAMPS = [33.75, 38.25].flatMap((x) => [22.99, 25.01].map((z) => [x, 0.97, z]));

/** Muelle de adorno en la orilla este, en el primer hueco sin barro, edificios ni adornos (cambia de sitio si construís ahí). */
export function dockSpot(world, buildings, decor) {
  if (!world) return null;
  const things = [...Object.values(buildings || {}), ...Object.values(decor || {})];
  for (let z = 29.8; z < 42; z += 0.7) {
    const x = riverX(z), hit = (a, b, w = 1, d = 1) => a + w > x + 0.8 && a < x + 2.8 && b + d > z - 1.4 && b < z + 1.4;
    let free = true;
    for (let i = Math.floor(x); i <= x + 3 && free; i++) for (let j = Math.floor(z - 1.4); j <= z + 1.4; j++) if (world.byTile.has(`${i}_${j}`)) { free = false; break; }
    if (free && !things.some((b) => hit(b.x, b.z, b.w || 1, b.d || 1))) return [x, 0, z];
  }
  return null;
}
function Dock() {
  const world = useGame((s) => s.world), buildings = useGame((s) => s.buildings), decor = useGame((s) => s.decor);
  const at = useMemo(() => world && dockSpot(world, buildings, decor), [world, buildings, decor]);
  return at && <mesh geometry={place('muelle', 'rio')} material={riverMat} position={at} castShadow receiveShadow raycast={none} />;
}
