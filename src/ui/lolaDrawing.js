// El dibujo de Lola para el álbum: dos personas en los bancales, a ceras, con lo que se ha sembrado. Se dibuja en el momento (JPEG, como las fotos).
import { PHOTO_H, PHOTO_W } from '../game/photo';
import { CROPS } from '../game/constants';
import { mulberry32 } from '../game/rng';

const CROP = { lettuce: '#7cc15a', carrot: '#f08a3c', tomato: '#e2504a', strawberry: '#e0476a', rose: '#e9759b', pumpkin: '#ef8a2e', sunflower: '#f6c53a', lavender: '#a98ad8', melon: '#9ccf7a', mushroom: '#c9926b', shiitake: '#a8734a', pinkshroom: '#f0a0bd' };
export function lolaDrawing(crops, names, seed = 1) {
  const c = document.createElement('canvas'); c.width = PHOTO_W; c.height = PHOTO_H; const g = c.getContext('2d'), r = mulberry32(seed);
  const j = (n) => (r() - 0.5) * n, wax = (pts, col, w) => { for (let k = 0; k < 3; k++) { g.strokeStyle = col; g.globalAlpha = 0.62; g.lineWidth = w * (0.5 + r() * 0.35); g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x + j(w * 0.7), y + j(w * 0.7))); g.stroke(); } g.globalAlpha = 1; };
  const ring = (x, y, q, col, w, fill) => { if (fill) { g.globalAlpha = 0.75; g.fillStyle = fill; g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); g.globalAlpha = 1; } wax(Array.from({ length: 19 }, (_, i) => [x + Math.cos(i / 2.9) * q, y + Math.sin(i / 2.9) * q]), col, w); };
  const scrib = (x0, y0, x1, y1, col, gap) => { const p = []; for (let y = y0, i = 0; y <= y1; y += gap, i++) p.push([i % 2 ? x1 : x0, y]); wax(p, col, gap * 0.95); };
  g.fillStyle = '#fdf8ec'; g.fillRect(0, 0, c.width, c.height);
  scrib(0, 12, 720, 64, '#9fd3ef', 20); scrib(0, 300, 720, 372, '#a5d37a', 20);
  ring(636, 92, 40, '#f2a91c', 9, '#ffd75a'); for (let a = 0; a < 9; a++) wax([[636 + Math.cos(a * 0.7) * 56, 92 + Math.sin(a * 0.7) * 56], [636 + Math.cos(a * 0.7) * 80, 92 + Math.sin(a * 0.7) * 80]], '#f2a91c', 8);
  // dos personas de la mano
  [[250, '#e2504a', 0], [420, '#3f7fc4', 1]].forEach(([x, col, i]) => {
    wax([[x - 16, 300], [x - 20, 350]], '#5a4636', 9); wax([[x + 16, 300], [x + 20, 350]], '#5a4636', 9); scrib(x - 34, 222, x + 34, 302, col, 13);
    ring(x, 176, 38, '#5a4636', 5, '#fbe0c4'); g.fillStyle = '#4a3528'; for (const s of [-1, 1]) { g.beginPath(); g.arc(x + s * 13, 172, 4.5, 0, 7); g.fill(); } wax([[x - 14, 188], [x, 197], [x + 14, 188]], '#c2476a', 5); scrib(x - 36, 132, x + 36, 152, i ? '#7a4a2c' : '#4a3528', 8);
    wax([[x + (i ? -34 : 34), 236], [335, 262]], '#5a4636', 8); wax([[x + (i ? 34 : -34), 236], [x + (i ? 74 : -74), 208]], '#5a4636', 8);
  });
  const h = (x, y, s) => wax([[x, y + s], [x - s, y], [x - s * 0.5, y - s * 0.6], [x, y - s * 0.1], [x + s * 0.5, y - s * 0.6], [x + s, y], [x, y + s]], '#e0476a', 8); h(335, 118, 22);
  // tres bancales
  crops.slice(0, 3).forEach((k, i) => { const x = 50 + i * 215; scrib(x, 400, x + 190, 462, '#8a5c3e', 14); for (let q = 0; q < 4; q++) { const X = x + 26 + q * 46; wax([[X, 404], [X, 380]], '#4f9a4a', 7); ring(X, 372, 13, CROP[k] || '#7cc15a', 6, CROP[k] || '#7cc15a'); } });
  g.font = '900 30px Nunito, sans-serif'; g.textAlign = 'center'; g.fillStyle = '#5a4636';
  crops.slice(0, 3).forEach((k, i) => g.fillText(CROPS[k]?.label || '', 145 + i * 215, 500, 200));
  g.font = '900 24px Nunito, sans-serif'; g.fillStyle = '#c2476a'; g.fillText(names[0] || '', 190, 104, 190); g.fillStyle = '#2f6fb3'; g.fillText(names[1] || '', 490, 104, 190); g.textAlign = 'right'; g.fillStyle = '#8a5c3e'; g.fillText('Lola', 700, 530);
  return c.toDataURL('image/jpeg', 0.72);
}
