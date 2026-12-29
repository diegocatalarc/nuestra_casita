"""Edificios del pueblo y casas de los vecinos, generados con Blender (ver docs/blender.md).

    python tools/blender/fachadas.py [--blend carpeta]

Escribe src/assets/places/pueblo.glb. Por edificio: `x` (cuerpo), `x.luz` (cristales), `x.lam` (faroles), `x.ok` (lo que solo hay
cuando está abierto: flores, género, cartel) y `x.mal` (lo que solo hay cuando está cerrado: tablones, telarañas, tejas caídas).
Origen en el centro de la huella, frente hacia +Z, pies en y = 0. El kit de construcción (clase Casa) lo usa también casita.py.
"""
import math
import os
import sys
from multiprocessing import get_context

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402
from compacta import compacta  # noqa: E402
from kit import lin  # noqa: E402
from lugares import GOLD, IRON, PI, RAYS, ST, ST2, ST3, TAU, V, W, W2, W3, WHITE, Obra, door, window  # noqa: E402

DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'assets', 'places')
BLOOM = ('#f48aa8', '#ffe27a', '#ffffff', '#c9a6f0', '#ff9a6a')
F0, F1, F2, F3 = (0, 0, 0), (0, PI / 2, 0), (0, PI, 0), (0, -PI / 2, 0)  # frente, derecha, detrás, izquierda
BRICKS = ('#b9705a', '#a9624e', '#c67f66', '#b0695a')


def mix(a, b, k): return np.array(lin(a)) * (1 - k) + np.array(lin(b)) * k


class Casa:
    """Un edificio: huella w × d, muros de altura h. Cada método añade una parte."""
    def __init__(self, name, w, d, h, wall, roof, trim=W2, seed=1, y0=0.12):
        self.name, self.w, self.d, self.h, self.wall, self.roof, self.trim, self.y0 = name, w, d, h, wall, roof, trim, y0
        self.p, self.luz, self.lam, self.ok, self.mal = (Obra(name + s, seed) for s in ('', '.luz', '.lam', '.ok', '.mal')); self.r = self.p.rnd; self.top = y0 + h

    # ---- colocación: punto (x, y) de una fachada → giro y sitio
    def on(self, f, x, y, out=0.0):
        k = [F0, F1, F2, F3].index(f); o = (self.d if k % 2 == 0 else self.w) / 2 + out
        return f, [V(x, y, o), V(o, y, -x), V(-x, y, -o), V(-o, y, x)][k]

    def span(self, f): return self.w if f in (F0, F2) else self.d

    # ---- muros
    def panel(self, f, x0, x1, y0, y1, color, out=0.0, cell=0.6, q=None):
        q = q or self.p; q.at(*self.on(f, 0, 0, out)); nx, ny = max(1, round((x1 - x0) / cell)), max(1, round((y1 - y0) / cell)); L = np.array(lin(color)); X, N, C, F = [], [], [], []
        for j in range(ny + 1):
            for i in range(nx + 1):
                x, y = x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny; t = 0.98 + 0.05 * math.sin(x * 3.1 + y * 2.3) + 0.03 * math.sin(x * 7 - y * 5); X.append((x, y, 0)); N.append((0, 0, 1)); C.append(L * t)
        for j in range(ny):
            for i in range(nx): a = j * (nx + 1) + i; F += [(a, a + 1, a + nx + 2), (a, a + nx + 2, a + nx + 1)]
        q.add(X, N, C, F, 0.0); q.at()

    def walls(self, color=None, sides=(F0, F1, F2, F3), y0=None, y1=None):
        for f in sides: self.panel(f, -self.span(f) / 2, self.span(f) / 2, y0 or self.y0, y1 or self.top, color or self.wall)

    def plinth(self, h=0.42, sides=(F0, F1, F2, F3), cols=(ST2, ST, '#cfc6b8', ST3), rows=2, size=0.42):
        """Zócalo de sillares desiguales."""
        for f in sides:
            L = self.span(f) + 0.1; self.p.at(*self.on(f, 0, 0))
            for r in range(rows):
                x = -L / 2; k = r * 3
                while x < L / 2 - 0.02:
                    s = min(size * self.r.uniform(0.75, 1.3), L / 2 - x); s = L / 2 - x if L / 2 - x - s < 0.14 else s; hh = h / rows
                    self.p.box((x + s / 2, hh * (r + 0.5), 0.02 + 0.025 * self.r.random()), (s * 0.95, hh * 0.93, 0.13), cols[(k * 7 + r) % len(cols)], (0, 0, 0), self.r.uniform(0.9, 1.1), 0.012, 0.96, skip=((2, -1),) + (((1, -1),) if r == 0 else ())); x += s; k += 1
            self.p.at()

    def tim(self, f, L, dep=0.09, color=None, q=None):
        """Vigas de una fachada: [(x0, y0, x1, y1, canto)]."""
        q = q or self.p; q.at(*self.on(f, 0, 0))
        for x0, y0, x1, y1, w in L:
            z = 0.02 + self.r.random() * 0.012; a, b = (x0, y0, z), (x1, y1, z); up = abs(y1 - y0) > 0.9 * math.hypot(x1 - x0, y1 - y0); t = self.r.uniform(0.9, 1.1)
            q.beam(a, b, *((w, dep) if up else (dep, w)), color or self.trim, t)
        q.at()

    def frame(self, sides=(F0, F1, F2, F3), braces=True, mids=0, low=0.46):
        """Entramado: esquinas gruesas, solera, durmiente y tornapuntas curvas."""
        y, t, w, d = self.y0, self.top, self.w, self.d
        for sx in (-1, 1):
            for sz in (-1, 1): self.p.box((sx * w / 2, (y + t) / 2, sz * d / 2), (0.19, t - y, 0.19), self.trim, wob=0.01, tone=self.r.uniform(0.92, 1.08))
        for f in sides:
            L = self.span(f) / 2; V_ = [(-L, t - 0.08, L, t - 0.08, 0.15), (-L, low, L, low, 0.09)]
            for i in range(mids): x = -L + 2 * L * (i + 1) / (mids + 1); V_.append((x, low, x, t, 0.1))
            if braces and f != F2:
                for s in (-1, 1): V_ += [(s * (L - 0.05), t - 0.72, s * (L - 0.16), t - 0.42, 0.08), (s * (L - 0.16), t - 0.42, s * (L - 0.46), t - 0.14, 0.08)]
            self.tim(f, V_)

    def quoins(self, color='#e4dac8', h=0.26):
        """Sillares alternos en las esquinas."""
        n = round((self.top - self.y0) / h); h = (self.top - self.y0) / n
        for sx in (-1, 1):
            for sz in (-1, 1):
                for i in range(n): a, b = (0.42, 0.26) if i % 2 else (0.26, 0.42); self.p.box((sx * (self.w / 2 - a / 2 + 0.035), self.y0 + h * (i + 0.5), sz * (self.d / 2 - b / 2 + 0.035)), (a, h * 0.92, b), color, tone=self.r.uniform(0.92, 1.05), skip=((0, -sx), (2, -sz)))

    def bricks(self, f, n, zone, seed=0):
        """Ladrillos que asoman donde se ha caído el enlucido."""
        self.p.at(*self.on(f, 0, 0)); x0, x1, y0, y1 = zone; cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        for i in range(n): r, c = i // 3, i % 3; self.p.box((cx + (c - 1) * 0.2 + (r % 2) * 0.1, y0 + r * 0.1, 0.004), (0.18, 0.08, 0.03), BRICKS[(i * 5 + seed) % 4], wob=0.006, skip=((2, -1),))
        self.p.at()

    # ---- tejados
    def slope(self, f, L, rows, color=None, tw=0.4, lip=0.05, q=None, alt=None, under=True):
        """Faldón de tejas redondeadas: f(u, v) da el punto (u de −1 a 1 a lo largo del alero, v de 0 a 1 hacia la cumbre), L(v) su largo."""
        q = q or self.p; color = color or self.roof; base, other = np.array(lin(color)), mix(color, alt or '#8a9a55', 0.4 if alt is None else 1); r = self.r
        def nor(u, v): a, b = f(min(u + 0.02, 1), v) - f(max(u - 0.02, -1), v), f(u, min(v + 0.02, 1)) - f(u, max(v - 0.02, 0)); n = np.cross(a, b); n = n / (np.linalg.norm(n) + 1e-9); return n if n[1] > 0 else -n
        for j in range(rows):
            v0, v1 = j / rows, min(1, (j + 1.25) / rows); dv = v1 - v0; n = max(1, round(L(v0) / tw)); off = 0.5 * (j % 2)
            for i in range(n + (1 if off else 0)):
                a, b = max(-1, (i - off) / n * 2 - 1), min(1, (i + 1 - off) / n * 2 - 1)
                if b - a < 0.02: continue
                N = nor((a + b) / 2, (v0 + v1) / 2); g = (b - a) * 0.03; c = (b - a) * 0.26; a += g; b -= g; up = N * (lip + r.random() * 0.018); k = r.uniform(0.86, 1.12); C = (other if r.random() < 0.07 else base) * k
                P = [f(a, v0 + dv * 0.2) + up * 0.9, f(a + c, v0) + up, f(b - c, v0) + up, f(b, v0 + dv * 0.2) + up * 0.9, f(b, v1) + N * 0.004, f(a, v1) + N * 0.004]; t = [1.05, 1.12, 1.12, 1.05, 0.74, 0.74]
                q.add(P, [N] * 6, [C * x for x in t], [(0, 1, 2), (0, 2, 3), (0, 3, 4), (0, 4, 5)] if np.cross(P[2] - P[1], P[3] - P[1]) @ N > 0 else [(0, 2, 1), (0, 3, 2), (0, 4, 3), (0, 5, 4)], 0.0)
                d = f(a, v0) - f(a, min(1, v0 + 0.05)); d = d / np.linalg.norm(d); q.add([P[1] - N * lip * 1.15, P[2] - N * lip * 1.15, P[2], P[1]], [d] * 4, [C * 0.62] * 4, [(0, 1, 2), (0, 2, 3)] if np.cross(P[2] - P[1], N) @ d > 0 else [(0, 2, 1), (0, 3, 2)], 0.0)
        if under:
            for j in range(3):
                for i in range(4):
                    a, b, v0, v1 = -1 + i / 2, -0.5 + i / 2, j / 3, (j + 1) / 3; N = nor((a + b) / 2, (v0 + v1) / 2); X = [f(a, v0), f(b, v0), f(b, v1), f(a, v1)]
                    X = X if len({tuple(np.round(x, 4)) for x in X}) == 4 else [X[0], X[1], X[2]]; q.tri([x - N * 0.02 for x in X], color, 0.42, N, 0.0); q.tri([x - N * 0.06 for x in X], W3, 0.8, -N, 0.0)

    def gable(self, rh, axis='z', over=0.32, sag=0.07, rows=None, color=None, y=None, tw=0.4, alt=None, fill=True, barge=None, q=None):
        """Tejado a dos aguas con la cumbrera algo hundida, aleros levantados, tablas de borde y hastiales."""
        q = q or self.p; y = self.top if y is None else y; w, d = (self.w, self.d) if axis == 'z' else (self.d, self.w); hw, hd = w / 2 + over, d / 2 + over; g = lambda v: rh * (0.74 * v + 0.26 * v * v); M = (lambda x, yy, z: V(x, yy, z)) if axis == 'z' else (lambda x, yy, z: V(z, yy, x))
        P = lambda s: (lambda u, v: M(s * hw * (1 - v), y + g(v) - sag * v * (1 - u * u) - 0.02, hd * u * (1 + 0.05 * v))); rows = rows or max(4, round(math.hypot(hw, rh) / 0.35)); self.prof = lambda x: y + g(max(0, 1 - abs(x) / hw)); self.hw = hw
        for s in (-1, 1): self.slope(P(s), lambda v: 2 * hd, rows, color, tw, q=q, alt=alt)
        q.tube([M(0, y + rh - sag * (1 - u * u) + 0.035, hd * 1.05 * u) for u in np.linspace(-1, 1, 7)], 0.075, color or self.roof, 6, 0.9)
        for e in (-1, 1):
            for s in (-1, 1):
                X = [P(s)(e, v) + M(0, 0.0, e * 0.03) for v in np.linspace(0, 1, 5)]
                for a, b in zip(X, X[1:]): q.beam(a, b + (b - a) * 0.04, 0.06, 0.17, barge or self.trim, self.r.uniform(0.95, 1.08))
            q.ball(M(0, y + rh + 0.09, e * hd * 1.05), 0.075, barge or self.trim, 6, 4)
            if fill:
                n = 8; z = e * d / 2; L = np.array(lin(self.wall))
                for i in range(n):
                    a, b = -w / 2 + w * i / n, -w / 2 + w * (i + 1) / n; ya, yb = self.prof(a) - 0.1, self.prof(b) - 0.1; q.tri([M(a, y - 0.02, z), M(b, y - 0.02, z), M(b, yb, z), M(a, ya, z)], self.wall, 0.98 + 0.03 * math.sin(i * 2), M(0, 0, e), 0.0)
        return P

    def hip(self, rh, over=0.34, rows=None, color=None, y=None, w=None, d=None, tw=0.4, c=(0, 0), flare=0.42, alt=None, tip=0.0, q=None, ridges=True):
        """Tejado a cuatro aguas de perfil curvo. tip = media cumbrera que queda arriba."""
        q = q or self.p; y = self.top if y is None else y; hw, hd = (w or self.w) / 2 + over, (d or self.d) / 2 + over; g = lambda v: rh * ((1 - flare) * v + flare * v * v); C = V(c[0], y, c[1]); rows = rows or max(3, round(math.hypot(min(hw, hd), rh) / 0.35)); tx = max(0, hw - hd) * tip
        for k in range(4):
            sg = 1 if k < 2 else -1; f = (lambda u, v, sg=sg: C + V(u * (hw + (tx - hw) * v), g(v), sg * hd * (1 - v))) if k % 2 == 0 else (lambda u, v, sg=sg: C + V(sg * (hw + (tx - hw) * v), g(v), u * hd * (1 - v)))
            half = hw if k % 2 == 0 else hd; t0 = tx if k % 2 == 0 else 0; self.slope(f, lambda v, h=half, t=t0: max(0.05, 2 * (h + (t - h) * v)), rows, color, tw, q=q, alt=alt)
        if ridges:
            for sx in (-1, 1):
                for sz in (-1, 1): q.tube([C + V(sx * (hw + (tx - hw) * v), g(v) + 0.045, sz * hd * (1 - v)) for v in np.linspace(0, 1, 5)], 0.06, color or self.roof, 5, 0.86)
            if tx > 0.05: q.tube([C + V(-tx, rh + 0.03, 0), C + V(tx, rh + 0.03, 0)], 0.07, color or self.roof, 6, 0.9)
        q.box(C + V(0, -0.03, 0), (2 * hw - 0.3, 0.12, 2 * hd - 0.3), self.trim); self.top_y = y + rh; return C + V(0, rh, 0)

    def finial(self, c, s=1.0, q=None): (q or self.p).lathe([(0.06 * s, -0.04), (0.05 * s, 0.06 * s), (0.11 * s, 0.13 * s), (0.11 * s, 0.2 * s), (0.03 * s, 0.28 * s), (0, 0.46 * s)], 8, GOLD, c=c)

    def chimney(self, x, z, y0, y1, s=0.44, q=None, stone=False):
        q = q or self.p; cols = (ST2, ST, ST3, '#cfc6b8') if stone else BRICKS; q.box((x, (y0 + y1) / 2, z), (s, y1 - y0, s), cols[1], tone=0.8); n = round((y1 - y0) / 0.13)
        for j in range(n):
            for k, (dx, dz) in enumerate(((0, 1), (1, 0), (-1, 0))):
                for e in (-1, 1):
                    if self.r.random() < 0.25: continue
                    o = e * s * 0.25 + (0.05 if j % 2 else -0.05); q.box((x + dx * s / 2 + abs(dz) * o, y0 + (j + 0.5) * (y1 - y0) / n, z + dz * s / 2 + abs(dx) * o), (0.05 if dx else s * 0.42, 0.105, 0.05 if dz else s * 0.42), cols[self.r.randrange(4)], tone=self.r.uniform(0.92, 1.1), skip=((0, -dx), (2, -dz), (1, -1)))
        q.box((x, y1 + 0.03, z), (s + 0.16, 0.09, s + 0.16), ST2); q.box((x, y1 + 0.1, z), (s + 0.04, 0.06, s + 0.04), ST); q.lathe([(0.1, 0.12), (0.12, 0.3), (0.145, 0.32), (0.09, 0.34), (0.08, 0.2)], 8, '#c26a4c', c=(x, y1, z))

    def dormer(self, x, z, y, w=0.72, h=0.5, depth=0.9, q=None, pane=None, rh=0.42):
        """Buhardilla que mira al frente, con su tejadillo de tejas."""
        q = q or self.p; pane = pane or self.luz; q.box((x, y + h / 2, z - depth / 2), (w, h, depth), self.wall, skip=((1, 1), (1, -1), (2, -1))); q.tri([(x - w / 2, y + h, z), (x + w / 2, y + h, z), (x, y + h + rh * 0.8, z)], self.wall, 0.98, (0, 0, 1), 0.0); hw = w / 2 + 0.12
        for s in (-1, 1): self.slope(lambda u, v, s=s: V(x + s * hw * (1 - v), y + h - 0.05 + (rh + 0.02) * v, z - depth / 2 + 0.05 + u * (depth / 2 + 0.07)), lambda v: depth, 2, tw=0.3, q=q, under=False); q.beam((x + s * hw, y + h - 0.05, z + 0.12), (x, y + h + rh - 0.02, z + 0.12), 0.05, 0.1, self.trim)
        q.tube([(x, y + h + rh, z + 0.13), (x, y + h + rh, z - depth)], 0.045, self.roof, 5, 0.9); a, b = w * 0.6, h * 0.74; pane.tri([(x - a / 2, y + h / 2 - b / 2, z + 0.012), (x + a / 2, y + h / 2 - b / 2, z + 0.012), (x + a / 2, y + h / 2 + b / 2, z + 0.012), (x - a / 2, y + h / 2 + b / 2, z + 0.012)], WHITE, 1, (0, 0, 1), 0.0)
        for s in (-1, 1): q.box((x + s * a / 2, y + h / 2, z + 0.015), (0.05, b, 0.06), '#f4ead8'); q.box((x, y + h / 2 + s * b / 2, z + 0.015), (a + 0.08, 0.05, 0.07), '#f4ead8')
        q.box((x, y + h / 2, z + 0.02), (0.03, b, 0.03), '#f4ead8'); q.box((x, y + h / 2, z + 0.02), (a, 0.03, 0.03), '#f4ead8')

    # ---- huecos y adornos
    skin = 0.0  # grosor del revestimiento: las ventanas se apoyan encima

    def win(self, f, x, y=1.38, w=0.52, h=0.62, shutter=None, frame='#f4ead8', box=True, boards=True, lintel=True):
        R, T = self.on(f, x, y, self.skin); window(self.p, self.luz, R, T, w, h, frame, shutter); self.p.at(R, T)
        if lintel: self.p.box((0, h / 2 + 0.085, 0.045), (w + (0.52 if shutter else 0.22), 0.1, 0.12), self.trim, wob=0.008)
        if shutter:
            for s in (-1, 1):
                for i in range(4): self.p.box((s * (w / 2 + 0.12), (i - 1.5) * h / 4.6, 0.05), (0.12, h / 9, 0.025), shutter, (-0.3, 0, 0), 1.12)
        self.p.at(); self.box(f, x, y - h / 2 - 0.15, w + 0.16) if box else None
        if boards:
            m = self.mal; m.at(R, T)
            for a, k in ((0.42, 1.0), (-0.36, 0.86)): m.box((0, 0.04 * a, 0.075 + 0.02 * k), (w + 0.34, 0.1, 0.03), W if k == 1 else W2, (0, 0, a), k, 0.008)
            m.at()

    def box(self, f, x, y, w):
        """Jardinera: con flores si está abierto, seca si no."""
        R, T = self.on(f, x, y); p, o, m, r = self.p, self.ok, self.mal, self.r; p.at(R, T); p.box((0, 0, 0.12), (w, 0.15, 0.19), W2, taper=1.08); p.box((0, 0.075, 0.12), (w + 0.05, 0.03, 0.23), W); p.at(); o.at(R, T); m.at(R, T); n = max(4, round(w / 0.11))
        for i in range(n): u = -w / 2 + w * (i + 0.5) / n; self.leaf(o, (u, 0.08, 0.13 + r.uniform(-.04, .05)), 0.13); self.leaf(o, (u, 0.04, 0.21), 0.12, down=True); i % 3 != 1 and self.bloom(o, (u, 0.19 + r.random() * 0.05, 0.15 + r.uniform(-.05, .06)), BLOOM[(i + int(x * 5)) % 5]); i % 2 and m.beam((u, 0.07, 0.12), (u + r.uniform(-.08, .08), 0.2, 0.16), 0.015, 0.015, '#9a8a52')
        o.at(); m.at()

    def leaf(self, q, c, s, color=None, down=False):
        a = self.r.random() * TAU; d = V(math.sin(a) * 0.6, -1.0 if down else 0.8, 0.45 if down else math.cos(a) * 0.5) * s; w = V(math.cos(a), 0.1, -math.sin(a) * 0.4) * s * 0.56; c = V(*c); q.tri([c, c + d * 0.5 + w, c + d, c + d * 0.5 - w], color or ('#6aa85a', '#5c9a4e', '#82c06a')[self.r.randrange(3)], [0.7, 1, 1.2, 1], (math.sin(a) * 0.3, 0.8, 0.6), 0.0)

    def bloom(self, q, c, color, s=0.062, n=(0, 0.75, 0.65)):
        c, n = V(*c), V(*n) / np.linalg.norm(n); t = np.cross(n, V(1, 0, 0) if abs(n[0]) < 0.8 else V(0, 1, 0)); t /= np.linalg.norm(t); u = np.cross(n, t); k = 6; a0 = self.r.random() * 2
        X = [c] + [c + (t * math.cos(a0 + i / 10 * TAU) + u * math.sin(a0 + i / 10 * TAU)) * s * (1.1 if i % 2 else 0.62) + n * (0.012 if i % 2 else 0) for i in range(10)]; L = np.array(lin(color)); q.add(X, [n] * 11, [L * 0.8] + [L * 1.05] * 10, [(0, 1 + i, 1 + (i + 1) % 10) for i in range(10)], 0.0)
        e = s * 0.3; q.tri([c + n * 0.014 + t * e, c + n * 0.014 + u * e, c + n * 0.014 - t * e, c + n * 0.014 - u * e], GOLD if color != '#ffe27a' else '#e88a4a', 1, n, 0.0)

    def ivy(self, f, x, w, h, n=80, bloom='#f48aa8', side=1):
        """Enredadera que trepa desde el suelo y se abre arriba."""
        R, T = self.on(f, x, 0.05); r = self.r
        for q, dry in ((self.ok, False), (self.mal, True)):
            q.at(R, T)
            for k in range(2): q.tube([(side * w * (0.04 + 0.2 * k * t + 0.25 * t * t), h * t, 0.04) for t in np.linspace(0, 0.95, 5)], 0.02, '#7a5a3a', 4, caps=False)
            for i in range(n if not dry else n // 3):
                t = r.random() ** 0.75; c = side * w * (0.05 + r.random() * (0.25 + 0.75 * t ** 1.4)); s = r.uniform(0.13, 0.19); self.leaf(q, (c, h * t + 0.05, 0.05 + r.random() * 0.06), s, None if not dry else ('#a0905a', '#8a7a4a')[i % 2], down=True)
                if not dry and i % 7 == 0: self.bloom(q, (c, h * t, 0.13), bloom, 0.055, (0, 0.3, 1))
            q.at()

    def door(self, x, color, w=0.72, h=1.42, frame=ST2, out=0.03, steps=2):
        p = self.p; p.at(F0, (x, self.y0, 0)); door(p, self.d / 2 + out, w, h, color, frame=frame, back=0.06); p.box((0, h * 0.72, self.d / 2 + out + 0.004), (0.2, 0.2, 0.01), '#ffe9b0', (0, 0, PI / 4)); p.at(); self.door_x = x
        for i in range(steps): p.box((x, self.y0 - 0.03 - i * 0.05, self.d / 2 + 0.2 + i * 0.24), (w + 0.34 + i * 0.16, 0.1, 0.36), (ST2, ST)[i % 2], wob=0.014)
        z = self.d / 2 + out + 0.05; y = self.y0 + h * 0.5
        for q, c in ((self.ok, '#5fa84f'), (self.mal, '#c9443a')):
            q.beam((x - 0.12, y + 0.1, z), (x, y + 0.24, z), 0.014, 0.014, W3); q.beam((x + 0.12, y + 0.1, z), (x, y + 0.24, z), 0.014, 0.014, W3); q.box((x, y, z), (0.42, 0.22, 0.03), '#fbf3e2', (0, 0, 0.0 if q is self.ok else 0.12)); q.box((x, y, z + 0.018), (0.3, 0.06, 0.01), c, (0, 0, 0.0 if q is self.ok else 0.12))
        self.ok.box((x, self.y0 + 0.035, self.d / 2 + 0.24), (w * 0.8, 0.02, 0.26), '#b86a55')
        self.web(x + w / 2 + 0.2, self.top - 0.3, self.d / 2 + 0.06, 0.3)

    def web(self, x, y, z, s=0.4):
        m = self.mal
        for k in range(4): a = k * PI / 4; d = V(math.cos(a), math.sin(a), 0) * s * 0.7; m.beam(V(x, y, z) - d, V(x, y, z) + d, 0.008, 0.008, '#eceaf2')
        for q in (0.35, 0.62): m.tube([V(x, y, z) + V(math.cos(i * PI / 4), math.sin(i * PI / 4), 0) * s * q for i in range(9)], 0.005, '#eceaf2', 3, caps=False)

    def rubble(self, x, z, n=6):
        """Tejas caídas, hierbajos y una maceta rota."""
        m, r = self.mal, self.r
        for i in range(n): m.box((x + r.uniform(-.5, .5), 0.03 + 0.03 * (i % 2), z + r.uniform(-.2, .25)), (0.2, 0.03, 0.16), self.roof, (r.uniform(-.3, .3), r.random() * 3, r.uniform(-.3, .3)), 0.85)
        for i in range(4): m.tuft((x + r.uniform(-.7, .7), 0, z + r.uniform(-.2, .2)), 5, 0.24, '#a39a58')
        m.lathe([(0.1, 0), (0.15, 0.22), (0.17, 0.24), (0.12, 0.2)], 8, '#b86a55', c=(x - 0.6, 0, z)); m.beam((x - 0.6, 0.2, z), (x - 0.5, 0.52, z + 0.05), 0.02, 0.02, '#8a7a4a')

    def lantern(self, f, x, y=1.62):
        """Farol de pared (la luz va en .lam)."""
        R, T = self.on(f, x, y); p, l = self.p, self.lam; p.at(R, T); l.at(R, T); p.box((0, 0.1, 0.02), (0.07, 0.16, 0.03), IRON); p.tube([(0, 0.12, 0.03), (0, 0.18, 0.1), (0, 0.13, 0.17)], 0.014, IRON, 4)
        l.box((0, 0, 0.17), (0.1, 0.15, 0.1), WHITE, taper=1.2); p.lathe([(0.11, 0.08), (0.03, 0.16), (0, 0.17)], 4, IRON, c=(0, 0, 0.17)); p.box((0, -0.085, 0.17), (0.11, 0.02, 0.11), IRON)
        for sx in (-1, 1): p.beam((sx * 0.055, -0.08, 0.225), (sx * 0.065, 0.08, 0.235), 0.014, 0.014, IRON)
        p.at(); l.at()

    def pot(self, x, z, s=1.0, color='#c97a55', bloom=0, q=None):
        q = q or self.ok; q.lathe([(0.12 * s, 0), (0.17 * s, 0.22 * s), (0.2 * s, 0.24 * s), (0.2 * s, 0.29 * s), (0.14 * s, 0.26 * s)], 9, color, c=(x, 0, z))
        for i in range(12): a = i * 2.4; d = 0.13 * s * math.sqrt((i + 1) / 12); c = (x + math.cos(a) * d, 0.27 * s, z + math.sin(a) * d); self.leaf(q, c, 0.2 * s); i % 2 and self.bloom(q, (c[0], 0.42 * s + 0.05 * (i % 3), c[2]), BLOOM[(bloom + i // 4) % 5], 0.065 * s)

    def shrub(self, x, z, s=0.32, bloom=None, q=None, color='#64a553'):
        q = q or self.ok; r = self.r; q.ball((x, s * 0.75, z), (s * 0.85, s * 0.75, s * 0.85), color, 8, 5, 0.72)
        for i in range(34):
            y = 1 - 1.6 * (i + 0.5) / 34; a = i * 2.39996; e = math.sqrt(1 - y * y); n = V(math.cos(a) * e, y, math.sin(a) * e); c = V(x, s * 0.75, z) + n * s * 0.88; t = np.cross(n, V(0, 1, 0.01)); t /= np.linalg.norm(t); u = np.cross(t, n); k = s * 0.34; q.tri([c - u * k * 0.3 - t * k * 0.6, c - u * k + n * k * 0.5, c - u * k * 0.3 + t * k * 0.6, c + u * k * 0.5], color, 0.95 + 0.25 * y + r.random() * 0.15, n, 0.0)
            if bloom and i % 6 == 1 and y > -0.2: self.bloom(q, c + n * 0.05, bloom, s * 0.2, n)

    def awning(self, x0, x1, y, c1, c2='#fff7ea', out=0.72, q=None):
        """Toldo de rayas con faldilla ondulada (abierto) o recogido (cerrado)."""
        q = q or self.ok; n = round((x1 - x0) / 0.24); z0 = self.d / 2 + 0.05
        for i in range(n):
            a, b = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n; c = c1 if i % 2 == 0 else c2; pr = lambda t: (y - 0.34 * t ** 1.3, z0 + out * t)
            for k in range(3): (y0, za), (y1, zb) = pr(k / 3), pr((k + 1) / 3); X = [(a, y1, zb), (b, y1, zb), (b, y0, za), (a, y0, za)]; q.tri(X, c, 1.06 - 0.04 * k, (0, 1, 0.45), 0.0); q.tri([(x, yy - 0.02, z) for x, yy, z in X], c, 0.7, (0, -1, -0.3), 0.0)
            ye, ze = pr(1); m = (a + b) / 2; X = [(a, ye, ze), (b, ye, ze), (b, ye - 0.1, ze + 0.01), (m, ye - 0.16, ze + 0.015), (a, ye - 0.1, ze + 0.01)]; L = np.array(lin(c)); q.add(X, [V(0, 0.1, 1)] * 5, [L * 0.95] * 5, [(0, 4, 3), (0, 3, 2), (0, 2, 1)], 0.0); q.add([V(*v) - V(0, 0, 0.012) for v in X], [V(0, 0, -1)] * 5, [L * 0.7] * 5, [(0, 3, 4), (0, 2, 3), (0, 1, 2)], 0.0)
        for x in (x0 + 0.05, x1 - 0.05): q.beam((x, y - 0.6, z0 - 0.03), (x, y - 0.36, z0 + out - 0.02), 0.025, 0.025, IRON)
        m = self.mal; m.tube([(x0, y - 0.06, z0 + 0.08), (x1, y - 0.12, z0 + 0.08)], 0.085, mix_hex(c1, '#8d8478', 0.45), 7); m.tri([(x1 - 0.5, y - 0.14, z0 + 0.16), (x1 - 0.1, y - 0.16, z0 + 0.16), (x1 - 0.18, y - 0.5, z0 + 0.12), (x1 - 0.42, y - 0.36, z0 + 0.12)], mix_hex(c1, '#8d8478', 0.45), 0.9, (0, 0, 1), 0.0)

    def sign(self, f, x, y, icon, color='#fbf3e2', r=0.27):
        """Cartel de hierro perpendicular a la fachada, con una figura tallada por las dos caras."""
        R, T = self.on(f, x, y); p = self.p; p.at(R, T); p.tube([(0, 0.18, 0), (0, 0.2, 0.3), (0, 0.18, 0.68)], 0.02, IRON, 5); p.tube([(0, -0.08, 0.02), (0, 0.06, 0.2), (0, 0.17, 0.42)], 0.014, IRON, 4); p.ball((0, 0.18, 0.7), 0.035, GOLD, 6, 4)
        for z in (0.26, 0.54): p.beam((0, 0.18, z), (0, 0.08, z), 0.012, 0.012, IRON)
        A = lambda a, k: V(0, -0.2 + math.sin(a) * r * k, 0.4 + math.cos(a) * r * k)
        for s in (-1, 1):
            X = [A(i / 14 * TAU, 1) + V(s * 0.025, 0, 0) for i in range(14)]; L = np.array(lin(color)); p.add(X, [V(s, 0, 0)] * 14, [L] * 14, [(0, i, i + 1) if s < 0 else (0, i + 1, i) for i in range(1, 13)], 0.0)
        p.tube([A(i / 14 * TAU, 1.0) for i in range(15)], 0.032, self.trim, 5, caps=False)
        for s in (-1, 1): icon(p, V(s * 0.03, -0.2, 0.4), s)
        p.at()

    def board(self, x, y, w, h, color='#fbf3e2', marks=5, out=0.1, ink=W3):
        """Rótulo de la fachada con garabatos de letras."""
        p = self.p; z = self.d / 2 + out; p.box((x, y, z), (w, h, 0.05), color); r = self.r
        for s in (-1, 1): p.box((x, y + s * h / 2, z + 0.01), (w + 0.06, 0.045, 0.07), self.trim); p.box((x + s * w / 2, y, z + 0.01), (0.045, h, 0.07), self.trim)
        p.box((x, y, z + 0.03), (h * 0.4, h * 0.4, 0.012), color, (0, 0, PI / 4), 0.7); p.box((x, y, z + 0.034), (h * 0.26, h * 0.26, 0.012), GOLD, (0, 0, PI / 4))
        for s in (-1, 1):
            for k in range(marks // 2): p.box((x + s * (h * 0.5 + (w * 0.42 - h * 0.5) * (k + 0.5) / (marks // 2)), y + 0.02 * (-1) ** k, z + 0.03), ((w * 0.42 - h * 0.5) / (marks // 2) * 0.7, 0.04, 0.012), ink, (0, 0, 0.25 * (-1) ** k))

    def prune(self, q, near=0.45):
        """Quita las caras enterradas dentro de otras piezas: no se ven y pesan."""
        T = BVHTree.FromPolygons([Vector(v) for v in q.v], q.f); keep = []
        def buried(p, n):
            s = np.cross(n, V(1, 0, 0) if abs(n[0]) < 0.8 else V(0, 0, 1)); s /= np.linalg.norm(s); u = np.cross(n, s); o = Vector(p + n * 0.006); return all(T.ray_cast(o, Vector(s * d[0] + n * d[1] + u * d[2]), near)[3] is not None for d in RAYS[::2])
        for f in q.f:
            P = [V(*q.v[i]) for i in f]; n = V(*q.n[f[0]]); n /= np.linalg.norm(n) + 1e-9; m = sum(P) / 3
            if not all(buried(x, n) for x in [m] + [p * 0.85 + m * 0.15 for p in P]): keep.append(f)
        ids = sorted({i for f in keep for i in f}); at = {i: k for k, i in enumerate(ids)}; q.v, q.n, q.c = [q.v[i] for i in ids], [q.n[i] for i in ids], [q.c[i] for i in ids]; q.f = [tuple(at[i] for i in f) for f in keep]

    def parts(self, reach=0.8, force=0.62):
        self.p.at(); self.prune(self.p)
        self.p.ao(reach, force); self.ok.ao(0.3, 0.45); self.mal.ao(0.3, 0.4, False); return [q for q in (self.p, self.luz, self.lam, self.ok, self.mal) if q.f]


def mix_hex(a, b, k):
    A, B = (tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) for c in (a, b)); return '#%02x%02x%02x' % tuple(round(x * (1 - k) + y * k) for x, y in zip(A, B))


# ------------------------------------------------------------------ figuras de los carteles (en el plano x; s = cara)
def ic_bread(p, c, s):
    p.ball(c, (0.025, 0.1, 0.17), '#d99a52', 10, 6)
    for z in (-0.08, 0, 0.08): p.beam(c + V(s * 0.024, -0.05, z - 0.02), c + V(s * 0.024, 0.06, z + 0.02), 0.012, 0.022, '#f7dca6')
def ic_cup(p, c, s):
    p.box(c + V(0, -0.03, 0), (0.03, 0.13, 0.17), '#d9758a', taper=1.0); p.tube([c + V(0, 0.02, s * 0 + 0.08), c + V(0, 0.01, 0.15), c + V(0, -0.06, 0.14), c + V(0, -0.07, 0.08)], 0.016, '#d9758a', 5); p.box(c + V(0, -0.115, 0), (0.035, 0.02, 0.24), '#8a5f40')
    for z in (-0.04, 0.03): p.tube([c + V(0, 0.06, z), c + V(0, 0.1, z + 0.02), c + V(0, 0.15, z - 0.01)], 0.011, '#b59a8a', 4)
def ic_bag(p, c, s): p.ball(c + V(0, -0.03, 0), (0.025, 0.12, 0.11), '#c99a5a', 9, 5); p.ball(c + V(0, 0.1, 0), (0.025, 0.05, 0.06), '#c99a5a', 8, 4); p.box(c + V(0, 0.07, 0), (0.055, 0.025, 0.09), '#a8443a')
def ic_fish(p, c, s): p.ball(c + V(0, 0, 0.02), (0.022, 0.075, 0.13), '#4f8fb0', 10, 6); p.tri([c + V(0, 0, -0.08), c + V(0, 0.08, -0.18), c + V(0, -0.08, -0.18)], '#4f8fb0', 1, (s, 0, 0), 0.0); p.ball(c + V(s * 0.02, 0.02, 0.09), 0.014, '#2b2024', 5, 3)
def ic_star(p, c, s):
    X = [c + V(0, math.sin(i / 10 * TAU + PI / 2) * (0.16 if i % 2 == 0 else 0.07), math.cos(i / 10 * TAU + PI / 2) * (0.16 if i % 2 == 0 else 0.07)) for i in range(10)]
    for i in range(10): p.tri([c + V(s * 0.02, 0, 0), X[i], X[(i + 1) % 10]], GOLD, 1.0 + 0.1 * (i % 2), (s, 0, 0), 0.0)


# ------------------------------------------------------------------ objetos sueltos
def crate(q, x, z, s, fruit, r, a=0.1, y=0.0):
    q.at((0, a, 0), (x, y, z)); q.box((0, s * 0.3, 0), (s * 0.94, s * 0.6, s * 0.7), W2, tone=0.6)
    for sg in (-1, 1):
        for i in range(3): q.box((0, s * (0.1 + 0.2 * i), sg * s * 0.36), (s, s * 0.16, 0.03), W, tone=0.92 + 0.08 * i); q.box((sg * s * 0.49, s * (0.1 + 0.2 * i), 0), (0.03, s * 0.16, s * 0.72), W, tone=0.95)
    for i in range(3):
        for j in range(2): q.ball(((i - 1) * s * 0.28, s * 0.63, (j - 0.5) * s * 0.3), s * 0.16, fruit, 6, 4, r.uniform(0.88, 1.12))
    q.at()
def barrel(q, x, z, r, h, y=0.0):
    q.lathe([(r * 0.82, 0), (r, h * 0.33), (r, h * 0.67), (r * 0.82, h), (0, h - 0.02)], 10, W, c=(x, y, z))
    for t in (0.2, 0.74): q.lathe([(r * 0.965, h * t), (r * 0.985, h * (t + 0.07))], 10, IRON, c=(x, y, z))
def loaf(q, c, s=0.12): q.ball(c, (s, s * 0.6, s * 0.65), '#d99a52', 7, 4, y0=-0.4); q.box(V(*c) + V(0, s * 0.56, 0), (s * 1.1, 0.012, 0.02), '#f7dca6')


# ================================================================== el pueblo
def bakery():
    c = Casa('bakery', 3, 3, 2.0, '#f6d9a8', '#cd6438', seed=3); c.plinth(); c.walls(); c.frame(); P = c.gable(1.55, 'z'); p = c.p
    c.win(F0, -0.72, 1.24, 1.0, 0.82, box=False); c.door(0.62, '#a8603a'); c.awning(-1.42, 1.42, 2.12, '#dd5a45', out=0.7)
    c.win(F1, 0.72, shutter='#e0954f'); c.win(F3, 0, shutter='#e0954f'); c.win(F2, 0, box=False, boards=False)
    # escaparate: baldas con pan
    for y in (0.93, 1.2): c.ok.box((-0.72, y, 1.56), (0.96, 0.025, 0.1), W)
    for i in range(4): loaf(c.ok, (-1.06 + i * 0.23, 0.99, 1.57), 0.09)
    for i in range(3): c.ok.ball((-1.0 + i * 0.28, 1.27, 1.57), (0.07, 0.06, 0.05), ('#c97a45', '#e8b06a', '#d98a8a')[i], 7, 4)
    # hastial: ventanuco redondo y espigas
    p.at(F0, (0, 2.78, 1.5)); c.luz.at(F0, (0, 2.78, 1.51)); [c.luz.tri([(0, 0, 0), (math.cos(i / 12 * TAU) * 0.2, math.sin(i / 12 * TAU) * 0.2, 0), (math.cos((i + 1) / 12 * TAU) * 0.2, math.sin((i + 1) / 12 * TAU) * 0.2, 0)], WHITE, 1, (0, 0, 1), 0.0) for i in range(12)]; c.luz.at()
    p.tube([(math.cos(i / 12 * TAU) * 0.22, math.sin(i / 12 * TAU) * 0.22, 0.03) for i in range(13)], 0.04, W3, 5, caps=False); p.box((0, 0, 0.03), (0.4, 0.03, 0.02), W3); p.box((0, 0, 0.03), (0.03, 0.4, 0.02), W3); p.at()
    c.tim(F0, [(-1.5, 2.3, 1.5, 2.3, 0.11), (-0.62, 2.3, -0.62, 2.95, 0.09), (0.62, 2.3, 0.62, 2.95, 0.09)])
    # horno de leña que asoma por la derecha, con su chimenea
    p.box((1.62, 0.36, -0.6), (0.5, 0.72, 1.15), ST, wob=0.02)
    for i in range(9): p.box((1.88, 0.14 + (i // 3) * 0.23, -1.0 + (i % 3) * 0.39 + 0.05 * (i // 3 % 2)), (0.06, 0.2, 0.36), (ST2, ST3, '#cfc6b8')[i * 5 % 3], wob=0.01)
    p.at((0, 0, 0), (1.5, 0, -0.6)); p.ball((0, 0.72, 0), (0.4, 0.55, 0.5), '#8a5040', 10, 4, y0=0.0)
    c.slope(lambda u, v: V(math.cos(u * PI) * 0.46 * math.cos(v * 1.45), 0.7 + 0.62 * math.sin(v * 1.45), math.sin(u * PI) * 0.56 * math.cos(v * 1.45)), lambda v: 3.2 * math.cos(v * 1.45), 6, '#b9705a', 0.27, 0.025, alt='#d08a70', under=False)
    p.at()
    c.chimney(0.92, -0.62, 2.1, 3.75, 0.5); c.sign(F0, 1.32, 2.32, ic_bread); c.lantern(F0, 1.18, 1.5); c.bricks(F1, 7, (-0.5, -0.1, 0.62, 0.9)); c.ivy(F1, -1.4, 0.8, 1.9, 60, '#ffe27a')
    # carrito del pan
    q = c.ok; q.at((0, 0.12, 0), (-1.0, 0, 2.15)); q.box((0, 0.42, 0), (0.92, 0.06, 0.5), W); [q.box((sx * 0.4, 0.2, sz * 0.2), (0.06, 0.42, 0.06), W2) for sx in (-1, 1) for sz in (-1, 1)]; q.box((0, 0.5, -0.18), (0.92, 0.1, 0.04), W2); q.box((0, 0.46, 0.05), (0.88, 0.02, 0.4), '#fff7ea')
    for i in range(6): loaf(q, (-0.3 + (i % 3) * 0.3, 0.52, -0.05 + (i // 3) * 0.2), 0.12)
    q.at(); c.pot(1.38, 1.85, 0.9, bloom=1); c.rubble(-0.8, 1.95); return c


def hall():
    c = Casa('hall', 6, 4, 2.7, '#efe3cf', '#66789c', trim='#cbb894', seed=5); WH = '#fbf4e6'; c.plinth(0.5, cols=('#d6cdbb', '#c9bfae', '#e0d8c8')); c.walls(); c.quoins(); p = c.p
    t = c.hip(1.25, 0.36, tip=0.9, flare=0.3, tw=0.4, alt='#7f90b0'); y = c.top
    p.box((0, y - 0.16, 0), (6.2, 0.12, 4.2), WH); [p.box((-2.95 + i * 0.295, y - 0.29, 2.06), (0.13, 0.12, 0.1), WH) for i in range(21)]; [p.box((3.06, y - 0.29, -1.9 + i * 0.29), (0.1, 0.12, 0.13), WH) for i in range(14)]
    # ventanas altas con arco, abajo y a los lados
    def arch(f, x, y0, w=0.5, h=1.15):
        R, T = c.on(f, x, y0); p.at(R, T); c.luz.at(R, T); n = 8; r = w / 2; X = [(-r, 0, 0.012), (r, 0, 0.012)] + [(math.cos(i / n * PI) * r, h - r + math.sin(i / n * PI) * r, 0.012) for i in range(n + 1)]; c.luz.add([V(*q) for q in X], [V(0, 0, 1)] * len(X), [V(1, 1, 1)] * len(X), [(0, i, i + 1) for i in range(1, len(X) - 1)], 0.0)
        for s in (-1, 1): p.box((s * (r + 0.05), (h - r) / 2, 0.03), (0.11, h - r, 0.1), WH)
        for i in range(5): a = PI * (i + 0.5) / 5; p.box((math.cos(a) * (r + 0.05), h - r + math.sin(a) * (r + 0.05), 0.03), (0.12, PI * r / 4.2, 0.1 + 0.03 * (i == 2)), WH, (0, 0, a), 1 if i != 2 else 0.94)
        p.box((0, h * 0.48, 0.02), (0.03, h * 0.96, 0.03), '#8d9ab5'); [p.box((0, q, 0.02), (w, 0.03, 0.03), '#8d9ab5') for q in (0.35, 0.72)]; p.box((0, -0.05, 0.06), (w + 0.3, 0.08, 0.18), WH); p.at(); c.luz.at()
        m = c.mal; m.at(R, T); m.box((0, 0.5, 0.09), (w + 0.36, 0.1, 0.03), W, (0, 0, 0.5)); m.box((0, 0.5, 0.11), (w + 0.36, 0.1, 0.03), W2, (0, 0, -0.45)); m.at()
    for x in (-2.45, -1.27, 1.27, 2.45): arch(F0, x, 0.95)
    for f in (F1, F3): [arch(f, x, 0.95) for x in (-1.15, 0, 1.15)]
    for x in (-1.9, 0, 1.9): arch(F2, x, 0.95)
    # pórtico: columnas, entablamento, frontón y escalinata
    z = 2.62
    for x in (-1.85, -0.75, 0.75, 1.85):
        p.lathe([(0.2, 0.3), (0.2, 0.4), (0.15, 0.44), (0.158, 1.0), (0.145, 1.7), (0.128, 2.4), (0.17, 2.46), (0.17, 2.52)], 12, WH, c=(x, 0, z)); p.box((x, 0.33, z), (0.44, 0.1, 0.44), WH); p.box((x, 2.55, z), (0.4, 0.08, 0.4), WH)
    p.box((0, 0.16, 2.45), (4.6, 0.3, 0.95), '#d6cdbb')
    for i in range(3): p.box((0, 0.2 - i * 0.09, 3.02 + i * 0.16), (3.0 + i * 0.24, 0.13, 0.24), ('#e0d8c8', '#d0c6b4')[i % 2])
    p.box((0, 2.72, 2.42), (4.35, 0.26, 0.9), WH); p.box((0, 2.88, 2.44), (4.55, 0.08, 1.0), '#e6dac4')
    hw = 2.28; H = 0.86; zf = 2.82; p.tri([(-hw + 0.1, 2.92, zf), (hw - 0.1, 2.92, zf), (0, 2.92 + H, zf)], '#dccfb6', 0.96, (0, 0, 1), 0.0)
    for s in (-1, 1): p.beam((s * hw, 2.93, 2.45), (0, 2.96 + H, 2.45), 0.98, 0.1, '#e9dec9'); c.slope(lambda u, v, s=s: V(s * (hw + 0.08) * (1 - v), 3.0 + (H + 0.02) * v, 2.18 + u * 0.72), lambda v: 1.44, 6, tw=0.38, lip=0.04, under=False)
    p.tube([(0, 3.02 + H, 1.4), (0, 3.02 + H, 2.94)], 0.06, c.roof, 5, 0.9); p.ball((0, 3.24, zf + 0.02), (0.2, 0.2, 0.05), GOLD, 12, 5)
    for s in (-1, 1): [p.ball((s * (0.36 + i * 0.17), 3.13 + 0.03 * (2 - i), zf + 0.01), (0.1, 0.055, 0.03), '#8fae6a', 6, 4) for i in range(5)]
    c.door(0, '#3f5478', 0.86, 1.62, WH, steps=0); [c.lantern(F0, x, 1.72) for x in (-0.68, 0.68)]
    # linterna del tejado con cúpula y asta
    b = t + V(0, -0.22, 0); p.box(b + V(0, 0.12, 0), (0.86, 0.3, 0.86), WH); p.box(b + V(0, 0.5, 0), (0.6, 0.5, 0.6), '#4a5674'); [p.box(b + V(sx * 0.3, 0.5, sz * 0.3), (0.13, 0.52, 0.13), WH) for sx in (-1, 1) for sz in (-1, 1)]; p.box(b + V(0, 0.8, 0), (0.86, 0.1, 0.86), WH)
    p.lathe([(0.42, 0.85), (0.4, 0.98), (0.3, 1.14), (0.14, 1.24), (0.05, 1.28)], 12, c.roof, c=b); p.tube([b + V(0, 1.24, 0), b + V(0, 2.3, 0)], 0.025, IRON, 5); p.ball(b + V(0, 2.32, 0), 0.05, GOLD, 6, 4)
    for s in (-1, 1): c.shrub(s * 2.62, 2.5, 0.34, '#ffffff' if s > 0 else '#f48aa8'); c.pot(s * 1.62, 3.32, 1.1, '#d6cdbb', bloom=s + 1)
    for x in (-2.6, 2.6): c.mal.tuft((x, 0, 2.4), 8, 0.4, '#a39a58')
    c.rubble(1.9, 3.35); return c


def clock():
    c = Casa('clock', 2, 2, 4.3, '#cfa587', '#7d5648', trim='#8a5e4a', seed=7, y0=0.2); p = c.p; H = c.top; c.plinth(0.95, rows=4, size=0.46); c.walls(); c.quoins('#dccbb4', 0.3)
    for f in (F0, F1, F3): c.bricks(f, 8, (0.1, 0.6, 1.55, 1.9), 1); c.bricks(f, 6, (-0.7, -0.3, 2.45, 2.7), 2)
    c.door(0, '#6b4630', 0.74, 1.4); p.box((0, 2.0, 1.03), (2.14, 0.1, 0.12), '#dccbb4'); p.box((1.03, 2.0, 0), (0.12, 0.1, 2.14), '#dccbb4')
    # esferas (las manecillas las mueve el juego)
    for f in (F0, F1, F2, F3):
        R, T = c.on(f, 0, 3.7); p.at(R, T); Q = lambda a, r, z: V(math.sin(a) * r, math.cos(a) * r, z); n = 24; L = np.array(lin('#fbf4e4')); p.add([V(0, 0, 0.05)] + [Q(i / n * TAU, 0.56, 0.05) for i in range(n)], [V(0, 0, 1)] * (n + 1), [L] + [L * 0.93] * n, [(0, 1 + (i + 1) % n, 1 + i) for i in range(n)], 0.0)
        p.tube([Q(i / n * TAU, 0.6, 0.05) for i in range(n + 1)], 0.06, GOLD, 6, 0.86, caps=False); [p.box(Q(i / 12 * TAU, 0.47, 0.056), (0.035 if i % 3 else 0.05, 0.08 if i % 3 else 0.13, 0.01), W3, (0, 0, -i / 12 * TAU)) for i in range(12)]; p.at()
    for s in (-1, 1): p.at(F1, (1.0, 2.55, s * 0.0)) if s > 0 else None
    p.at(); c.win(F1, 0, 1.35, 0.36, 0.62, box=False); c.win(F0, 0, 2.58, 0.36, 0.56, box=True); c.win(F3, 0, 1.6, 0.36, 0.6, box=False)
    # cornisa con ménsulas, campanario de arcos y tejado de aguja
    p.box((0, H + 0.02, 0), (2.2, 0.12, 2.2), '#dccbb4'); p.box((0, H + 0.2, 0), (2.5, 0.14, 2.5), '#e8dac4')
    for k in range(5):
        for a, b in ((k * 0.48 - 0.96, 1.14), ): p.box((a, H + 0.08, b), (0.13, 0.16, 0.2), '#dccbb4'); p.box((b, H + 0.08, a), (0.2, 0.16, 0.13), '#dccbb4'); p.box((-b, H + 0.08, a), (0.2, 0.16, 0.13), '#dccbb4')
    y = H + 0.27; p.box((0, y + 0.1, 0), (1.7, 0.2, 1.7), '#cfa587')
    for sx in (-1, 1):
        for sz in (-1, 1): p.box((sx * 0.72, y + 0.62, sz * 0.72), (0.26, 0.9, 0.26), '#cfa587', wob=0.008)
    for f in range(4):
        a = f * PI / 2; p.at((0, a, 0), (0, y, 0)); [p.box((math.cos(PI * (i + 0.5) / 5) * 0.56, 0.72 + math.sin(PI * (i + 0.5) / 5) * 0.4, 0.74), (0.18, 0.34, 0.2), '#dccbb4', (0, 0, PI * (i + 0.5) / 5), 0.94 + 0.08 * (i % 2)) for i in range(5)]; p.box((0, 1.16, 0.72), (1.6, 0.16, 0.24), '#cfa587'); p.box((0, 0.3, 0.74), (1.2, 0.05, 0.06), IRON); [p.box(((i - 2) * 0.22, 0.24, 0.74), (0.025, 0.16, 0.025), IRON) for i in range(5)]
    p.at(); p.lathe([(0.34, 0.42), (0.31, 0.5), (0.22, 0.66), (0.19, 0.84), (0.1, 0.95), (0, 0.97)], 12, GOLD, c=(0, y, 0)); p.lathe([(0.0, 0.44), (0.32, 0.44)], 12, '#7a5a20', c=(0, y, 0)); p.ball((0, y + 0.4, 0), 0.07, IRON, 6, 4); p.box((0, y + 1.03, 0), (1.4, 0.09, 0.09), W3)
    e = c.hip(1.75, 0.2, y=y + 1.24, w=1.7, d=1.7, flare=0.55, tw=0.32); c.finial(e, 1.2); p.tube([e + V(0, 0.4, 0), e + V(0, 0.95, 0)], 0.016, IRON, 4); p.beam(e + V(-0.25, 0.75, 0), e + V(0.28, 0.75, 0), 0.02, 0.02, IRON); p.tri([e + V(0.24, 0.85, 0), e + V(0.42, 0.75, 0), e + V(0.24, 0.65, 0)], GOLD, 1, (0, 0, 1), 0.0); p.tri([e + V(-0.4, 0.88, 0), e + V(-0.2, 0.75, 0), e + V(-0.4, 0.62, 0)], GOLD, 1, (0, 0, 1), 0.0)
    c.lantern(F0, 0.62, 1.55); c.lantern(F0, -0.62, 1.55); c.ivy(F1, 0.95, 1.1, 2.7, 80, '#f48aa8', -1); c.pot(-0.78, 1.35, 0.9, bloom=0); c.pot(0.8, 1.35, 0.9, bloom=3)
    m = c.mal; m.box((0, 3.7, 1.1), (0.95, 0.1, 0.03), W, (0, 0, 0.7)); m.box((0, 3.7, 1.13), (0.95, 0.1, 0.03), W2, (0, 0, -0.65)); c.web(-0.6, 4.35, 1.08, 0.35); c.rubble(0.3, 1.5, 4); return c


def school():
    c = Casa('school', 5, 3, 2.0, '#f2d27a', '#5f9f58', trim='#8a5a38', seed=9); c.plinth(); c.walls(); c.frame(mids=0); c.gable(1.5, 'x', alt='#86bb6a'); p = c.p
    for x in (-1.9, -1.05, 1.05, 1.9): c.win(F0, x, 1.32, 0.54, 0.78, box=False)
    for f in (F1, F3): [c.win(f, x, 1.34, 0.5, 0.66, '#4f9088') for x in (-0.62, 0.62)]
    for x in (-1.6, 0, 1.6): c.win(F2, x, box=False, boards=False)
    for f, s in ((F1, 1), (F3, -1)): c.tim(f, [(-1.5, 2.3, 1.5, 2.3, 0.11), (0, 2.3, 0, 3.4, 0.1), (-0.7, 2.3, -0.7, 2.85, 0.08), (0.7, 2.3, 0.7, 2.85, 0.08)])
    # zaguán con su hastial, reloj de sol, puerta doble y rótulo
    q = Casa('x', 1.5, 1.0, 1.9, '#fbf0d6', c.roof, c.trim, 4); q.p, q.luz, q.ok, q.mal, q.lam, q.r = c.p, c.luz, c.ok, c.mal, c.lam, c.r; P0 = c.p.at
    b = len(p.v); b2 = len(c.ok.v), len(c.mal.v); q.walls(sides=(F0, F1, F3)); q.gable(0.95, 'z', 0.2, 0.03, rows=4, tw=0.32); q.frame((F0, F1, F3), braces=False); q.door(0, '#c9443a', 0.78, 1.46, W3, steps=2); q.board(0, 1.92, 1.1, 0.26, marks=7)
    for o, i in ((p, b), (c.ok, b2[0]), (c.mal, b2[1])): o.v[i:] = [(v[0], v[1], v[2] + 1.45) for v in o.v[i:]]
    p.at(F0, (0, 2.42, 1.97)); ic = V(0, 0, 0); p.ball((0, 0, 0), (0.15, 0.15, 0.03), GOLD, 10, 4); [p.beam((math.cos(a) * 0.18, math.sin(a) * 0.18, 0.01), (math.cos(a) * 0.25, math.sin(a) * 0.25, 0.01), 0.02, 0.03, GOLD) for a in [i / 8 * TAU for i in range(8)]]; p.at()
    # espadaña con campana
    y = 3.42; p.box((0, y + 0.14, 0), (0.86, 0.34, 0.86), '#fbf0d6'); [p.box((sx * 0.32, y + 0.58, sz * 0.32), (0.13, 0.62, 0.13), '#fbf0d6') for sx in (-1, 1) for sz in (-1, 1)]; p.lathe([(0.2, 0.36), (0.18, 0.42), (0.12, 0.54), (0.1, 0.64), (0, 0.68)], 10, GOLD, c=(0, y, 0)); p.box((0, y + 0.72, 0), (0.6, 0.05, 0.05), W3)
    e = c.hip(0.85, 0.16, y=y + 0.92, w=0.8, d=0.8, color='#d9584c', flare=0.45, tw=0.28, rows=4); c.finial(e, 0.8); c.chimney(1.55, -0.5, 2.7, 3.95, 0.42)
    p.tube([(3.0, 0, 1.3), (3.0, 2.5, 1.3)], 0.03, '#d6d2c8', 6); p.ball((3.0, 2.53, 1.3), 0.05, GOLD, 6, 4)
    # pizarra, rayuela y macetas del patio
    o = c.ok; o.at((-0.18, 0.25, 0), (-1.5, 0.02, 2.05)); o.box((0, 0.42, 0), (0.72, 0.52, 0.04), '#35564a'); [o.box((s * 0.38, 0.38, 0), (0.05, 0.76, 0.05), W) for s in (-1, 1)]; o.box((0, 0.7, 0), (0.8, 0.05, 0.06), W); [o.box((-0.15 + i * 0.1, 0.5 - (i % 2) * 0.12, 0.024), (0.08, 0.02, 0.004), WHITE) for i in range(4)]; o.at()
    c.pot(1.25, 1.85, 0.9, '#6aa0c8', 1); c.pot(1.75, 1.85, 0.9, '#e0785a', 2); c.pot(2.25, 1.85, 0.9, '#8fbf6a', 3); c.ivy(F3, 1.3, 0.9, 1.8, 40, '#ffffff', -1); c.rubble(1.8, 1.95); return c


def chapel():
    c = Casa('chapel', 3, 4, 2.2, '#f7f1e6', '#75503f', trim='#cdbd9f', seed=11); c.plinth(0.46); c.walls(); c.quoins('#ddd0b9'); c.gable(1.75, 'z', 0.24); p = c.p; GL = ('#e8706a', '#6aa6dc', '#f2c94c', '#7fc07a', '#b98ae0')
    def lancet(f, x, y, w, h):  # vidriera de colores: brilla de noche con WINMAT teñido por vértice
        R, T = c.on(f, x, y); L = c.luz; L.at(R, T); p.at(R, T); r = w / 2
        top = lambda q: h - w * 0.9 * abs(q / r) ** 1.5
        for i in range(2):
            for j in range(4): a, b = (-r, 0) if i == 0 else (0, r); y0, y1 = h * 0.62 * j / 4, h * 0.62 * (j + 1) / 4; L.tri([(a, y0, 0.012), (b, y0, 0.012), (b, y1, 0.012), (a, y1, 0.012)], GL[(i * 2 + j * 3) % 5], 1.25, (0, 0, 1), 0.0)
        for i in range(4): a, b = -r + w * i / 4, -r + w * (i + 1) / 4; L.tri([(a, h * 0.62, 0.012), (b, h * 0.62, 0.012), (b, max(h * 0.62, top(b)), 0.012), (a, max(h * 0.62, top(a)), 0.012)], GL[(i * 2 + 1) % 5], 1.25, (0, 0, 1), 0.0)
        for s in (-1, 1): p.box((s * (r + 0.04), h * 0.31, 0.03), (0.09, h * 0.64, 0.1), '#ddd0b9'); p.beam((s * (r + 0.05), h * 0.6, 0.03), (s * r * 0.72, h * 0.86, 0.03), 0.1, 0.09, '#ddd0b9'); p.beam((s * r * 0.8, h * 0.84, 0.03), (0, h * 1.05, 0.03), 0.1, 0.09, '#ddd0b9')
        p.box((0, h * 0.45, 0.02), (0.025, h * 0.9, 0.025), IRON); [p.box((0, h * k, 0.02), (w, 0.02, 0.025), IRON) for k in (0.155, 0.31, 0.465, 0.62)]; p.box((0, -0.05, 0.06), (w + 0.24, 0.08, 0.17), '#ddd0b9'); p.at(); L.at()
        m = c.mal; m.at(R, T); m.box((0, h * 0.45, 0.09), (w + 0.34, 0.1, 0.03), W, (0, 0, 0.5)); m.at()
    for f in (F1, F3):
        for x in (-1.2, 0, 1.2): lancet(f, x, 0.9, 0.4, 1.1)
        for x in (-0.6, 0.6): R, T = c.on(f, x, 0); p.at(R, T); p.box((0, 0.75, 0.12), (0.26, 1.5, 0.26), '#ece2d0', wob=0.01); p.tri([(-0.13, 1.5, 0.25), (0.13, 1.5, 0.25), (0.13, 1.85, 0.0), (-0.13, 1.85, 0.0)], '#ddd0b9', 1.05, (0, 0.6, 0.8), 0.0); p.at()
    for x in (-1.08, 1.08): lancet(F0, x, 0.92, 0.36, 1.05)
    # torre del campanario adelantada, con rosetón, arcos y aguja
    z = 1.62; p.box((0, 2.15, z), (1.32, 4.1, 1.0), '#f7f1e6'); s_ = 0.66
    for sx in (-1, 1): [p.box((sx * 0.62, 0.3 + i * 0.29, 2.09), (0.22 if i % 2 else 0.32, 0.26, 0.1), '#ddd0b9', tone=0.94 + 0.08 * (i % 3) / 2) for i in range(13)]
    for y in (3.12, 4.2): p.box((0, y, z), (1.48, 0.1, 1.16), '#ddd0b9')
    R0 = c.d; c.d = 4.24; c.door(0, '#5a3e58', 0.76, 1.5, '#ddd0b9', steps=2); c.d = R0
    L = c.luz; L.at(F0, (0, 2.45, 2.132)); p.at(F0, (0, 2.45, 2.12))
    for i in range(12): a, b = i / 12 * TAU, (i + 1) / 12 * TAU; L.tri([(0, 0, 0), (math.cos(a) * 0.32, math.sin(a) * 0.32, 0), (math.cos(b) * 0.32, math.sin(b) * 0.32, 0)], GL[i % 5], 1.25, (0, 0, 1), 0.0)
    p.tube([(math.cos(i / 14 * TAU) * 0.35, math.sin(i / 14 * TAU) * 0.35, 0.02) for i in range(15)], 0.05, '#ddd0b9', 6, caps=False); [p.box((0, 0, 0.022), (0.66, 0.022, 0.02), IRON, (0, 0, k * PI / 3)) for k in range(3)]; p.ball((0, 0, 0.03), (0.07, 0.07, 0.02), GOLD, 7, 4); p.at(); L.at()
    for f in range(4):  # huecos del campanario
        a = f * PI / 2; o = 0.5 if f % 2 == 0 else 0.66; p.at((0, a, 0), (0, 3.62, z)); p.box((0, 0, o), (0.44, 0.66, 0.03), '#3a2c34'); p.ball((0, 0.33, o), (0.22, 0.17, 0.015), '#3a2c34', 10, 4); [p.box((sx * 0.25, 0.0, o + 0.02), (0.08, 0.72, 0.07), '#ddd0b9') for sx in (-1, 1)]; [p.box((math.cos(PI * (i + 0.5) / 5) * 0.25, 0.34 + math.sin(PI * (i + 0.5) / 5) * 0.2, o + 0.02), (0.08, 0.17, 0.08), '#ddd0b9', (0, 0, PI * (i + 0.5) / 5)) for i in range(5)]; p.box((0, -0.36, o + 0.05), (0.62, 0.06, 0.14), '#ddd0b9')
    p.at(); p.lathe([(0.17, 0), (0.15, 0.06), (0.1, 0.2), (0.07, 0.28), (0, 0.3)], 9, GOLD, c=(0, 3.5, z + 0.52))
    e = c.hip(1.75, 0.16, y=4.26, w=1.32, d=1.0, c=(0, z), color='#6a5478', flare=0.5, tw=0.3, rows=6); p.ball(e + V(0, 0.02, 0), 0.08, GOLD, 8, 5); p.box(e + V(0, 0.34, 0), (0.05, 0.6, 0.05), GOLD); p.box(e + V(0, 0.42, 0), (0.3, 0.05, 0.05), GOLD)
    for s in (-1, 1): c.shrub(s * 1.2, 2.36, 0.3, '#ffffff'); c.pot(s * 0.62, 2.62, 0.85, '#ddd0b9', 2)
    o = c.ok
    c.ivy(F1, -1.75, 0.7, 2.0, 50, '#ffffff'); c.rubble(-1.0, 2.55, 4); return c


def store():
    c = Casa('store', 4, 3, 2.0, '#a6d09c', '#80553a', trim='#7a4f34', seed=13); c.plinth(); c.walls(); c.frame(); c.gable(1.55, 'x', alt='#9a6a48'); p = c.p
    c.win(F0, -0.75, 1.24, 1.5, 0.84, box=False); c.door(1.0, '#4f7a4a'); c.awning(-1.85, 1.75, 2.1, '#4f9a4a', out=0.72)
    c.win(F1, 0.0, shutter='#3f7a4a'); c.win(F3, 0.0, shutter='#3f7a4a'); [c.win(F2, x, box=False, boards=False) for x in (-1, 1)]; c.dormer(-0.75, 1.12, 2.58, 0.86, 0.52, 1.0)
    for f in (F1, F3): c.tim(f, [(-1.5, 2.3, 1.5, 2.3, 0.11), (0, 2.3, 0, 3.4, 0.1), (-0.75, 2.3, -0.4, 2.95, 0.08), (0.75, 2.3, 0.4, 2.95, 0.08)])
    for y in (0.94, 1.22): c.ok.box((-0.75, y, 1.56), (1.44, 0.025, 0.1), W)
    for i in range(7): c.ok.lathe([(0.06, 0), (0.065, 0.13), (0.04, 0.16), (0, 0.17)], 7, ('#e8906a', '#f2c94c', '#8fc0de', '#d96a7a', '#8fbf6a')[i % 5], c=(-1.35 + i * 0.2, 0.955 if i % 2 else 1.235, 1.57))
    c.chimney(1.35, -0.55, 2.7, 4.0); c.sign(F0, 1.68, 2.32, ic_bag); c.lantern(F0, 1.62, 1.5); c.bricks(F1, 8, (-1.1, -0.6, 0.62, 0.9), 2)
    p.box((-0.55, 2.38, 1.78), (1.9, 0.38, 0.06), '#fbf3e2'); D = c.d; c.d = 3.36; c.board(-0.55, 2.38, 1.9, 0.36, marks=9); c.d = D
    r = c.r
    for q in (c.ok, ): crate(q, -1.45, 2.3, 0.5, '#d9463c', r); crate(q, -0.9, 2.4, 0.46, '#f0a040', r, -0.2); crate(q, -1.2, 2.32, 0.42, '#8fbf4a', r, 0.3, 0.33); crate(q, -0.3, 2.35, 0.44, '#8a5aa8', r, 0.05)
    barrel(p, -1.95, 1.95, 0.23, 0.6); barrel(p, 1.85, 1.95, 0.22, 0.56); q = c.ok
    [q.beam((1.85 + (i - 1) * 0.06, 0.5, 1.95), (1.85 + (i - 1) * 0.18, 1.25, 1.95 - 0.1 * i), 0.025, 0.025, W) for i in range(3)]; q.box((1.66, 1.2, 1.95), (0.2, 0.1, 0.05), '#c9a24a'); q.box((2.0, 1.22, 1.76), (0.16, 0.18, 0.03), '#a8b0ba')
    for i in range(5): c.ok.tube([(-1.75 + i * 0.12, 1.75, 1.62), (-1.75 + i * 0.12, 1.55 - 0.03 * (i % 2), 1.63)], [0.03, 0.045], ('#e07a4a', '#c9443a')[i % 2], 5)
    crate(c.mal, -1.3, 2.25, 0.48, '#8a7a5a', r, 0.4); c.rubble(-0.3, 2.1, 7); return c


def cafe():
    c = Casa('cafe', 3, 3, 2.0, '#f7d6de', '#d27f86', trim='#8a5a58', seed=15); c.plinth(cols=('#dccfc6', '#cfc0b8', '#e6dbd2')); c.walls(); c.frame(braces=False); p = c.p; e = c.hip(1.75, 0.34, flare=0.55, alt='#e2a0a0'); c.finial(e)
    c.door(0.62, '#b9677c', frame='#f4ead8'); c.win(F0, -0.62, 1.34, 0.86, 0.74); [c.win(f, 0, 1.38, 0.74, 0.7, '#b0688a') for f in (F1, F3)]; c.win(F2, 0, boards=False, box=False); c.dormer(-0.5, 1.16, 2.48, 0.74, 0.46, 0.9); c.chimney(0.78, -0.6, 2.7, 3.95, 0.42)
    c.sign(F0, 1.3, 2.0, ic_cup); c.lantern(F0, 0.06, 1.55); p.box((-0.62, 2.0, 1.56), (1.0, 0.26, 0.05), '#fbf3e2'); D = c.d; c.d = 3.0; c.board(-0.62, 2.0, 1.0, 0.24, marks=4, out=0.08); c.d = D; c.ivy(F1, -1.4, 0.9, 2.0, 70, '#f48aa8'); c.ivy(F0, -1.42, 0.5, 2.0, 30, '#ffffff')
    # terraza
    for i, (x, z) in enumerate(((-1.75, 1.95), (0.05, 2.5), (1.95, 1.95))):
        col = ('#e0604a', '#6a9bd9', '#f2c14c')[i]; p.lathe([(0.02, 0.03), (0.16, 0.03), (0.03, 0.08), (0.03, 0.46), (0.31, 0.47), (0.32, 0.5), (0, 0.51)], 12, '#fbf6ec', c=(x, 0, z)); p.tube([(x, 0.5, z), (x, 1.72, z)], 0.022, W, 5)
        for s in (-1, 1):  # sillas
            p.at((0, s * PI / 2, 0), (x + s * 0.5, 0, z)); p.box((0, 0.27, 0), (0.28, 0.04, 0.28), W); [p.box((a * 0.11, 0.13, b * 0.11), (0.035, 0.26, 0.035), W2) for a in (-1, 1) for b in (-1, 1)]; [p.box((a * 0.11, 0.43, 0.13), (0.035, 0.32, 0.035), W2) for a in (-1, 1)]; p.box((0, 0.5, 0.13), (0.27, 0.11, 0.03), W); p.at()
        q = c.ok; n = 8
        for k in range(n):  # sombrilla de gajos
            a, b = k / n * TAU, (k + 1) / n * TAU; A, B = V(math.cos(a), 0, math.sin(a)) * 0.72, V(math.cos(b), 0, math.sin(b)) * 0.72; o = V(x, 1.78, z); d = o - V(0, 0.36, 0); cc = col if k % 2 else '#fff7ea'; q.tri([d + A, d + B, o], cc, [0.95, 0.95, 1.08], A + B + V(0, 1.6, 0), 0.0); q.tri([d + A - V(0, 0.02, 0), d + B - V(0, 0.02, 0), o - V(0, 0.02, 0)], cc, 0.6, (0, -1, 0), 0.0); M = (A + B) / 2 * 1.02 - V(0, 0.12, 0); q.tri([d + A, d + B, d + M], cc, 0.85, A + B, 0.0)
        q.lathe([(0.05, 0.5), (0.055, 0.57), (0.05, 0.57), (0, 0.55)], 7, '#d9758a', c=(x - 0.12, 0.01, z + 0.06)); q.ball((x + 0.12, 0.54, z), (0.07, 0.045, 0.07), ('#f4a6c0', '#c98a5a', '#fff0c0')[i], 7, 3, y0=0.0); q.ball(V(x, 1.8, z), 0.03, GOLD, 5, 3); c.mal.lathe([(0.03, 1.0), (0.09, 1.15), (0.05, 1.7), (0, 1.78)], 7, mix_hex(col, '#9a9088', 0.5), c=(x, 0, z))
    # guirnalda de bombillas y pizarra del menú
    for i in range(9):
        u = i / 8; x = -1.6 + 3.2 * u; y = 2.0 - 0.28 * math.sin(u * PI); c.lam.ball((x, y - 0.07, 1.95), 0.045, WHITE, 6, 4)
    p.tube([(-1.6 + 3.2 * u, 2.0 - 0.28 * math.sin(u * PI), 1.95) for u in np.linspace(0, 1, 9)], 0.01, IRON, 3, caps=False); [p.tube([(s * 1.6, 0, 1.95), (s * 1.6, 2.04, 1.95)], 0.03, W3, 5) for s in (-1, 1)]
    q = c.ok; q.at((-0.2, 0.3, 0), (1.05, 0, 1.95)); q.box((0, 0.34, 0), (0.42, 0.56, 0.03), '#3a3f45'); q.box((0, 0.64, 0), (0.5, 0.05, 0.05), W); [q.box((s * 0.23, 0.32, 0), (0.05, 0.64, 0.05), W) for s in (-1, 1)]; [q.box((-0.03 * (i % 2), 0.52 - i * 0.1, 0.018), (0.24, 0.022, 0.004), ('#fff7ea', '#f4a6c0', '#fff7ea', '#f2c94c')[i]) for i in range(4)]; q.at(); c.pot(-1.3, 1.78, 0.8, '#fbf3e2', 0); c.rubble(0.9, 2.0, 4); return c


def cottage():
    """Casita de paja: tejado grueso y redondeado con cejas sobre las ventanas."""
    c = Casa('cottage', 3, 3, 1.85, '#f7e6ca', '#d9b565', trim='#7a5238', seed=17); c.plinth(0.5, cols=('#cbbfa9', ST, '#ddd2be', ST3)); c.walls(); c.frame(); p = c.p; y = c.top; rh = 1.75; hw, hd = 1.98, 1.95; L = np.array(lin(c.roof)); r = c.r
    # paja: superficie gruesa con hiladas; f(a, v): a recorre el alero completo
    N1, N2 = 36, 6; X, C = [], []
    def S(a, v):
        ca, sa = math.cos(a), math.sin(a); k = (abs(ca) ** 4.5 + abs(sa) ** 4.5) ** (-1 / 4.5); f = 1 - v ** 1.15; eave = 0.2 * math.exp(-((a - PI / 2 + 0.36) / 0.2) ** 2) + 0.24 * math.exp(-((a - PI / 2 - 0.42) / 0.22) ** 2); ridge = 0.75
        return V(ca * k * hw * f, y - 0.22 + rh * (1 - (1 - v) ** 1.35) * 1.1 + eave * (1 - v) ** 3 + 0.02 * math.sin(a * 17) * (1 - v), sa * k * (ridge * 0.55 + (hd - ridge * 0.55) * f) if v < 1 else sa * k * ridge * 0.55)
    G = [[S(i / N1 * TAU, j / N2) for i in range(N1)] for j in range(N2 + 1)]
    for j in range(N2 + 1):
        for i in range(N1):
            a = G[j][(i + 1) % N1] - G[j][i - 1]; b = G[min(j + 1, N2)][i] - G[max(j - 1, 0)][i]; n = np.cross(b, a); n = n / (np.linalg.norm(n) + 1e-9); n = n if n[1] > -0.01 else -n; X.append((G[j][i], n if j < N2 else V(0, 1, 0)))
    tone = lambda i, j: (0.86 + 0.2 * ((i * 7 + j * 3) % 5) / 4) * (1.0 if j % 3 else 0.84)
    p.add([x[0] for x in X], [x[1] for x in X], [L * tone(i % N1, i // N1) for i in range(len(X))], [t for j in range(N2) for i in range(N1) for t in ((j * N1 + i, (j + 1) * N1 + i, (j + 1) * N1 + (i + 1) % N1), (j * N1 + i, (j + 1) * N1 + (i + 1) % N1, j * N1 + (i + 1) % N1))], 0.0)
    for i in range(N1):  # canto y cara de abajo
        a, b = G[0][i], G[0][(i + 1) % N1]; e = V(0, -0.2, 0); o = (a + b) / 2 - V(0, a[1], 0); o[1] = 0; q = lambda v: V(v[0] * 0.95, v[1], v[2] * 0.95) + e; p.tri([a, b, q(b), q(a)], '#b98f45', [1, 1, 0.75, 0.75] if i % 2 else [0.88, 0.88, 0.68, 0.68], o, 0.0); p.tri([q(a), q(b), V(b[0] * 0.7, y, b[2] * 0.7), V(a[0] * 0.7, y, a[2] * 0.7)], '#8a6a38', 0.8, (0, -1, 0), 0.0)
    per = lambda v: 12.4 * (1 - v ** 1.15) + 1.6
    c.slope(lambda u, v: S(PI / 2 + u * PI, v * 0.985), per, 6, tw=0.3, lip=0.07, alt='#c49a48', under=False)
    yr = y - 0.22 + rh * 1.1; p.tube([(0, yr + 0.02, -0.62), (0, yr + 0.05, 0), (0, yr + 0.02, 0.62)], [0.15, 0.17, 0.15], '#c39a4c', 8)
    for z in (-0.42, 0, 0.42): p.tube([(math.sin(a) * 0.2, yr + 0.0 + math.cos(a) * 0.19, z) for a in np.linspace(-1.6, 1.6, 6)], 0.02, W2, 4)
    c.win(F0, -0.78, 1.26, 0.56, 0.62, '#c9643c'); c.door(0.6, '#5f8a6a'); [c.win(f, 0, 1.26, shutter='#c9643c') for f in (F1, F3)]; c.win(F2, 0, 1.26, box=False, boards=False); c.chimney(0.62, -0.75, 2.6, 4.0, 0.5, stone=True); c.lantern(F0, 0.12, 1.45); c.ivy(F1, -1.4, 0.8, 1.6, 50, '#f48aa8'); c.bricks(F0, 5, (-1.3, -0.9, 0.62, 0.8))
    for i in range(7):  # valla y flores
        x = -1.5 + i * 0.5
        if abs(x - 0.5) > 0.3: p.box((x, 0.28, 2.5), (0.09, 0.56, 0.05), '#fbf3e2', wob=0.012); p.tri([(x - 0.045, 0.56, 2.525), (x + 0.045, 0.56, 2.525), (x, 0.64, 2.525)], '#fbf3e2', 1, (0, 0, 1), 0.0)
    for y_ in (0.18, 0.4): p.box((-0.75, y_, 2.48), (1.55, 0.05, 0.03), '#ece2d0'); p.box((1.27, y_, 2.48), (0.6, 0.05, 0.03), '#ece2d0')
    for i, x in enumerate((-1.35, -0.95, -0.5, 1.25)): c.shrub(x, 2.05, 0.2 + 0.05 * (i % 2), BLOOM[i])
    return c


def cottage2():
    """Casita de piedra con altillo de madera."""
    c = Casa('cottage2', 3, 3, 1.95, '#ead9bd', '#c26c50', trim='#6f4a34', seed=19); c.walls('#cdbfa8', y1=1.15); c.plinth(1.1, rows=4, size=0.5, cols=('#cbbfa9', ST, '#ddd2be', ST3, '#bdb09c')); c.walls(y0=1.1); p = c.p
    for f in (F0, F1, F3): c.tim(f, [(-1.5, 1.14, 1.5, 1.14, 0.13), (-1.5, 1.98, 1.5, 1.98, 0.14)])
    for sx in (-1, 1): [p.box((sx * 1.5, 1.6, sz * 1.5), (0.18, 0.95, 0.18), c.trim) for sz in (-1, 1)]
    c.gable(1.6, 'x', alt='#d98a6a'); [c.tim(f, [(-1.5, 2.25, 1.5, 2.25, 0.11), (0, 2.25, 0, 3.4, 0.1), (-1.0, 2.25, -0.3, 3.0, 0.08), (1.0, 2.25, 0.3, 3.0, 0.08)]) for f in (F1, F3)]
    c.door(-0.45, '#4f7f9c'); c.win(F0, 0.85, 1.5, 0.56, 0.54, '#5a8aa8'); [c.win(f, 0.0, 1.5, 0.5, 0.54, '#5a8aa8') for f in (F1, F3)]; c.win(F2, 0, 1.5, box=False, boards=False); c.dormer(0.55, 1.12, 2.52, 0.76, 0.46, 0.95)
    # porche de postes torcidos
    for x in (-1.0, 0.1): p.tube([(x, 0.05, 2.3), (x + 0.03, 0.8, 2.3), (x - 0.02, 1.72, 2.28)], [0.075, 0.06, 0.07], c.trim, 6); p.box((x, 0.06, 2.3), (0.22, 0.14, 0.22), ST2, wob=0.01); p.beam((x, 1.7, 2.3), (x, 1.98, 1.5), 0.07, 0.07, c.trim)
    p.beam((-1.15, 1.72, 2.3), (0.25, 1.72, 2.3), 0.08, 0.1, c.trim); c.slope(lambda u, v: V(-0.45 + u * 0.82, 1.74 + 0.42 * v, 2.46 - 0.98 * v), lambda v: 1.64, 4, tw=0.33); c.chimney(0.95, -0.6, 2.7, 3.95, stone=True); c.lantern(F0, -1.1, 1.5)
    # huerto elevado y barril de lluvia
    q = p; q.box((1.8, 0.2, 0.1), (0.5, 0.4, 1.5), W2); q.box((1.8, 0.38, 0.1), (0.42, 0.06, 1.42), '#5f4230'); [q.box((1.8, 0.41, 0.1 + s * 0.75), (0.56, 0.05, 0.06), W) for s in (-1, 1)]; [q.box((1.8 + s * 0.26, 0.41, 0.1), (0.06, 0.05, 1.56), W) for s in (-1, 1)]
    for i in range(5): z = -0.48 + i * 0.29; [c.leaf(c.ok, (1.8, 0.4, z), 0.22, ('#7fc06a', '#5fa04a')[k % 2]) for k in range(7)]; i % 2 or c.ok.ball((1.86, 0.45, z), 0.075, '#d9463c', 6, 4)
    barrel(p, -1.72, 1.72, 0.24, 0.62); p.lathe([(0.2, 0.0), (0, 0.0)], 10, '#6cb6cc', c=(-1.72, 0.63, 1.72)); c.pot(0.45, 1.85, 0.9, bloom=1); c.pot(1.4, 1.85, 1.0, '#6a9bb8', 4); c.ivy(F0, 1.42, 0.5, 1.9, 34, '#ffe27a', -1); return c


# ================================================================== casas de Marta, Pablo y Luna
def marta():
    """La granja: porche con hortalizas, gallo de veleta y flores por todas partes."""
    c = Casa('marta', 3, 3, 1.95, '#f6d9a8', '#cf6a3e', trim='#80543a', seed=23); c.plinth(); c.walls(); c.frame(); c.gable(1.65, 'z', alt='#e08a50'); p = c.p
    c.door(0, '#a8603a'); [c.win(F0, x, 1.32, 0.5, 0.6) for x in (-1.0, 1.0)]; [c.win(f, 0, shutter='#7aa66a') for f in (F1, F3)]; c.win(F2, 0, box=False, boards=False); c.tim(F0, [(-1.5, 2.3, 1.5, 2.3, 0.11), (-0.5, 2.3, -0.5, 3.1, 0.09), (0.5, 2.3, 0.5, 3.1, 0.09)]); c.win(F0, 0, 2.72, 0.46, 0.46, box=True)
    for s in (-1, 1): p.box((s * 0.82, 0.92, 2.28), (0.12, 1.66, 0.12), c.trim, wob=0.01); p.box((s * 0.82, 0.1, 2.28), (0.22, 0.2, 0.22), ST2, wob=0.01); p.beam((s * 0.82, 1.4, 2.28), (s * 0.52, 1.72, 2.28), 0.07, 0.07, c.trim); p.beam((s * 0.82, 1.74, 2.3), (s * 0.82, 1.9, 1.5), 0.08, 0.09, c.trim)
    p.beam((-0.98, 1.76, 2.28), (0.98, 1.76, 2.28), 0.1, 0.11, c.trim); c.slope(lambda u, v: V(u * 1.05, 1.8 + 0.34 * v, 2.46 - 0.98 * v), lambda v: 2.1, 4, tw=0.33, alt='#e08a50'); c.chimney(0.85, -0.6, 2.4, 3.9)
    e = V(0, 2.07 + 1.65 + 0.06, 1.0); p.tube([e, e + V(0, 0.55, 0)], 0.018, IRON, 4); p.beam(e + V(0, 0.32, -0.24), e + V(0, 0.32, 0.24), 0.018, 0.018, IRON); k = e + V(0, 0.62, 0); p.ball(k, (0.03, 0.09, 0.13), GOLD, 8, 5); p.ball(k + V(0, 0.11, 0.1), (0.025, 0.06, 0.05), GOLD, 7, 4); p.tri([k + V(0, 0, -0.08), k + V(0, 0.2, -0.24), k + V(0, 0.04, -0.2)], GOLD, 1, (1, 0, 0), 0.0); p.tri([k + V(0, 0, -0.08), k + V(0, 0.2, -0.24), k + V(0, 0.04, -0.2)], GOLD, 1, (-1, 0, 0), 0.0); p.ball(k + V(0, 0.19, 0.09), (0.02, 0.035, 0.05), '#d9463c', 6, 3)
    crate(c.ok, 1.15, 2.0, 0.44, '#e88a3a', c.r, -0.1); crate(c.ok, -1.2, 2.0, 0.44, '#8fbf4a', c.r, 0.15)
    for i, (x, z, s) in enumerate(((1.62, 1.75, 0.17), (1.7, 1.38, 0.13))): c.ok.ball((x, s * 0.75, z), (s, s * 0.78, s), '#e8833a', 10, 5); c.ok.tube([(x, s * 1.4, z), (x + 0.03, s * 1.85, z)], 0.025, '#6a8a45', 4)
    for i in range(5): c.ok.tube([(-0.55 + i * 0.27, 1.7, 2.3), (-0.55 + i * 0.27, 1.5, 2.31)], [0.018, 0.045], ('#e8a03a', '#c9443a', '#e8d9a0')[i % 3], 5)
    c.ivy(F1, -1.4, 1.0, 2.0, 80, '#f48aa8'); c.pot(-0.62, 2.55, 0.8, bloom=0); c.pot(0.62, 2.55, 0.8, bloom=1); c.lantern(F0, 0.52, 1.5); return c


def pablo():
    """La cabaña del pescador: tablazón azul, ojo de buey, redes, remos y boyas."""
    c = Casa('pablo', 3, 3, 1.95, '#b4d2ea', '#44718f', trim='#f7f0e4', seed=25); c.skin = 0.045; c.plinth(); c.walls(); p = c.p
    for f in (F0, F1, F3):  # tablazón solapada
        R, T = c.on(f, 0, 0); p.at(R, T)
        for i in range(8): y = 0.46 + i * 0.205; k = c.r.uniform(0.94, 1.06); p.tri([(-1.5, y, 0.05), (1.5, y, 0.05), (1.5, y + 0.21, 0.012), (-1.5, y + 0.21, 0.012)], c.wall, [k * 1.04, k * 1.04, k * 0.9, k * 0.9], (0, 0.15, 1), 0.0); p.tri([(-1.5, y, 0.05), (1.5, y, 0.05), (1.5, y, 0.01), (-1.5, y, 0.01)], c.wall, 0.6, (0, -1, 0.2), 0.0)
        p.at()
    for sx in (-1, 1): [p.box((sx * 1.5, 1.1, sz * 1.5), (0.17, 1.95, 0.17), c.trim) for sz in (-1, 1)]
    for f in (F0, F1, F3): c.tim(f, [(-1.5, 2.0, 1.5, 2.0, 0.13)], 0.12)
    e = c.hip(1.6, 0.34, flare=0.45, alt='#5f8aa6'); c.finial(e, 0.9); c.door(0, '#d9584c', frame='#f7f0e4'); p.at(); [c.win(F0, x, 1.32, 0.46, 0.6, box=x > 0) for x in (-1.0, 1.0)]; c.win(F3, 0, shutter='#f7f0e4'); c.win(F2, 0, box=False, boards=False); c.dormer(-0.55, 1.18, 2.46, 0.72, 0.44, 0.9); c.chimney(0.78, -0.6, 2.7, 3.85, 0.4, stone=True)
    R, T = c.on(F1, 0.55, 1.42); p.at(R, T); c.luz.at(R, T); [c.luz.tri([(0, 0, 0.06), (math.cos(i / 14 * TAU) * 0.27, math.sin(i / 14 * TAU) * 0.27, 0.06), (math.cos((i + 1) / 14 * TAU) * 0.27, math.sin((i + 1) / 14 * TAU) * 0.27, 0.06)], WHITE, 1, (0, 0, 1), 0.0) for i in range(14)]; p.tube([(math.cos(i / 14 * TAU) * 0.3, math.sin(i / 14 * TAU) * 0.3, 0.06) for i in range(15)], 0.055, '#d9a94c', 6, caps=False); p.box((0, 0, 0.07), (0.54, 0.03, 0.02), '#d9a94c'); p.box((0, 0, 0.07), (0.03, 0.54, 0.02), '#d9a94c')
    # red colgada con boyas, y remos cruzados
    G = lambda i, j: V(-0.75 - 0.0 + (i - 2.5) * 0.19 * (1 - j * 0.03), 1.72 - j * 0.19 - 0.09 * math.sin(i / 5 * PI) * (1 - j / 7), 0.085 + 0.02 * (j % 2)) - V(0.05, 0, 0); p.at(*c.on(F1, 0.0, 0)); q = c.ok; q.at(*c.on(F1, 0, 0))
    for i in range(6):
        for j in range(6): i < 5 and q.beam(G(i, j), G(i + 1, j), 0.011, 0.011, '#e6d9b8'); j < 5 and q.beam(G(i, j), G(i, j + 1), 0.011, 0.011, '#e6d9b8')
    for i in (0, 2, 5): q.ball(G(i, 5) + V(0, -0.05, 0.03), 0.06, ('#e0524a', '#f7f0e4', '#f2b84c')[i % 3], 7, 5)
    q.at(); p.at()
    for s in (-1, 1): p.at((-0.12, 0, s * 0.1), (-1.62 + 0.1 * s, 0.0, 1.72)); p.tube([(0, 0, 0), (0, 1.35, 0)], 0.026, W, 5); p.box((0, 1.52, 0), (0.15, 0.4, 0.03), ('#d9584c', '#f7f0e4')[s > 0], taper=0.8)
    p.at(); barrel(p, 1.55, 1.82, 0.22, 0.52); [c.ok.at((0.0, i * 1.1, 0), (1.55, 0.55, 1.82)) and c.ok.ball((0.06, 0.06, 0), (0.05, 0.12, 0.045), '#9ab8cc', 6, 4) for i in range(5)]; c.ok.at()
    p.tube([(1.12 + math.cos(i / 10 * TAU) * 0.2, 0.05, 1.98 + math.sin(i / 10 * TAU) * 0.2) for i in range(11)], 0.045, '#e0cda0', 6, caps=False); p.tube([(1.12 + math.cos(i / 10 * TAU) * 0.18, 0.12, 1.98 + math.sin(i / 10 * TAU) * 0.18) for i in range(11)], 0.045, '#d6c190', 6, caps=False)
    p.at(F0, (0, 1.92, 1.6)); p.box((0, 0, 0.02), (0.7, 0.2, 0.04), W); p.ball((0.03, 0, 0.05), (0.17, 0.065, 0.02), '#fbf4e4', 9, 5); p.tri([(-0.12, 0, 0.055), (-0.25, 0.07, 0.055), (-0.25, -0.07, 0.055)], '#fbf4e4', 1, (0, 0, 1), 0.0); p.at()
    c.lantern(F0, -0.55, 1.45); c.pot(0.62, 1.98, 0.8, '#e9e2d4', 2); c.shrub(-1.1, 1.85, 0.24, '#ffffff'); return c


def luna():
    """El estudio de la pintora: tejado puntiagudo y torcido, ventanal, luna dorada y manchas de color."""
    c = Casa('luna', 3, 3, 2.05, '#e6c8f0', '#8a5cd0', trim='#5a3f74', seed=27); c.plinth(cols=('#cfc4d8', '#bfb2cc', '#ddd4e4')); c.walls(); c.frame(); c.gable(2.15, 'x', 0.32, 0.16, alt='#a87ae0'); p = c.p
    c.door(-0.0, '#6c4aa8', frame='#ddd4e4'); [c.win(F0, x, 1.36, 0.48, 0.66) for x in (-1.0, 1.0)]; c.win(F3, 0, shutter='#b07ad9'); c.win(F2, 0, box=False, boards=False); c.dormer(-0.6, 1.0, 2.78, 0.8, 0.56, 1.0, rh=0.6); c.chimney(0.95, -0.55, 3.1, 4.4, 0.4)
    # ventanal del estudio en el costado
    R, T = c.on(F1, 0, 1.42); p.at(R, T); c.luz.at(R, T); c.luz.tri([(-0.85, -0.5, 0.012), (0.85, -0.5, 0.012), (0.85, 0.52, 0.012), (-0.85, 0.52, 0.012)], WHITE, 1, (0, 0, 1), 0.0); c.luz.at()
    for i in range(5): p.box((-0.85 + i * 0.425, 0, 0.03), (0.05 if i % 4 else 0.08, 1.06, 0.06), '#f7f0fa')
    for y in (-0.52, 0.0, 0.54): p.box((0, y, 0.035), (1.78, 0.05 if y == 0 else 0.08, 0.07), '#f7f0fa')
    p.at(); c.box(F1, 0, 0.78, 1.7)
    R, T = c.on(F1, 0, 2.86); p.at(R, T); c.luz.at(R, T); [c.luz.tri([(0, 0, 0.02), (math.cos(i / 14 * TAU) * 0.3, math.sin(i / 14 * TAU) * 0.3, 0.02), (math.cos((i + 1) / 14 * TAU) * 0.3, math.sin((i + 1) / 14 * TAU) * 0.3, 0.02)], ('#f4a6c0', '#ffe27a', '#8fd0f0', '#b8e0a0', '#c9a6f0')[i % 5], 1.2, (0, 0, 1), 0.0) for i in range(14)]; p.tube([(math.cos(i / 14 * TAU) * 0.33, math.sin(i / 14 * TAU) * 0.33, 0.03) for i in range(15)], 0.045, '#f7f0fa', 6, caps=False); p.at(); c.luz.at(); c.tim(F1, [(-1.5, 2.36, 1.5, 2.36, 0.11), (0, 3.2, 0, 4.0, 0.1)])
    for e in (-1, 1):  # lunas de la cumbrera
        o = V(e * 1.9, 4.62, 0); pts = [o + V(0, math.sin(a) * 0.2, math.cos(a) * 0.2) for a in np.linspace(0.7, 0.7 + 4.4, 10)]; p.tube([o + V(0, -0.4, 0), o + V(0, -0.18, 0)], 0.025, GOLD, 5); p.tube(pts, [0.008, 0.03, 0.05, 0.062, 0.068, 0.068, 0.062, 0.05, 0.03, 0.008], GOLD, 6)
    # caballete, botes y brochazos
    r = c.r; o = c.ok
    for i in range(9): x, y = (-1.3 + r.random() * 2.6), 0.5 + r.random() * 0.4; abs(x) > 0.5 and c.bloom(o, (x, y, 1.535), ('#f48aa8', '#6ab0e0', '#ffd24c', '#8fd07a')[i % 4], 0.09, (0, 0, 1))
    o.at((-0.16, 0.45, 0), (1.35, 0, 2.05)); [o.beam((s * 0.3, 0, 0.0), (s * 0.06, 1.1, 0), 0.04, 0.04, W2) for s in (-1, 1)]; o.beam((0, 0, -0.45), (0, 1.0, 0), 0.04, 0.04, W2); o.box((0, 0.42, 0.04), (0.66, 0.04, 0.08), W); o.box((0, 0.72, 0.035), (0.6, 0.52, 0.03), '#fffaf0'); o.box((0, 0.62, 0.052), (0.54, 0.24, 0.006), '#8fc88a'); o.box((0, 0.84, 0.052), (0.54, 0.2, 0.006), '#9ad0ee'); o.ball((0.14, 0.86, 0.056), (0.06, 0.06, 0.01), '#ffd24c', 8, 4); o.at()
    for i, (x, z, q) in enumerate(((0.8, 1.9, '#e0604a'), (0.98, 2.08, '#6a9bd9'), (0.72, 2.12, '#f2c94c'))): p.lathe([(0.085, 0), (0.085, 0.17), (0.09, 0.18), (0.07, 0.18), (0.07, 0.15), (0, 0.15)], 9, '#c9ccd4', c=(x, 0, z)); p.lathe([(0.068, 0.155), (0, 0.155)], 9, q, c=(x, 0, z))
    c.ivy(F0, -1.42, 0.55, 2.05, 40, '#c9a6f0'); c.lantern(F0, 0.55, 1.5); c.pot(-0.62, 1.98, 0.85, '#8f6ac0', 3); c.shrub(-1.2, 1.9, 0.26, '#c9a6f0'); return c


def made(fn): r = fn(); return [q for x in (r if isinstance(r, tuple) else (r,)) for q in (x.parts() if isinstance(x, Casa) else [x])]


def build(fns):
    """Un proceso por núcleo: lo lento es la sombra ambiental."""
    with get_context('fork').Pool() as pool: return [q for l in pool.imap(made, fns, 1) for q in l]


def save(P, name, argv, col8=False):
    for p in P: p.object()
    if '--blend' in argv: d = argv[argv.index('--blend') + 1]; os.makedirs(d, exist_ok=True); bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(os.path.join(d, name + '.blend')))
    path = os.path.abspath(os.path.join(DIR, name + '.glb')); os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_materials='NONE', export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True, export_all_vertex_colors=False, export_texcoords=False, export_animations=False, export_yup=True)
    compacta(path, True, col8); print('>> ' + ' · '.join(f'{p.name} {len(p.f)}' for p in P)); print(f'>> {os.path.getsize(path) / 1024:.0f} KB')


def main(argv):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    save(build((bakery, hall, clock, school, chapel, store, cafe, cottage, cottage2, marta, pablo, luna)), 'pueblo', argv)


if __name__ == '__main__': main(sys.argv)
