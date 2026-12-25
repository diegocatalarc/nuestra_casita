"""Los edificios que construye la pareja (casita, dormitorio, cocina…), generados con Blender (ver docs/blender.md).

    python tools/blender/casita.py [--blend carpeta]

Escribe src/assets/places/casita.glb. Son casas de muñecas: muros solo detrás y a la izquierda, y el tejado aparte porque el juego lo
esconde al entrar. Por edificio: `x` (suelo, muros, postes), `x.luz` (cristales), `x.lam` (farol), `x.techo` y `x.techo.luz`.
El invernadero lleva además `x.vidrio` y `x.techo.vidrio`. Origen en el centro de la huella; las medidas son las de BUILDINGS (constants.js).
"""
import math
import sys

sys.dont_write_bytecode = True
import fachadas as K  # noqa: E402 (primero: carga bpy)
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from fachadas import BLOOM, F0, F1, F2, F3, Casa, barrel, crate, ic_bread, ic_star, loaf  # noqa: E402
from lugares import GOLD, IRON, PI, ST, ST2, ST3, TAU, V, W, W2, W3, WHITE, window  # noqa: E402

CREAM = '#f7efe0'


def heart(p, c, s, color, n=(0, 0, 1)):
    """Corazón macizo que mira a n (en el plano xy o zy)."""
    P = [(0.0, -1.0)] + [(16 * math.sin(t) ** 3 / 17, (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) / 17) for t in np.linspace(PI - 0.35, -PI + 0.35, 15)]
    M = (lambda x, y, z: V(*c) + V(x * s, y * s, z)) if n[2] else (lambda x, y, z: V(*c) + V(z, y * s, x * s))
    for e in (-1, 1):
        for i in range(len(P)): a, b = P[i], P[(i + 1) % len(P)]; p.tri([M(0, 0.1, e * 0.035), M(*a, e * 0.012), M(*b, e * 0.012)], color, 1, V(*n) * e, 0.0)


class Taller(Casa):
    def __init__(self, name, w, d, H, wall, roof, floor, trim=W2, seed=1): super().__init__(name, w, d, H - 0.12, wall, roof, trim, seed); self.floor, self.H = floor, H

    def planks(self, kind='wood'):
        p, w, d, r, y = self.p, self.w, self.d, self.r, 0.12; n = round(d / (0.36 if kind == 'wood' else 0.5)); s = d / n
        for j in range(n):
            x = -w / 2; k = j
            while x < w / 2 - 0.01:
                L = min(r.uniform(1.0, 1.9) if kind == 'wood' and x > -w / 2 else r.uniform(0.5, 1.6) if kind == 'wood' else w / round(w / 0.5), w / 2 - x); L = w / 2 - x if w / 2 - x - L < 0.3 and kind == 'wood' else L; g = 0.012; col = self.floor if kind != 'check' else (self.floor, CREAM)[k % 2]
                t = r.uniform(0.9, 1.08); p.tri([(x + g, y, -d / 2 + j * s + g), (x + L - g, y, -d / 2 + j * s + g), (x + L - g, y, -d / 2 + (j + 1) * s - g), (x + g, y, -d / 2 + (j + 1) * s - g)], col, [t, t * 0.96, t, t * 1.04], (0, 1, 0), 0.0); x += L; k += 1

    def shell(self, inner=None, wains=None, shutter='#7aa6c8', boxes=True, mark=None, art=True):
        """Muros de detrás y de la izquierda, por dentro y por fuera, con ventanas en el sitio de siempre."""
        p, w, d, H, r = self.p, self.w, self.d, self.H, self.r; inner = inner or self.wall; wains = wains or '#e9d3b0'; T = 0.16
        self.plinth(0.2, rows=1, sides=(F0, F1)); self.plinth(0.4, sides=(F2, F3)); self.walls(sides=(F2, F3)); self.frame_back()
        for f, L in ((F0, w), (F1, d)):
            back = -((d if f == F0 else w) - T); self.panel(f, -L / 2, L / 2, 0.12, H, inner, back); p.at(*self.on(f, 0, 0, back)); n = round(L / 0.26)
            for i in range(n): p.box((-L / 2 + L * (i + 0.5) / n, 0.42, 0.015), (L / n - 0.014, 0.6, 0.035), wains, tone=r.uniform(0.94, 1.05), skip=((2, -1), (1, -1)))  # friso de tablas
            p.box((0, 0.74, 0.03), (L, 0.06, 0.08), self.trim); p.box((0, 0.17, 0.03), (L, 0.1, 0.06), self.trim); p.box((0, H - 0.16, 0.03), (L, 0.12, 0.08), self.trim)
            m = max(2, round(L / 1.6)); skip = [L / 2 - 0.05]
            for i in range(m + 1): x = -L / 2 + 0.08 + (L - 0.16) * i / m; i in (0, m) and p.box((x, (H + 0.77) / 2, 0.02), (0.13, H - 0.8, 0.07), self.trim, wob=0.006)
            p.at()
        p.box((0, H + 0.02, -d / 2 + 0.08), (w + 0.12, 0.09, 0.24), self.trim); p.box((-w / 2 + 0.08, H + 0.02, 0), (0.24, 0.09, d + 0.12), self.trim)
        q = [(F2, F0, min(w - 1, 1.5) - w / 2)] + ([(F2, F0, w / 2 - 1.0)] if w >= 4 else []) + [(F3, F1, None)]
        for out, inn, x in q:
            if x is None: x = d / 2 - 1.1; self.win(F3, x, 1.35, 0.62, 0.66, shutter, boards=False, box=boxes); R, t = self.on(F1, -x, 1.35, -(w - T))
            else: self.win(F2, -x, 1.35, 0.62, 0.66, shutter, boards=False, box=boxes); R, t = self.on(F0, x, 1.35, -(d - T))
            window(p, self.luz, R, t, 0.62, 0.66, CREAM); p.at(R, t); p.tube([(-0.5, 0.47, 0.08), (0.5, 0.47, 0.08)], 0.018, W3, 5)
            for s in (-1, 1):  # visillos recogidos
                for k in range(3): a, b = 0.2 + 0.09 * k, 0.29 + 0.09 * k; e = 0.05 + 0.025 * (k % 2); p.tri([(s * b, 0.46, e), (s * a, 0.46, 0.055), (s * (a + 0.13), -0.05, 0.055), (s * (b + 0.02), -0.05, e)], shutter, [1.2, 1.1, 1.0, 1.1], (0, 0, 1), 0.0); p.tri([(s * (b + 0.02), -0.05, e), (s * (a + 0.13), -0.05, 0.055), (s * (a + 0.1), -0.36, 0.055), (s * (b + 0.06), -0.36, e)], shutter, [1.1, 1.0, 1.05, 1.15], (0, 0, 1), 0.0)
                p.box((s * 0.42, -0.05, 0.075), (0.16, 0.05, 0.04), GOLD)
            p.at()
        if art and w >= 5:
            p.at(F0, ((1.5 + w - 1) / 2 - w / 2, 1.42, -d / 2 + T)); a = 0.72; p.box((0, 0, 0.03), (a, 0.5, 0.05), W2); p.box((0, 0, 0.05), (a - 0.1, 0.4, 0.03), '#bfe2f4'); p.box((0, -0.12, 0.056), (a - 0.1, 0.16, 0.03), '#8fc07a'); p.ball((a * 0.2, 0.09, 0.066), (0.045, 0.045, 0.008), '#ffe27a', 8, 4); heart(p, (-a * 0.14, 0.02, 0.09), 0.075, '#e86a7e'); p.at()
        # postes de las esquinas abiertas, con base de piedra
        for x, z in ((1, 1), (1, -1), (-1, 1)): c = V(x * (w / 2 - 0.08), 0, z * (d / 2 - 0.08)); p.box(c + V(0, H / 2 + 0.05, 0), (0.17, H - 0.1, 0.17), self.trim, wob=0.008); p.box(c + V(0, 0.17, 0), (0.27, 0.34, 0.27), ST2, wob=0.014); p.box(c + V(0, H - 0.1, 0), (0.24, 0.12, 0.24), self.trim)
        # entrada: escalón, felpudo, macetas y farol
        e = min(1.7, w - 1); p.box((0, 0.045, d / 2 + 0.27), (e, 0.09, 0.42), ST2, wob=0.014); p.box((0, 0.03, d / 2 + 0.58), (e * 0.72, 0.06, 0.26), ST, wob=0.014); p.box((0, 0.1, d / 2 + 0.24), (0.8, 0.02, 0.28), '#b86a55'); heart(p, (0, 0, 0), 0.0001, WHITE) if False else None
        self.lantern(F0, w / 2 - 0.08, 1.7); self.pot(-e / 2 - 0.22, d / 2 + 0.32, 0.95, bloom=self.w); self.pot(e / 2 + 0.22, d / 2 + 0.32, 0.8, '#6a9bb8', 1)
        for i, (x, z) in enumerate(((-w / 2 - 0.3, -d / 2 + 0.6), (w / 2 + 0.3, -d / 2 + 0.55), (w / 2 + 0.32, d / 2 - 0.5))): self.shrub(x, z, 0.29 + 0.05 * (i % 2), BLOOM[i])
        self.ivy(F3, -d / 2 + 0.1, 0.9, H * 0.92, 44, '#ffe27a'); self.ivy(F2, w / 2 - 0.1, 0.8, H * 0.92, 40, '#f48aa8', -1)
        if mark: self.p.at(); self.sign(F1, -d / 2 + 0.1, 1.7, mark, CREAM, 0.24)

    def frame_back(self):
        t, w, d = self.H, self.w, self.d
        for f in (F2, F3):
            L = self.span(f) / 2; n = max(2, round(L * 2 / 1.5)); self.tim(f, [(-L, t - 0.08, L, t - 0.08, 0.15), (-L, 0.44, L, 0.44, 0.09)] + [(-L + 2 * L * i / n, 0.44, -L + 2 * L * i / n, t, 0.13) for i in (0, n)] + [(s * (L - 0.05), t - 0.7, s * (L - 0.42), t - 0.14, 0.08) for s in (-1, 1)])

    def beams(self, q):
        """Dinteles con tornapuntas de los dos lados abiertos: van con el tejado, para no tapar el interior."""
        w, d, y = self.w, self.d, self.H - 0.02; a, b = w / 2 - 0.08, d / 2 - 0.08; q.beam((-w / 2, y, b), (w / 2, y, b), 0.15, 0.17, self.trim); q.beam((a, y, -d / 2), (a, y, d / 2), 0.15, 0.17, self.trim)
        for s in (-1, 1): q.beam((s * a, y - 0.5, b), (s * (a - 0.42), y - 0.06, b), 0.08, 0.08, self.trim); q.beam((a, y - 0.5, s * b), (a, y - 0.06, s * (b - 0.42)), 0.08, 0.08, self.trim)

    def techo(self): return Techo(self)

    def parts(self):
        if self.ok.f: self.p.at(); self.p.merge(self.ok)
        self.ok.f, self.mal.f = [], []; out = super().parts(0.7, 0.6)
        if self.name != 'garden': w, d = self.w / 2, self.d / 2; self.p.tri([(-w, 0.108, -d), (w, 0.108, -d), (w, 0.108, d), (-w, 0.108, d)], self.floor, 0.45, (0, 1, 0), 0.0)  # fondo de las juntas del suelo (después de podar)
        return out


class Techo(Casa):
    """El tejado, como pieza aparte con sus propios cristales."""
    def __init__(self, b): super().__init__(b.name + '.techo', b.w, b.d, b.H - 0.12, b.wall, b.roof, b.trim, 31); b.beams(self.p); self.cx, self.cz = b.w * 0.24, -b.d * 0.2

    def smokestack(self, y=1.5, **k): self.chimney(self.cx, self.cz, self.top + 0.15, self.top + y, 0.46, **k)

    def round_win(self, f, x, y, r):
        R, T = self.on(f, x, y); p, l = self.p, self.luz; p.at(R, T); l.at(R, T); C = lambda i, q, z: (math.cos(i / 12 * TAU) * q, math.sin(i / 12 * TAU) * q, z)
        for i in range(12): l.tri([(0, 0, 0.012), C(i, r, 0.012), C(i + 1, r, 0.012)], WHITE, 1, (0, 0, 1), 0.0)
        p.tube([C(i, r + 0.02, 0.03) for i in range(13)], 0.045, CREAM, 6, caps=False); p.box((0, 0, 0.025), (r * 2, 0.03, 0.02), CREAM); p.box((0, 0, 0.025), (0.03, r * 2, 0.02), CREAM); p.at(); l.at()

    def parts(self): self.p.at(); self.prune(self.p); self.p.ao(0.7, 0.55, False); return [q for q in (self.p, self.luz) if q.f]


def ic_cloud(p, c, s): [p.ball(c + V(0, y, z), (0.025, r, r), '#9ab8e0', 8, 5) for y, z, r in ((-0.03, -0.08, 0.06), (0.03, 0.0, 0.085), (-0.03, 0.09, 0.065))]
def ic_book(p, c, s):
    for k in (-1, 1): p.tri([c + V(0, -0.1, 0), c + V(0, 0.09, 0), c + V(0, 0.12, k * 0.15), c + V(0, -0.07, k * 0.15)], '#5f86b8' if k > 0 else '#7a9fcc', 1, (s, 0, 0), 0.0)
def ic_heart(p, c, s): heart(p, c, 0.13, '#e0607a', (1, 0, 0))
def ic_moon(p, c, s): p.tube([c + V(0, math.sin(a) * 0.11, math.cos(a) * 0.11) for a in np.linspace(0.7, 5.1, 8)], [0.01, 0.025, 0.036, 0.04, 0.04, 0.036, 0.025, 0.01], GOLD, 5)


# ================================================================== edificios
def house():
    b = Taller('house', 5, 4, 2.3, '#f6e3c8', '#d2664c', '#d9a36b', seed=41); b.planks(); b.shell(wains='#e6c79c', mark=ic_heart); t = b.techo(); t.gable(1.6, 'x', 0.36, 0.08, alt='#e58a60'); t.dormer(-0.85, 1.4, 2.95, 0.92, 0.56, 1.1); t.smokestack(1.95)
    for f in (F1, F3): t.tim(f, [(-2, 2.4, 2, 2.4, 0.12), (0, 3.2, 0, 3.9, 0.1), (-1.15, 2.4, -0.62, 3.2, 0.09), (1.15, 2.4, 0.62, 3.2, 0.09)]); t.round_win(f, 0, 2.86, 0.27)
    t.dormer(1.0, 1.4, 2.95, 0.92, 0.56, 1.1); return b, t


def bedroom():
    b = Taller('bedroom', 4, 4, 2.2, '#f3c9d0', '#b96a80', '#c98f6b', seed=43); b.planks(); b.shell(wains='#f6e4e4', shutter='#b87a98', mark=ic_moon); t = b.techo(); e = t.hip(1.75, 0.36, flare=0.5, alt='#d596a8'); t.finial(e); t.dormer(-0.55, 1.42, 2.82, 0.86, 0.52, 1.0); t.smokestack(1.75); return b, t


def kitchen():
    b = Taller('kitchen', 4, 3, 2.2, '#fbe6a8', '#cb8a3e', '#c98a62', seed=45); b.planks('check'); b.shell(wains='#d5e4dc', shutter='#e0954f', mark=ic_bread); t = b.techo(); t.gable(1.4, 'x', 0.34, 0.06, alt='#e0b068'); t.smokestack(1.95, stone=True); p = t.p
    for f in (F1, F3): t.tim(f, [(-1.5, 2.3, 1.5, 2.3, 0.11), (0, 2.3, 0, 3.4, 0.09)])
    for i in range(6): x = -1.2 + i * 0.42; p.tube([(x, 2.1, 1.42), (x, 1.9, 1.42)], [0.012, 0.02], '#d9c48a', 4); [p.ball((x + 0.03 * (-1) ** k, 1.9 - k * 0.06, 1.42), 0.042, ('#f7efdc', '#d9583c', '#e8a83a')[i % 3], 6, 4) for k in range(3)]
    return b, t


def library():
    b = Taller('library', 4, 4, 2.5, '#d3c0a2', '#75503f', '#8a6446', trim='#6b4630', seed=47); b.planks(); b.shell(wains='#8f6a4c', shutter='#5f7f6a', mark=ic_book, art=False); t = b.techo(); p = t.p; e = t.hip(1.5, 0.36, flare=0.4, alt='#96705a'); t.dormer(-0.5, 1.4, 3.0, 0.86, 0.56, 1.0); t.smokestack(1.7)
    y = e[1] - 0.3; p.box((0, y + 0.1, 0), (0.86, 0.26, 0.86), W3); [p.box((x * 0.3, y + 0.46, z * 0.3), (0.1, 0.5, 0.1), CREAM) for x in (-1, 1) for z in (-1, 1)]; t.luz.box((0, y + 0.46, 0), (0.54, 0.46, 0.54), WHITE); f = t.hip(0.7, 0.14, y=y + 0.76, w=0.8, d=0.8, color='#5f7f6a', rows=4, tw=0.27); t.finial(f, 0.8); return b, t


def memory():
    b = Taller('memory', 4, 4, 2.3, '#f9e4cf', '#ad7168', '#d6a574', seed=49); b.planks(); b.shell(wains='#f3d3c4', shutter='#d98a8a', mark=ic_heart); t = b.techo(); p = t.p; e = t.hip(1.6, 0.36, flare=0.45, alt='#cf9a8e'); p.tube([e, e + V(0, 0.28, 0)], 0.03, GOLD, 6); heart(p, e + V(0, 0.48, 0), 0.24, '#e8a93c'); t.dormer(-0.55, 1.42, 2.88, 0.86, 0.52, 1.0); t.smokestack(1.7); return b, t


def barn():
    WH = CREAM; b = Taller('barn', 6, 5, 2.6, '#c75a4a', '#8c3b32', '#c9a96a', trim=WH, seed=51); b.planks(); p, r = b.p, b.r; b.shell('#c98a62', '#b87a50', WH, boxes=False, art=False)
    for f in (F2, F3):  # tablas verticales
        L = b.span(f); p.at(*b.on(f, 0, 0)); n = round(L / 0.42); [p.box((-L / 2 + L * (i + 0.5) / n, 1.5, 0.004), (0.035, 2.0, 0.02), '#a8463a', skip=((2, -1), (1, 1), (1, -1))) for i in range(n)]; p.at()
    for s in (-1, 1):  # portones abiertos con aspa
        p.at((0, -s * 0.95, 0), (s * 2.86, 0, 2.62)); c = s * -0.62; p.box((c, 1.12, 0), (1.2, 1.9, 0.07), '#b84c3e'); [p.box((c, y, 0), (1.24, 0.12, 0.1), WH) for y in (0.2, 1.12, 2.04)]; [p.box((c + q * 0.56, 1.12, 0), (0.12, 1.9, 0.1), WH) for q in (-1, 1)]
        for y in (0.2, 1.12): p.beam((c - 0.52, y + 0.05, 0), (c + 0.52, y + 0.87, 0), 0.095, 0.09, WH)
        p.at()
    p.v, p.n, p.c, p.f = p.v, p.n, p.c, p.f; t = b.techo(); q = t.p; y = t.top; hw, hd = 2.9, 3.36; A, B = (hw, 0.0), (hw * 0.62, 1.15); C = 1.85  # faldones quebrados, cumbrera a lo largo de x
    low = lambda s: (lambda u, v: V(hd * u * 1.0, y - 0.04 + B[1] * v ** 0.92, s * (A[0] + (B[0] - A[0]) * v))); up = lambda s: (lambda u, v: V(hd * u * (1 + 0.03 * v), y - 0.04 + B[1] + (C - B[1]) * v, s * B[0] * (1 - v)))
    for s in (-1, 1): t.slope(low(s), lambda v: 2 * hd, 5, tw=0.46, alt='#a85448'); t.slope(up(s), lambda v: 2 * hd, 5, tw=0.46, alt='#a85448')
    q.tube([(-hd * 1.03, y + C, 0), (hd * 1.03, y + C, 0)], 0.085, t.roof, 6, 0.9)
    for e in (-1, 1):
        x = e * 3.0; q.tri([(x, y, -2.5), (x, y, 2.5), (x, y + 1.02, 1.66), (x, y + 1.02, -1.66)], b.wall, 0.95, (e, 0, 0), 0.0); q.tri([(x, y + 1.02, -1.66), (x, y + 1.02, 1.66), (x, y + 1.72, 0)], b.wall, 0.95, (e, 0, 0), 0.0); z = e * hd * 1.01
        for s in (-1, 1): q.beam((z, y - 0.02, s * A[0]), (z, y + B[1], s * B[0]), 0.07, 0.17, WH); q.beam((z, y + B[1], s * B[0]), (z * 1.02, y + C, 0), 0.07, 0.17, WH)
        q.at(*t.on(F1 if e > 0 else F3, 0, 0)); q.box((0, y + 0.55, 0.02), (1.1, 0.95, 0.05), '#a8463a'); [q.box((s * 0.55, y + 0.55, 0.04), (0.09, 1.04, 0.07), WH) for s in (-1, 1)]; [q.box((0, y + 0.55 + s * 0.48, 0.04), (1.18, 0.09, 0.07), WH) for s in (-1, 1)]; [q.beam((-0.52, y + 0.55 - s * 0.45, 0.04), (0.52, y + 0.55 + s * 0.45, 0.04), 0.07, 0.08, WH) for s in (-1, 1)]; q.box((0, y + 1.3, 0.25), (0.1, 0.1, 0.5), W3); q.tube([(0, y + 1.25, 0.45), (0, y + 0.95, 0.45)], 0.012, '#e0cda0', 4); q.at()
    b2 = V(0, y + C - 0.02, 0); q.box(b2 + V(0, 0.2, 0), (0.8, 0.5, 0.8), WH); [q.box(b2 + V(0, 0.1 + k * 0.1, 0), (0.5, 0.05, 0.84), '#a8463a') for k in range(4)]; [q.box(b2 + V(0, 0.1 + k * 0.1, 0), (0.84, 0.05, 0.5), '#a8463a') for k in range(4)]; f = t.hip(0.5, 0.14, y=b2[1] + 0.48, w=0.8, d=0.8, rows=3, tw=0.3); t.finial(f, 0.7); return b, t


def shroomhouse():
    b = Taller('shroomhouse', 4, 3, 1.9, '#7d6a58', '#d9453f', '#4a3a30', trim='#5a4230', seed=53); b.planks('stone'); b.shell('#6f5d4d', '#5d4b3c', '#8fae6a', art=False); t = b.techo(); q = t.p; a_, d_ = 2.42, 1.95; y = 1.88; r = t.r; N1, N2 = 32, 9
    sq = lambda a: (abs(math.cos(a)) ** 3.4 + abs(math.sin(a)) ** 3.4) ** (-1 / 3.4); P = lambda a, v: V(math.cos(a) * sq(a) * a_ * math.cos(v), y + 1.45 * math.sin(v) + 0.03 * math.sin(a * 3 + v * 4), math.sin(a) * sq(a) * d_ * math.cos(v)); X, N, C, F = [], [], [], []; L = np.array(K.lin('#d9453f'))
    for j in range(N2 + 1):
        for i in range(N1):
            a, v = i / N1 * TAU, j / N2 * PI / 2 * 0.999; e = P(a, v); n = V(e[0] / a_ ** 2, (e[1] - y) / 1.45 ** 2 + 0.04, e[2] / d_ ** 2); X.append(e); N.append(n / np.linalg.norm(n)); C.append(L * (0.86 + 0.26 * j / N2 + 0.04 * math.sin(a * 9)))
    for j in range(N2):
        for i in range(N1): a, b_ = j * N1 + i, j * N1 + (i + 1) % N1; F += [(a, a + N1, b_ + N1), (a, b_ + N1, b_)]
    q.add(X, N, C, F, 0.0)
    for i in range(N1):  # labio y láminas
        a, b_ = i / N1 * TAU, (i + 1) / N1 * TAU; A, B = P(a, 0), P(b_, 0); D = V(0, -0.13, 0); s = lambda v, k: V(v[0] * k, v[1], v[2] * k); q.tri([A, B, s(B, 0.97) + D, s(A, 0.97) + D], '#f4e4cc', 0.95, A + B - V(0, 2 * y, 0), 0.0); q.tri([s(A, 0.97) + D, s(B, 0.97) + D, s(B, 0.72) + V(0, 0.02, 0), s(A, 0.72) + V(0, 0.02, 0)], '#e8d2b4', 1.0 if i % 2 else 0.72, (0, -1, 0), 0.0)
    for az, el, s in ((0.3, 0.8, 0.3), (0.95, 0.35, 0.22), (1.6, 0.75, 0.34), (2.3, 0.3, 0.24), (3.0, 0.8, 0.27), (3.9, 0.4, 0.26), (4.7, 0.8, 0.3), (5.5, 0.35, 0.24), (1.25, 1.22, 0.24), (4.0, 1.25, 0.2), (0.6, 0.1, 0.13), (1.9, 0.12, 0.15), (5.95, 0.65, 0.14)):  # lunares abombados
        e = P(az, el); n = V(e[0] / a_ ** 2, (e[1] - y) / 1.45 ** 2, e[2] / d_ ** 2); n /= np.linalg.norm(n); u = np.cross(n, V(0.1, 1, 0.2)); u /= np.linalg.norm(u); w = np.cross(n, u); k = 11; X = [e + n * 0.09] + [e + (u * math.cos(i / k * TAU) + w * math.sin(i / k * TAU)) * s * (0.94 + 0.1 * math.sin(i * 2.3)) - n * 0.03 for i in range(k)]; L = np.array(K.lin('#fff6e4')); q.add(X, [n] + [n * 0.6 + (x - e) / s * 0.5 for x in X[1:]], [L] + [L * 0.9] * k, [(0, 1 + i, 1 + (i + 1) % k) for i in range(k)], 0.0)
    for i, (x, z) in enumerate(((-1.4, 1.95), (1.55, 1.95), (2.25, -0.2), (1.85, 1.8))): b.p.mushroom((x, 0, z), 0.13 + 0.04 * (i % 2), ('#e0524a', '#c9a070')[i % 2])
    q.tube([(0.95, y + 1.0, -0.5), (1.0, y + 1.6, -0.55), (1.12, y + 1.8, -0.55)], [0.15, 0.13, 0.14], IRON, 8); q.lathe([(0.24, 0), (0.05, 0.16), (0, 0.17)], 8, IRON, c=(1.14, y + 1.86, -0.55)); return b, t


def observatory():
    b = Taller('observatory', 3, 3, 2.2, '#bdb8d0', '#c9a46a', '#8c88a0', trim='#5a5478', seed=55); b.planks('stone'); b.shell('#8f8ab0', '#6f6a92', '#6a78b8', mark=ic_star, art=False); t = b.techo(); q = t.p; y = 2.2; q.lathe([(1.55, 0.06), (1.72, 0.1), (1.72, 0.24), (1.6, 0.3)], 28, '#e2deee', c=(0, y, 0)); R = 1.58
    q.box((0, y + 0.06, 0), (3.3, 0.12, 3.3), '#e2deee')
    n = 28; m = 8; a0 = 0.62  # cúpula de planchas de cobre con la rendija hacia la cámara
    for i in range(n):
        for j in range(m):
            a, c = i / n * TAU, (i + 1) / n * TAU; v0, v1 = j / m * PI / 2, (j + 1) / m * PI / 2; D = lambda g, v: V(math.cos(g) * math.cos(v), math.sin(v) * 1.02, math.sin(g) * math.cos(v)); mid = D((a + c) / 2, (v0 + v1) / 2)
            if abs(((a + c) / 2 - a0 + PI) % TAU - PI) < 0.2 and 1 <= j < 7: continue
            X = [D(a, v0), D(c, v0), D(c, v1), D(a, v1)]; X = X if j < m - 1 else X[:3]; k = 0.92 + 0.1 * ((i // 2 + j) % 2) + t.r.uniform(-.03, .03); q.add([V(0, y + 0.28, 0) + x * R for x in X], X, [np.array(K.lin('#d0a865')) * k] * len(X), [(0, 2, 1), (0, 3, 2)] if len(X) == 4 else [(0, 2, 1)], 0.0)
    P = lambda g, v, r=R: V(math.cos(g) * math.cos(v) * r, y + 0.28 + math.sin(v) * 1.02 * r, math.sin(g) * math.cos(v) * r)
    for i in range(0, n, 4): i != 2 and q.tube([P(i / n * TAU + 0.02, v, R + 0.015) for v in np.linspace(0, 1.5, 7)], 0.03, '#a8823f', 5, caps=False)
    for s in (-1, 1): q.tube([P(a0 + s * 0.23, v, R + 0.03) for v in np.linspace(0.18, 1.36, 7)], 0.055, '#a8823f', 5)
    q.ball((0, y + 0.3, 0), 1.45, '#2b2a48', 14, 6, y0=0.0); d = P(a0, 0.72, 1) - V(0, y + 0.28, 0); o = V(0, y + 0.5, 0); q.tube([o + d * 0.7, o + d * 1.5, o + d * 1.52, o + d * 2.0], [0.17, 0.17, 0.22, 0.22], '#e9e6f2', 12); q.tube([o + d * 1.94, o + d * 2.06], 0.25, '#d0a865', 12); t.luz.at(); e = o + d * 2.065; u = np.cross(d, V(0, 1, 0)); u /= np.linalg.norm(u); w = np.cross(u, d); [t.luz.tri([e, e + (u * math.cos(i / 12 * TAU) + w * math.sin(i / 12 * TAU)) * 0.2, e + (u * math.cos((i + 1) / 12 * TAU) + w * math.sin((i + 1) / 12 * TAU)) * 0.2], WHITE, 1, d, 0.0) for i in range(12)]
    t.finial(V(0, y + 0.28 + R * 1.02, 0), 0.8); return b, t


def greenhouse():
    F = '#f3efe4'; b = Taller('greenhouse', 5, 4, 2.3, '#cfeee8', '#bfe8e0', '#8a6a4a', trim=F, seed=57); b.planks(); p = b.p; w, d, H = 5, 4, 2.3; g = b.g = K.Obra('greenhouse.vidrio'); b.plinth(0.5, sides=(F2, F3)); b.plinth(0.2, rows=1, sides=(F0, F1))
    for f, L in ((F2, w), (F3, d)):  # murete y cristalera
        p.at(*b.on(f, 0, 0)); g.at(*b.on(f, 0, 0)); n = round(L / 0.62); g.tri([(-L / 2, 0.5, 0), (L / 2, 0.5, 0), (L / 2, H, 0), (-L / 2, H, 0)], WHITE, 1, (0, 0, 1), 0.0); p.box((0, 0.3, -0.06), (L, 0.4, 0.12), ST2); p.box((0, 0.52, -0.03), (L + 0.06, 0.06, 0.2), F)
        for i in range(n + 1): p.box((-L / 2 + L * i / n, (H + 0.5) / 2, 0), (0.09 if i in (0, n) else 0.05, H - 0.5, 0.07), F)
        for y in (1.15, 1.75, H - 0.04): p.box((0, y, 0), (L, 0.05 if y < 2 else 0.1, 0.07), F)
        for i in range(n):  # arquitos arriba
            c = -L / 2 + L * (i + 0.5) / n; p.tube([(c + math.cos(k / 6 * PI) * L / n * 0.46, 1.78 + math.sin(k / 6 * PI) * 0.3, 0) for k in range(7)], 0.017, F, 4, caps=False)
        p.at()
    for x, z in ((1, 1), (1, -1), (-1, 1)): p.box((x * (w / 2 - 0.05), H / 2, z * (d / 2 - 0.05)), (0.12, H, 0.12), F); p.box((x * (w / 2 - 0.05), 0.15, z * (d / 2 - 0.05)), (0.24, 0.3, 0.24), ST2)
    p.box((0, 0.045, d / 2 + 0.27), (1.7, 0.09, 0.42), ST2, wob=0.014); b.lantern(F0, w / 2 - 0.05, 1.7); [b.pot(x, d / 2 + 0.36, s, c, k) for x, s, c, k in ((-1.2, 1.0, '#c97a55', 0), (-1.62, 0.8, '#6a9bb8', 1), (1.2, 0.9, '#c97a55', 3))]; b.ivy(F3, -d / 2 + 0.1, 0.9, 2.1, 50, '#ffe27a'); b.shrub(w / 2 + 0.3, 0.6, 0.32, BLOOM[0])
    t = Techo(b); q = t.p; q.v, q.n, q.c, q.f = [], [], [], []; v = K.Obra('greenhouse.techo.vidrio'); rh = 1.25; h1 = d / 2 + 0.14; h0 = w / 2 + 0.1; n = 7
    G = lambda s, k: (H + rh * math.sin(k * PI / 2) ** 0.85, s * h1 * (1 - k ** 1.6))
    for s in (-1, 1):
        for j in range(5): (y0, z0), (y1, z1) = G(s, j / 5), G(s, (j + 1) / 5); v.tri([(-h0, y0, z0), (h0, y0, z0), (h0, y1, z1), (-h0, y1, z1)], WHITE, 1, (0, 1, s), 0.0); j and q.beam((-h0, y0, z0), (h0, y0, z0), 0.03, 0.03, F)
        for i in range(n + 1): q.tube([(-h0 + 2 * h0 * i / n, *G(s, j / 5)) for j in range(6)], 0.04 if i in (0, n) else 0.024, F, 5, caps=False)
        q.beam((-h0 - 0.05, H, s * h1), (h0 + 0.05, H, s * h1), 0.1, 0.1, F)
    for e in (-1, 1):
        for s in (-1, 1): [v.tri([(e * h0, H, G(s, j / 5)[1]), (e * h0, H, G(s, (j + 1) / 5)[1]), (e * h0, *G(s, (j + 1) / 5)), (e * h0, *G(s, j / 5))], WHITE, 1, (e, 0, 0), 0.0) for j in range(5)]
        q.beam((e * h0, H, -h1), (e * h0, H, h1), 0.08, 0.1, F); q.beam((e * h0, H, 0), (e * h0, H + rh, 0), 0.05, 0.05, F); [q.beam((e * h0, H, 0), (e * h0, H + 0.75, s * 0.95), 0.035, 0.035, F) for s in (-1, 1)]
    q.beam((-h0 - 0.1, H + rh + 0.02, 0), (h0 + 0.1, H + rh + 0.02, 0), 0.09, 0.09, F); [q.box((-h0 + 0.2 + i * (2 * h0 - 0.4) / 14, H + rh + 0.12, 0), (0.03, 0.16, 0.03), F) for i in range(15)]; [t.finial((e * h0, H + rh + 0.02, 0), 0.9) for e in (-1, 1)]
    return b, t, g, v


def terrace():
    b = Taller('terrace', 4, 3, 1.0, '#e8d3a2', None, '#caa06a', seed=59); b.planks(); b.plinth(0.2, rows=1); p = b.p
    for f, L in ((F2, 4), (F3, 3)):  # balaustrada torneada
        p.at(*b.on(f, 0, 0, -0.08)); n = round(L / 0.24); p.box((0, 0.74, 0), (L + 0.1, 0.07, 0.16), W); p.box((0, 0.2, 0), (L, 0.06, 0.1), W2)
        for i in range(1, n): p.at(); R, T = b.on(f, -L / 2 + L * i / n, 0.22, -0.08); p.at(R, T); p.lathe([(0.03, 0), (0.05, 0.12), (0.028, 0.26), (0.045, 0.4), (0.03, 0.5)], 6, CREAM)
        p.at()
    for x, z in ((-1, -1), (1, -1), (-1, 1)): c = V(x * 1.92, 0, z * 1.42); p.box(c + V(0, 0.46, 0), (0.2, 0.92, 0.2), W2); p.box(c + V(0, 0.94, 0), (0.28, 0.06, 0.28), W); p.ball(c + V(0, 1.03, 0), 0.09, CREAM, 8, 5)
    b.pot(1.6, 1.75, 1.0, bloom=0); b.pot(-1.6, 1.75, 0.9, '#6a9bb8', 2); b.pot(2.25, 0.6, 1.0, '#c97a55', 3); p.box((0, 0.045, 1.72), (1.5, 0.09, 0.4), ST2, wob=0.014); return (b,)


def garden():
    b = Taller('garden', 5, 5, 0.8, '#7fb36a', None, '#9ccf7e', seed=61); p, r = b.p, b.r; b.panel(F0, 0, 0, 0, 0, '#ffffff') if False else None
    n = 10; L = np.array(K.lin('#8fc873')); X = [(-2.5 + 5 * i / n, 0.12, -2.5 + 5 * j / n) for j in range(n + 1) for i in range(n + 1)]; p.add(X, [(0, 1, 0)] * len(X), [L * (0.95 + 0.07 * math.sin(x * 2.3 + z * 1.7) + 0.04 * math.sin(x * 5 - z * 4)) for x, _, z in X], [t for j in range(n) for i in range(n) for a in [j * (n + 1) + i] for t in ((a, a + n + 2, a + 1), (a, a + n + 1, a + n + 2))], 0.0); b.plinth(0.16, rows=1)
    for k in range(4):  # senderos de losas hacia la fuente
        for i in range(3): a = k * PI / 2; d = 1.35 + i * 0.44; b.p.lathe([(0.2, 0.0), (0.19, 0.035), (0, 0.04)], 7, (ST2, ST, '#cfc6b8')[(i + k) % 3], c=(math.sin(a) * d + 0.06 * (-1) ** i, 0.12, math.cos(a) * d))
    for f, L_ in ((F2, 5), (F3, 5)):  # setos recortados, con hojas y flores
        R, T = b.on(f, 0, 0.12, -0.32); p.at(R, T); p.box((0, 0.36, 0), (L_ - 0.05, 0.72, 0.5), '#5f9c4c', wob=0.02, tone=0.8, taper=0.94)
        for i in range(190):
            x = r.uniform(-L_ / 2 + 0.05, L_ / 2 - 0.05); top = i % 5 < 2; c = V(x, 0.74, r.uniform(-.24, .24)) if top else V(x, r.uniform(0.05, 0.7), 0.27 * (1 if i % 3 else -1)); m = V(0, 1, 0.1) if top else V(0, 0.25, 1 if i % 3 else -1); u = V(1, 0, 0); w = np.cross(m, u); a = r.random() * TAU; e, g = u * math.cos(a) + w * math.sin(a), -u * math.sin(a) + w * math.cos(a); s = 0.1; p.tri([c - e * s, c + g * s * 0.6 + m * 0.03, c + e * s + m * 0.04, c - g * s * 0.6 + m * 0.03], ('#6fae58', '#62a04c', '#82bf68')[i % 3], 1.0 + 0.1 * top, m, 0.0); i % 11 == 0 and b.bloom(p, c + m * 0.05, BLOOM[i // 11 % 5], 0.07, m)
        p.at()
    for x in (-2.18, 2.18):
        for z in (-2.18, 2.18): (x < 0 and z < 0) or [b.p.ball((x, 0.12 + h, z), s, '#5f9c4c', 9, 5) for h, s in ((0.3, 0.32), (0.72, 0.23), (1.0, 0.14))]
    return (b,)


def main(argv):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    K.save(K.build((house, bedroom, kitchen, library, memory, barn, shroomhouse, observatory, greenhouse, terrace, garden)), 'casita', argv)


if __name__ == '__main__': main(sys.argv)
