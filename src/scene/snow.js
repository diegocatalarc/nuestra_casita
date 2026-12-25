import * as THREE from 'three';

/**
 * Nieve posada: en invierno, las caras que miran hacia arriba se cubren de blanco (tejados, pinos, copas, rocas, casas del
 * pueblo). Es un parche del material, sin geometría ni llamadas de dibujo nuevas, y vale para todas las calidades.
 * El uniforme es compartido y lo actualiza Nature.jsx una vez por fotograma. Borde irregular gracias a un ruido en coordenadas de mundo.
 *  · lo/hi: de qué inclinación en adelante cuaja (componente vertical de la normal, 0 pared … 1 horizontal).
 *  · max: cobertura máxima (menos de 1 deja asomar el color de debajo).
 *  · minY: altura de mundo a partir de la cual cuaja (los objetos del interior de la casa comparten material con los de fuera).
 */
export const SNOW_U = { uSnow: { value: 0 } };
/** Ajuste de los tejados de tejas: capa fina que deja ver el dibujo y el tono de cada teja. */
export const ROOF_SNOW = { lo: 0.45, hi: 0.8, max: 0.84 };
export const SNOW_COL = new THREE.Color('#f2f7ff');

export function applySnow(mat, { lo = 0.45, hi = 0.75, minY = -1, max = 1 } = {}) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.uniforms.uSnow = SNOW_U.uSnow; sh.uniforms.uSnowCol = { value: SNOW_COL };
    sh.vertexShader = 'varying vec3 vSnowW;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  {
    vec4 sp = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
    sp = instanceMatrix * sp;
    #endif
    vSnowW = (modelMatrix * sp).xyz;
  }`);
    sh.fragmentShader = `varying vec3 vSnowW;
uniform float uSnow;
uniform vec3 uSnowCol;
float sHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float sNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(sHash(i), sHash(i + vec2(1.0, 0.0)), f.x), mix(sHash(i + vec2(0.0, 1.0)), sHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
` + sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  if (uSnow > 0.001) {
    float up = inverseTransformDirection(normal, viewMatrix).y + (sNoise(vSnowW.xz * 2.6 + vSnowW.y * 1.7) - 0.5) * 0.3;
    float cover = smoothstep(${lo.toFixed(3)}, ${hi.toFixed(3)}, up) * smoothstep(${minY.toFixed(2)}, ${(minY + 0.4).toFixed(2)}, vSnowW.y) * uSnow * ${max.toFixed(2)};
    vec3 snowC = uSnowCol;
    #ifdef USE_COLOR
    if (${max.toFixed(2)} < 0.99) snowC *= clamp(0.55 + 0.45 * vColor.g, 0.7, 1.0); // conserva la sombra entre hiladas
    #endif
    diffuseColor.rgb = mix(diffuseColor.rgb, snowC, cover);
  }`);
  };
  const key = mat.customProgramCacheKey?.bind(mat);
  mat.customProgramCacheKey = () => (key ? key() : '') + `|snow${lo},${hi},${minY},${max}`;
  return mat;
}
