"""Sitios del Bosque Hondo y el Pico Nevado (fase 2, sesión 5), generados con Blender (ver docs/blender.md).

    python tools/blender/bosque.py [--out fichero.glb]      (con `pip install bpy`)

Escribe src/assets/places/bosque.glb. Igual que costa.py: una malla por sitio con su sombra ambiental y, aparte, lo que brilla (`.luz` cálida
de noche, `.brillo` de su propio color), lo translúcido (`.agua`, `.cristal`) y lo que se mueve o aparece a ratos (`fauna`, `copo`).
Origen en el centro de la huella, frente hacia +Z, pies en y = 0. El Bosque va en musgo, helecho y luz verde; el Pico, en piedra gris azulada y nieve.
"""
import math
import os
import random
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy  # noqa: E402 (primero: trae bmesh y mathutils)
import numpy as np  # noqa: E402
from compacta import compacta  # noqa: E402
from costa import CREAM, disc, letter, plank_wall, stones  # noqa: E402
from flora import BARK, WHITE, Bulto  # noqa: E402
from kit import lin  # noqa: E402
from lugares import GOLD, IRON, PI, TAU, W, W2, W3, V  # noqa: E402
from lugares import Obra as Base  # noqa: E402

OUT = os.path.join(HERE, '..', '..', 'src', 'assets', 'places', 'bosque.glb')
MOSS, MOSS2, FERN, DARK = '#6f9a45', '#8db554', '#4f8f4a', '#231a18'
SNOW, SNOW2, GR, GR2, GR3 = '#f6faff', '#dfe9f7', '#a3aec0', '#b9c3d1', '#8a95a9'
OFI, OFI2 = '#8fcfae', '#3f8a70'  # los verdes del Negociado
COPPER, BRASS = '#d98a4e', '#e0b04a'


class Obra(Base):
    """La nieve añadida con `white` apenas se ensombrece: así sigue siendo del blanco del suelo."""
    def __init__(self, name, seed=1): super().__init__(name, seed); self.keep = []

    def ao(self, *a, **k):
        old = list(self.c); super().ao(*a, **k)
        for i, j in self.keep: self.c[i:j] = [tuple(0.3 * q + 0.7 * w for q, w in zip(n[:3], o[:3])) + (o[3],) for n, o in zip(self.c[i:j], old[i:j])]
        return self


# ------------------------------------------------------------------ piezas sueltas
def white(p, *a, **k): b = len(p.v); grid(p, *a, **k); p.keep.append((b, len(p.v)))


def grid(p, fn, nu, nv, color, flip=False, close=False):
    """Superficie paramétrica fn(u, v) → punto; `color`: hexa o función (u, v) → (hexa, tono)."""
    P = [[V(*fn(i / nu, j / nv)) for i in range(nu + 1)] for j in range(nv + 1)]; X, N, C, F = [], [], [], []
    for j in range(nv + 1):
        for i in range(nu + 1):
            i0, i1 = ((i - 1) % nu, (i + 1) % nu) if close else (max(i - 1, 0), min(i + 1, nu)); a = P[j][i1] - P[j][i0]; b = P[min(j + 1, nv)][i] - P[max(j - 1, 0)][i]; n = np.cross(a, b); n = n / (np.linalg.norm(n) + 1e-9) * (-1 if flip else 1)
            h, t = (color, 1) if isinstance(color, str) else color(i / nu, j / nv); X.append(P[j][i]); N.append(n); C.append(np.array(lin(h)) * t)
    W_ = nu + 1
    for j in range(nv):
        for i in range(nu): a, b, c, d = j * W_ + i, j * W_ + i + 1, (j + 1) * W_ + i + 1, (j + 1) * W_ + i; F += [(a, b, c), (a, c, d)] if not flip else [(a, c, b), (a, d, c)]
    p.add(X, N, C, F, 0.0)


def skin(p, B, tris):
    """Volúmenes fundidos (Bulto) → a la pieza, cada zona de su color."""
    X, N, F, _ = B.mesh(tris); D = np.stack([B._d(b, X) for b in B.blobs], 1); col = np.array([lin(b[5]) for b in B.blobs])[D.argmin(1)]; p.add(X, N, col, F, 0.0)


def fern(p, c, s=0.5, n=7, col=FERN, seed=0):
    """Helecho: frondas arqueadas de dos lados."""
    r = random.Random(seed); c = V(*c)
    for i in range(n):
        a = i / n * TAU + r.uniform(-.25, .25); L = s * r.uniform(0.8, 1.15); d = V(math.cos(a), 0, math.sin(a)); w = V(-math.sin(a), 0, math.cos(a)); P = [c + d * L * t + V(0, L * 0.95 * math.sin(t * 2.25), 0) for t in (0.05, 0.4, 0.75, 1.0)]; h = [0.02, 0.15 * L, 0.12 * L, 0.0]
        for k in range(3):
            for sg in (-1, 1): p.tri([P[k], P[k + 1], P[k + 1] + w * sg * h[k + 1] - V(0, h[k + 1] * 0.3, 0), P[k] + w * sg * h[k] - V(0, h[k] * 0.3, 0)], col, [0.72 + 0.16 * k, 0.88 + 0.16 * k, 1.0 + 0.16 * k, 0.8 + 0.16 * k], d * 0.2 + V(0, 1, 0), 0.0)


def moss(p, c, r, col=MOSS): p.ball(c, r, col, 9, 3, y0=-0.05)


def snowcap(p, c, r, seed=0):
    """Montón de nieve bajo e irregular."""
    R = random.Random(seed); c = V(*c); r = V(*r) if hasattr(r, '__len__') else V(r, r * 0.45, r); q = [R.uniform(0.88, 1.12) for _ in range(12)]
    white(p, lambda u, v: c + V(math.cos(-u * TAU) * r[0] * math.cos(v * PI / 2) * (q[int(u * 12) % 12]), r[1] * math.sin(v * PI / 2), math.sin(-u * TAU) * r[2] * math.cos(v * PI / 2) * (q[int(u * 12) % 12])), 12, 4, lambda u, v: (SNOW, 1.06 + 0.16 * v), close=True, flip=False)


def icicles(p, a, b, n, h, seed=1):
    r = random.Random(seed); a, b = V(*a), V(*b)
    for i in range(n): c = a + (b - a) * (i + 0.5) / n; L = h * r.uniform(0.4, 1.1); p.tube([c, c - V(0, L, 0)], [0.028, 0.004], '#cfe9fb', 5, 1.05)


def crystal(p, c, h, r, col, lean=(0, 0), n=6):
    c = V(*c); t = c + V(lean[0], h, lean[1]); m = c + (t - c) * 0.72
    for i in range(n):
        a, b = i / n * TAU, (i + 1) / n * TAU; A, B_ = V(math.cos(a), 0, math.sin(a)) * r, V(math.cos(b), 0, math.sin(b)) * r; k = 0.82 + 0.32 * ((i * 2) % 3) / 2
        p.tri([c + A * 0.8, c + B_ * 0.8, m + B_, m + A], col, [k * 0.7, k * 0.7, k * 1.1, k * 1.1], A + B_, 0.0); p.tri([m + A, m + B_, t], col, k * 1.2, A + B_ + V(0, r, 0), 0.0)


def lantern(p, luz, c, s=1.0):
    """Farol colgado: `c` es el punto del que cuelga."""
    c = V(*c); p.tube([c, c - V(0, 0.08 * s, 0)], 0.012, IRON, 4); p.lathe([(0.13 * s, -0.16 * s), (0.05 * s, -0.09 * s), (0, -0.08 * s)], 8, IRON, c=c); p.lathe([(0, -0.42 * s), (0.1 * s, -0.42 * s), (0.1 * s, -0.38 * s)], 8, IRON, c=c); luz.lathe([(0.075 * s, -0.38 * s), (0.1 * s, -0.27 * s), (0.09 * s, -0.16 * s)], 8, WHITE, c=c)
    for i in range(4): a = i * PI / 2 + 0.4; d = V(math.cos(a), 0, math.sin(a)) * 0.1 * s; p.beam(c + d - V(0, 0.4 * s, 0), c + d - V(0, 0.15 * s, 0), 0.014, 0.014, IRON)


def plate(p, z, y, w, icon):
    """Rótulo verde y dorado del Negociado, con el signo de cada garita."""
    p.box((0, y, z), (w, 0.23, 0.05), CREAM); p.box((0, y, z + 0.02), (w - 0.08, 0.16, 0.03), OFI2); icon(p, y, z + 0.045)


# ------------------------------------------------------------------ 6. el tronco del trueque
def tradelog():
    p, luz = Obra('tronco', 41), Obra('tronco.luz'); L, R = 3.5, 0.66; r = random.Random(3)
    A = lambda t: V(-1.78 + t * L, 0.6 - 0.1 * t, -0.1 + 0.12 * math.sin(t * 3)); rad = lambda t, a: R * (1.12 - 0.2 * t) * (1 + 0.045 * math.sin(a * 9) + 0.03 * math.sin(a * 5 + t * 9))
    hatch = lambda a, t: 0.36 < t < 0.66 and 0.05 < ((a + PI) % TAU) - PI < 0.95  # ventanuco del costado, hacia el frente
    n, m = 40, 22
    def shell(k, col, flip):
        P = [[A(j / m) + V(0, math.sin(i / n * TAU), math.cos(i / n * TAU)) * rad(j / m, i / n * TAU) * k for i in range(n + 1)] for j in range(m + 1)]
        for j in range(m):
            for i in range(n):
                a = (i + 0.5) / n * TAU
                if hatch(a, (j + 0.5) / m): continue
                nn = [V(0, math.sin(q / n * TAU), math.cos(q / n * TAU)) * (-1 if flip else 1) for q in (i, i + 1)]; t = (0.78 + 0.3 * (0.5 + 0.5 * math.sin(i / n * TAU * 9)) + 0.05 * math.sin(j * 2.1 + i)) * (0.55 if flip else 1); c = np.array(lin(col)) * t
                p.add([P[j][i], P[j + 1][i], P[j + 1][i + 1], P[j][i + 1]], [nn[0], nn[0], nn[1], nn[1]], [c] * 4, [(0, 1, 2), (0, 2, 3)], 0.0)
    shell(1.0, '#8a6242', False); shell(0.8, '#7a4f33', True)
    for t, sg in ((0, -1), (1, 1)):  # bocas: aro de madera clara y astillas
        for i in range(24):
            a, b = i / 24 * TAU, (i + 1) / 24 * TAU; d = lambda q, k, e=0: A(t) + V(sg * e, math.sin(q) * rad(t, q) * k, math.cos(q) * rad(t, q) * k); j = 0.02 + 0.13 * (0.5 + 0.5 * math.sin(i * 5.1)) * (1 if sg > 0 else 0.3)
            p.tri([d(a, 0.8), d(b, 0.8), d(b, 0.9, j), d(a, 0.9, j)], '#d9ab74', 1.0, (sg, 0, 0), 0.0); p.tri([d(a, 0.9, j), d(b, 0.9, j), d(b, 1.0), d(a, 1.0)], '#b98452', 0.95, (sg, 0, 0), 0.0)
    # marco del ventanuco y repisa con lo que hay hoy
    q = [(0.36, 0.05), (0.66, 0.05), (0.66, 0.95), (0.36, 0.95)]; H = [A(t) + V(0, math.sin(a), math.cos(a)) * rad(t, a) * 0.98 for t, a in q]
    for i in range(4): p.beam(H[i], H[(i + 1) % 4], 0.1, 0.1, '#d9ab74')
    y = 0.62; p.box((0.02, y - 0.03, 0.36), (1.02, 0.06, 0.62), W); p.box((0.02, y - 0.06, 0.72), (1.12, 0.07, 0.16), '#c89a68')
    p.ball((-0.3, y + 0.1, 0.62), (0.11, 0.1, 0.11), '#e0483c', 9, 5); p.tube([(-0.3, y + 0.18, 0.62), (-0.27, y + 0.25, 0.62)], 0.012, W3, 4)  # manzana
    p.ball((-0.04, y + 0.06, 0.7), 0.065, '#4fa3e0', 8, 5); p.ball((0.08, y + 0.05, 0.66), 0.05, '#f2c94c', 8, 5)  # canicas
    p.lathe([(0.09, 0), (0.1, 0.03), (0.03, 0.11), (0.012, 0.19)], 9, '#8a4fc0', c=(0.26, y, 0.62)); p.lathe([(0.075, 0.055), (0.05, 0.085)], 9, '#ffd34a', c=(0.262, y, 0.622))  # peonza
    p.at((0, 0.5, 0), (0.42, y, 0.54)); p.box((0, 0.05, 0), (0.17, 0.1, 0.11), '#f48aa8'); p.box((0, 0.05, 0), (0.175, 0.105, 0.025), CREAM); p.at()
    # bufanda olvidada, tirachinas y dibujos de tiza: pistas de quién viene
    p.at((0, 0, 0), (0.98, 0.52, 0.62)); [p.box((0.0, -0.05 - 0.075 * i, 0.02 + 0.015 * i), (0.17, 0.08, 0.035), '#e8524a' if i % 2 else CREAM, (0.12, 0, 0)) for i in range(5)]; p.at()
    c = V(-1.0, 0.0, 1.0); p.tube([c, c + V(0, 0.26, 0)], 0.035, W, 6); [p.tube([c + V(0, 0.25, 0), c + V(s * 0.1, 0.36, 0), c + V(s * 0.11, 0.48, 0)], 0.028, W, 6) for s in (-1, 1)]; p.tube([c + V(-0.11, 0.47, 0), c + V(0, 0.36, 0.1), c + V(0.11, 0.47, 0)], 0.014, '#d9443a', 4)
    def chalk(t, a, pts, col=WHITE):
        o = A(t) + V(0, math.sin(a), math.cos(a)) * rad(t, a) * 1.045; u, v = V(1, 0, 0), V(0, math.cos(a), -math.sin(a))
        for i in range(len(pts) - 1): p.beam(o + u * pts[i][0] + v * pts[i][1], o + u * pts[i + 1][0] + v * pts[i + 1][1], 0.03, 0.02, col, 1.15)
    star = [(math.cos(PI / 2 + i * TAU * 2 / 5) * 0.13, math.sin(PI / 2 + i * TAU * 2 / 5) * 0.13) for i in range(6)]; chalk(0.17, 0.55, star); chalk(0.27, 0.32, [(math.cos(i / 8 * TAU) * 0.09, math.sin(i / 8 * TAU) * 0.09) for i in range(9)], '#ffe27a')
    # musgo por el lomo, setas de repisa, helechos y un farolillo que alguien dejó
    for i in range(15): t = 0.04 + i / 15 * 0.92; a = PI / 2 + r.uniform(-.5, .75); e = A(t) + V(0, math.sin(a), math.cos(a)) * rad(t, a) * 0.96; moss(p, e, (r.uniform(.18, .3), .075, r.uniform(.17, .28)), (MOSS, MOSS2)[i % 2])
    for t, a, s in ((0.74, 0.75, 0.17), (0.79, 0.45, 0.14), (0.84, 0.8, 0.12), (0.1, 0.15, 0.13)): e = A(t) + V(0, math.sin(a), math.cos(a)) * rad(t, a); p.ball(e + V(0, 0, s * 0.3), (s, s * 0.32, s), '#ff9a4a', 9, 3, y0=0.0); p.ball(e + V(0, 0, s * 0.3), (s * 0.96, s * 0.12, s * 0.96), '#ffe2b0', 9, 2, y0=-1)
    for a, b, s, k in ((-1.75, 0.55, 0.55, 1), (1.55, -0.55, 0.6, 2), (-0.6, -0.75, 0.55, 3), (1.35, 0.72, 0.4, 4)): fern(p, (a, 0, b), s, 8, (FERN, '#5fa04c')[k % 2], k)
    for a, b, s in ((-1.4, 0.92, 0.1), (-1.25, 1.05, 0.075), (0.75, 1.0, 0.09)): p.mushroom((a, 0, b), s, '#d9443a')
    p.tube([A(0.5) + V(0, 0.6, 0.1), A(0.5) + V(0.02, 0.95, 0.2), A(0.5) + V(0.12, 1.05, 0.5)], [0.06, 0.045, 0.03], BARK, 6); lantern(p, luz, A(0.5) + V(0.12, 1.05, 0.5), 0.8)
    return [p.ao(0.6, 0.65), luz]


# ------------------------------------------------------------------ 7. el bebedero
def fawn(p, c, a, s=1.0, down=True, antlers=False):
    """Ciervo joven bebiendo (`down`) o mirando."""
    B = Bulto(0.09, 0.028); FUR, BEL, LG = '#a97a50', '#f1dcb8', '#7a5238'
    B.ell('b', (0, 0.66, 0), (0.17, 0.19, 0.33), FUR); B.ell('b', (0, 0.6, 0.02), (0.125, 0.16, 0.25), BEL); B.ell('b', (0, 0.7, -0.24), (0.165, 0.18, 0.17), FUR)
    N1, Hd = (V(0, 0.56, 0.56), V(0, 0.4, 0.74)) if down else (V(0, 1.03, 0.4), V(0, 1.17, 0.48)); B.tube('b', (0, 0.74, 0.22), N1, 0.11, 0.072, FUR); B.ell('b', Hd, (0.092, 0.1, 0.12), FUR); M = Hd + (V(0, -0.1, 0.09) if down else V(0, -0.045, 0.14)); B.ell('b', M, (0.05, 0.05, 0.075), BEL)
    for x in (-0.1, 0.1):
        for z in (0.2, -0.27): B.tube('b', (x, 0.55, z), (x, 0.3, z + 0.01), 0.055, 0.034, FUR); B.tube('b', (x, 0.3, z + 0.01), (x, 0.02, z), 0.032, 0.03, LG)
    q = Obra('x'); skin(q, B, 900); q.ball(M + (V(0, -0.045, 0.04) if down else V(0, 0.0, 0.075)), (0.03, 0.025, 0.022), '#2a1f24', 6, 4)
    for x in (-1, 1):
        q.ball(Hd + V(x * 0.08, 0.02, 0.05), (0.02, 0.032, 0.026), '#1f1719', 6, 4); q.ball(Hd + V(x * 0.093, 0.035, 0.058), 0.009, WHITE, 4, 3); b = Hd + V(x * 0.06, 0.075, -0.05); e = b + V(x * 0.15, 0.08, -0.04); u = V(0, 0.05, 0.045); q.tri([b - u * 0.5, (b + e) / 2 - u, e, (b + e) / 2 + u], FUR, 1.05, (0, 0.2, 1), 0.0); q.tri([b - u * 0.2 + V(0, 0, .006), (b + e) / 2 - u * 0.55 + V(0, 0, .006), e + V(0, 0, .004), (b + e) / 2 + u * 0.55 + V(0, 0, .006)], '#f0b9a0', 1.0, (0, 0.2, 1), 0.0)
        for i in range(5): q.ball((x * (0.155 - 0.012 * abs(i - 2)), 0.72 + 0.035 * (i % 2), -0.26 + i * 0.11), (0.014, 0.024, 0.024), '#fff3dc', 5, 3)
        if antlers: k = Hd + V(x * 0.04, 0.09, -0.02); q.tube([k, k + V(x * 0.09, 0.15, -0.06), k + V(x * 0.1, 0.32, -0.02)], [0.022, 0.018, 0.008], CREAM, 5); q.tube([k + V(x * 0.09, 0.15, -0.06), k + V(x * 0.19, 0.24, 0.0)], [0.016, 0.006], CREAM, 5)
    q.ball((0, 0.76, -0.42), (0.045, 0.07, 0.05), WHITE, 6, 4); p.at((0, a, 0), c); q.v = [tuple(np.array(v) * s) for v in q.v]; p.merge(q); p.at()


def hedgehog(p, c, a, s=0.17):
    p.at((0, a, 0), c); p.ball((0, s * 0.75, -s * 0.1), (s * 0.85, s * 0.8, s * 1.1), '#6b4a36', 9, 5); p.ball((0, s * 0.55, s * 0.85), (s * 0.45, s * 0.42, s * 0.6), '#e6c39a', 8, 5); p.ball((0, s * 0.55, s * 1.45), s * 0.13, '#2a1f24', 5, 3)
    for x in (-1, 1): p.ball((x * s * 0.32, s * 0.72, s * 1.15), s * 0.1, '#1f1719', 5, 3); p.ball((x * s * 0.42, s * 0.95, s * 0.7), s * 0.18, '#c99a72', 5, 3)
    for i in range(46):
        t = i * 2.39996; h = 0.1 + 0.9 * (i + 0.5) / 46; q = math.sqrt(max(0, 1 - h * h)); d = V(math.cos(t) * q, h, math.sin(t) * q)
        if d[2] > 0.62: continue
        o = V(d[0] * s * 0.8, s * 0.75 + d[1] * s * 0.72, -s * 0.1 + d[2] * s); w = np.cross(d, V(0.3, 0.2, 1)); w = w / np.linalg.norm(w) * s * 0.11; p.tri([o - w, o + w, o + (d + V(0, 0, -0.45)) * s * 0.42], '#8a6448', [0.75, 0.75, 1.5], d, 0.0)
    p.at()


def spring():
    p, g, f, luz = Obra('bebedero', 42), Obra('bebedero.agua'), Obra('bebedero.fauna', 43), Obra('bebedero.brillo'); r = random.Random(5); C = V(-0.35, 0, 0.1); R = 0.98
    disc(p, C + V(0, 0.13, 0), R * 1.04, '#2a8078', 22, 0.8, '#4fa88c'); disc(g, C + V(0, 0.19, 0), R * 1.0, '#58c0a8', 26, 0.8, '#8fe0c8')
    l = [];
    for i in range(13):
        a = i / 13 * TAU; t = r.uniform(0.2, 0.28); l.append((C[0] + math.cos(a) * (R + t * 0.55), C[2] + math.sin(a) * (R * 0.8 + t * 0.55), t, r.uniform(0.3, 0.36) if math.sin(a) > -0.3 else r.uniform(0.42, 0.6)))
    stones(p, 300, l, '#87907f'); stones(p, 330, [(-1.0, -1.02, 0.52, 1.15), (-0.3, -1.12, 0.56, 1.55), (0.42, -1.05, 0.46, 1.0)], '#7f8a7c')
    # caño: una media corteza por donde cae el agua
    a, b = V(-0.32, 1.12, -0.95), V(-0.32, 0.92, -0.18); p.beam(a - V(0, 0.05, 0), b - V(0, 0.05, 0), 0.24, 0.05, BARK); [p.beam(a + V(s * 0.11, 0, 0), b + V(s * 0.11, 0, 0), 0.05, 0.12, BARK, 1.1) for s in (-1, 1)]; p.beam(a, b, 0.17, 0.03, '#a8f0e0')
    grid(p, lambda u, v: (-0.32 + (u - 0.5) * (0.17 + 0.05 * v), 0.94 - 0.73 * v * v, -0.2 + 0.24 * v), 4, 6, lambda u, v: ('#bff5ea', 1.2)); [p.ball((-0.32 + 0.15 * math.cos(q), 0.21, 0.06 + 0.1 * math.sin(q)), (0.07, 0.05, 0.06), '#eafff8', 6, 3, 1.15) for q in (0, 1.2, 2.4, 3.6, 4.8)]; disc(g, (-0.32, 0.21, 0.03), 0.2, '#eafff8', 12)
    for i, (x, y, z) in enumerate(((-1.0, 1.02, -1.02), (-0.3, 1.42, -1.12), (0.42, 0.88, -1.05), (-1.42, 0.3, 0.3), (0.72, 0.28, 0.35))): moss(p, (x, y, z), (0.34 - 0.02 * i, 0.13, 0.3 - 0.02 * i), (MOSS, MOSS2)[i % 2])
    for a, b, s, k in ((-1.5, -0.55, 0.62, 1), (0.95, -0.85, 0.68, 2), (-1.55, 0.95, 0.42, 3), (0.05, -1.5, 0.6, 4)): fern(p, (a, 0, b), s, 9, (FERN, '#5fa04c')[k % 2], k + 10)
    def pad(x, z, s): n = 12; c = V(x, 0.205, z); m = [c + V(math.cos(0.3 + x * 9 + (TAU - 0.6) * i / n) * s, 0.01, math.sin(0.3 + x * 9 + (TAU - 0.6) * i / n) * s) for i in range(n + 1)]; p.add([c] + m, [V(0, 1, 0)] * (n + 2), [np.array(lin('#4f9a48'))] + [np.array(lin('#86c95f'))] * (n + 1), [(0, i + 2, i + 1) for i in range(n)], 0.0)
    pad(-0.95, 0.15, 0.17); pad(-0.72, 0.46, 0.13); pad(-0.98, -0.2, 0.1)
    for i in range(9): a = i * 2.4; q = 0.09; luz.mushroom((1.1 + 0.32 * math.cos(a) * (0.4 + i / 14), 0, -0.35 + 0.3 * math.sin(a) * (0.4 + i / 14)), 0.055 + 0.02 * (i % 3), '#7ff0d0', 0.13 + 0.05 * (i % 3))
    # tronco para sentarse a mirar sin hacer ruido
    p.tube([(-1.35, 0.22, 1.38), (0.05, 0.22, 1.5)], 0.2, BARK, 10); [p.tube([(x, 0.22, z), (x + s * 0.02, 0.22, z)], 0.17, '#d9ab74', 10) for x, z, s in ((-1.37, 1.378, -1), (0.07, 1.502, 1))]; moss(p, (-0.9, 0.36, 1.4), (0.3, 0.08, 0.16)); moss(p, (-0.2, 0.37, 1.46), (0.18, 0.06, 0.13), MOSS2)
    fawn(f, (1.42, 0, 0.42), -PI / 2 - 0.15, 1.05); fawn(f, (1.5, 0, -0.95), -PI / 2 + 0.75, 1.22, False, True); hedgehog(f, (0.62, 0, 1.12), -2.2, 0.17)
    return [p.ao(0.6, 0.65), g, f.ao(0.35, 0.45, False), luz]


# ------------------------------------------------------------------ 8. el vivero perdido
def leafy(p, c, a, L, w, col, up=0.7, droop=1.6):
    """Hoja grande arqueada con su nervio."""
    c = V(*c); d = V(math.cos(a), 0, math.sin(a)); s = V(-math.sin(a), 0, math.cos(a)); P = lambda t: c + d * L * t + V(0, L * (up * t - up * droop * 0.5 * t * t), 0); H = [0, 0.75, 1, 0.72, 0]
    for k in range(4):
        for sg in (-1, 1): p.tri([P(k / 4), P((k + 1) / 4), P((k + 1) / 4) + s * sg * w * H[k + 1] + V(0, w * 0.25 * H[k + 1], 0), P(k / 4) + s * sg * w * H[k] + V(0, w * 0.25 * H[k], 0)], col, [0.7, 0.75, 1.15, 1.1], V(0, 1, 0) + d * 0.3 - s * sg * 0.35, 0.0)


def glasshouse():
    p, g, luz = Obra('vivero', 44), Obra('vivero.cristal'), Obra('vivero.brillo'); FR, FR2 = '#dfe8dc', '#b4c6b4'; w, d = 1.15, 1.55; y0, y1, y2 = 0.42, 1.55, 2.3; r = random.Random(9)
    for z in (-d, d):  # murete de ladrillo viejo, con el hueco de la puerta al frente
        for k in range(2):
            for i in range(8):
                x = -w + (i + 0.5) * w / 4
                if z > 0 and abs(x) < 0.42: continue
                p.box((x, 0.11 + k * 0.21, z), (w / 4 * 0.94, 0.19, 0.2), ('#b5674a', '#a4583f', '#c47a58')[(i * 5 + k) % 3], wob=0.008)
    for x in (-w, w):
        for k in range(2):
            for i in range(10): p.box((x, 0.11 + k * 0.21, -d + (i + 0.5) * d / 5), (0.2, 0.19, d / 5 * 0.94), ('#b5674a', '#a4583f', '#c47a58')[(i * 7 + k) % 3], wob=0.008)
    B = lambda a, b, t=0.065: p.beam(a, b, t, t, FR)
    zs = [-d + i * d / 2 for i in range(5)]
    for x in (-w, w):
        B((x, y1, -d), (x, y1, d), 0.08)
        for z in zs: B((x, y0, z), (x, y1, z)); B((x, y1, z), (0, y2, z))
        B((x, (y0 + y1) / 2, -d), (x, (y0 + y1) / 2, d), 0.04); B((x / 2, (y1 + y2) / 2, -d), (x / 2, (y1 + y2) / 2, d), 0.04)
    B((0, y2, -d - 0.05), (0, y2, d + 0.05), 0.1)
    for i in range(9): z = -d + i * d / 4; p.lathe([(0.03, 0), (0.045, 0.05), (0, 0.14)], 5, FR, c=(0, y2 + 0.04, z))
    for z in (-d, d):
        B((-w, y1, z), (w, y1, z), 0.07)
        for x in (-0.42, 0.42): B((x, y0 if z < 0 else 0, z), (x, y1 + (1 - abs(x) / w) * (y2 - y1), z))
        B((0, y1, z), (0, y2, z), 0.045)
    pane = lambda P, brk: g.tri(P if not brk else [P[0], P[1], P[0] + (P[3] - P[0]) * 0.55 + (P[1] - P[0]) * 0.3], '#cfeee0', 1, None, 0.0)
    ym, xm, yq = (y0 + y1) / 2, w / 2, (y1 + y2) / 2; k = 0
    for s in (-1, 1):
        for i in range(4):
            a, b = zs[i] + 0.03, zs[i + 1] - 0.03
            for lo, hi in ((y0, ym), (ym, y1)):
                k += 1; brk = k in (3, 9, 12)
                if k in (6, 14): continue
                pane([V(s * w, lo, a), V(s * w, lo, b), V(s * w, hi, b), V(s * w, hi, a)], brk)
            for (xa, ya), (xb, yb) in (((w, y1), (xm, yq)), ((xm, yq), (0, y2))):
                k += 1
                if k in (4, 7, 8, 19, 23, 24, 28): continue
                pane([V(s * xa, ya, a), V(s * xa, ya, b), V(s * xb, yb, b), V(s * xb, yb, a)], k in (15, 26))
        pane([V(s * 0.45, y0, d), V(s * w, y0, d), V(s * w, y1, d), V(s * 0.45, y1, d)], s > 0); pane([V(s * w, y0, -d), V(0, y0, -d), V(0, y1, -d), V(s * w, y1, -d)], False)
    # puerta vencida, abierta
    p.at((0.0, 0.95, 0.1), (0.42, 0.02, d + 0.02)); [p.beam(a, b, 0.06, 0.06, FR2) for a, b in (((0, 0.05, 0), (0, 1.45, 0)), ((-0.72, 0.05, 0), (-0.72, 1.45, 0)), ((0, 0.05, 0), (-0.72, 0.05, 0)), ((0, 1.45, 0), (-0.72, 1.45, 0)), ((0, 0.62, 0), (-0.72, 0.62, 0)))]; p.box((-0.36, 0.33, 0), (0.66, 0.52, 0.03), '#6f9a80'); p.at()
    # la planta madre: hojas enormes que asoman por el tejado roto, flor cerrada que brilla
    p.box((0, 0.04, 0), (1.9, 0.05, 2.8), '#6b4a34'); c = V(0, 0.05, -0.15); p.tube([c, c + V(0.06, 0.7, 0.03), c + V(-0.03, 1.4, 0), c + V(0.02, 2.6, 0.04)], [0.13, 0.1, 0.085, 0.06], '#5f8f45', 8)
    for i in range(15): t = i / 15; leafy(p, c + V(0.02, 0.35 + 2.0 * t, 0), i * 2.4, 0.98 - 0.3 * t, 0.26 - 0.05 * t, ('#6cc04f', '#86d060', '#58b45a')[i % 3], 0.75, 1.7)
    b = c + V(0.02, 2.62, 0.04)
    for q, (n, rr, h) in enumerate(((6, 0.36, 0.62), (5, 0.22, 0.78))):
        for i in range(n):
            a = i / n * TAU + q * 0.5; dd = V(math.cos(a), 0, math.sin(a)); s = V(-math.sin(a), 0, math.cos(a)) * rr * 0.75; luz.tri([b, b + dd * rr + s + V(0, h * 0.45, 0), b + dd * rr * 0.35 + V(0, h, 0), b + dd * rr - s + V(0, h * 0.45, 0)], ('#ff9ad0', '#ffc46a')[q], [0.8, 1, 1.25, 1], dd + V(0, 0.4, 0), 0.0)
    for i in range(5): a = i / 5 * TAU + 0.3; leafy(p, b, a, 0.5, 0.13, '#86d060', 0.4, 1.4)
    # enredaderas por fuera, macetas rotas, regadera y etiquetas
    for z, s, h in ((-1.2, 1, 1.9), (0.45, 1, 1.5), (1.45, -1, 1.7), (-0.3, -1, 1.8)):
        Q = [V(s * (w + 0.1), 0, z)] + [V(s * (w + 0.09 + 0.03 * math.sin(t * 8)), h * t * 0.85, z + 0.2 * math.sin(t * 5 + z)) for t in (0.3, 0.6, 0.9)] + [V(s * (w - 0.2), 1.75, z + 0.1), V(s * 0.6, 2.04, z + 0.3)]; p.tube(Q, [0.035, 0.03, 0.028, 0.024, 0.02, 0.012], '#6b7f45', 5)
        for j in range(26): t = r.random() * 4.99; i = int(t); e = Q[i] + (Q[i + 1] - Q[i]) * (t - i) + V(s * 0.05, r.uniform(-.06, .06), r.uniform(-.16, .16)); o = V(s, 0.7, r.uniform(-.4, .4)); u = V(0, r.uniform(0.6, 1), r.uniform(-.8, .8)); u /= np.linalg.norm(u); q = np.cross(o / np.linalg.norm(o), u); sz = r.uniform(0.09, 0.14); p.tri([e - u * sz, e + q * sz * 0.7, e + u * sz, e - q * sz * 0.7], (FERN, '#6db04f', '#86c05a')[j % 3], [0.75, 1, 1.15, 1], o, 0.0)
        for j in range(3): p.ball(Q[2 + j] + V(s * 0.09, 0.05, 0.12 * (-1) ** j), 0.045, '#c58af0', 6, 3)
    def pot(x, z, s, tilt=0.0, plant=None):
        p.at((tilt, x * 3, 0), (x, 0.13 * s if tilt else 0, z)); p.lathe([(0.1 * s, 0), (0.15 * s, 0.22 * s), (0.175 * s, 0.22 * s), (0.175 * s, 0.28 * s), (0.14 * s, 0.28 * s), (0.13 * s, 0.22 * s), (0, 0.22 * s)], 10, '#d07a4e')
        if plant:
            for i in range(6): leafy(p, (0, 0.24 * s, 0), i * 1.05, 0.26 * s, 0.07 * s, plant, 1.3, 1.5)
        p.at()
    pot(-0.78, 1.95, 1.0, 0, '#6db04f'); pot(-1.12, 1.88, 0.75, 1.4); pot(0.95, 1.92, 0.9, 0, '#e0a24a'); [p.box((x, 0.14, z), (0.03, 0.28, 0.02), W) or p.box((x, 0.27, z + 0.012), (0.16, 0.1, 0.02), CREAM) for x, z in ((0.55, 1.85), (1.28, 1.7))]
    q = V(1.45, 0, 1.15); p.lathe([(0.14, 0), (0.15, 0.28), (0.1, 0.3)], 10, '#7fa6a0', c=q); p.tube([q + V(0.12, 0.08, 0.05), q + V(0.34, 0.33, 0.12)], [0.035, 0.025], '#7fa6a0', 6); p.lathe([(0.02, 0), (0.07, 0.05)], 8, '#7fa6a0', c=q + V(0.36, 0.32, 0.13)); p.tube([q + V(-0.1, 0.28, 0), q + V(-0.14, 0.44, 0), q + V(0.08, 0.45, 0), q + V(0.1, 0.29, 0)], 0.018, '#5f8a84', 5)
    for a, b, s, k in ((-1.5, -1.4, 0.6, 1), (1.5, -1.5, 0.6, 2), (-1.48, 0.6, 0.45, 3)): fern(p, (a, 0, b), s, 8, (FERN, '#5fa04c')[k % 2], k + 20)
    moss(p, (-1.15, 0.42, 1.52), (0.2, 0.07, 0.16)); moss(p, (1.15, 0.42, -0.5), (0.16, 0.07, 0.3), MOSS2)
    return [p.ao(0.6, 0.55), g, luz.ao(0.2, 0.2, False)]


# ------------------------------------------------------------------ 9. garita de la niebla: sobre zancos, con sirena y linterna
def foghut():
    p, luz = Obra('niebla', 45), Obra('niebla.luz'); r = random.Random(2); D = 1.25; x = 0.62; y0, y1 = D + 0.08, D + 1.25
    for sx in (-1, 1):
        for sz in (-1, 1): p.beam((sx * 0.86, 0, sz * 0.86), (sx * 0.56, D, sz * 0.56), 0.13, 0.13, BARK); moss(p, (sx * 0.86, 0.02, sz * 0.86), (0.2, 0.16, 0.2), (MOSS, MOSS2)[sx > 0])
    for s in (-1, 1): p.beam((s * 0.8, 0.25, 0.8), (s * 0.6, D - 0.1, -0.6), 0.06, 0.06, W3); p.beam((-0.8 * s, 0.25, -0.8), (0.6 * s, D - 0.1, -0.6), 0.06, 0.06, W3)
    for i in range(8): p.box((-0.875 + i * 0.25, D, 0.12), (0.235, 0.07, 1.95), (W, '#c89a68', '#ad7f50')[i % 3], wob=0.006)
    # barandilla y escalera
    for a, b in ((-0.98, 1.05), (0.98, 1.05), (0.98, -0.8), (-0.98, -0.8), (0.28, 1.05)): p.beam((a, D, b), (a, D + 0.52, b), 0.06, 0.06, W2)
    for a, b in (((0.28, 1.05), (0.98, 1.05)), ((0.98, 1.05), (0.98, -0.8)), ((-0.98, 1.05), (-0.98, -0.8))): p.beam((a[0], D + 0.5, a[1]), (b[0], D + 0.5, b[1]), 0.055, 0.055, W); p.beam((a[0], D + 0.26, a[1]), (b[0], D + 0.26, b[1]), 0.03, 0.03, W2)
    for s in (-0.6, -0.05): p.beam((s - 0.05, 0, 1.62), (s - 0.05, D + 0.06, 1.08), 0.06, 0.08, W2)
    for i in range(6): t = (i + 0.6) / 6; p.box((-0.375, D * t, 1.62 - 0.54 * t), (0.54, 0.05, 0.13), W)
    for a, b in (((-x, x), (x, x)), ((x, x), (x, -x)), ((x, -x), (-x, -x)), ((-x, -x), (-x, x))): plank_wall(p, a, b, y0, y1, OFI, 7)
    for sx in (-1, 1):
        for sz in (-1, 1): p.box((sx * x, (y0 + y1) / 2, sz * x), (0.1, y1 - y0, 0.1), CREAM)
    p.box((0, y1, 0), (1.36, 0.08, 1.36), CREAM)
    p.box((-0.27, y0 + 0.47, x + 0.04), (0.5, 0.96, 0.05), CREAM); p.box((-0.27, y0 + 0.46, x + 0.065), (0.4, 0.9, 0.03), OFI2); p.ball((-0.12, y0 + 0.45, x + 0.1), 0.03, GOLD, 6, 4)
    for ax in (0, 1):  # ojos de buey
        p.at((0, ax * PI / 2, 0), (0, 0, 0)); c = V(0.3 if ax == 0 else 0.0, y0 + 0.66, x + 0.04); R = lambda k, z: [c + V(math.cos(i / 14 * TAU) * k, math.sin(i / 14 * TAU) * k, z) for i in range(15)]
        a, b = R(0.2, 0.04), R(0.13, 0.05); [p.tri([a[i], a[i + 1], b[i + 1], b[i]], BRASS, 1, (0, 0, 1), 0.0) for i in range(14)]; e = R(0.14, 0.03); [luz.tri([c + V(0, 0, 0.03), e[i], e[i + 1]], WHITE, 1, (0, 0, 1), 0.0) for i in range(14)]; p.box(c + V(0, 0, 0.045), (0.02, 0.27, 0.02), BRASS); p.box(c + V(0, 0, 0.045), (0.27, 0.02, 0.02), BRASS); p.at()
    plate(p, x + 0.07, y1 - 0.09, 1.0, lambda q, y, z: [q.box((0.05 * (-1) ** i, y - 0.045 + i * 0.045, z), (0.46, 0.022, 0.012), GOLD) for i in range(3)])
    # tejado redondo de chapa verde con musgo y la linterna encima
    k = 9; cols = ['#2f6a58', '#377763', '#2a6150']
    for i in range(k): p.lathe([(1.0, y1 + 0.02), (0.92, y1 + 0.16), (0.62, y1 + 0.4), (0.36, y1 + 0.52)], 2, cols[i % 3], arc=(i / k * TAU + 0.02, (i + 1) / k * TAU - 0.02))
    p.lathe([(0, y1 + 0.02), (1.0, y1 + 0.02)], 18, W3); [moss(p, (math.cos(a) * 0.72, y1 + 0.3, math.sin(a) * 0.72), (0.24, 0.08, 0.2), (MOSS, MOSS2)[i % 2]) for i, a in enumerate((0.3, 2.2, 3.4, 5.1))]
    q = y1 + 0.52; p.lathe([(0.36, q), (0.36, q + 0.08), (0.28, q + 0.09)], 12, BRASS); luz.lathe([(0.25, q + 0.08), (0.29, q + 0.3), (0.25, q + 0.52)], 12, WHITE); p.lathe([(0.36, q + 0.52), (0.33, q + 0.58), (0.1, q + 0.76), (0.05, q + 0.86), (0, q + 0.88)], 12, BRASS)
    for i in range(6): a = i / 6 * TAU; p.beam((math.cos(a) * 0.3, q + 0.05, math.sin(a) * 0.3), (math.cos(a) * 0.3, q + 0.54, math.sin(a) * 0.3), 0.025, 0.025, BRASS)
    # la sirena de latón que avisa en la niebla
    p.beam((0.62, y0 + 0.35, 0.3), (0.95, y0 + 0.35, 0.3), 0.06, 0.06, IRON); p.at((0, 0.0, -PI / 2 + 0.12), (0.8, y0 + 0.42, 0.62)); p.lathe([(0.05, -0.35), (0.055, 0.1), (0.09, 0.3), (0.2, 0.48), (0.31, 0.56), (0.32, 0.59), (0.27, 0.57), (0.1, 0.34), (0, 0.2)], 14, BRASS); p.at(); p.lathe([(0.12, 0), (0.12, 0.3), (0.05, 0.36)], 9, '#c0463a', c=(0.42, y0, 0.86))
    for a, b, s, j in ((-1.25, -0.9, 0.6, 1), (1.25, -0.2, 0.55, 2), (0.65, 1.3, 0.4, 3)): fern(p, (a, 0, b), s, 8, (FERN, '#5fa04c')[j % 2], j + 30)
    return [p.ao(0.7, 0.65), luz]


# ------------------------------------------------------------------ 15. la cantera azul
def quarry():
    p, bz = Obra('cantera', 46), Obra('cantera.brillo'); BL, BL2 = '#4f9df0', '#7fd0ff'; r = random.Random(7)
    # frente de roca cortado en escalones, con las vetas a la vista
    def block(x, y, z, w, h, d, k): p.box((x, y + h / 2, z), (w, h, d), (GR, GR2, GR3, '#98a3b4')[k % 4], (0, r.uniform(-.04, .04), 0), r.uniform(0.92, 1.08), 0.025, 0.96)
    k = 0; H = lambda i, j: (1.95 - 0.28 * abs(i - 1) if j == 0 else 1.12 - 0.12 * ((i * 2) % 3)) if j < 2 else 0
    for i in range(5):
        for j in range(2):
            x, z, h = -1.62 + i * 0.68, -1.62 + j * 0.62, H(i, j) * (0.72 if i == 4 else 1); y = 0.0
            while y < h: q = min(0.42, h - y) if h - y > 0.6 else h - y; block(x, y, z, 0.68, q, 0.62, k); y += q; k += 1
            snowcap(p, (x, h - 0.03, z), (0.42, 0.15, 0.39), k)
    for j in range(2):
        z, h = -0.4 + j * 0.62, 1.12 - j * 0.42; block(-1.62, 0, z, 0.66, h * 0.55, 0.62, j); block(-1.62, h * 0.55, z, 0.62, h * 0.45, 0.6, j + 2); snowcap(p, (-1.62, h - 0.03, z), (0.35, 0.12, 0.33), j + 50)
    for i, (x, y, z, h, s, lx, lz) in enumerate(((-0.95, 0.35, -0.72, 0.62, 0.15, 0.1, 0.28), (-0.72, 0.3, -0.68, 0.42, 0.11, 0.18, 0.25), (-1.12, 0.62, -0.7, 0.36, 0.09, -0.1, 0.25), (0.2, 1.05, -1.0, 0.55, 0.14, 0.08, 0.2), (0.42, 1.0, -0.98, 0.36, 0.1, 0.18, 0.18), (0.02, 1.02, -0.98, 0.3, 0.09, -0.12, 0.2), (1.02, 0.28, -0.7, 0.5, 0.13, 0.1, 0.25), (0.84, 0.25, -0.68, 0.32, 0.09, -0.08, 0.22), (-1.28, 0.42, 0.05, 0.42, 0.11, 0.28, 0.05))): crystal(bz, (x, y, z), h, s, (BL, BL2)[i % 2], (lx, lz))
    for a, b in (((-1.3, 0.72, -0.68), (-0.55, 0.42, -0.675)), ((-0.5, 0.5, -0.675), (0.15, 0.78, -0.67)), ((0.15, 0.78, -0.67), (0.75, 0.6, -0.67)), ((0.1, 1.35, -1.295), (0.95, 1.55, -1.295))): bz.beam(a, b, 0.075, 0.05, BL)
    # grúa de madera con un bloque colgado
    c = V(1.42, 0, 0.35); p.box(c + V(0, 0.06, 0), (0.62, 0.12, 0.62), W3); p.beam(c, c + V(0, 2.35, 0), 0.15, 0.15, W2); a, b = c + V(0.42, 1.75, -0.05), c + V(-1.5, 2.55, 0.15); p.beam(a, b, 0.12, 0.13, W); p.beam(c + V(0, 1.3, 0), c + V(-0.72, 2.18, 0.06), 0.08, 0.08, W2)
    for s in (-1, 1): p.beam(c + V(0, 0.75, 0), c + V(s * 0.26, 0.1, 0.2 * s), 0.07, 0.07, W3)
    p.box(a + V(0.05, -0.12, 0), (0.3, 0.34, 0.3), GR3, wob=0.02); p.tube([b, b - V(0, 1.0, 0)], 0.018, '#e6d3a8', 5); e = b - V(0, 1.3, 0); p.box(e, (0.46, 0.36, 0.4), GR2, (0, 0.4, 0), 1, 0.02); crystal(bz, e + V(0.05, 0.08, 0.1), 0.24, 0.1, BL2, (0.05, 0.1)); [p.tube([b - V(0, 0.98, 0), e + V(math.cos(q) * 0.26, 0.17, math.sin(q) * 0.26)], 0.012, '#e6d3a8', 4) for q in (0.4 + PI / 4, 0.4 + 3 * PI / 4, 0.4 + 5 * PI / 4, 0.4 + 7 * PI / 4)]; p.lathe([(0.09, -0.04), (0.09, 0.04)], 10, IRON, c=b)
    # vagoneta cargada sobre un tramo de vía
    for s in (-1, 1): p.beam((-0.85, 0.09, 1.0 + s * 0.24), (1.0, 0.09, 1.0 + s * 0.24), 0.05, 0.06, IRON)
    for i in range(6): p.box((-0.75 + i * 0.32, 0.035, 1.0), (0.14, 0.07, 0.78), W3, wob=0.01)
    q = V(-0.2, 0, 1.0); [p.tri([q + V(a[0], a[1], a[2]) for a in f], '#8a5a44', t, n, 0.0) for f, n, t in ((((-0.32, 0.26, 0.24), (0.32, 0.26, 0.24), (0.42, 0.68, 0.33), (-0.42, 0.68, 0.33)), (0, -0.2, 1), 1.0), (((0.32, 0.26, 0.24), (0.32, 0.26, -0.24), (0.42, 0.68, -0.33), (0.42, 0.68, 0.33)), (1, -0.2, 0), 0.85), (((-0.32, 0.26, -0.24), (0.32, 0.26, -0.24), (0.42, 0.68, -0.33), (-0.42, 0.68, -0.33)), (0, -0.2, -1), 0.8), (((-0.32, 0.26, 0.24), (-0.32, 0.26, -0.24), (-0.42, 0.68, -0.33), (-0.42, 0.68, 0.33)), (-1, -0.2, 0), 0.8), (((-0.4, 0.58, 0.3), (0.4, 0.58, 0.3), (0.4, 0.58, -0.3), (-0.4, 0.58, -0.3)), (0, 1, 0), 0.4))]
    for a, b in (((-0.42, 0.33), (0.42, 0.33)), ((0.42, 0.33), (0.42, -0.33)), ((0.42, -0.33), (-0.42, -0.33)), ((-0.42, -0.33), (-0.42, 0.33))): p.beam(q + V(a[0], 0.69, a[1]), q + V(b[0], 0.69, b[1]), 0.05, 0.05, IRON)
    for x in (-0.24, 0.24):
        for z in (-0.24, 0.24): p.at((PI / 2, 0, 0), q + V(x, 0.2, z)); p.lathe([(0, -0.03), (0.12, -0.03), (0.12, 0.03), (0, 0.03)], 10, IRON); p.at()
    for i in range(8): a = i * 2.4; crystal(bz, q + V(math.cos(a) * 0.22 * (0.4 + i / 10), 0.56, math.sin(a) * 0.17 * (0.4 + i / 10)), 0.2 + 0.07 * (i % 3), 0.085, (BL, BL2)[i % 2], (math.cos(a) * 0.09, math.sin(a) * 0.08))
    # pico, cascotes y nieve pisada
    p.beam((0.55, 0.02, 0.35), (0.86, 0.8, -0.22), 0.05, 0.05, W); p.tube([(0.62, 0.72, -0.35), (0.86, 0.82, -0.22), (1.1, 0.7, -0.1)], [0.012, 0.045, 0.012], '#6b7484', 5)
    stones(p, 400, [(0.35, -0.2, 0.2, 0.22), (0.1, 0.25, 0.14, 0.14), (-0.85, 0.35, 0.18, 0.2), (1.25, 1.35, 0.2, 0.2)], '#98a3b4', False); crystal(bz, (-0.45, 0.0, 0.3), 0.18, 0.08, BL2, (0.1, 0.05)); crystal(bz, (0.62, 0.0, 0.5), 0.14, 0.06, BL, (-0.05, 0.06))
    for a, b, s, j in ((1.75, -0.9, 0.42, 1), (-1.7, 1.0, 0.4, 2)): snowcap(p, (a, 0, b), (s, s * 0.35, s * 0.8), j + 60)
    return [p.ao(0.7, 0.65), bz]


# ------------------------------------------------------------------ 16. el refugio de Anselmo
def refuge():
    p, luz = Obra('refugio', 47), Obra('refugio.luz'); r = random.Random(12); w, d, h = 1.55, 0.98, 1.05
    for z in (-d, d):  # muros de mampostería baja
        for k in range(4):
            n = 7; o = 0.5 * (k % 2)
            for i in range(-1, n):
                x0, x1 = max(-w, -w + (i + o) * 2 * w / n), min(w, -w + (i + 1 + o) * 2 * w / n)
                if x1 - x0 < 0.08 or (z > 0 and x1 > -0.02 and x0 < 0.62 and k < 4): continue
                p.box(((x0 + x1) / 2, 0.13 + k * 0.265, z), (x1 - x0 - 0.02, 0.25, 0.24), (GR, GR2, GR3, '#a39c96')[(i * 5 + k * 3) % 4], tone=r.uniform(0.93, 1.08), wob=0.018)
    for x in (-w, w):
        for k in range(7):
            half = d * (1 if k < 4 else 1 - (k - 3) / 4.2); n = 4 if k < 4 else 3
            for i in range(n): p.box((x, 0.13 + k * 0.265, -half + (i + 0.5) * 2 * half / n), (0.24, 0.25, 2 * half / n - 0.02), (GR, GR2, GR3, '#a39c96')[(i * 7 + k * 5) % 4], tone=r.uniform(0.93, 1.08), wob=0.018)
    # tejado de losa casi tapado por la nieve; asoman las vigas
    X, Z, y, H = w + 0.24, d + 0.34, h - 0.02, 0.95
    for s in (-1, 1):
        for i in range(8): x = -X + (i + 0.5) * X / 4; p.tri([(x - X / 8 * 0.98, y + 0.02, s * Z), (x + X / 8 * 0.98, y + 0.02, s * Z), (x + X / 8 * 0.98, y + H, 0), (x - X / 8 * 0.98, y + H, 0)], ('#6f7686', '#7d8595')[i % 2], [0.95, 0.95, 1.05, 1.05], (0, Z, s * H), 0.0)
        p.tri([(-X, y - 0.06, s * Z), (X, y - 0.06, s * Z), (X, y + H - 0.08, 0), (-X, y + H - 0.08, 0)], W3, 0.7, (0, -Z, -s * H), 0.0); p.beam((-X, y - 0.02, s * Z), (X, y - 0.02, s * Z), 0.07, 0.1, W2)
        def sheet(u, v, s=s): t = v * (0.87 + 0.06 * math.sin(u * 15 + s) + 0.03 * math.sin(u * 37)); k = math.sin(min(1, (1 - v) * 5) * PI / 2) * math.sin(min(1, u * 9, (1 - u) * 9) * PI / 2); return (-X * 0.985 + u * X * 1.97, y + H * (1 - t) + 0.03 + 0.17 * k, s * Z * t)
        white(p, sheet, 24, 8, lambda u, v: (SNOW, 1.2 - 0.1 * v), flip=s < 0)
    for i in range(6): x = -w + 0.1 + i * (2 * w - 0.2) / 5; p.tube([(x, y + 0.02, d - 0.1), (x, y - 0.06, Z + 0.1)], 0.055, BARK, 7)
    icicles(p, (-X + 0.2, y - 0.05, Z + 0.02), (-0.2, y - 0.05, Z + 0.02), 7, 0.26, 4); icicles(p, (0.75, y - 0.05, Z + 0.02), (X - 0.1, y - 0.05, Z + 0.02), 5, 0.22, 5)
    # chimenea gorda con humo
    c = V(-0.95, 0, -0.42)
    for k in range(4): p.box(c + V(0, 1.42 + k * 0.24, 0), (0.5 - 0.02 * k, 0.23, 0.46 - 0.02 * k), (GR2, GR, '#a39c96', GR3)[k], wob=0.02)
    p.box(c + V(0, 2.32, 0), (0.58, 0.09, 0.54), GR3); snowcap(p, c + V(-0.14, 2.36, 0), (0.18, 0.09, 0.26), 3)
    # puerta roja entornada, ventana encendida
    p.box((0.3, 0.52, d + 0.0), (0.66, 1.04, 0.16), DARK); p.box((0.3, 1.03, d + 0.13), (0.86, 0.12, 0.1), W2); [p.box((x, 0.51, d + 0.13), (0.1, 1.02, 0.1), W2) for x in (-0.06, 0.66)]
    for i in range(4): p.box((0.09 + i * 0.14, 0.5, d + 0.1), (0.132, 0.94, 0.05), '#c0463a', tone=(1.0, 0.92, 1.05, 0.95)[i])
    for q in (0.25, 0.75): p.box((0.3, q, d + 0.135), (0.5, 0.05, 0.02), IRON)
    p.ball((0.5, 0.5, d + 0.15), 0.032, GOLD, 6, 4); luz.box((-0.78, 0.62, d + 0.13), (0.46, 0.38, 0.02), WHITE)
    for s in (-1, 1): p.box((-0.78 + s * 0.25, 0.62, d + 0.15), (0.06, 0.46, 0.08), W2); p.box((-0.78, 0.62 + s * 0.21, d + 0.15), (0.58, 0.06, 0.08), W2)
    p.box((-0.78, 0.62, d + 0.15), (0.03, 0.38, 0.03), W2); p.box((-0.78, 0.62, d + 0.15), (0.46, 0.03, 0.03), W2); snowcap(p, (-0.78, 0.43, d + 0.19), (0.32, 0.06, 0.07), 7)
    # leña, raquetas y el tablón con sus notas
    for k in range(3):
        for i in range(5 - k): z = -0.55 + (i + k * 0.5) * 0.24; p.tube([(1.72, 0.12 + k * 0.2, z), (2.16, 0.12 + k * 0.2, z)], 0.112, BARK, 8, 0.95); p.tube([(2.15, 0.12 + k * 0.2, z), (2.175, 0.12 + k * 0.2, z)], 0.095, '#e0b27c', 8)
    snowcap(p, (1.94, 0.6, -0.08), (0.28, 0.11, 0.44), 8)
    for s in (0, 1): c = V(1.02 + s * 0.3, 0.52, d + 0.2); E = [c + V(math.cos(i / 12 * TAU) * 0.12, math.sin(i / 12 * TAU) * 0.27, 0) for i in range(13)]; p.tube(E, 0.018, W, 5, caps=False); [p.beam(c + V(-0.1, q, 0), c + V(0.1, q, 0), 0.012, 0.012, '#e6d3a8') for q in (-0.12, 0, 0.12)]; [p.beam(c + V(q, -0.22, 0), c + V(q, 0.22, 0), 0.012, 0.012, '#e6d3a8') for q in (-0.05, 0.05)]
    c = V(-1.5, 0, 1.72); p.at((0, 0.35, 0), c); [p.beam((s * 0.42, 0, 0), (s * 0.42, 1.12, 0), 0.075, 0.075, W2) for s in (-1, 1)]; p.box((0, 0.76, 0.03), (0.94, 0.6, 0.05), W); p.box((0, 1.13, 0.04), (1.12, 0.07, 0.26), W3); snowcap(p, (0, 1.15, 0.04), (0.56, 0.1, 0.17), 9)
    for i, (a, b, t, col) in enumerate(((-0.27, 0.84, 0.1, CREAM), (0.02, 0.8, -0.08, '#ffe9a8'), (0.29, 0.86, 0.06, CREAM), (-0.16, 0.6, -0.05, '#cfe6f7'), (0.2, 0.6, 0.09, CREAM))): p.box((a, b, 0.066), (0.2, 0.17, 0.012), col, (0, 0, t)); [p.box((a, b + 0.035 - q * 0.035, 0.075), (0.13 - 0.03 * (q == 2), 0.012, 0.006), '#8a7a6a', (0, 0, t)) for q in range(3)]; p.ball((a, b + 0.07, 0.08), 0.018, '#d9443a', 5, 3)
    p.at(); q = V(0.98, 0, 1.95)  # lumbre delante, con su tetera
    for i in range(8): a = i / 8 * TAU; p.box(q + V(math.cos(a) * 0.32, 0.07, math.sin(a) * 0.32), (0.17, 0.15, 0.19), (GR, GR2, GR3)[i % 3], (0, -a, 0), 1, 0.02)
    for i in range(4): a = i * 0.8; p.beam(q + V(math.cos(a) * 0.24, 0.05, math.sin(a) * 0.24), q + V(-math.cos(a) * 0.06, 0.24, -math.sin(a) * 0.06), 0.07, 0.07, W3)
    for i, (a, h2, col) in enumerate(((0, 0.42, '#ff8a2a'), (2.1, 0.34, '#ffb43a'), (4.2, 0.32, '#ff6a2a'), (1, 0.28, '#ffe27a'))): luz.lathe([(0.08, 0.1), (0.1, 0.2), (0.05, h2 * 0.8), (0, h2 + 0.08)], 6, col, c=q + V(math.cos(a) * 0.09, 0, math.sin(a) * 0.09))
    for s in (-1, 1): p.beam(q + V(s * 0.42, 0, 0), q + V(0, 0.95, 0), 0.04, 0.04, W2)
    p.beam(q + V(0, 0, -0.4), q + V(0, 0.95, 0), 0.04, 0.04, W2); p.tube([q + V(0, 0.92, 0), q + V(0, 0.68, 0)], 0.01, IRON, 4); p.lathe([(0, 0.48), (0.1, 0.49), (0.12, 0.58), (0.06, 0.66), (0, 0.68)], 9, '#4f7fb0', c=q); p.tube([q + V(0.1, 0.55, 0), q + V(0.19, 0.64, 0)], [0.025, 0.015], '#4f7fb0', 5)
    for a, b, s, j in ((-1.95, 0.4, 0.45, 1), (0.15, 1.42, 0.3, 2), (2.0, 0.85, 0.35, 3), (-1.2, -1.35, 0.6, 4), (0.8, -1.4, 0.7, 5)): snowcap(p, (a, 0, b), (s, s * 0.36, s * 0.7), j + 70)
    return [p.ao(0.7, 0.65), luz]


# ------------------------------------------------------------------ 17. el corro de los muñecos
def snowfolk():
    p = Obra('munecos', 48); r = random.Random(6); LOOK = 1.05  # todos miran al mismo sitio
    for i in range(16): a = i / 16 * TAU; snowcap(p, (math.cos(a) * 1.72, -0.02, math.sin(a) * 1.72), (0.36, 0.12, 0.3), i)
    b = len(p.v); disc(p, (0, 0.02, 0), 1.62, SNOW2, 26, 1, SNOW, 0.03, 4); p.keep.append((b, len(p.v)))
    p.lathe([(0.42, 0), (0.42, 0.14), (0.36, 0.17), (0, 0.17)], 10, GR2); p.at((0, LOOK, 0), (0, 0.17, 0)); p.tri([(-0.08, 0.005, -0.2), (0.08, 0.005, -0.2), (0, 0.005, 0.28)], '#4f7fb0', 1, (0, 1, 0), 0.0); p.at(); [p.box((math.cos(i * PI / 2) * 0.32, 0.18, math.sin(i * PI / 2) * 0.32), (0.05, 0.02, 0.05), GOLD) for i in range(4)]  # rosa de los vientos de piedra
    def man(x, z, s, hat, scarf, extra=None, tilt=0.0):
        p.at((0, LOOK, tilt), (x, 0, z)); n0 = len(p.v); B = lambda y, q: p.ball((0, y * s, 0), q * s, SNOW, 12, 8, 1.12); B(0.27, 0.34); B(0.72, 0.25); B(1.09, 0.2); p.keep.append((n0, len(p.v))); y = 1.09 * s
        for sx in (-1, 1): p.ball((sx * 0.072 * s, y + 0.045 * s, 0.175 * s), 0.028 * s, '#2a2430', 6, 4)
        p.tube([(0, y, 0.18 * s), (0.01, y - 0.015 * s, 0.4 * s)], [0.04 * s, 0.006 * s], '#ff8a2a', 7)
        for i in range(5): a = -0.55 + i * 0.275; p.ball((math.sin(a) * 0.12 * s, y - 0.075 * s - 0.03 * math.cos(a * 2.2) * s, 0.172 * s), 0.014 * s, '#2a2430', 4, 3)
        for i in range(3): p.ball((0, (0.6 + i * 0.12) * s, (0.235 + 0.012 * (i % 2)) * s), 0.03 * s, ('#2a2430', '#d9443a', '#4f8a78')[int(x * 3 + 9) % 3], 6, 4)
        for sx in (-1, 1): e = V(sx * 0.58 * s, (0.92 + 0.12 * sx * tilt * 4) * s, 0.05); p.tube([(sx * 0.2 * s, 0.76 * s, 0), e], [0.026 * s, 0.018 * s], W3, 5); [p.tube([e, e + V(sx * 0.1 * math.cos(q), 0.12 * math.sin(q) + 0.03, 0.05 * q)], 0.012, W3, 4) for q in (-0.4, 0.5, 1.3)]
        if scarf:
            p.lathe([(0.17 * s, 0.86 * s), (0.225 * s, 0.9 * s), (0.215 * s, 0.965 * s), (0.16 * s, 0.98 * s)], 12, scarf); p.box((0.11 * s, 0.75 * s, 0.215 * s), (0.1 * s, 0.26 * s, 0.035), scarf, (0.12, 0, 0.1), 0.92); p.box((0.115 * s, 0.68 * s, 0.24 * s), (0.105 * s, 0.035 * s, 0.03), CREAM, (0.12, 0, 0.1))
        q = y + 0.13 * s
        if hat == 'copa': p.lathe([(0, 0), (0.27 * s, 0), (0.27 * s, 0.03), (0.17 * s, 0.035), (0.18 * s, 0.3 * s), (0, 0.3 * s)], 12, '#3d3f4a', c=(0, q, 0)); p.lathe([(0.176 * s, 0.05), (0.18 * s, 0.11 * s)], 12, '#d9443a', c=(0, q, 0))
        if hat == 'lana': p.lathe([(0.215 * s, -0.05), (0.225 * s, 0.03)], 12, CREAM, c=(0, q, 0)); p.lathe([(0.205 * s, 0.02), (0.17 * s, 0.13 * s), (0.05 * s, 0.22 * s), (0, 0.23 * s)], 12, '#4f7fb0', c=(0, q, 0)); p.ball((0, q + 0.26 * s, 0), 0.065 * s, CREAM, 7, 5)
        if hat == 'cubo': p.lathe([(0.21 * s, -0.02), (0.15 * s, 0.24 * s), (0, 0.24 * s)], 12, '#e0a83a', c=(0, q, 0)); p.tube([(0.19 * s, q + 0.02, 0), (0.17 * s, q - 0.05, 0.2 * s), (-0.17 * s, q - 0.05, 0.2 * s), (-0.19 * s, q + 0.02, 0)], 0.012, IRON, 4)
        if hat == 'paja': p.lathe([(0.33 * s, 0.0), (0.18 * s, 0.03), (0.15 * s, 0.13 * s), (0, 0.15 * s)], 14, '#e6c060', c=(0, q, 0)); p.lathe([(0.185 * s, 0.03), (0.165 * s, 0.08 * s)], 14, '#e8628a', c=(0, q, 0)); p.flower((0.15 * s, q + 0.02, 0.1 * s), '#ffffff', 0.05, 0.06)
        if hat == 'orejeras': p.tube([(math.cos(a) * 0.21 * s, y + math.sin(a) * 0.21 * s, 0) for a in np.linspace(0, PI, 9)], 0.02, '#3d3f4a', 5); [p.ball((sx * 0.2 * s, y, 0), (0.05, 0.085 * s, 0.085 * s), '#e8628a', 8, 5) for sx in (-1, 1)]
        if hat == 'ramas': [p.tube([(sx * 0.07 * s, q, 0), (sx * 0.16 * s, q + 0.18 * s, 0), (sx * 0.28 * s, q + 0.24 * s, 0)], [0.024, 0.018, 0.008], W3, 5) or p.tube([(sx * 0.14 * s, q + 0.13 * s, 0), (sx * 0.13 * s, q + 0.32 * s, 0)], [0.018, 0.007], W3, 5) for sx in (-1, 1)]
        if extra == 'escoba': p.tube([(-0.55 * s, 0.05, 0.1), (-0.6 * s, 1.35 * s, 0.05)], 0.022, W, 5); p.lathe([(0.02, 0), (0.1, -0.1), (0.13, -0.33), (0, -0.33)], 8, '#e6c060', c=(-0.6 * s, 1.62 * s, 0.05))
        p.at()
    for i, (s, hat, sc, ex, t) in enumerate(((1.12, 'copa', '#d9443a', None, 0), (0.92, 'lana', '#e8b84a', None, 0.05), (1.02, 'paja', '#4f8a78', None, 0), (0.7, 'cubo', '#e8628a', None, -0.06), (1.05, 'orejeras', '#4f7fb0', 'escoba', 0), (0.86, 'ramas', '#8a4fc0', None, 0.03))): a = -PI / 2 + i / 6 * TAU + 0.35; man(math.cos(a) * 1.32, math.sin(a) * 1.32, s, hat, sc, ex, t)
    return [p.ao(0.45, 0.42)]


# ------------------------------------------------------------------ 18. el pasadizo del minero
def tunnel():
    p, luz = Obra('pasadizo', 49), Obra('pasadizo.luz'); r = random.Random(8); w, h = 0.55, 1.35; z = 0.15
    stones(p, 500, [(-1.12, -0.35, 0.66, 1.75), (1.1, -0.4, 0.7, 1.6), (-0.35, -0.95, 0.8, 2.25), (0.55, -1.0, 0.75, 2.0), (-1.38, 0.3, 0.36, 0.7), (1.35, 0.32, 0.38, 0.62)], '#b4bfd0', False)
    p.box((0, 1.83, -0.38), (1.75, 0.62, 0.95), GR, wob=0.06, taper=0.8); grid(p, lambda u, v: (-w + 2 * w * u, h * v, z - 0.75), 2, 2, lambda u, v: ('#120d10', 1)); [p.tri([(s * w, 0, z), (s * w, 0, z - 0.75), (s * w, h, z - 0.75), (s * w, h, z)], '#4a4048', [0.9, 0.2, 0.2, 0.9], (-s, 0, 0), 0.0) for s in (-1, 1)]; p.tri([(-w, h, z), (w, h, z), (w, h, z - 0.75), (-w, h, z - 0.75)], '#4a4048', [0.8, 0.8, 0.2, 0.2], (0, -1, 0), 0.0)
    for x, y, d, s, j in ((-0.35, 2.12, -0.85, 0.72, 1), (0.6, 1.92, -0.9, 0.62, 2), (-1.12, 1.6, -0.35, 0.46, 3), (1.12, 1.47, -0.4, 0.5, 4), (0, 2.08, -0.35, 0.72, 5)): snowcap(p, (x, y + 0.08, d), (s, 0.3, s * 0.82), j + 80)
    # portal: postes, dintel y puntal nuevo a medio poner
    for q in (0.0, 0.55):
        for s in (-1, 1): p.beam((s * (w + 0.1), 0, z + 0.12 - q), (s * (w + 0.02), h + 0.06, z + 0.12 - q), 0.17, 0.17, (W2, W3)[q > 0]); 
        p.beam((-w - 0.36, h + 0.13, z + 0.12 - q), (w + 0.36, h + 0.15, z + 0.12 - q), 0.19, 0.19, (W, W3)[q > 0])
    p.beam((-w - 0.02, h - 0.4, z + 0.13), (-w + 0.34, h + 0.05, z + 0.13), 0.09, 0.09, W2); p.beam((w + 0.02, h - 0.4, z + 0.13), (w - 0.34, h + 0.05, z + 0.13), 0.09, 0.09, W2); snowcap(p, (0, h + 0.23, z + 0.13), (0.82, 0.1, 0.13), 90); icicles(p, (-0.8, h + 0.05, z + 0.24), (0.8, h + 0.05, z + 0.24), 7, 0.24, 9)
    p.box((0, h + 0.14, z + 0.235), (0.34, 0.3, 0.03), '#ffcf4a', (0, 0, PI / 4)); p.box((0, h + 0.19, z + 0.26), (0.04, 0.17, 0.02), '#2a2430'); p.ball((0, h + 0.05, z + 0.26), 0.026, '#2a2430', 6, 4)
    for a, b in (((-0.62, 0.42, z + 0.24), (0.42, 0.62, z + 0.26)), ((-0.5, 0.86, z + 0.24), (0.68, 0.72, z + 0.25))): p.beam(a, b, 0.045, 0.17, '#c89a68', wob=0.0); [p.ball(V(*e) + V(0, 0, 0.03), 0.02, IRON, 5, 3) for e in (a, b)]
    # vía, casco con lámpara, puntales y saco
    for s in (-1, 1): p.beam((s * 0.22, 0.09, z - 0.7), (s * 0.22, 0.09, 1.5), 0.05, 0.06, IRON)
    for i in range(6): p.box((0, 0.035, 0.02 + i * 0.28), (0.72, 0.07, 0.13), W3, wob=0.012)
    c = V(-0.98, 0, 0.95); p.lathe([(0.26, 0), (0.26, 0.32), (0, 0.32)], 11, W2, c=c); p.lathe([(0.235, 0.325), (0, 0.33)], 11, '#e0b27c', c=c); p.lathe([(0.2, 0.33), (0.19, 0.4), (0.1, 0.5), (0, 0.52)], 11, '#f2b632', c=c); p.lathe([(0.24, 0.33), (0.2, 0.36)], 11, '#e0a020', c=c); luz.ball(c + V(0.05, 0.43, 0.17), 0.055, WHITE, 8, 5); p.tube([c + V(0.045, 0.43, 0.13), c + V(0.052, 0.43, 0.175)], 0.07, IRON, 8)
    for i in range(3): p.beam((0.85 + i * 0.13, 0.0, 1.12 - 0.1 * i), (1.02 + i * 0.1, 1.05, 0.62), 0.11, 0.11, (W, '#c89a68', '#d9ab74')[i])
    p.beam((1.32, 0.0, 1.15), (1.02, 0.72, 1.02), 0.045, 0.045, W2); p.tube([(0.8, 0.7, 1.1), (1.0, 0.76, 1.02), (1.22, 0.66, 0.94)], [0.012, 0.045, 0.012], '#6b7484', 5)
    p.beam((w + 0.1, h - 0.12, z + 0.2), (w + 0.12, h - 0.1, z + 0.5), 0.045, 0.045, IRON); lantern(p, luz, (w + 0.12, h - 0.1, z + 0.48), 1.0); p.at((0, 0, 0)); lantern(p, luz, (0, h + 0.04, z - 0.3), 0.8)
    for a, b, s, j in ((-1.55, 0.95, 0.4, 1), (1.6, 0.9, 0.4, 2)): snowcap(p, (a, 0, b), (s, s * 0.36, s * 0.75), j + 95)
    return [p.ao(0.7, 0.65), luz]


# ------------------------------------------------------------------ 19. la puerta del invierno
def flake(p, c, R, t, col, z=0.0, n=6):
    """Copo de seis brazos en el plano XY."""
    c = V(*c)
    for i in range(n):
        a = i / n * TAU + PI / 2; d = V(math.cos(a), math.sin(a), 0); p.beam(c, c + d * R, t, t, col)
        for q, L in ((0.5, 0.3), (0.76, 0.2)):
            for s in (-1, 1): b = a + s * 0.95; p.beam(c + d * R * q, c + d * R * q + V(math.cos(b), math.sin(b), 0) * R * L, t * 0.8, t * 0.8, col)


def winterdoor():
    p, luz, bz = Obra('puerta', 50), Obra('puerta.luz'), Obra('puerta.brillo'); r = random.Random(4); w, H = 0.62, 1.25; IC, IC2, WD = '#bfe2f7', '#e6f6ff', '#5f8fc4'
    p.box((0, 0.07, 0.15), (2.3, 0.14, 1.25), GR2, wob=0.02); p.box((0, 0.19, 0.05), (1.85, 0.12, 0.85), GR, wob=0.015); Y = 0.25
    for s in (-1, 1):  # jambas de piedra helada
        for k in range(5): p.box((s * (w + 0.17), Y + 0.125 + k * 0.25, 0), (0.34 if k % 2 else 0.3, 0.24, 0.46 if k % 2 else 0.42), (GR2, IC, GR)[(k + (s > 0)) % 3], wob=0.012)
    for i in range(9): a = PI * (i + 0.5) / 9; q = w + 0.17; p.box((math.cos(a) * q, Y + H + math.sin(a) * q, 0), (0.33, PI * q / 9 * 0.97, 0.44), (GR2, IC, GR)[i % 3] if i != 4 else IC2, (0, 0, a), 1, 0.01)
    for i in range(7): a = PI * (0.14 + 0.72 * i / 6); q = w + 0.36; crystal(bz, (math.cos(a) * q, Y + H + math.sin(a) * q - 0.05, 0), 0.0 + (0.34, 0.24, 0.42, 0.6, 0.42, 0.24, 0.34)[i], 0.085, (IC, '#9fd4ff')[i % 2], (math.cos(a) * 0.22, 0))
    # al otro lado, luz de otra estación; la hoja, entornada
    top = lambda x: Y + H + math.sqrt(max(0, w * w - x * x))
    hill = lambda x, q: Y + (0.72 + 0.16 * math.sin(x * 4 + 0.6), 0.42 + 0.12 * math.sin(x * 5 + 3))[q]
    for i in range(12):
        a, b = -w + i * w / 6, -w + (i + 1) * w / 6
        for lo, hi, z, h0, h1 in ((lambda x: Y, top, -0.12, '#fff3c4', '#8fd4ff'), (lambda x: Y, lambda x: hill(x, 0), -0.11, '#8fd46a', '#b9ea86'), (lambda x: Y, lambda x: hill(x, 1), -0.1, '#4fae4a', '#7fd25e')): luz.add([(a, lo(a), z), (b, lo(b), z), (b, min(hi(b), top(b)), z), (a, min(hi(a), top(a)), z)], [V(0, 0, 1)] * 4, [np.array(lin(q)) for q in (h0, h0, h1, h1)], [(0, 1, 2), (0, 2, 3)], 0.0)
    for x, y, col in ((0.1, 0.2, 0), (0.3, 0.3, 1), (0.48, 0.15, 2), (0.22, 0.08, 3), (0.4, 0.42, 0), (-0.05, 0.32, 1), (0.02, 0.1, 2)): luz.ball((x, Y + y, -0.08), (0.045, 0.045, 0.02), ('#ff8fb8', '#ffd34a', '#ffffff', '#c58af0')[col], 6, 3)
    luz.ball((0.3, Y + H + 0.12, -0.1), (0.1, 0.1, 0.015), '#fff2a0', 10, 4)
    p.at((0, -0.62, 0), (-w, 0, 0.08)); n = 6
    for i in range(n):
        a, b = i * 2 * w / n + 0.006, (i + 1) * 2 * w / n - 0.006; t = 0.9 + 0.16 * ((i * 3) % 4) / 3
        for zz, s in ((0.06, 1), (-0.02, -1)): p.tri([(a, Y + 0.02, zz), (b, Y + 0.02, zz), (b, top(b - w) - 0.02, zz), (a, top(a - w) - 0.02, zz)], WD, t, (0, 0, s), 0.0)
    p.tri([(2 * w, Y + 0.02, -0.02), (2 * w, Y + 0.02, 0.06), (2 * w, Y + H, 0.06), (2 * w, Y + H, -0.02)], '#3f6a9c', 1, (1, 0, 0), 0.0)
    for q in (0.2, 0.95): p.box((w * 0.9, Y + q, 0.075), (w * 1.7, 0.06, 0.03), '#d8e6f2')
    flake(p, (w, Y + H + 0.05, 0.085), 0.36, 0.04, WHITE)
    k = V(2 * w - 0.22, Y + 0.6, 0.08); p.ball(k, (0.1, 0.13, 0.03), BRASS, 10, 5); p.ball(k + V(0, 0.03, 0.028), (0.03, 0.03, 0.012), '#2a2430', 7, 3); p.box(k + V(0, -0.03, 0.032), (0.025, 0.08, 0.01), '#2a2430'); p.tube([k + V(-0.06, -0.1, 0.03), k + V(-0.1, -0.2, 0.07), k + V(0.06, -0.24, 0.07), k + V(0.09, -0.12, 0.03)], 0.02, BRASS, 5); p.at()
    # la nieve se amontona a un lado y al otro ya ha llegado la primavera
    for a, b, s, j in ((-1.05, 0.25, 0.5, 1), (-1.25, -0.35, 0.45, 2), (1.2, -0.35, 0.42, 3), (-0.75, 0.9, 0.3, 4)): snowcap(p, (a, 0.02, b), (s, s * 0.55, s * 0.75), j + 100)
    snowcap(p, (-0.62, Y + H + 0.62, 0), (0.24, 0.1, 0.24), 5); icicles(p, (-0.95, Y + H + 0.12, 0.23), (-0.68, Y + H + 0.1, 0.24), 3, 0.24, 2); icicles(p, (0.68, Y + H + 0.1, 0.24), (0.95, Y + H + 0.12, 0.23), 3, 0.2, 3)
    COL = ['#ff8fb8', '#ffd34a', '#ffffff', '#c58af0', '#ff9a4a']
    for i in range(24):
        a = r.uniform(-0.25, 0.95); b = 0.3 + 0.95 * r.random() ** 0.8; y = 0.25 if b < 0.47 else 0.14 if b < 0.77 else 0.0
        if b > 0.77 or r.random() < 0.6: p.tuft((a, y, b), 6, 0.2, ('#7fce5a', '#5fb84a')[i % 2], 0.13)
        if i % 2 == 0: p.flower((a + 0.05, y, b + 0.04), COL[i % 5], 0.22, 0.075)
    for s, q in ((1, 1), (1, 0.7)): Q = [V(w + 0.38, 0.05, 0.24), V(w + 0.3, 0.6 * q, 0.27), V(w + 0.12, 1.1 * q, 0.26), V(w + 0.24, 1.6 * q, 0.25)]; p.tube(Q, [0.03, 0.025, 0.02, 0.01], '#5f8f45', 5); [p.ball(Q[1 + i % 3] + V(0.07 * (-1) ** i, 0.09 * i - 0.2, 0.05), (0.075, 0.06, 0.04), ('#7fce5a', '#5fb84a', '#ff8fb8')[i % 3], 6, 3) for i in range(6)]
    return [p.ao(0.6, 0.55), luz, bz]


# ------------------------------------------------------------------ 20. garita de la nieve: tejado hasta el suelo y copo giratorio
def snowhut():
    p, luz, fl = Obra('nieve', 51), Obra('nieve.luz'), Obra('nieve.copo'); w, d, H = 1.22, 0.95, 2.25; cols = ['#2f6a58', '#377763', '#2a6150']
    p.box((0, 0.08, 0.05), (2.5, 0.16, 2.2), GR2, wob=0.02); Y = 0.16; edge = lambda t: w * (1 - t)
    for s in (-1, 1):
        for k in range(9):
            t0, t1 = k / 9, min(1, (k + 1.2) / 9); P = lambda t, z, e: V(s * (edge(t) + e), Y + H * t + e * 0.5, z)
            p.tri([P(t0, -d - 0.12, 0.09), P(t0, d + 0.12, 0.09), P(t1, d + 0.12, 0.03), P(t1, -d - 0.12, 0.03)], cols[k % 3], [1.08, 1.08, 0.9, 0.9], (s * H, w, 0), 0.0); p.tri([P(t0, -d - 0.12, 0.09), P(t0, d + 0.12, 0.09), P(t0, d + 0.12, 0), P(t0, -d - 0.12, 0)], cols[k % 3], 0.6, (0, -1, 0), 0.0)
        for z in (-d - 0.12, d + 0.12): p.beam((s * (w + 0.12), Y, z), (0, Y + H + 0.08, z), 0.07, 0.15, CREAM)
        def sheet(u, v, s=s): t = 1.0 - v * (0.62 + 0.08 * math.sin(u * 13 + s) + 0.03 * math.sin(u * 31)); k = math.sin(min(1, (1 - v) * 4) * PI / 2) * math.sin(min(1, u * 8, (1 - u) * 8) * PI / 2); m = min(1, v * 6); return (s * (edge(t) + (0.08 + 0.13 * k) * m), Y + H * t + 0.09 * k + 0.04 + 0.08 * (1 - m), (u - 0.5) * 2 * (d + 0.1))
        white(p, sheet, 24, 12, lambda u, v: (SNOW, 1.2 - 0.1 * v), flip=s > 0)
    for sz in (-1, 1):  # hastiales de tabla
        for k in range(8): t0, t1 = k / 8, (k + 1) / 8; p.tri([(-edge(t0), Y + H * t0, sz * d), (edge(t0), Y + H * t0, sz * d), (edge(t1), Y + H * t1, sz * d), (-edge(t1), Y + H * t1, sz * d)], OFI, [0.9, 0.9, 1.04, 1.04], (0, 0, sz), 0.0)
    p.box((0, Y + 0.56, d + 0.03), (0.68, 1.12, 0.06), CREAM); p.box((0, Y + 0.55, d + 0.06), (0.56, 1.05, 0.03), OFI2); luz.box((0, Y + 0.78, d + 0.08), (0.34, 0.36, 0.012), WHITE); p.box((0, Y + 0.78, d + 0.09), (0.03, 0.36, 0.014), CREAM); p.box((0, Y + 0.78, d + 0.09), (0.34, 0.03, 0.014), CREAM); p.ball((0.2, Y + 0.5, d + 0.1), 0.03, GOLD, 6, 4)
    p.box((0, Y + 1.32, d + 0.05), (0.78, 0.23, 0.05), CREAM); p.box((0, Y + 1.32, d + 0.075), (0.7, 0.16, 0.02), OFI2); flake(p, (0, Y + 1.32, d + 0.095), 0.075, 0.016, GOLD); [p.box((s * 0.22, Y + 1.32, d + 0.09), (0.13, 0.035, 0.01), GOLD) for s in (-1, 1)]
    icicles(p, (-0.9, Y + 0.72, d + 0.2), (-0.62, Y + 1.24, d + 0.2), 3, 0.22, 6); icicles(p, (0.62, Y + 1.24, d + 0.2), (0.9, Y + 0.72, d + 0.2), 3, 0.22, 7)
    # nivómetro: vara rayada con su marca, y el copo de latón que gira con la nevada
    c = V(1.62, 0, 0.85); p.beam(c, c + V(0, 2.0, 0), 0.13, 0.13, CREAM)
    for k in range(6): p.box(c + V(0, 0.32 + k * 0.32, 0), (0.137, 0.16, 0.137), '#d9443a')
    p.lathe([(0.12, 2.0), (0.06, 2.1), (0, 2.12)], 8, BRASS, c=c); p.box(c + V(0.0, 0.98, 0.1), (0.36, 0.07, 0.04), BRASS); p.tri([c + V(-0.2, 0.98 + 0.09, 0.12), c + V(-0.2, 0.98 - 0.09, 0.12), c + V(-0.36, 0.98, 0.12)], BRASS, 1, (0, 0, 1), 0.0); snowcap(p, c - V(0, 0.02, 0), (0.5, 0.3, 0.44), 11)
    p.tube([(0, Y + H, 0.2), (0, Y + H + 0.62, 0.2)], 0.045, IRON, 7); p.ball((0, Y + H + 0.62, 0.2), 0.075, BRASS, 8, 5); flake(fl, (0, 0, 0), 0.52, 0.06, '#f2c45a'); fl.ball((0, 0, 0), 0.11, '#ffffff', 9, 6)
    # pala, trineo de medir y montones
    p.beam((-1.42, 0.1, 1.05), (-1.18, 1.05, 0.72), 0.05, 0.05, W); p.box((-1.46, 0.16, 1.1), (0.3, 0.34, 0.04), '#7f96a5', (-0.33, 0.2, 0.2)); 
    for i, (x, z, s) in enumerate(((-0.55, 1.42, 0.2), (-0.88, 1.5, 0.15))): p.lathe([(0.1, 0), (0.13, s * 1.3), (0.14, s * 1.32), (0.11, s * 1.2), (0, s * 1.2)], 10, ('#4f7fb0', '#d9443a')[i], c=(x, 0, z)); snowcap(p, (x, s * 1.15, z), (0.115, 0.1, 0.115), i + 12)
    for a, b, s, j in ((-1.55, -0.3, 0.45, 1), (1.5, -0.6, 0.5, 2), (0.75, 1.45, 0.28, 3), (-1.6, 0.75, 0.3, 4)): snowcap(p, (a, 0, b), (s, s * 0.45, s * 0.85), j + 110)
    return [p.ao(0.7, 0.6), luz, fl]


SITES = [tradelog, spring, glasshouse, foghut, quarry, refuge, snowfolk, tunnel, winterdoor, snowhut]


def main(argv):
    bpy.ops.wm.read_factory_settings(use_empty=True); P = [q for fn in SITES for q in fn()]
    for p in P: p.object()
    path = os.path.abspath(argv[argv.index('--out') + 1] if '--out' in argv else OUT); os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_materials='NONE', export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True, export_all_vertex_colors=False, export_texcoords=False, export_animations=False, export_yup=True)
    compacta(path); print('>> ' + ' · '.join(f'{p.name} {len(p.f)}' for p in P)); print(f'>> {os.path.getsize(path) / 1024:.0f} KB')


if __name__ == '__main__': main(sys.argv)
