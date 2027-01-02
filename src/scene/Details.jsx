import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useGame } from '../store/gameStore';
import { usePaving } from './paving';
import { scatterDetails, h01 } from './scatter';
import { windMaterial } from './wind';
import { plant, tintMaterial } from './plants';
import { dockSpot } from './Valley';
import { makeChunks, useChunkSet, ChunkLayer } from './chunks';

const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
const put = (m, i, x, y, z, sx, sy, sz, ry = 0, rx = 0) => { e.set(rx, ry, 0); q.setFromEuler(e); m4.compose(v.set(x, y, z), q, s.set(sx, sy, sz)); m.setMatrixAt(i, m4); };

/** Detalles de ambientación no interactivos: juncos, nenúfares, guijarros y flores de pradera. */
export default function Details() {
  const world = useGame((s) => s.world);
  const season = useGame((s) => s.env.season), { PAVED } = usePaving();
  const r = { pad: useRef(), padF: useRef() };

  const dock = useGame((s) => dockSpot(s.world, s.buildings, s.decor)?.join() || ''); // texto: solo cambia si el muelle se mueve
  const d = useMemo(() => {
    const o = scatterDetails(world, PAVED), [mx, , mz] = dock.split(',').map(Number);
    if (dock) o.reeds = o.reeds.filter(([x, z]) => Math.abs(x - mx - 1.75) > 1.1 || Math.abs(z - mz) > 1.5); // sin juncos entre las tablas
    return { ...o, plan: makeChunks(o.pebbles), reedPlan: makeChunks(o.reeds) };
  }, [world, dock, PAVED]);

  const peb = useChunkSet(d.plan), reed = useChunkSet(d.reedPlan);
  useLayoutEffect(() => {
    d.reeds.forEach(([x, z, k], i) => { put(reed.current, i, x, -0.07, z, 0.75 * k, 0.78 * k, 0.75 * k, h01('' + i) * 6, (h01('t' + i) - 0.5) * 0.3); reed.current.setColorAt(i, c.set(season === 3 ? '#cfc8a8' : '#7fa85a').offsetHSL(0, 0, (h01('c' + i) - 0.5) * 0.12)); });
    d.pads.forEach(([x, z, k, f], i) => { put(r.pad.current, i, x, -0.245, z, 0.3 * k, 0.02, 0.3 * k, h01('' + i) * 6); r.pad.current.setColorAt(i, c.set('#5fae55').offsetHSL(0, 0, (h01('q' + i) - 0.5) * 0.1)); put(r.padF.current, i, x, f ? -0.2 : -9, z, 0.09, 0.09, 0.09); r.padF.current.setColorAt(i, c.set('#f7a8c4')); });
    d.pebbles.forEach(([x, z, k, y], i) => { put(peb.current, i, x, y, z, 0.075 * k, 0.06 * k, 0.07 * k, h01('' + i) * 6); peb.current.setColorAt(i, c.set(['#c6bdae', '#b3aa9c', '#d2c8b6', '#a8a39c'][i % 4]).offsetHSL(0, 0, (h01('w' + i) - 0.5) * 0.08)); });
    reed.current.instanceMatrix.needsUpdate = true; reed.current.instanceColor.needsUpdate = true; reed.current.refresh();
    peb.current.instanceMatrix.needsUpdate = true; peb.current.instanceColor.needsUpdate = true; peb.current.refresh();
    for (const k in r) { r[k].current.instanceMatrix.needsUpdate = true; if (r[k].current.instanceColor) r[k].current.instanceColor.needsUpdate = true; }
  }, [d, season, peb, reed]);

  const std = <meshStandardMaterial roughness={1} />;
  const M = useMemo(() => ({ stone: tintMaterial(new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true })), leaf: tintMaterial(new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide })) }), []);
  const reedMat = useMemo(() => tintMaterial(windMaterial(0.16, { side: THREE.DoubleSide })), []); // los juncos se mecen con el viento
  return (
    <group>
      <ChunkLayer set={reed} geo={plant('reed')} mat={reedMat} castShadow />
      <instancedMesh ref={r.pad} args={[null, null, Math.max(1, d.pads.length)]} receiveShadow><primitive object={plant('lily')} attach="geometry" /><primitive object={M.leaf} attach="material" /></instancedMesh>
      <instancedMesh ref={r.padF} args={[null, null, Math.max(1, d.pads.length)]}><primitive object={plant('lotus')} attach="geometry" /><primitive object={M.leaf} attach="material" /></instancedMesh>
      <ChunkLayer set={peb} geo={plant('pebble')} mat={M.stone} receiveShadow />
    </group>
  );
}
