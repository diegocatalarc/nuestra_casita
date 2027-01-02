// Lo que señalan las lecciones del jardín (ui/FieldLesson.jsx): la parcela, la planta o la silueta del edificio ya colocada. No recoge toques.
import { Html } from '@react-three/drei';
import { BUILDINGS } from '../game/constants';
import { groundY } from '../game/sierra';
import { useLesson } from '../store/lessonStore';
import { Hand } from '../ui/Lesson';

const no = () => null;
export default function LessonMarks() {
  const m = useLesson((s) => s.mark);
  if (!m) return null;
  if (m.kind === 'build') return (
    <group position={[m.x + m.w / 2, 0, m.z + m.d / 2]}>
      <mesh position={[0, 0.7, 0]} raycast={no}><boxGeometry args={[m.w - 0.04, 1.4, m.d - 0.04]} /><meshBasicMaterial color="#ffd36b" transparent opacity={0.34} depthWrite={false} /></mesh>
      <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={no}><planeGeometry args={[m.w, m.d]} /><meshBasicMaterial color="#ffc83d" transparent opacity={0.6} depthWrite={false} /></mesh>
      <Html position={[0, 1.9, 0]} center style={{ pointerEvents: 'none' }} zIndexRange={[4, 0]}><div className="bubble wide">{BUILDINGS[m.type].emoji} {BUILDINGS[m.type].label}</div></Html>
    </group>
  );
  const y = groundY(m.x + 0.5, m.z + 0.5);
  return (
    <group position={[m.x + 0.5, y, m.z + 0.5]}>
      <mesh position={[0, 0.09, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 4]} raycast={no}><ringGeometry args={[0.58, 0.72, 4]} /><meshBasicMaterial color="#ffc83d" transparent opacity={0.95} depthWrite={false} /></mesh>
      <Html position={[0, m.kind === 'plant' ? 0.35 : 0.1, 0]} style={{ pointerEvents: 'none' }} zIndexRange={[4, 0]}><div className="les-plot"><Hand /></div></Html>
    </group>
  );
}
