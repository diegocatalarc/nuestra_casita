// El aspecto de la Sierra: las florecillas solo salen donde toca y ningún color del terreno se confunde con otro.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { GRID, TILE } from '../src/game/constants';
import { CHUNKS, CHUNKS2, LAKE, closedTiles, groundY, inCirque, isRiver, isStream, isTrack } from '../src/game/sierra';
import { generateWorld } from '../src/game/worldGen';
import { ALPINE, WILD, isMeadow, wildSpots } from '../src/scene/alpine';
import { FLOWER_KINDS } from '../src/scene/plants';

const T = { 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, W = { SCALAR: 1, VEC3: 3, VEC4: 4 };
/** Trozos del terreno de un glb (posición, color e índice), sin el cargador de three. */
function chunks(file, names) {
  const b = readFileSync(`src/assets/places/${file}.glb`), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n).toString()), bin = b.subarray(28 + n);
  const read = (i, k) => {
    const a = j.accessors[i], v = j.bufferViews[a.bufferView], A = T[a.componentType], w = W[a.type], step = v.byteStride || w * A.BYTES_PER_ELEMENT, out = new Float32Array(a.count * w), max = a.normalized ? 2 ** (A.BYTES_PER_ELEMENT * 8 - (A.name[0] === 'I' ? 1 : 0)) - 1 : 1, at = (v.byteOffset || 0) + (a.byteOffset || 0);
    for (let q = 0; q < a.count; q++) { const c = new A(new Uint8Array(bin.subarray(at + q * step, at + q * step + w * A.BYTES_PER_ELEMENT)).buffer); for (let e = 0; e < w; e++) out[q * w + e] = (c[e] / max) * k; }
    return new THREE.BufferAttribute(out, w);
  };
  return names.map((name) => {
    const nd = j.nodes.find((q) => q.name === name), p = j.meshes[nd.mesh].primitives[0], g = new THREE.BufferGeometry();
    return g.setAttribute('position', read(p.attributes.POSITION, nd.scale?.[0] || 1)).setAttribute('color', read(p.attributes.COLOR_0, 1)).setIndex(read(p.indices, 1));
  });
}

describe('la Sierra alpina', () => {
  let list, tiles;
  beforeAll(() => {
    tiles = generateWorld('abc123', {}).tiles;
    list = Object.values(wildSpots([...chunks('sierra', CHUNKS), ...chunks('sierra2', CHUNKS2.filter((k) => k !== 'p0x0'))], chunks('sierra2', ['p0x0'])[0], tiles)).flat();
  });
  it('hay florecillas en los dos tramos, sin pasarse', () => {
    expect(list.length).toBeGreaterThan(300); expect(list.length).toBeLessThan(1100);
    expect(list.filter((q) => q[0] > 106).length).toBeGreaterThan(40);
  });
  it('ninguna sale en agua, senda, pista, calzada ni casilla cerrada, y todas pisan el suelo', () => {
    const shut = new Set(closedTiles(null));
    for (const [x, y, z] of list) {
      const X = Math.floor(x), Z = Math.floor(z), k = Z * GRID + X;
      expect(tiles[k]).toBe(TILE.SAND); expect(shut.has(k)).toBe(false);
      expect(isRiver(X, Z) || isStream(X, Z) || isTrack(X, Z)).toBe(false);
      if (inCirque(x, z)) expect(y).toBeGreaterThan(LAKE.hi);
      expect(Math.abs(y - groundY(x, z)), `${x} ${z}`).toBeLessThan(0.3);
    }
  });
  it('los colores de Blender que no son prado no lo parecen: senda, roca, pizarra, nieve y orilla', () => {
    const c = new THREE.Color(), is = (h) => { c.set(h); return isMeadow(c.r, c.g, c.b); };
    for (const h of ['#6f9c3c', '#7fae48', '#8fa65a']) expect(is(h), h).toBe(true);
    for (const h of ['#c79a63', '#b9976c', '#c6bdb0', '#b9a08a', '#c8b298', '#64788f', '#879cb4', '#8796a6', '#f4f7fb', '#dceaff', '#d8bd8c', '#45566a']) expect(is(h), h).toBe(false);
  });
  it('hay paleta para las cuatro estaciones y en invierno no hay flores', () => {
    expect(ALPINE).toHaveLength(4); expect(WILD).toHaveLength(4); expect(WILD[3]).toBeNull();
    for (const w of WILD.slice(0, 3)) for (const k of FLOWER_KINDS) expect(w[k], k).toHaveLength(5);
  });
});
