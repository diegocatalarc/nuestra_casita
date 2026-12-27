// El aspecto de alta montaña de la Sierra: prado azulado con brezo, granito con liquen, senda de grava y sus florecillas (docs/sierra.md).
// El terreno de Blender está congelado: aquí se reconoce qué es cada cosa por el color pintado en la malla y se vuelve a colorear.
import * as THREE from 'three';
import { GRID, TILE } from '../game/constants';
import { mulberry32 } from '../game/rng';
import { LAKE, SIERRA, closedTiles, inCirque } from '../game/sierra';
import { FLOWER_KINDS, flowerKind, tintMaterial } from './plants';
import { applySnow } from './snow';
import { detailTexture } from './Terrain';
import { windMaterial } from './wind';

// ---------- Paletas: primavera, verano, otoño, invierno ----------
/** Suelo: prado, prado en sombra, claros secos y brezo (`heath` = cuánto se nota). */
const GROUND = [
  { base: '#86bf94', deep: '#5fa88c', dry: '#c3d3a0', heather: '#a883d2', heath: 0.75 },
  { base: '#74b67c', deep: '#4b9a78', dry: '#b0cc86', heather: '#a67cc8', heath: 0.75 },
  { base: '#b3ac72', deep: '#8a9a6c', dry: '#d8b670', heather: '#b0625e', heath: 0.65 },
  { base: '#93aa9f', deep: '#7b958c', dry: '#a9b0a0', heather: '#948d9d', heath: 0.4 },
];
/** Tintes de la vegetación: abetos, árboles de hoja, matas de brezo y rocas sueltas. */
export const ALPINE = [
  { pine: ['#5fa39a', '#4f938f', '#6fae9f'], leaf: ['#e8c24e', '#d9d06a', '#f0b04a'], bush: ['#b06cc0', '#c878b8', '#5f8f78'], rock: '#9aa8bb' },
  { pine: ['#4f9a86', '#438a7c', '#5fa78c'], leaf: ['#d8c04c', '#bcc45c', '#e2ae46'], bush: ['#b45cc4', '#cf6cb4', '#a860c8'], rock: '#9aa8bb' },
  { pine: ['#5a9488', '#4c867e', '#6f9c84'], leaf: ['#f0a832', '#e88a2c', '#f6c23e'], bush: ['#b05a52', '#c4704a', '#9c5468'], rock: '#9aa8bb' },
  { pine: ['#6c9c98', '#5f908e', '#7aa8a0'], leaf: ['#a89a80', '#b0a488', '#9c9280'], bush: ['#8f8a94', '#9a8f98', '#7f9088'], rock: '#9aa8bb' },
];
/** Florecillas: cuántas salen (0–1) y de qué color. En invierno, ninguna. */
const BLUE = ['#4f6fe0', '#3f5bd0', '#6f8cf0', '#5a7bea', '#ffffff'], WHITE = ['#ffffff', '#f4f6ff', '#ffffff', '#e8edff', '#fff8dc'], LILAC = ['#a77be0', '#b48af0', '#9a6bd8', '#c79af5', '#a77be0'], PINK = ['#d47ad0', '#e08cc0', '#b878e0', '#ffffff', '#d47ad0'];
export const WILD = [
  { share: 1, tulip: BLUE, daisy: WHITE, poppy: BLUE, lavender: LILAC },
  { share: 0.9, tulip: BLUE, daisy: WHITE, poppy: PINK, lavender: LILAC },
  { share: 0.35, tulip: LILAC, daisy: ['#fff3d0', '#ffffff', '#f6e2b0', '#ffffff', '#fff3d0'], poppy: LILAC, lavender: PINK },
  null,
];

// ---------- Material del terreno y de las bocas de roca ----------
const U = { uBase: { value: new THREE.Color() }, uDeep: { value: new THREE.Color() }, uDry: { value: new THREE.Color() }, uHeather: { value: new THREE.Color() }, uHeath: { value: 0 }, uGrain: { value: null }, uPatch: { value: null } };
/** Ruido suave en una textura: cuatro dibujos (rgba) por lectura, más barato que calcularlo en cada píxel. */
function patchTexture() {
  const N = 128, r = mulberry32(5), t = new THREE.DataTexture(Uint8Array.from({ length: N * N * 4 }, () => r() * 256), N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}
/** Pone los colores de la estación (0 primavera … 3 invierno). */
export function setAlpine(season) {
  const g = GROUND[season];
  U.uBase.value.set(g.base); U.uDeep.value.set(g.deep); U.uDry.value.set(g.dry); U.uHeather.value.set(g.heather); U.uHeath.value = g.heath;
  U.uGrain.value ||= detailTexture(); U.uPatch.value ||= patchTexture();
}
/**
 * Qué hay pintado se sabe por la proporción entre rojo, verde y azul, que la sombra horneada no cambia:
 *  prado: manda el verde · senda: rojo/azul > 2 · roca parda: rojo/azul 1,5–2 · pizarra: rojo/azul 0,5, y nieve: muy clara (se quedan como están).
 * En el terreno la roca solo está en lo empinado: en llano, ese mismo tono es el borde de la senda con la grava o la nieve, y se trata como senda
 * (si no, sale un ribete claro o naranja).
 * `ground` = false para lo construido: solo prado y roca, para que la madera, los tejados y las farolas no cambien.
 */
function alpineMaterial(ground) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec3 vAlp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vAlp = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = `varying vec3 vAlp;
uniform vec3 uBase, uDeep, uDry, uHeather;
uniform float uHeath;
uniform sampler2D uGrain, uPatch;
vec4 aNoise(vec2 p) { vec2 i = floor(p), f = p - i; return texture2D(uPatch, (i + f * f * (3. - 2. * f) + .5) / 128.); }
` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  float trod = 0.;
  {
    vec3 c = diffuseColor.rgb; vec2 p = vAlp.xz;
    float gr = c.g / max(c.r, .001), rb = c.r / max(c.b, .001), gb = c.g / max(c.b, .001);
    float green = smoothstep(.92, 1.08, gr) * smoothstep(1., 1.5, gb);
${ground ? `    float flatK = smoothstep(.74, .84, inverseTransformDirection(normalize(vNormal), viewMatrix).y);
    float path = smoothstep(mix(2.1, 1., flatK), mix(2.7, 1.6, flatK), rb) * (1. - green);
    float rock = smoothstep(.6, 1., rb) * (1. - smoothstep(.5, .65, c.g)) * (1. - flatK) * (1. - green) * (1. - path);` : `    float path = 0., rock = smoothstep(1.47, 1.54, rb) * (1. - smoothstep(2.1, 2.5, rb)) * step(.6, gr) * (1. - green);`}
    float grain = texture2D(uGrain, p / 4.).r;
    vec4 wide = aNoise(p * .11), mid = aNoise(p * .42 + 7.), fine = aNoise(vec2(p.x + p.y * .3, p.y + vAlp.y * .9) * .8);
    vec3 grass = mix(uBase, uDeep, smoothstep(.5, .78, wide.r) * .75);
    grass = mix(grass, uDry, smoothstep(.6, .85, mid.g) * .5);
    grass = mix(grass, uHeather, smoothstep(.6, .82, mid.b) * uHeath * (.6 + .4 * fine.a));
    vec3 stone = mix(vec3(.48, .58, .74), vec3(.64, .71, .82), smoothstep(4., 14., vAlp.y));
    stone = mix(stone, vec3(.77, .50, .21), smoothstep(.74, .86, fine.r) * .32) * dot(c, vec3(.3, .55, .15)) * ${ground ? 2.6 : 2.2};
    diffuseColor.rgb = c * (1. - green - path - rock) + grass * clamp(c.g / .36, .55, 1.12) * grain * green
      + vec3(.60, .575, .53) * clamp(c.r / .52, .55, 1.08) * mix(1., grain, .7) * path + stone * rock;
    trod = path;
  }`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .39, .36), trod * uSnow * .55); // nieve pisada: la senda se ve también en invierno`);
  };
  mat.customProgramCacheKey = () => 'alpine' + ground;
  return applySnow(mat, { lo: 0.5, hi: 0.9, max: 0.8, minY: -40 }); // minY: también nieva en las laderas que bajan del nivel del Valle
}
export const alpineGround = alpineMaterial(true), alpineStone = alpineMaterial(false);

// ---------- Florecillas ----------
const uGrow = { value: 1 };
/** Se encogen hasta desaparecer al alejar la cámara (miden 1–2 píxeles). Devuelve si hay que dibujarlas. */
export const growWild = (zoom) => (uGrow.value = THREE.MathUtils.smoothstep(zoom, 30, 36)) > 0;
export function wildMaterial() {
  const mat = windMaterial(0.1, { side: THREE.DoubleSide }, true), wind = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh) => { wind(sh); sh.uniforms.uGrow = uGrow; sh.vertexShader = 'uniform float uGrow;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed *= uGrow;'); };
  mat.customProgramCacheKey = () => 'wild';
  return tintMaterial(mat);
}
/** ¿Es prado limpio este color? Más estricto que el sombreador: fuera la orilla de la senda, la roca y la nieve. */
export const isMeadow = (r, g, b) => g > r * 1.12 && g > b * 2.2;
/**
 * Dónde crecen: { especie: [[x, y, z, azar]] }. Se reparten sobre los triángulos del terreno, así que pisan justo el suelo, y solo donde
 * los tres vértices son prado, en casillas abiertas de siempre (ni agua, ni calzada, ni pista, ni bajo un edificio).
 * `patch`: el remiendo que tapa el terreno viejo donde acaba la pista; en su rectángulo manda él.
 */
export function wildSpots(geos, patch, tiles) {
  if (!patch.boundingBox) patch.computeBoundingBox();
  const out = Object.fromEntries(FLOWER_KINDS.map((k) => [k, []])), shut = new Set(closedTiles(null)), rnd = mulberry32(11), { min, max } = patch.boundingBox;
  for (const g of [...geos, patch]) {
    const P = g.attributes.position, C = g.attributes.color, I = g.index;
    for (let i = 0; i < I.count; i += 3) {
      const v = [I.getX(i), I.getX(i + 1), I.getX(i + 2)];
      if (!v.every((k) => isMeadow(C.getX(k), C.getY(k), C.getZ(k)))) continue;
      const [a, b, c] = v.map((k) => [P.getX(k), P.getY(k), P.getZ(k)]), area = Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2])) / 2;
      if (rnd() > area * 1.2) continue;
      const s = Math.sqrt(rnd()), t = rnd(), at = (n) => a[n] * (1 - s) + b[n] * s * (1 - t) + c[n] * s * t, u = at(0), y = at(1), w = at(2);
      if (g !== patch && u > min.x && u < max.x && w > min.z && w < max.z) continue;
      const x = SIERRA.x0 + u, z = SIERRA.z0 + w, k = Math.floor(z) * GRID + Math.floor(x);
      if (tiles[k] !== TILE.SAND || shut.has(k) || Math.sin(x * 0.55 + 2) + Math.cos(z * 0.6 + x * 0.2) < 0.5) continue; // en corros, no por igual
      if (inCirque(x, z) && y < LAKE.hi + 0.05) continue;
      out[flowerKind(x, z)].push([x, y, z, rnd()]);
    }
  }
  return out;
}
