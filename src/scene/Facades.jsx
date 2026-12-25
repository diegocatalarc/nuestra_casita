// Edificios del pueblo y casas de los vecinos (src/assets/places/pueblo.glb, tools/blender/fachadas.py).
// Cada uno son dos o tres llamadas de dibujo: el cuerpo con lo que toca (abierto o cerrado), los cristales y los faroles.
import * as THREE from 'three';
import { LAMPMAT, WINMAT } from './nightmats';
import { applySnow } from './snow';
import { place, placeAll, usePlaces } from './placeGeo';

const snow = { lo: 0.5, hi: 0.9, max: 0.76 }; // fina: deja ver las tejas
const BODY = applySnow(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }), snow);
const SHUT = applySnow(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, color: '#d2c6b8' }), snow); // cerrado: colores apagados
const DARK = new THREE.MeshStandardMaterial({ color: '#56606a', roughness: 0.4 });
// vidrieras: el color va en los vértices y de noche brilla con él
const STAINED = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, emissive: '#ffffff', emissiveIntensity: 0 });
STAINED.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor;'); };
STAINED.onBeforeRender = () => { STAINED.emissiveIntensity = WINMAT.emissiveIntensity * 0.8; };

export default function Facade({ k, open = true }) {
  if (!usePlaces('pueblo')) return null;
  const lam = open && place(k + '.lam', 'pueblo');
  return (
    <>
      <mesh geometry={placeAll([k, k + (open ? '.ok' : '.mal')], 'pueblo')} material={open ? BODY : SHUT} castShadow receiveShadow />
      <mesh geometry={place(k + '.luz', 'pueblo')} material={!open ? DARK : k === 'chapel' || k === 'luna' ? STAINED : WINMAT} />
      {lam && <mesh geometry={lam} material={LAMPMAT} />}
    </>
  );
}
