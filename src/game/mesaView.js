// Modo mesa: encuadre de la cámara y sitio en pantalla de cada cosa. Todo sale del tamaño de la pantalla (la cámara es ortográfica y no se mueve),
// así que no hay que perseguir el 3D fotograma a fotograma. Lo usan CameraRig, scene/Mesa.jsx y ui/MesaUI.jsx. Las medidas de la mesa son las de tools/blender/mesa.py.
export const TOP = 0.76, CELL = 0.28, GZ = 0.185, TX = -0.88, TZ = 0.02, TILT = 0.62;
export const PITCH = 0.97, FY = TOP + 0.17, FZ = -0.06, DIST = 1.6; // DIST corta (plano cercano) lo que haya delante: gente, árboles, lluvia
const C = Math.cos(PITCH), S = Math.sin(PITCH);
export const trayAt = (i) => [TX + (i % 2 - 0.5) * 0.33, TOP + 0.02, TZ + (Math.floor(i / 2) - 1) * (1.1 / 3)];
export const cellAt = (i) => [(i % 3 - 1) * CELL, TOP - 0.03, GZ + (Math.floor(i / 3) - 1) * CELL];
export const slant = (x, z, u, v, up = 0) => [x + u, TOP + 0.15 + up * Math.cos(TILT) - v * Math.sin(TILT), z + up * Math.sin(TILT) + v * Math.cos(TILT)];
/** Punto de la mesa → píxeles. */
export const project = (f, [x, y, z]) => [f.cx + x * f.u, f.cy - ((y - FY) * C - (z - FZ) * S) * f.u];
/** Píxeles → punto de la mesa, a `n` de distancia hacia la cámara. */
export const unproject = (f, px, py, n = 0) => { const a = (px - f.cx) / f.u, b = (f.cy - py) / f.u; return [a, FY + b * C + n * S, FZ - b * S + n * C]; };
/** Punto al que mira la cámara (respecto a la mesa) para que el centro caiga en (cx, cy). */
export const focusOf = (f) => unproject(f, f.w / 2, f.h / 2);

const BTN = 48, GAP = 8, PER = 6;
const box = (cx, cy, w, h) => ({ x: cx - w / 2, y: cy - h / 2, w, h });
const rect = (x, y, w, h) => ({ x, y, w, h });

/**
 * wide: mesa entera con el libro sobre ella · short: mesa entera y el libro en una hoja (móvil apaisado, ventanas pequeñas) ·
 * tall: solo la cuadrícula (y el libro, si cabe) con la bandeja y el resultado debajo (iPad y móvil de pie).
 */
export function mesaFrame(w, h, safe = {}) {
  const t = safe.top || 0, r = safe.right || 0, b = safe.bottom || 0, l = safe.left || 0;
  const W = w - l - r, mx = l + W / 2, f = { w, h, safe: { t, r, b, l } };
  const tall = W < 520 || h > w * 1.1;
  if (tall) {
    const big = W >= 600, m = big ? 18 : 8, bar = big ? 84 : 66, rows = big ? 1 : 2, th = big ? 104 : h < 700 ? 58 : 66, st = big ? 44 : 38;
    const top = t + (big ? 18 : 8) + BTN + GAP, pH = bar + rows * th + (rows + 1) * 6 + 10, pY = h - b - m - pH, stY = pY - st - 6, room = stY - 4 - top;
    f.book = big;
    f.u = big ? Math.min(W / 1.08, (room - 56) / 1.25) : Math.min(W / 1.0, room / 0.78);
    f.cx = mx; f.cy = stY - 4 - 0.69 * f.u;
    if (big) f.cy -= Math.max(0, (room - 56 - 1.25 * f.u) / 2);
    const pW = Math.min(W - m * 2, 760), pX = mx - pW / 2, cols = PER / rows, tw = (pW - 2 * (BTN + 4) - 8) / cols, ty = pY + bar + 6;
    Object.assign(f, { kind: 'tall', panel: rect(pX, pY, pW, pH), status: rect(pX, stY, pW, st) });
    f.tray = Array.from({ length: PER }, (_, i) => rect(pX + BTN + 8 + (i % cols) * tw + 2, ty + Math.floor(i / cols) * (th + 6) + 2, tw - 4, th));
    const ay = ty + (rows * (th + 6)) / 2; f.trayPrev = box(pX + 4 + BTN / 2, ay, BTN - 4, 56); f.trayNext = box(pX + pW - 4 - BTN / 2, ay, BTN - 4, 56);
    const fw = big ? 230 : Math.min(150, pW * 0.4);
    f.fab = rect(pX + pW - fw - 6, pY + 6, fw, bar - 8); f.out = rect(pX + 8, pY + 6, bar - 8, bar - 8); f.name = rect(pX + bar + 8, pY + 6, pW - fw - bar - 22, bar - 8);
  } else {
    f.u = Math.min(W / 2.7, (h - t - b - 170) / 1.28);
    f.book = f.u >= 350;
    if (f.book) {
      f.u = Math.min(W / 2.86 + 0.0001, f.u); f.cx = mx; f.cy = Math.max(t + 122 + 0.56 * f.u, Math.min(h / 2, h - b - 62 - 0.71 * f.u));
      f.status = box(mx, h - b - 34, Math.min(W - 24, 760), 46);
    } else {
      f.u = Math.min(W / 2.66, (h - t - b - 98) / 1.02); f.cx = mx; f.cy = t + 58 + 0.35 * f.u + Math.max(0, h - t - b - 98 - 1.02 * f.u) / 2;
      f.status = box(mx, h - b - 20, Math.min(W - 16, 640), 36);
    }
    f.kind = f.book ? 'wide' : 'short';
    const p = (q) => project(f, q), u = f.u;
    f.tray = Array.from({ length: PER }, (_, i) => { const [x, y] = p(trayAt(i)); return box(x, y, 0.31 * u, 0.295 * u); });
    const tx = f.book ? p([TX, TOP, 0])[0] : Math.max(p([TX, TOP, 0])[0], l + 152), ty = f.book ? f.tray[0].y - 34 : t + 8 + BTN / 2;
    f.trayPrev = box(tx - 62, ty, BTN, BTN); f.trayNext = box(tx + 62, ty, BTN, BTN); f.trayPage = box(tx, ty, 76, BTN);
    const [ex, ey] = p(slant(0.88, -0.34, 0, 0, 0.03)); f.out = box(ex, ey, 0.5 * u, 0.32 * u);
    const [nx, ny] = p(slant(0.88, -0.34, 0, 0.235, 0.05)); f.name = box(nx, ny + (f.book ? 12 : 10), 0.68 * u, f.book ? 46 : 36);
    const [fx, fy] = p([0.88, TOP + 0.09, 0.36]); f.fab = box(fx, fy, 0.6 * u, Math.max(46, 0.28 * u));
  }
  f.cells = Array.from({ length: 9 }, (_, i) => { const [x, y] = project(f, cellAt(i)); return box(x, y - 0.014 * f.u, 0.265 * f.u, 0.215 * f.u); });
  if (f.book) {
    const u = f.u, [lx, ly] = project(f, slant(0, -0.44, -0.235, -0.01, 0.05)), pw = 0.435 * u, ph = 0.4 * u;
    f.pageL = box(lx, ly, pw, ph); f.pageR = box(lx + 0.47 * u, ly, pw, ph);
    f.head = Math.max(20, Math.min(34, ph * 0.12)); f.rows = Math.max(1, Math.min(4, Math.floor((ph - f.head) / (u > 500 ? 58 : 44))));
    const tw = Math.min(640, Math.max(0.98 * u, 440)), ty = ly - ph / 2 - 33, y = f.kind === 'wide' ? Math.max(ty, t + 74 + BTN / 2) : ty;
    f.pagePrev = box(f.cx - tw / 2 + BTN / 2, y, BTN, BTN); f.pageNext = box(f.cx + tw / 2 - BTN / 2, y, BTN, BTN);
    const bw = (tw - 2 * BTN - 10) / 4; f.tabs = [0, 1, 2, 3].map((i) => box(f.cx - tw / 2 + BTN + 5 + bw * (i + 0.5), y, bw - 4, 46));
  } else { const [bx, by] = project(f, slant(0, -0.44, 0, 0, 0.05)); if (by > t + 84 || f.kind === 'short') f.bookTap = box(bx, by, 0.98 * f.u, 0.44 * f.u); } // tapado por los botones: queda «Recetas»
  return f;
}
