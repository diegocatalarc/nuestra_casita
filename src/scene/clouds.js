/**
 * Sombras de nube «pintadas»: en lugar de mallas invisibles que proyectan sombra en el mapa de sombras (bordes duros que
 * parecían agujeros, y 15 mallas más en la pasada de sombras), el suelo y la hierba atenúan la LUZ DIRECTA del sol con un
 * ruido suave que se desplaza con el viento. Bordes difusos, sin llamadas de dibujo y gratis en iPad.
 * Solo lo reciben los materiales parcheados con `applyCloudShade` (terreno y hierba: casi toda la pantalla).
 * Uniformes actualizados una vez por fotograma desde `CloudShadows` (Sky.jsx). Ajustes: escala, umbrales y `uCloudDark`.
 */
export const CLOUD_U = {
  uCloudT: { value: 0 }, // desplazamiento acumulado (unidades de mundo)
  uCloudCover: { value: 0.4 }, // cobertura 0..1 (más cielo cubierto = más superficie en sombra)
  uCloudDark: { value: 0.4 }, // cuánto se atenúa la luz directa bajo una nube
};

export const CLOUD_GLSL = /* glsl */`
uniform float uCloudT, uCloudCover, uCloudDark;
float cHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float cNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(cHash(i), cHash(i + vec2(1.0, 0.0)), f.x), mix(cHash(i + vec2(0.0, 1.0)), cHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float cloudShade(vec2 xz) {
  vec2 p = (xz + vec2(-uCloudT, -uCloudT * 0.35)) * 0.075;
  float n = cNoise(p) * 0.6 + cNoise(p * 2.1 + 7.3) * 0.28 + cNoise(p * 4.3 - 3.1) * 0.12;
  float th = 0.6 - uCloudCover * 0.25;
  return 1.0 - smoothstep(th, th + 0.14, n) * uCloudDark;
}
`;

/**
 * Parchea un MeshStandardMaterial para recibir las sombras de nube. `worldExpr` = expresión GLSL (vertex) con la posición
 * de mundo; por defecto modelMatrix * transformed (mallas sin instancias). Encadena un onBeforeCompile previo si existe.
 */
export function applyCloudShade(mat, worldExpr = '(modelMatrix * vec4(transformed, 1.0)).xyz', anchor = '#include <begin_vertex>') {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    Object.assign(sh.uniforms, CLOUD_U);
    sh.vertexShader = 'varying vec3 vCloudW;\n' + sh.vertexShader.replace(anchor, `${anchor}\n  vCloudW = ${worldExpr};`);
    sh.fragmentShader = 'varying vec3 vCloudW;\n' + CLOUD_GLSL + sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  { float cs = cloudShade(vCloudW.xz); reflectedLight.directDiffuse *= cs; reflectedLight.directSpecular *= cs; }`);
  };
  const prevKey = mat.customProgramCacheKey?.bind(mat);
  mat.customProgramCacheKey = () => (prevKey ? prevKey() : '') + '|cloud';
  return mat;
}

/** Paso por fotograma: nubes que avanzan, cobertura según el clima, nada de noche. */
export function stepClouds(dt, L) {
  CLOUD_U.uCloudT.value += dt * 0.45;
  const k = Math.min(1, dt * 0.5);
  CLOUD_U.uCloudCover.value += (Math.min(1, 0.25 + L.cloud * 0.6) - CLOUD_U.uCloudCover.value) * k;
  const dark = 0.5 * (1 - L.night);
  CLOUD_U.uCloudDark.value += (dark - CLOUD_U.uCloudDark.value) * k;
}
