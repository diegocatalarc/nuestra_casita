import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGame } from '../store/gameStore';
import { MAP } from '../game/constants';
import { L } from '../game/lighting';
import { needsRim } from '../game/rim';
import { camFocus } from './CameraRig';
import { MIST_U } from './Land';
import { place, usePlaces } from './placeGeo';
import { applySnow } from './snow';

// El paisaje de fuera del mapa por el sur y el este (tools/blender/borde.py): cantil, ladera, río y colinas. Solo dibujo, y siempre por
// debajo del suelo (y < 0): la cámara mira desde ahí, así que nada puede tapar la partida. El norte y el oeste son de Valley.jsx.
export const NEAR = [0, 1, 2, 3, 4, 5].flatMap((i) => [`s${i}`, `e${i}`]).concat('se'); // junto al mapa
export const FAR = ['ne', 'so', 'l0', 'l1', 'l2', 'l3', 'l4']; // esquinas y lejanías: se disuelven en el cielo
const none = () => null, FADE = 0.9; // segundos que tarda en aparecer al llegar
const U = { uHaze: { value: new THREE.Color() }, uT: { value: 0 }, uIn: { value: 0 }, uMist: MIST_U };

/** Tierra con nieve en invierno. Los colores se aclaran al alejarse y, junto a lo no comprado, la neblina del mapa sigue por fuera y se deshace en jirones. */
const land = (opts) => {
  const m = applySnow(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, ...opts }), { lo: 0.5, hi: 0.9, max: 0.8, minY: -40 }), prev = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    prev(s, r); Object.assign(s.uniforms, U);
    // El contorno de las calidades media y alta sale de la profundidad y dibujaba los árboles sobre la neblina: ahí la profundidad se aplana
    // hacia y = -0.3 siguiendo la mirada (el orden entre piezas se conserva y nada se mueve en pantalla; la cámara es ortográfica).
    s.vertexShader = 'uniform sampler2D uMist;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
  if (abs(vSnowW.y + 9.4) > .02) { // el río no: asomaría por encima de su orilla
    float down = -0.3 - vSnowW.y; if (max(-vSnowW.x, -vSnowW.z) > 0.0) down = max(0.0, down); // en las esquinas la sierra sube: esa no se toca
    float k = texture2D(uMist, vec2(vSnowW.x, ${MAP}.0 - vSnowW.z) / ${MAP}.0).a * (1.0 - smoothstep(9.0, 16.0, length(max(vSnowW.xz - ${MAP}.0, 0.0))));
    gl_Position.z += projectionMatrix[2][2] * down / viewMatrix[1][2] * min(1.0, k * 1.07);
  }`);
    s.fragmentShader = 'uniform vec3 uHaze; uniform float uT, uIn; uniform sampler2D uMist;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  if (uIn < 1.0 && sHash(gl_FragCoord.xy) > uIn) discard;
  float rd = length(max(vSnowW.xz - ${MAP}.0, 0.0)), rk = max(-vSnowW.z, -vSnowW.x); // fuera del mapa; más allá de las esquinas
  if (vSnowW.y < -9.38 && vSnowW.y > -9.42) { // brillos del río
    float w = sNoise(vec2(vSnowW.x * .5 + uT * .25, vSnowW.z * .5 - uT * .18)) + .5 * sNoise(vSnowW.xz * 1.7 - uT * .3);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86, .97, .98), smoothstep(1.16, 1.22, w) * .45);
  }`)
      .replace('#include <opaque_fragment>', `outgoingLight = mix(outgoingLight, uHaze, smoothstep(20.0, 80.0, rd) * .7);
  diffuseColor.a *= 1.0 - max(smoothstep(40.0, 86.0, rd), smoothstep(20.0, 30.0, rk) * smoothstep(4.0, 16.0, rd));
  #include <opaque_fragment>`)
      // mismo color, sin luces ni tono, que la neblina de Land.jsx: empalma sin raya
      .replace('#include <colorspace_fragment>', `#include <colorspace_fragment>
  float fog = texture2D(uMist, vec2(vSnowW.x, ${MAP}.0 - vSnowW.z) / ${MAP}.0).a;
  if (fog > 0.0) {
    float jir = sNoise(vSnowW.xz * .16 + uT * .02) * .65 + sNoise(vSnowW.xz * .42 - uT * .03) * .35;
    gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(.9216, .8796, .807, 1.0)).rgb, fog * (1.0 - smoothstep(2.0, 19.0, rd + (jir - .5) * 12.0 * smoothstep(0.0, 6.0, rd))));
  }`);
  };
  m.customProgramCacheKey = () => 'borde'; return m;
};

export default function Rim() {
  const [want, setWant] = useState(false), ok = usePlaces(want ? 'borde' : null) && want, group = useRef();
  const [near, far] = useMemo(() => [land({}), land({ transparent: true })], []);
  useFrame((s, dt) => {
    const g = group.current, on = useGame.getState().region === 'valley' && needsRim(camFocus.x, camFocus.z, s.size.width, s.size.height, s.camera.zoom);
    if (on && !want) setWant(true);
    if (!g) return;
    g.visible = on; if (!on) return;
    U.uHaze.value.copy(L.horizon); U.uT.value = s.clock.elapsedTime % 1000; U.uIn.value = Math.min(1, U.uIn.value + Math.min(dt, 0.1) / FADE);
  });
  return ok && <group ref={group} visible={false}>
    {NEAR.map((k) => <mesh key={k} geometry={place(k, 'borde')} material={near} receiveShadow raycast={none} />)}
    {FAR.map((k) => <mesh key={k} geometry={place(k, 'borde')} material={far} renderOrder={k[0] === 'l' ? -1 : 0} raycast={none} />)}
  </group>;
}
