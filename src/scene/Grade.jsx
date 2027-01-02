import { useEffect, useRef } from 'react';
import { L } from '../game/lighting';

/**
 * Gradación de color por hora y clima, en una capa HTML sobre el lienzo (mezcla «soft-light»): no necesita postproceso,
 * así que también la ven el iPad y la calidad «Normal». Cálida al amanecer y atardecer, azul de noche, gris fría con lluvia.
 * La viñeta solo se pinta aquí cuando no hay postproceso «Alta» (que ya trae la suya).
 */
const GRAY = [128, 128, 128];
const WARM = [255, 150, 80];
const NIGHT = [55, 85, 165];
const RAIN = [92, 106, 128];
const NOON = [140, 132, 118]; // un pelín cálido a pleno día
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const bell = (h, c, w) => Math.exp(-((h - c) * (h - c)) / (2 * w * w));

export function gradeColor(hour, night, weather) {
  const dusk = Math.max(bell(hour, 6.8, 0.9), bell(hour, 18.6, 1.1));
  let c = mix(GRAY, NOON, Math.max(0, 1 - dusk - night));
  c = mix(c, WARM, 0.3 * dusk * (1 - night * 0.6));
  c = mix(c, NIGHT, 0.65 * night);
  if (weather === 'rain' || weather === 'storm') c = mix(c, RAIN, weather === 'storm' ? 0.85 : 0.65);
  return c.map(Math.round);
}

export default function Grade({ vignette }) {
  const tint = useRef(), vig = useRef();
  useEffect(() => {
    let id, last = '';
    const loop = () => {
      const c = gradeColor(L.hour, L.night, L.weather);
      const key = c.join(',') + L.night.toFixed(2);
      if (key !== last && tint.current) {
        last = key;
        tint.current.style.backgroundColor = `rgb(${c.join(',')})`;
        if (vig.current) vig.current.style.background = `radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(18,22,40,${(0.28 + 0.2 * L.night).toFixed(2)}) 100%)`;
      }
      id = setTimeout(loop, 400); // cambia despacio: no hace falta cada fotograma
    };
    loop();
    return () => clearTimeout(id);
  }, []);
  const base = { position: 'absolute', inset: 0, pointerEvents: 'none' };
  return (
    <>
      <div className="grade" ref={tint} style={{ ...base, mixBlendMode: 'soft-light' }} />
      {vignette && <div className="grade" ref={vig} style={base} />}
    </>
  );
}
