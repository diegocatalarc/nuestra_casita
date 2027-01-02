// Marcas 📌 sobre los sitios cercanos de donde sale lo que falta de la receta que se sigue. Pocas y baratas: tres letreros como mucho, elegidos dos
// veces por segundo. No salen con un menú, la mesa o la cámara de fotos abiertos, dentro de un edificio, ni donde las taparía la interfaz.
import { useEffect, useState } from 'react';
import { useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { useGame } from '../store/gameStore';
import { usePin } from '../store/pinStore';
import { useMesa } from '../store/mesaStore';
import { useFogon } from '../store/fogonStore';
import { pinSpots } from '../game/pinned';
import { buildingAt } from '../game/logic';
import { groundY } from '../game/sierra';
import { me } from '../game/runtime';
import { hintContext } from '../ui/hintActions';
import { Thing } from '../ui/Thing';

const MAX = 3, EDGE = 34, TOP = { tree: 2.7, larch: 2.7, rock: 1.1, slate: 1.1, crystal: 1.3 };
const COVER = '.ob-wrap, .ob-wrap > .pin-card, .ob-wrap > .pin-line, .hud .top-left > *, .top-right > *, .toolbar, .chatfab-wrap, .emotes > .medal, .touchctl, .tutorial, .modebar, .signout, .hint-card, .hint-bubble, .chatdock';
const v = new THREE.Vector3(), yOf = (p) => (TOP[p.type] || 0.6) + groundY(p.x, p.z);

export default function PinMarks() {
  const on = usePin((s) => !!s.view?.next?.action && ['node', 'crop'].includes(s.view.next.action.type));
  const calm = useGame((s) => !s.panel && !s.photoMode && !s.sleeping && s.tool === 'interact' && !s.miniPlaying), mesa = useMesa((s) => s.open), pot = useFogon((s) => !!s.open);
  return on && calm && !mesa && !pot ? <Marks /> : null;
}
function Marks() {
  const camera = useThree((s) => s.camera), gl = useThree((s) => s.gl), [list, setList] = useState([]);
  useEffect(() => {
    const pick = () => {
      const s = useGame.getState(), view = usePin.getState().view, r = gl.domElement.getBoundingClientRect(), out = [];
      if (view && s.world && !buildingAt(s.buildings, me.x, me.z)) {
        const cover = [...document.querySelectorAll(COVER)].map((e) => e.getBoundingClientRect()).filter((q) => q.width);
        for (const p of pinSpots(s, hintContext(), view, 14)) {
          v.set(p.x, yOf(p), p.z).project(camera);
          const x = r.left + ((v.x + 1) / 2) * r.width, y = r.top + ((1 - v.y) / 2) * r.height - 30; // centro del letrero, por encima del punto
          if (x < r.left + EDGE || x > r.right - EDGE || y < r.top + EDGE || y > r.bottom - EDGE || cover.some((q) => x > q.left - EDGE && x < q.right + EDGE && y > q.top - EDGE && y < q.bottom + EDGE)) continue;
          out.push(p); if (out.length >= MAX) break;
        }
      }
      setList((old) => (old.length === out.length && old.every((o, i) => o.key === out[i].key && o.item === out[i].item) ? old : out));
    };
    pick(); const id = setInterval(pick, 500); return () => clearInterval(id);
  }, [camera, gl]);
  return list.map((p) => <Html key={p.key} position={[p.x, yOf(p), p.z]} center zIndexRange={[4, 0]} style={{ pointerEvents: 'none' }}><div className="pin-mark" data-mark={p.key}><Thing id={p.item} /></div></Html>);
}
