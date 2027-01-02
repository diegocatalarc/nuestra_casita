// Estado del modo mesa (solo en este dispositivo: el tablero es de cada persona y no gasta nada hasta fabricar). Aparte de gameStore porque lo leen
// a la vez la interfaz (ui/MesaUI.jsx) y la escena (scene/Mesa.jsx, CameraRig).
import { create } from 'zustand';

const EMPTY = Array(9).fill(null);
const START = { open: false, cells: EMPTY, held: null, bag: 0, tab: 'basic', page: 0, sheet: false, jobs: false, hint: null, want: null, asked: false, order: {} }; // asked: se ha abierto para una receta concreta (📌, 💡) · order: cómo ha quedado repartida cada pestaña del libro desde que se abrió la mesa
export const useMesa = create((set) => ({
  ...START,
  frame: null, // mesaView.mesaFrame de la pantalla actual
  set,
  clear: () => set({ cells: EMPTY, hint: null, held: null }),
  reset: () => set(START),
}));
/** Lo que cambia por fotograma, fuera de React: `k` cuánto manda la cámara de la mesa (0 juego … 1 mesa) y `hit`, cuándo empezó el martillazo. */
export const mesaRun = { k: 0, hit: -9999 };
