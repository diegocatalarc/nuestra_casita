// Retratos de los objetos 3D del juego (muebles e ingredientes) para usarlos como imágenes en la interfaz. Se piden por id y se dibujan UNA vez con el mismo
// lienzo del juego (scene/ThumbBaker.jsx). Mientras no están, o si el objeto no tiene modelo, quien los pide enseña el emoji.
import { useEffect } from 'react';
import { create } from 'zustand';

export const useThumbs = create(() => ({ url: {} })); // id → dirección de la imagen; null = no hay modelo
export const thumbQueue = [];
const asked = new Set();
export function wantThumb(id) { if (id && !asked.has(id)) { asked.add(id); thumbQueue.push(id); } }
export function useThumb(id) { useEffect(() => wantThumb(id), [id]); return useThumbs((s) => s.url[id]); }
