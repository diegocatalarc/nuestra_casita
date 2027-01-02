// La mano del tutorial en el huerto: sobre la parcela donde sembrar o la planta que pide agua.
import { Html } from '@react-three/drei';
import { useGame } from '../store/gameStore';
import { field, freeSoil } from '../game/hintNeeds';
import { groundY } from '../game/sierra';
import { hintContext } from '../ui/hintActions';
import { Hand } from '../ui/Lesson';

export default function PlotHand() {
  const step = useGame((s) => (s.tutorialStep === 'plant' && s.tool === 'plant' ? 'plant' : s.tutorialStep === 'water' && s.tool === 'interact' && !s.panel ? 'water' : null));
  return step ? <Mark step={step} /> : null;
}
function Mark({ step }) {
  const st = useGame.getState(), crops = useGame((s) => s.crops); // se recalcula al cambiar el huerto, no al andar
  const ctx = hintContext(), c = step === 'plant' ? null : field({ ...st, crops }, ctx).dry[0], p = c ? { x: c.x + 0.5, z: c.z + 0.5 } : step === 'plant' ? freeSoil(st, ctx) : null;
  return p ? <Html position={[p.x, groundY(p.x, p.z) + 0.1, p.z]} style={{ pointerEvents: 'none' }} zIndexRange={[4, 0]}><div className="les-plot"><Hand /></div></Html> : null;
}
