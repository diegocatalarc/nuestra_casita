import * as THREE from 'three';

const RIVER = { x0: 35 }; // centro del cauce: worldGen.riverX = 35 + 3 sin(0,14 z) + 1,5 sin(0,31 z + 1)

/**
 * Agua con carácter, todo en el shader del plano de agua (sin render targets de reflexión):
 *  · color somero→profundo según la distancia al lecho (textura de alturas del terreno, 201² de 8 bits, se hornea con el mapa),
 *  · espuma animada en la orilla (línea que va y viene + un segundo frente fino),
 *  · reflejo «falso»: mezcla con el color del horizonte del cielo (`L.horizon`, cambia con la hora y el clima),
 *  · corriente: cintas que bajan a lo largo del cauce (riverX), casi quietas en la bahía; ondas y destellos dispersos que viajan con el agua.
 * En táctil (`pointer: coarse`) la versión simple: sin ondas de normal y sin el segundo frente de espuma ni segundo destello.
 * Ajuste: constantes FOAM_*, REFLECT y GLINT de abajo (en el GLSL).
 */
export const WATER_Y = -0.26;
export const WATER_U = {
  uOrg: { value: new THREE.Vector2(0, 0) },
  uTime: { value: 0 }, uSky: { value: new THREE.Color('#cfe8ee') }, uSunCol: { value: new THREE.Color('#fff0cc') },
  uGlint: { value: 0.4 }, uReflect: { value: 0.14 }, uShore: { value: null }, uMap: { value: 50 }, uN: { value: 200 },
};

/** Alturas del terreno (R8: de -0,5 a 0,2) para saber qué profundidad tiene el agua en cada punto. */
export function shoreTexture(geo, N) {
  const pos = geo.attributes.position, S = N + 1, data = new Uint8Array(S * S);
  for (let k = 0; k < S * S; k++) data[k] = Math.round(Math.min(1, Math.max(0, (pos.getY(k) + 0.5) / 0.7)) * 255);
  const t = new THREE.DataTexture(data, S, S, THREE.RedFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; // 201 px de ancho: sin esto las filas se desalinean
  t.needsUpdate = true;
  return t;
}

// Cauce del río (mismo trazado que worldGen.riverX) y ruido para la corriente.
const RIVER_GLSL = /* glsl */`
float wHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float wNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(wHash(i), wHash(i + vec2(1.0, 0.0)), f.x), mix(wHash(i + vec2(0.0, 1.0)), wHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float riverX(float z) { return ${RIVER.x0.toFixed(1)} + 3.0 * sin(z * 0.14) + 1.5 * sin(z * 0.31 + 1.0); }
`;

/** `own`: valores propios (otra textura de orilla, otro origen) para un mar aparte; lo demás se comparte. */
export function makeWaterMaterial(coarse, own = null) {
  const m = new THREE.MeshStandardMaterial({ color: '#6cc3d8', roughness: 0.22, metalness: 0.1, transparent: true, opacity: 0.92 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, WATER_U, own || {});
    sh.vertexShader = 'varying vec3 vWp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = `varying vec3 vWp;
uniform float uTime, uGlint, uMap, uN, uReflect;
uniform vec3 uSky, uSunCol;
uniform vec2 uOrg;
uniform sampler2D uShore;
${RIVER_GLSL}
${sh.fragmentShader
    .replace('#include <color_fragment>', `#include <color_fragment>
  vec2 suv = ((vWp.xz - uOrg) / uMap * uN + 0.5) / (uN + 1.0);
  float bed = texture2D(uShore, suv).r * 0.7 - 0.5;
  float dep = max(0.0, ${WATER_Y.toFixed(2)} - bed);               // profundidad sobre el lecho
  // CORRIENTE: coordenadas a lo largo del cauce (acr = distancia al centro); en la bahía y lejos del cauce, casi quieta
  float acr = vWp.x - riverX(vWp.z);
  float spd = (0.55 * (1.0 - smoothstep(2.5, 5.5, abs(acr))) + 0.05) * (1.0 - 0.85 * smoothstep(58.0, 64.0, vWp.z));
  float fz = vWp.z - uTime * spd;
  // color propio (no el del material): turquesa somero → azul profundo; el cielo se refleja poco (antes lo volvía lila)
  vec3 shallow = vec3(0.12, 0.58, 0.52), deep = vec3(0.03, 0.27, 0.40);
  vec3 wcol = mix(shallow, deep, smoothstep(0.02, 0.17, dep));
  wcol = mix(wcol, mix(uSky, uSunCol, 0.4), uReflect * 0.3);                            // REFLECT
  // cintas de corriente: curvas de nivel de un ruido estirado a lo largo del cauce que bajan con el agua
  float n1 = wNoise(vec2(acr * 1.3, fz * 0.32)) * 0.65 + wNoise(vec2(acr * 3.0 + 5.1, fz * 0.75)) * 0.35;
  float flowL = (1.0 - smoothstep(0.0, 0.045, abs(n1 - 0.52))) * 0.6;
  #ifndef WATER_SIMPLE
  float n2 = wNoise(vec2(acr * 2.1 + 9.0, (vWp.z - uTime * spd * 1.6) * 0.5));
  flowL += (1.0 - smoothstep(0.0, 0.035, abs(n2 - 0.5))) * 0.35;
  #endif
  wcol += flowL * smoothstep(0.03, 0.12, dep) * vec3(0.16, 0.24, 0.24);
  // espuma de orilla (va y viene) + segundo frente fino
  float wave = 0.5 + 0.5 * sin(uTime * 1.3 + (vWp.x + vWp.z) * 2.5 + sin(vWp.x * 3.1) * 1.5);
  float brk = smoothstep(-0.6, 0.25, sin(vWp.x * 13.0 + uTime * 0.6) * sin(vWp.z * 11.0 - uTime * 0.5)); // espuma rota
  float edge = 0.035 + 0.035 * wave;                                // FOAM: ancho de la franja que va y viene
  float foam = (1.0 - smoothstep(edge * 0.5, edge, dep)) * (0.55 + 0.45 * brk);
  #ifndef WATER_SIMPLE
  foam += (1.0 - smoothstep(0.0, 0.012, abs(dep - 0.1 - 0.035 * wave))) * 0.45 * brk * step(0.03, dep);
  #endif
  foam = clamp(foam, 0.0, 1.0);
  diffuseColor.rgb = mix(wcol, vec3(0.97, 0.96, 0.92), foam);
  diffuseColor.a = mix(mix(0.72, opacity, smoothstep(0.0, 0.12, dep)), 1.0, foam);`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  #ifndef WATER_SIMPLE
  vec3 rip = vec3(sin(vWp.x * 5.0 + uTime * 1.1) * cos(fz * 4.0), 0.0, cos(vWp.x * 3.5 - uTime * 0.9) * sin(fz * 5.5)) * 0.05;
  normal = normalize(normal + (viewMatrix * vec4(rip, 0.0)).xyz);
  #endif`)
    .replace('#include <opaque_fragment>', `  // GLINT: destellos dispersos que bajan con la corriente y parpadean (no una rejilla de puntos)
  float sp = wNoise(vec2(acr * 4.5, fz * 2.2) + vec2(0.0, uTime * 0.35));
  float glint = smoothstep(0.8, 0.97, sp) * (0.55 + 0.45 * sin(uTime * 4.0 + sp * 40.0)) * 1.2;
  outgoingLight += uSunCol * glint * uGlint * (1.0 - foam) * smoothstep(0.03, 0.1, dep);
  // brillo propio del agua (el cielo reflejado ilumina): evita que al atardecer quede gris violácea; de noche el cielo es oscuro
  outgoingLight += mix(diffuseColor.rgb, uSky, 0.06) * (1.0 - foam) * 0.27 * clamp(dot(uSky, vec3(0.333)) * 1.4, 0.0, 1.0);
  #include <opaque_fragment>`)}`;
    if (coarse) sh.fragmentShader = '#define WATER_SIMPLE\n' + sh.fragmentShader;
  };
  m.customProgramCacheKey = () => 'water4' + (coarse ? 's' : 'f');
  return m;
}
