// El terreno de las partidas guardadas (80×80 con Este, Sur y Sureste) no puede cambiar al ampliar el mapa.
import { describe, it, expect } from 'vitest';
import { generateWorld, idx } from '../src/game/worldGen';
import { hashStr } from '../src/game/rng';

export function fingerprint(w) {
  let s = '';
  for (let z = 0; z < 80; z++) for (let x = 0; x < 80; x++) s += String.fromCharCode(65 + w.tiles[idx(x, z)]);
  const nodes = w.nodes.filter((n) => n.x < 80 && n.z < 80).map((n) => `${n.key}:${n.v.toFixed(6)}`).sort().join('|');
  const tufts = w.tufts.filter((n) => n.x < 80 && n.z < 80).map((n) => `${n.x.toFixed(4)},${n.z.toFixed(4)},${n.s.toFixed(3)}`).join('|');
  const pois = w.pois.filter((p) => p.x < 80 && p.z < 80).map((p) => `${p.id}@${p.x},${p.z}`).join('|');
  return [hashStr(s), hashStr(nodes), hashStr(tufts), hashStr(pois)].join('-');
}
const CASES = [['abc123', {}], ['abc123', { southeast: true }], ['xk9q', {}], ['xk9q', { southeast: true }], ['pareja-77', { southeast: true }]];
const GOLDEN = ["1011151146-684768963-2269703762-545168040","3261438828-1127955474-761941323-2588585011","2242938450-1619570302-3278184534-545168040","1538694026-1018064207-3016550110-2588585011","519216687-716058820-2923295316-2588585011"];
describe('terreno guardado', () => {
  it('sale idéntico', () => {
    const got = CASES.map(([s, z]) => fingerprint(generateWorld(s, z)));
    if (!GOLDEN.length) console.log('GOLDEN', JSON.stringify(got));
    expect(got).toEqual(GOLDEN.length ? GOLDEN : got);
  });
});
