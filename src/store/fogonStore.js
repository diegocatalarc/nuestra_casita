// Olla y fragua de cerca (solo en este dispositivo). Aparte de gameStore porque lo leen a la vez la interfaz (ui/FogonUI.jsx) y la escena (scene/Fogones.jsx, CameraRig).
import { create } from 'zustand';

const START = { open: null, at: null, decorId: null, item: null };
export const useFogon = create((set) => ({
  ...START, // open: 'olla' | 'fragua', o un servicio del pueblo ('school' | 'mill' | 'tower') · at: {x, y, z, yaw, s, float} · item: plato, o {id, recipe} del trabajo · decorId: qué fragua
  near: false, // alguna vez se ha estado cerca: ya se puede descargar el modelo
  frame: null, // fogones.fogonFrame de la pantalla actual
  set,
  reset: () => set({ ...START, frame: null }),
}));
/** Lo que cambia por fotograma, fuera de React: `k` cuánto manda la cámara y lo que mueve el dibujo. */
export const fogonRun = { k: 0, f: null, at: null, v: 0, down: false, gold: false, spin: 0, forge: 0, hit: -9999, sparks: -9999, anvil: false, game: null, mate: null };
export const calmRun = () => Object.assign(fogonRun, { v: 0, down: false, gold: false, hit: -9999, sparks: -9999, anvil: false, forge: 0, game: null, mate: null });
