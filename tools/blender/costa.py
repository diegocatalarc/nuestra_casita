"""Sitios de la Costa y el Lago (fase 2, sesión 3), generados con Blender (ver docs/blender.md).

    python tools/blender/costa.py [--out fichero.glb]      (con `pip install bpy`)

Escribe src/assets/places/costa.glb. Cada sitio es una malla de color por vértice con la sombra ambiental ya calculada; aparte van
`.luz` (se enciende de noche), `.agua` y `.cristal` (translúcidos) y lo que se mueve (`cometa`, `veleta`, `bote`, `campana`, los cisnes y sus `crias`, que solo salen en primavera).
Origen en el centro de la huella, frente hacia +Z, pies en y = 0; el mar y el lago quedan en y = -0.26.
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
from flora import WHITE, rock  # noqa: E402
from kit import lin  # noqa: E402
from lugares import GOLD, IRON, MOSS, PI, ST, ST2, ST3, TAU, W, W2, W3, Obra, V, door, window  # noqa: E402

OUT = os.path.join(HERE, '..', '..', 'src', 'assets', 'places', 'costa.glb')
CREAM, DRIFT, DRIFT2, SAND = '#f6efe0', '#bfae97', '#a18f78', '#ead9ae'
ring = lambda n, r, y=0.0, c=(0, 0), k=1.0: [V(c[0] + math.cos(i / n * TAU) * r, y, c[1] + math.sin(i / n * TAU) * r * k) for i in range(n + 1)]


# ------------------------------------------------------------------ piezas sueltas
def stones(p, seed, l, tint='#a79e92', moss=True):
    """Rocas talladas [(x, z, radio, alto)] teñidas."""
    for i, (x, z, r, h) in enumerate(l):
        q = rock('r', seed + i, [(0, 0, r, h, 11, r * 0.1)]); b = len(p.v); keep = [c[3] > 0.5 or (moss and v[1] > h * 0.5) for c, v in zip(q.c, q.v)]
        p.v += [(v[0] + x, v[1], v[2] + z) for v in q.v]; p.n += q.n; p.c += [(*(np.array(c[:3]) * lin(tint)), 0.0) if c[3] > 0.5 else c for c in q.c]; p.f += [tuple(b + j for j in t) for t in q.f if all(keep[j] for j in t)]


def disc(p, c, r, color, n=18, k=1.0, rim=None, wob=0.0, seed=0):
    """Disco horizontal (agua, hoja, mancha); `rim`: color del borde."""
    R = random.Random(seed); q = [r * (1 + R.uniform(-wob, wob)) for _ in range(n)]; c = V(*c); a, b = np.array(lin(color)), np.array(lin(rim or color))
    p.add([c] + [c + V(math.cos(i / n * TAU) * q[i], 0, math.sin(i / n * TAU) * q[i] * k) for i in range(n)], [V(0, 1, 0)] * (n + 1), [a] + [b] * n, [(0, 1 + (i + 1) % n, 1 + i) for i in range(n)], 0.0)


def letter(p, c, a, s=0.2, seal='#d9544a', tilt=0.0):
    """Sobre con su solapa y su lacre."""
    p.at((tilt, a, 0), c); p.box((0, 0, 0), (s, 0.012, s * 0.66), CREAM); p.tri([(-s / 2, 0.008, -s * 0.33), (s / 2, 0.008, -s * 0.33), (0, 0.009, s * 0.06)], '#dccfb4', 1, (0, 1, 0), 0.0); p.box((0, 0.009, s * 0.04), (s * 0.17, 0.008, s * 0.17), seal); p.at()


def plank_wall(p, a, b, y0, y1, col, n, skip=None):
    """Pared de tablas solapadas entre a y b (x, z); mira hacia fuera si se recorre la planta de izquierda a derecha."""
    a, b = V(a[0], 0, a[1]), V(b[0], 0, b[1]); d = b - a; L = np.linalg.norm(d); d /= L; o = np.cross(d, V(0, 1, 0)); h = (y1 - y0) / n
    for i in range(n):
        y = y0 + i * h; t = 0.9 + 0.09 * ((i * 5) % 4) / 1.5
        p.tri([a + V(0, y, 0) + o * 0.03, b + V(0, y, 0) + o * 0.03, b + V(0, y + h, 0), a + V(0, y + h, 0)], col, [t * 0.92, t * 0.92, t * 1.06, t * 1.06], o + V(0, 0.15, 0), 0.0)
        p.tri([a + V(0, y, 0), b + V(0, y, 0), b + V(0, y, 0) + o * 0.03, a + V(0, y, 0) + o * 0.03], col, 0.55, (0, -1, 0), 0.0)


def gable(p, w, d, y, h, cols, rows=5, over=0.16, trim=CREAM, seed=3):
    """Tejado a dos aguas con la cumbrera en Z (el hastial mira al frente)."""
    r = random.Random(seed); W0, D0 = w / 2 + over, d / 2 + over; y = y - h * over / (w / 2)
    H = h * W0 / (w / 2)
    for s in (-1, 1):
        n = V(s * H, W0, 0)
        for k in range(rows):
            u0, u1 = k / rows, min(1, (k + 1.18) / rows); m = 7
            for i in range(m):
                z0, z1 = -D0 + 2 * D0 * i / m + 0.006, -D0 + 2 * D0 * (i + 1) / m - 0.006; lip = 0.045; P = lambda u, z, e: V(s * W0 * (1 - u), y + H * u + e, z); t = r.uniform(0.88, 1.1); c = cols[(i * 3 + k * 2) % len(cols)]
                p.tri([P(u0, z0, lip), P(u0, z1, lip), P(u1, z1, 0.012), P(u1, z0, 0.012)], c, [t, t, t * 0.86, t * 0.86], n, 0.0); p.tri([P(u0, z0, lip), P(u0, z1, lip), P(u0, z1, -0.01), P(u0, z0, -0.01)], c, 0.62, (s, -0.3, 0), 0.0)
        p.tri([(s * W0, y - 0.01, -D0), (s * W0, y - 0.01, D0), (0, y + H - 0.01, D0), (0, y + H - 0.01, -D0)], W3, 0.7, -n, 0.0)
        for z in (-D0, D0): p.beam((s * (W0 + 0.02), y - 0.01, z), (0, y + H + 0.03, z), 0.05, 0.12, trim)
    p.beam((0, y + H + 0.06, -D0 - 0.03), (0, y + H + 0.06, D0 + 0.03), 0.1, 0.07, trim)


def boot(p, x, z, a, col):
    p.at((0, a, 0), (x, 0, z)); p.tube([(0, 0.02, 0), (0, 0.27, 0)], [0.06, 0.068], col, 8); p.ball((0, 0.045, 0.06), (0.058, 0.05, 0.11), col, 8, 4); p.tube([(0, 0.255, 0), (0, 0.285, 0)], 0.076, CREAM, 8); p.at()


# ------------------------------------------------------------------ 1. la caseta del cartero
def postman():
    p, luz = Obra('cartero', 11), Obra('cartero.luz'); BL, RF = '#bfe0f4', ['#d8644e', '#c9563f', '#e0745a']; w, d = 1.7, 1.35; y0, y1 = 0.2, 1.5; x, z = w / 2, d / 2
    for i in range(9): p.box((-1.04 + i * 0.26, 0.12, 0.12), (0.245, 0.09, 2.05), (W, '#c89a68', '#ad7f50')[i % 3], tone=1.0, wob=0.006)
    p.box((0, 0.05, 0.12), (2.2, 0.08, 1.95), W3)
    for a, b in (((-x, z), (x, z)), ((x, z), (x, -z)), ((x, -z), (-x, -z)), ((-x, -z), (-x, z))): plank_wall(p, a, b, y0, y1, BL, 8)
    for sx in (-1, 1):
        for sz in (-1, 1): p.box((sx * x, (y0 + y1) / 2, sz * z), (0.12, y1 - y0, 0.12), CREAM)
    for sz in (-1, 1): p.tri([(-x, y1, sz * z), (x, y1, sz * z), (0, y1 + 0.85, sz * z)], BL, 1.04, (0, 0, sz), 0.0)
    gable(p, w, d, y1, 0.85, RF)
    # ventanilla con mostrador, casillero dentro y toldillo levantado
    p.box((-0.3, 0.98, z + 0.03), (0.86, 0.68, 0.05), '#3a2a22'); luz.box((-0.3, 1.0, z + 0.06), (0.78, 0.58, 0.01), WHITE)
    for i in range(4): p.box((-0.3 + (i - 1.5) * 0.24, 1.03, z + 0.075), (0.025, 0.6, 0.03), W3)
    for i in range(3): p.box((-0.3, 0.8 + i * 0.2, z + 0.075), (0.78, 0.022, 0.03), W3)
    for i, (a, b, c) in enumerate(((0, 0, '#d9544a'), (1, 0, '#4f8a78'), (2, 1, '#e8b84a'), (0, 1, '#4f7fb0'), (2, 0, '#d9544a'))): p.box((-0.54 + a * 0.24, 0.87 + b * 0.2, z + 0.085), (0.13, 0.12, 0.02), CREAM, (0, 0, 0.15 * (-1) ** i)); p.box((-0.54 + a * 0.24, 0.88 + b * 0.2, z + 0.097), (0.04, 0.04, 0.008), c)
    p.box((-0.3, 0.62, z + 0.17), (1.02, 0.06, 0.32), W2); p.box((-0.3, 0.655, z + 0.17), (1.06, 0.025, 0.36), '#d9ae74')
    letter(p, (-0.5, 0.685, z + 0.2), 0.4, 0.17); letter(p, (-0.44, 0.7, z + 0.17), -0.2, 0.17, '#4f7fb0'); p.lathe([(0.05, 0.67), (0.055, 0.74), (0.02, 0.76), (0.03, 0.82), (0, 0.83)], 8, '#b5713c', c=(0.05, 0, z + 0.2))
    for i in range(6): p.at((0.62, 0, 0), (-0.3 + (i - 2.5) * 0.17, 1.46, z + 0.2)); p.box((0, 0, 0), (0.17, 0.025, 0.46), CREAM if i % 2 else '#4f7fb0'); p.at()
    # puerta lateral y emblema del hastial: un sobre grande con su lacre
    p.box((0.52, 0.72, z + 0.035), (0.5, 1.04, 0.05), CREAM); p.box((0.52, 0.71, z + 0.06), (0.4, 0.98, 0.03), '#3f6f8f')
    for q in (0.42, 0.95): p.box((0.52, q + 0.04, z + 0.078), (0.28, 0.32, 0.015), '#5b8dab')
    p.ball((0.66, 0.7, z + 0.1), 0.03, GOLD, 6, 4)
    p.at((0, 0, 0), (0, 1.83, z + 0.24)); p.box((0, 0, 0), (0.62, 0.4, 0.05), CREAM); p.beam((-0.31, 0.2, 0.032), (0, -0.03, 0.032), 0.02, 0.028, '#b39a72'); p.beam((0.31, 0.2, 0.032), (0, -0.03, 0.032), 0.02, 0.028, '#b39a72'); p.ball((0, -0.03, 0.03), (0.085, 0.085, 0.03), '#d9544a', 10, 4); p.at()
    # casillero de la pared derecha
    p.box((x + 0.1, 0.95, -0.05), (0.18, 0.86, 0.9), W2)
    for i in range(3):
        for j in range(3):
            c = V(x + 0.195, 0.68 + i * 0.27, -0.33 + j * 0.28); p.box(c, (0.012, 0.22, 0.23), '#3a2a22')
            if (i * 3 + j) % 4 != 3: p.box(c + V(0.012, -0.03, 0.0), (0.02, 0.13, 0.17), CREAM, (0.12 * (-1) ** j, 0, 0)); p.box(c + V(0.024, -0.02, 0), (0.008, 0.04, 0.04), ('#d9544a', '#4f7fb0', '#4f8a78', '#e8b84a')[(i + j) % 4])
    # buzón de pie, rojo, con banderín
    b = V(1.28, 0, 0.98); p.lathe([(0.2, 0), (0.2, 0.07), (0.05, 0.1), (0.05, 0.48)], 10, IRON, c=b); p.at((0, 0.0, 0), b + V(0, 0.68, 0)); p.box((0, 0, 0), (0.36, 0.36, 0.46), '#d9443a')
    for i in range(7): a0, a1 = PI * i / 7, PI * (i + 1) / 7; p.tri([(math.cos(a0) * 0.18, 0.18 + math.sin(a0) * 0.16, -0.24), (math.cos(a1) * 0.18, 0.18 + math.sin(a1) * 0.16, -0.24), (math.cos(a1) * 0.18, 0.18 + math.sin(a1) * 0.16, 0.24), (math.cos(a0) * 0.18, 0.18 + math.sin(a0) * 0.16, 0.24)], '#e6564a', 1, (math.cos((a0 + a1) / 2), math.sin((a0 + a1) / 2), 0), 0.0); p.tri([(0, 0.18, 0.24), (math.cos(a0) * 0.18, 0.18 + math.sin(a0) * 0.16, 0.24), (math.cos(a1) * 0.18, 0.18 + math.sin(a1) * 0.16, 0.24)], '#d9443a', 1, (0, 0, 1), 0.0)
    p.box((0, 0.13, 0.245), (0.24, 0.05, 0.03), '#3a2a22'); p.box((0, -0.04, 0.245), (0.2, 0.14, 0.02), CREAM); p.box((0.2, 0.2, -0.05), (0.02, 0.3, 0.04), GOLD); p.box((0.2, 0.33, 0.04), (0.02, 0.12, 0.2), GOLD); p.at(); letter(p, b + V(0, 0.82, 0.3), 0.1, 0.17, tilt=0.4)
    # la saca del jubilado, rebosando cartas
    c = V(-1.12, 0.0, 1.12); p.lathe([(0.24, 0.0), (0.36, 0.14), (0.35, 0.36), (0.25, 0.52), (0.29, 0.62), (0.22, 0.6), (0, 0.55)], 11, '#c9a36a', c=c); p.lathe([(0.262, 0.49), (0.262, 0.54)], 11, '#7a4a2c', c=c)
    p.box(c + V(0.12, 0.27, 0.33), (0.24, 0.17, 0.02), CREAM, (0, 0.35, 0)); p.box(c + V(0.125, 0.27, 0.345), (0.07, 0.07, 0.015), '#d9544a', (0, 0.35, 0))
    for i in range(7): a = i * 2.4; letter(p, c + V(math.cos(a) * 0.13, 0.62 + 0.045 * (i % 3), math.sin(a) * 0.13), a, 0.2, ('#d9544a', '#4f7fb0', '#4f8a78')[i % 3], 0.9 if i % 2 else -0.7)
    for i, (a, b2) in enumerate(((-0.72, 1.42), (-0.55, 1.2), (-1.45, 1.52), (0.3, 1.34))): letter(p, (a, 0.18 if b2 < 1.25 else 0.03, b2), i * 1.3, 0.2, ('#4f7fb0', '#d9544a')[i % 2])
    # farolillo en su escuadra
    p.beam((x, 1.42, z), (x + 0.34, 1.5, z + 0.34), 0.05, 0.05, IRON); q = V(x + 0.31, 0, z + 0.31); p.tube([q + V(0, 1.5, 0), q + V(0, 1.38, 0)], 0.012, IRON, 4); p.lathe([(0.13, 1.33), (0.05, 1.4), (0, 1.41)], 8, IRON, c=q); p.lathe([(0, 1.05), (0.1, 1.05), (0.1, 1.09)], 8, IRON, c=q); luz.lathe([(0.07, 1.09), (0.1, 1.2), (0.09, 1.33)], 8, WHITE, c=q)
    for i in range(4): a = i * PI / 2 + 0.4; p.beam(q + V(math.cos(a) * 0.1, 1.07, math.sin(a) * 0.1), q + V(math.cos(a) * 0.1, 1.34, math.sin(a) * 0.1), 0.014, 0.014, IRON)
    for a, b2 in ((-1.35, -0.7), (1.3, -0.75), (0.75, 1.4)): p.tuft((a, 0, b2)); p.flower((a + 0.1, 0, b2 + 0.06), '#f48aa8')
    return [p.ao(0.8, 0.7), luz]


# ------------------------------------------------------------------ 2. las pozas de marea
def tidepools():
    p, g = Obra('pozas', 12), Obra('pozas.agua'); POOLS = [((-0.62, 0.42), 0.74, 0.8), ((0.78, 0.55), 0.55, 0.85), ((0.25, -0.72), 0.62, 0.78)]; r = random.Random(4)
    for k, ((cx, cz), R, q) in enumerate(POOLS):
        disc(p, (cx, 0.03, cz), R * 1.05, '#17808c', 18, q, '#4fb5b0'); disc(g, (cx, 0.15, cz), R * 1.02, '#3fc4d0', 20, q, '#9ff0ea'); n = 9
        l = []
        for i in range(n): a = i / n * TAU + k; t = r.uniform(0.17, 0.27); back = math.sin(a) < -0.2; l.append((cx + math.cos(a) * (R + t * 0.55), cz + math.sin(a) * (R * q + t * 0.55), t, r.uniform(0.34, 0.6) if back else r.uniform(0.17, 0.24)))
        stones(p, 60 + k * 12, l, ('#8d8a8f', '#a39a92', '#7f8a90')[k])
    stones(p, 130, [(-1.35, -0.6, 0.5, 0.9), (-0.85, -1.05, 0.4, 0.62), (1.35, -0.45, 0.42, 0.7)], '#8d8a8f')
    def star(x, y, z, s, a, col, tilt=0.0):
        p.at((tilt, a, 0), (x, y, z)); X = [V(0, s * 0.3, 0)]; 
        for i in range(10): b = i / 10 * TAU; q = s if i % 2 == 0 else s * 0.42; X.append(V(math.cos(b) * q, 0.01, math.sin(b) * q))
        for i in range(10): p.tri([X[0], X[1 + (i + 1) % 10], X[1 + i]], col, [1.15, 0.85, 0.85] if i % 2 else [1.15, 0.85, 0.85], None, 0.0)
        for i in range(5): b = i / 5 * TAU; p.ball((math.cos(b) * s * 0.4, s * 0.2, math.sin(b) * s * 0.4), s * 0.07, '#ffe2b0', 4, 2, y0=0.0)
        p.at()
    star(-0.75, 0.05, 0.5, 0.3, 0.3, '#ff7a3c'); star(-1.28, 0.62, 0.02, 0.2, 1.0, '#e8524a', 0.5); star(0.4, 0.05, -0.62, 0.22, 0.8, '#b06ad0'); star(1.35, 0.03, 1.2, 0.2, 0.5, '#ff9a4a')
    def anemone(x, z, s, col, tip):
        p.lathe([(s * 0.6, 0.03), (s * 0.5, s * 0.55), (s * 0.35, s * 0.6), (0, s * 0.52)], 9, col, c=(x, 0, z))
        for i in range(14): a = i * 2.4; q = s * (0.25 + 0.3 * (i % 3) / 2); e = V(x + math.cos(a) * q * 1.9, s * (0.95 + 0.25 * (i % 2)), z + math.sin(a) * q * 1.9); p.tube([V(x + math.cos(a) * q * 0.7, s * 0.5, z + math.sin(a) * q * 0.7), e], [s * 0.1, s * 0.07], col, 4, 1.1); p.ball(e, s * 0.1, tip, 5, 3)
    anemone(-0.35, 0.12, 0.2, '#ef6f9f', '#ffd0e0'); anemone(-0.95, 0.12, 0.15, '#5fbf7a', '#e6ffd0'); anemone(0.7, 0.45, 0.2, '#8f6fe0', '#e8d8ff'); anemone(0.02, -0.92, 0.17, '#ff8f5a', '#ffe6b0')
    def shell(x, z, s, a, col, y=0.02):
        p.at((-0.45, a, 0), (x, y, z)); n = 7
        for i in range(n): b0, b1 = PI * (0.08 + 0.84 * i / n), PI * (0.08 + 0.84 * (i + 1) / n); p.tri([(0, 0.02, 0.0), (math.cos(b0) * s, s * 0.1, -math.sin(b0) * s), (math.cos((b0 + b1) / 2) * s * 1.05, s * 0.24, -math.sin((b0 + b1) / 2) * s * 1.05)], col, [0.8, 0.95, 1.15], (0, 1, 0.3), 0.0); p.tri([(0, 0.02, 0.0), (math.cos((b0 + b1) / 2) * s * 1.05, s * 0.24, -math.sin((b0 + b1) / 2) * s * 1.05), (math.cos(b1) * s, s * 0.1, -math.sin(b1) * s)], col, [0.7, 1.0, 0.8], (0, 1, 0.3), 0.0)
        p.at()
    shell(-0.05, 1.32, 0.2, 0.3, '#ffc6b4'); shell(0.32, 1.45, 0.15, -0.5, '#fff0dc'); shell(-0.62, 1.42, 0.14, 0.9, '#f4a9c4'); shell(0.95, 0.5, 0.13, 0.2, '#ffe2b8', 0.06)
    for i in range(6): t = i / 6; p.ball((1.02 + 0.05 * i, 0.075 - 0.006 * i, 1.42 - 0.05 * i), (0.075 * (1 - t * 0.8),) * 3, ('#e8b98a', '#fff0dc')[i % 2], 7, 4)  # caracola
    # cangrejo sobre la roca de delante
    c = V(0.12, 0.2, 0.62); stones(p, 150, [(0.12, 0.62, 0.27, 0.2)], '#a39a92', False); p.ball(c + V(0, 0.09, 0), (0.15, 0.085, 0.11), '#e8412f', 10, 5)
    for s in (-1, 1):
        p.tube([c + V(s * 0.12, 0.09, 0.05), c + V(s * 0.22, 0.13, 0.13)], 0.024, '#e8412f', 5); p.ball(c + V(s * 0.23, 0.17, 0.16), (0.055, 0.07, 0.045), '#f0563f', 7, 4); p.ball(c + V(s * 0.05, 0.2, 0.07), 0.028, WHITE, 6, 4); p.ball(c + V(s * 0.05, 0.205, 0.092), 0.014, '#1d1a22', 5, 3); p.tube([c + V(s * 0.04, 0.14, 0.06), c + V(s * 0.05, 0.19, 0.07)], 0.012, '#e8412f', 4)
        for i in range(3): p.tube([c + V(s * 0.1, 0.07, -0.05 * i), c + V(s * 0.21, 0.1, -0.02 - 0.07 * i), c + V(s * 0.26, 0.0, -0.03 - 0.08 * i)], 0.014, '#d8372a', 4)
    for x, z, h in ((-0.9, 0.78, 0.2), (0.55, -0.95, 0.24), (-1.5, 0.35, 0.3), (1.32, 0.05, 0.28)): p.tuft((x, 0.03, z), 7, h, '#3f8f5a', 0.12)
    return [p.ao(0.5, 0.6), g]


# ------------------------------------------------------------------ 3. las salinas viejas
def saltpans():
    p, g, sal = Obra('salinas', 13), Obra('salinas.agua'), Obra('salinas.sal', 13); r = random.Random(7); B = '#8a7460'
    CELL = [(-0.78, -0.78, '#f07f9c', '#ffb9c6'), (0.78, -0.78, '#35b9d0', '#8fe3ea'), (-0.78, 0.78, '#5fd0c4', '#b4f0e4'), (0.78, 0.78, None, None)]
    for x, z, c, e in CELL:
        disc4 = [(x - 0.7, 0.05, z - 0.7), (x + 0.7, 0.05, z - 0.7), (x + 0.7, 0.05, z + 0.7), (x - 0.7, 0.05, z + 0.7)]; p.tri(disc4, '#f4eee6' if c is None else c, 1, (0, 1, 0), 0.0)
        if c:
            k = 4
            for i in range(k):
                for j in range(k):
                    a, b = x - 0.7 + 1.4 * i / k, z - 0.7 + 1.4 * j / k; s = 1.4 / k; edge = i in (0, k - 1) or j in (0, k - 1); g.tri([(a, 0.12, b), (a + s, 0.12, b), (a + s, 0.12, b + s), (a, 0.12, b + s)], c, 1.12 if edge else 1.0, (0, 1, 0), 0.0)
            for i in range(9): a = i / 9 * TAU + r.random() * 0.4; sal.ball((x + math.copysign(min(0.62, abs(math.cos(a)) * 0.8), math.cos(a)), 0.05, z + math.copysign(min(0.62, abs(math.sin(a)) * 0.8), math.sin(a))), (r.uniform(0.08, 0.15), r.uniform(0.08, 0.11), r.uniform(0.07, 0.12)), WHITE, 6, 2, y0=0.0)
        else:  # cristalizada: surcos del rastrillo
            for i in range(8): sal.beam((x - 0.62, 0.065, z - 0.6 + i * 0.17), (x + 0.3, 0.065, z - 0.6 + i * 0.17), 0.07, 0.05, WHITE, 0.98)
    for i in range(3):  # bordes y pasarelas de tabla
        q = (i - 1) * 1.55
        for (a, b) in (((-1.62, q), (1.62, q)), ((q, -1.62), (q, 1.62))):
            wd = 0.24 if i == 1 else 0.12; p.beam((a[0], 0.12, a[1]), (b[0], 0.12, b[1]), wd, 0.17 if i == 1 else 0.2, ('#a78a6c', '#97795c')[i % 2], wob=0)
    for i in range(3):
        for j in range(3): x, z = (i - 1) * 1.55, (j - 1) * 1.55; p.tube([(x, 0, z), (x, 0.36 + 0.1 * ((i + j) % 2), z)], [0.085, 0.075], B, 7)
    def heap(x, z, R, h, y=0.05):
        sal.lathe([(R * 1.08, y), (R * 0.86, y + h * 0.2), (R * 0.5, y + h * 0.6), (R * 0.18, y + h * 0.95), (0, y + h)], 11, WHITE, c=(x, 0, z))
        for i in range(8): a = i * 2.4; q = R * (0.8 + 0.4 * r.random()); sal.box((x + math.cos(a) * q, y + 0.03, z + math.sin(a) * q), (0.06, 0.06, 0.06), WHITE, (a, a, 0.4))
    heap(1.06, 0.98, 0.42, 0.72); heap(0.98, 0.32, 0.27, 0.45); heap(-1.2, -1.2, 0.26, 0.4); heap(1.22, -1.2, 0.22, 0.32)
    # rastrillo apoyado en el montón grande
    a, b = V(0.2, 0.14, 1.12), V(0.98, 1.5, 0.72); p.beam(a, b, 0.045, 0.045, '#c08a55'); p.box(a + V(0, 0.0, 0), (0.07, 0.09, 0.62), W2)
    for i in range(6): p.box(a + V(-0.03, -0.06, -0.26 + i * 0.104), (0.03, 0.12, 0.03), W3)
    # carretilla con sal
    p.at((0, 0.55, 0), (-0.12, 0.2, 0.02)); p.box((0, 0.24, 0), (0.44, 0.07, 0.6), '#4f8a9a'); 
    for s in (-1, 1): p.box((s * 0.23, 0.33, 0), (0.045, 0.2, 0.62), '#5b9aab', (0, 0, -s * 0.25)); p.beam((s * 0.2, 0.22, 0.15), (s * 0.24, 0.3, -0.75), 0.04, 0.04, '#c08a55'); p.beam((s * 0.2, 0.22, -0.25), (s * 0.2, 0.0, -0.32), 0.04, 0.04, W3)
    p.box((0, 0.33, 0.32), (0.46, 0.2, 0.045), '#5b9aab'); p.box((0, 0.33, -0.3), (0.46, 0.2, 0.045), '#5b9aab'); p.lathe([(0.26, 0.3), (0.2, 0.42), (0.08, 0.54), (0, 0.56)], 9, WHITE); p.at((0, 0.55, PI / 2), (-0.12, 0.32, 0.02)); p.at((0, 0.55, 0), (-0.12, 0.13, 0.02)); p.at((0, 0.55, 0), (0.1, 0.34, 0.37))
    p.tube([(-0.04, 0, 0), (0.04, 0, 0)], 0.14, W3, 12); p.at()
    # compuerta
    for s in (-1, 1): p.box((-1.6, 0.36, 0.72 + s * 0.24), (0.1, 0.72, 0.09), B)
    p.box((-1.6, 0.7, 0.72), (0.12, 0.08, 0.66), W3); p.box((-1.6, 0.34, 0.72), (0.05, 0.42, 0.4), W); p.tube([(-1.6, 0.5, 0.72), (-1.6, 0.95, 0.72)], 0.022, IRON, 5); p.tube([(-1.6, 0.93, 0.6), (-1.6, 0.93, 0.84)], 0.025, IRON, 5)
    for x, z in ((1.75, -0.3), (-1.72, -0.5), (0.4, 1.74)): p.tuft((x, 0, z), 8, 0.2, '#c0607a', 0.13)  # salicornia
    return [p.ao(0.6, 0.6), g, sal.ao(0.4, 0.25)]


# ------------------------------------------------------------------ 4. la loma de las Cometas
def kite_piece(name, a, b, s=1.0, tail=8):
    """Rombo con costillas y cola de lazos, mirando a +Z."""
    k = Obra(name, 14); T, R, D, L = V(0, 0.62, 0) * s, V(0.46, 0.12, 0) * s, V(0, -0.75, 0) * s, V(-0.46, 0.12, 0) * s; O = V(0, 0.12, 0.13) * s
    for i, (q, w) in enumerate(((T, R), (R, D), (D, L), (L, T))):
        for sg in (1, -1): k.tri([O - V(0, 0, 0.01) * (sg < 0), q, w], (a, b)[i % 2], 1.0 if sg > 0 else 0.85, (0, 0.15, sg), 0.0)
    for q, w in ((T, D), (L, R)): k.tube([q, O + V(0, 0, 0.012), w], 0.014 * s, W3, 4)
    f = lambda t: D + V(math.sin(t * 5.2) * 0.17, -t * 1.35, -t * 0.16) * s; k.tube([f(i / 14) for i in range(15)], 0.012, CREAM, 4)
    for i in range(1, tail):
        c = f(i / tail); col = ('#ffd34a', '#4fb0d8', '#ef6f5a', '#6fc27a')[i % 4]
        for sg in (-1, 1): k.tri([c, c + V(sg * 0.12, 0.06, 0) * s, c + V(sg * 0.12, -0.06, 0) * s], col, 1, (0, 0.2, 1), 0.0); k.tri([c, c + V(sg * 0.12, 0.06, -0.005) * s, c + V(sg * 0.12, -0.06, -0.005) * s], col, 0.9, (0, 0.2, -1), 0.0)
    return k


def kitehill():
    p = Obra('cometas', 15); r = random.Random(3); GR = ['#7fb44f', '#8abf58', '#76aa49']; n, m = 22, 6; rad = lambda a: 1.72 + 0.12 * math.sin(a * 3 + 1) + 0.07 * math.sin(a * 5); hh = lambda t: 0.62 * (1 - t * t) ** 1.3
    P = [[V(math.cos(i / n * TAU) * rad(i / n * TAU) * j / m, hh(j / m) - (0.02 if j == m else 0), math.sin(i / n * TAU) * rad(i / n * TAU) * j / m) for i in range(n)] for j in range(m + 1)]
    for j in range(m):
        for i in range(n):
            k = (i + 1) % n; q = [P[j][i], P[j][k], P[j + 1][k], P[j + 1][i]]; c = (q[0] + q[2]) / 2; N = V(c[0] * 0.2, 1, c[2] * 0.2); t = r.uniform(0.94, 1.06)
            p.tri(q if j else q[1:], GR[(i * 3 + j) % 3] if j else GR[0], t if j else 0.97, N, 0.0)
    for i in range(26): a = i * 2.4; q = 0.45 + 1.15 * math.sqrt(r.random()); p.tuft((math.cos(a) * q, hh(min(1, q / 1.72)) - 0.02, math.sin(a) * q), 6, 0.2 + 0.1 * r.random(), ('#93c95f', '#7fb84f')[i % 2], 0.1)
    for i in range(9): a = i * 2.4 + 1; q = 0.8 + 0.7 * r.random(); p.flower((math.cos(a) * q, hh(min(1, q / 1.72)) - 0.02, math.sin(a) * q), ('#fff3a8', '#ffffff', '#c9a6f0')[i % 3])
    stones(p, 170, [(-1.35, 0.95, 0.24, 0.26), (1.45, 0.75, 0.2, 0.2), (1.2, -1.15, 0.26, 0.3)], '#b3a998')
    for i, t in enumerate((0.95, 0.78, 0.6)): p.box((0.12, hh(t) + 0.03, t * 1.72), (0.62 - i * 0.05, 0.1, 0.27), (ST2, ST)[i % 2], wob=0.02)
    # poste con los rumbos y la veleta del Negociado de Vientos
    p.lathe([(0.22, 0.55), (0.2, 0.7), (0.1, 0.74)], 10, ST2); p.tube([(0, 0.6, 0), (0, 3.05, 0)], [0.075, 0.05], '#f1ead9', 9)
    for i in range(4): p.lathe([(0.079 - i * 0.004, 0.95 + i * 0.5), (0.074 - i * 0.004, 1.17 + i * 0.5)], 9, '#3f7f6f')
    p.box((0, 1.5, 0.09), (0.66, 0.42, 0.05), '#2f6a58'); p.box((0, 1.5, 0.117), (0.58, 0.34, 0.012), CREAM)
    for i in range(3): X = lambda u: V(-0.2 + 0.4 * u, 1.59 - i * 0.09 + 0.022 * math.sin(u * TAU + i), 0.13); p.tube([X(u / 6) for u in range(7)], 0.013, '#2f6a58', 4)
    for a in range(4): d = V(math.cos(a * PI / 2 + PI / 4), 0, math.sin(a * PI / 2 + PI / 4)); p.beam(V(0, 2.62, 0), d * 0.42 + V(0, 2.62, 0), 0.03, 0.03, IRON); p.ball(d * 0.44 + V(0, 2.62, 0), 0.06, GOLD, 7, 4)
    v = Obra('cometas.veleta', 16); v.tube([(0, 0, 0), (0, 0.34, 0)], 0.03, IRON, 6); v.beam((-0.55, 0.24, 0), (0.55, 0.24, 0), 0.04, 0.05, GOLD)
    for z in (0.02, -0.02):
        sg = 1 if z > 0 else -1; v.tri([(0.5, 0.42, z), (0.86, 0.24, z), (0.5, 0.06, z)], GOLD, 1.05, (0, 0, sg), 0.0); v.tri([(-0.8, 0.46, z), (-0.45, 0.4, z), (-0.45, 0.08, z), (-0.8, 0.02, z)], '#3f8f78', 1.05, (0, 0, sg), 0.0)
        for i in range(6): a0, a1 = PI * i / 6, PI * (i + 1) / 6; v.tri([(0, 0.44, z), (math.cos(a0) * 0.27, 0.44 + math.sin(a0) * 0.24, z), (math.cos(a1) * 0.27, 0.44 + math.sin(a1) * 0.24, z)], '#e6564a' if i % 2 else CREAM, 1, (0, 0, sg), 0.0)
    v.tube([(0, 0.3, 0), (0, 0.72, 0)], 0.018, IRON, 5)
    # carrete en su horquilla y otra cometa esperando sobre la hierba
    b = V(0.85, hh(0.55) - 0.02, 0.5)
    for s in (-1, 1): p.beam(b + V(s * 0.16, 0, 0), b + V(s * 0.16, 0.62, 0), 0.05, 0.05, W2)
    p.tube([b + V(-0.24, 0.55, 0), b + V(0.24, 0.55, 0)], 0.025, IRON, 6); p.tube([b + V(-0.1, 0.55, 0), b + V(0.1, 0.55, 0)], 0.115, '#fff6e2', 10)
    for s in (-1, 1): p.tube([b + V(s * 0.1, 0.55, 0), b + V(s * 0.125, 0.55, 0)], 0.16, '#d9544a', 10)
    q = kite_piece('x', '#7fd0a0', '#ffd34a', 0.8, 6); p.at((-1.1, 0.5, 0), (-0.95, 0.62, 0.78)); p.merge(q); p.at()
    k = kite_piece('cometas.cometa', '#ff5f52', '#ffc83a', 1.25, 9); return [p.ao(0.6, 0.45), v.ao(0.3, 0.4, False), k]


# ------------------------------------------------------------------ 5. la cala de las botellas
def bottle(g, p, c, s, R=(0, 0, 0), col='#6fc7a0', cork=True, paper=False):
    g.at(R, c); g.lathe([(0, 0.01 * s), (0.13 * s, 0.01 * s), (0.15 * s, 0.05 * s), (0.15 * s, 0.34 * s), (0.12 * s, 0.43 * s), (0.055 * s, 0.5 * s), (0.05 * s, 0.64 * s), (0.065 * s, 0.65 * s), (0.065 * s, 0.69 * s), (0, 0.69 * s)], 10, col); g.at()
    p.at(R, c)
    if cork: p.lathe([(0.045 * s, 0.6 * s), (0.055 * s, 0.77 * s), (0, 0.78 * s)], 7, '#c9925a')
    if paper: p.tube([(0.0, 0.06 * s, 0), (0.0, 0.42 * s, 0)], 0.085 * s, '#fff3d6', 9); p.tube([(0, 0.21 * s, 0), (0, 0.26 * s, 0)], 0.094 * s, '#d9443a', 9)
    p.at()


def bottles():
    p, g, ms = Obra('botellas', 17), Obra('botellas.cristal'), Obra('botellas.mensaje'); r = random.Random(9)
    log = lambda a, b, w, c=DRIFT: p.tube([V(*a), (V(*a) + V(*b)) / 2 + V(0.03, 0.05, 0.04), V(*b)], [w, w * 0.92, w * 0.7], c, 8, 1.0)
    # arco de maderas del mar con botellas colgadas
    log((-1.15, -0.05, -0.62), (-1.0, 1.95, -0.66), 0.095); log((1.12, -0.05, -0.66), (0.98, 1.9, -0.62), 0.09, DRIFT2); log((-1.42, 1.74, -0.6), (1.4, 1.84, -0.66), 0.085, '#cbbba3')
    for x in (-1.02, 1.0):
        for i in range(3): p.tube([V(x + math.cos(t) * 0.12, 1.73 + i * 0.045 + (0.04 if x > 0 else 0), -0.64 + math.sin(t) * 0.13) for t in np.linspace(0, TAU, 9)], 0.02, '#e6d3a8', 4)
    for i, (x, L, s, c) in enumerate(((-0.66, 0.34, 0.72, '#4fbf8f'), (-0.24, 0.55, 0.85, '#4a9fe0'), (0.2, 0.3, 0.7, '#f0a83a'), (0.62, 0.5, 0.8, '#e0607f'))): y = 1.78 - L; p.tube([(x, 1.8, -0.64), (x, y, -0.64)], 0.012, '#e6d3a8', 4, caps=False); bottle(g, p, (x, y - 0.69 * s, -0.64), s, (0, 0, 0.05 * (-1) ** i), c, False)
    # la botella del mensaje, medio clavada en un montoncito de arena
    p.ball((0.05, -0.02, 0.78), (0.62, 0.2, 0.46), SAND, 14, 4, 1.02, 0.0); bottle(ms, p, (-0.12, 0.1, 0.8), 1.5, (0.18, 0, -0.5), '#8fe6d4', True, True)
    # red con corchos entre dos estacas
    a, b = V(-1.72, 0.0, 0.3), V(-0.72, 0.0, 0.12)
    for q in (a, b): p.tube([q, q + V(0.02, 0.92, 0)], [0.06, 0.045], DRIFT2, 6)
    N = lambda u, v: a + (b - a) * u + V(0, 0.06 + v * (0.8 - 0.22 * math.sin(u * PI)), 0.14 * math.sin(u * PI) * (1 - v))
    for i in range(9): p.tube([N(i / 8, v / 4) for v in range(5)], 0.014, '#3f7f93', 3, caps=False)
    for j in range(6): p.tube([N(u / 8, j / 5) for u in range(9)], 0.014 if j < 5 else 0.022, '#3f7f93', 3, caps=False)
    for i in range(5): p.ball(N(0.1 + i * 0.2, 1.0), 0.07, ('#e8703a', CREAM)[i % 2], 8, 5)
    log((0.5, 0.1, 1.3), (1.5, 0.12, 0.75), 0.12, DRIFT); log((0.78, 0.26, 1.1), (1.12, 0.62, 1.12), 0.045, DRIFT2); log((0.85, 0.06, -0.1), (1.5, 0.08, 0.35), 0.075, '#cbbba3')
    bottle(g, p, (0.86, 0.12, 0.35), 0.8, (0.1, 0, 0.1), '#4fbf8f'); bottle(g, p, (1.22, 0.16, 0.42), 0.62, (0, 0.3, 1.35), '#4a9fe0'); bottle(g, p, (-0.55, 0.11, 1.36), 0.72, (PI / 2 - 0.12, 0.7, 0), '#f0a83a')
    # caja varada
    p.at((0, 0.3, 0.12), (0.1, 0.2, -0.02))
    for i in range(3): p.box((0, -0.13 + i * 0.14, 0), (0.62, 0.125, 0.44), ('#b98a5a', '#a87a4c')[i % 2], wob=0.006)
    for s in (-1, 1): p.box((s * 0.27, 0.0, 0.225), (0.07, 0.42, 0.03), W3)
    p.at(); bottle(g, p, (0.0, 0.4, -0.04), 0.62, (0, 0, 0), '#b58ae0')
    for x, z in ((1.45, -0.75), (-1.45, -0.7), (1.55, 1.3)): p.tuft((x, 0, z), 9, 0.36, '#a9bf6a', 0.16)
    return [p.ao(0.6, 0.6), g, ms]


# ------------------------------------------------------------------ 10. garita del Negociado (cuerpo común) con el instrumento de la lluvia
def sentry():
    """Cuerpo de las cuatro garitas. Encima (y = 2,28) y en la pared derecha (x = 0,6) va el instrumento de cada una."""
    p, luz = Obra('garita', 21), Obra('garita.luz'); GRN, DK = '#8fcfae', '#3f8a70'; x = 0.55; y0, y1 = 0.18, 1.62
    p.box((0, 0.07, 0.08), (1.42, 0.15, 1.5), ST2, wob=0.015); p.box((0, 0.06, 0.88), (0.75, 0.1, 0.28), ST, wob=0.012)
    for a, b in (((-x, x), (x, x)), ((x, x), (x, -x)), ((x, -x), (-x, -x)), ((-x, -x), (-x, x))): plank_wall(p, a, b, y0, y1, GRN, 9)
    for sx in (-1, 1):
        for sz in (-1, 1): p.box((sx * x, (y0 + y1) / 2, sz * x), (0.11, y1 - y0, 0.11), CREAM)
    for q in (y0 + 0.04, y1 - 0.02): p.box((0, q, 0), (1.22, 0.08, 1.22), CREAM)
    p.box((0, 0.76, x + 0.04), (0.62, 1.16, 0.05), CREAM); p.box((0, 0.75, x + 0.065), (0.5, 1.1, 0.03), DK); p.box((0, 0.46, x + 0.085), (0.34, 0.36, 0.015), GRN); luz.box((0, 0.98, x + 0.085), (0.34, 0.42, 0.012), WHITE); p.box((0, 0.98, x + 0.094), (0.03, 0.42, 0.015), CREAM); p.box((0, 0.98, x + 0.094), (0.34, 0.03, 0.015), CREAM); p.ball((0.2, 0.68, x + 0.1), 0.03, GOLD, 6, 4)
    p.box((0, 1.5, x + 0.09), (0.98, 0.21, 0.05), CREAM); p.box((0, 1.5, x + 0.11), (0.9, 0.14, 0.02), DK)
    for i in range(5): p.box((-0.3 + i * 0.15, 1.5, x + 0.125), (0.09, 0.05, 0.01), GOLD)
    cols = ['#2f6a58', '#377763', '#2a6150']; k = 5  # tejadillo de cuatro aguas
    for f in range(4):
        p.at((0, f * PI / 2, 0))
        for j in range(k):
            t0, t1 = j / k, min(1, (j + 1.15) / k); R = lambda t: 0.82 * (1 - t) + 0.13 * t; Y = lambda t: 1.6 + 0.62 * t ** 0.85
            p.tri([(-R(t0), Y(t0) + 0.05, R(t0)), (R(t0), Y(t0) + 0.05, R(t0)), (R(t1), Y(t1) + 0.01, R(t1)), (-R(t1), Y(t1) + 0.01, R(t1))], cols[j % 3], [1.08, 1.08, 0.9, 0.9], (0, 1, 0.9), 0.0); p.tri([(-R(t0), Y(t0) + 0.05, R(t0)), (R(t0), Y(t0) + 0.05, R(t0)), (R(t0), Y(t0) - 0.01, R(t0)), (-R(t0), Y(t0) - 0.01, R(t0))], cols[j % 3], 0.6, (0, -0.2, 1), 0.0)
        p.tri([(-0.82, 1.59, 0.82), (0.82, 1.59, 0.82), (0, 1.59, 0)], W3, 0.7, (0, -1, 0), 0.0); p.beam((0.83, 1.64, 0.83), (0.14, 2.24, 0.14), 0.06, 0.06, CREAM)
    p.at(); p.box((0, 2.24, 0), (0.34, 0.1, 0.34), CREAM)
    for a, b in ((-0.85, 0.7), (0.8, -0.8), (-0.8, -0.75)): p.tuft((a, 0, b))
    return p, luz


def umbrella(p, c, R, s, A, B, open_=True):
    p.at(R, c); n = 8
    for i in range(n):
        a0, a1 = i / n * TAU, (i + 1) / n * TAU; am = (a0 + a1) / 2; pr = [(0.0, 0.0), (0.45, -0.07), (0.8, -0.24), (1.0, -0.46)]
        for (r0, h0), (r1, h1) in zip(pr, pr[1:]):
            q = lambda a, r, h: V(math.cos(a) * r, h, math.sin(a) * r) * s; X = [q(a0, r0, h0), q(a1, r0, h0), q(a1, r1, h1), q(a0, r1, h1)]
            if r0 == 0: X = X[1:]
            p.tri(X, (A, B)[i % 2], 1, (math.cos(am) * 0.6, 1, math.sin(am) * 0.6), 0.0); p.tri([x - V(0, 0.012, 0) for x in X], (A, B)[i % 2], 0.7, (0, -1, 0), 0.0)
    p.tube([(0, 0.08 * s, 0), (0, -1.45 * s, 0), (0.05 * s, -1.56 * s, 0), (0.13 * s, -1.53 * s, 0), (0.15 * s, -1.44 * s, 0)], 0.022 * s, W3, 5); p.at()


def rainhut():
    body, luz = sentry(); i, g = Obra('garita.lluvia', 22), Obra('garita.lluvia.cristal'); CU, CD = '#d98a4e', '#b56a38'
    # embudo grande de cobre sobre el tejado; el agua baja por un tubo al pluviómetro
    i.lathe([(0.1, 2.28), (0.1, 2.4), (0.42, 2.74), (0.46, 2.76), (0.46, 2.82), (0.41, 2.82), (0.08, 2.46), (0, 2.44)], 16, CU)
    i.lathe([(0.03, 2.62), (0.24, 2.62)], 16, '#7fc4e8')
    i.tube([(0.08, 2.33, 0.05), (0.32, 2.3, 0.2), (0.74, 1.98, 0.3), (0.86, 1.72, 0.32), (0.86, 1.52, 0.32)], 0.05, CD, 8)
    c = V(0.86, 0, 0.32); i.lathe([(0.17, 0.3), (0.17, 0.38)], 12, CD, c=c); i.lathe([(0.16, 1.44), (0.17, 1.52), (0.05, 1.56)], 12, CD, c=c); i.tube([c + V(0, 0, 0), c + V(0, 0.32, 0)], 0.05, IRON, 6)
    i.lathe([(0.115, 0.38), (0.115, 0.98), (0, 0.98)], 12, '#3f9fe0', c=c); g.lathe([(0.145, 0.38), (0.145, 1.46)], 14, '#dff6ff', c=c)
    i.box(c + V(-0.17, 0.92, 0.09), (0.05, 1.08, 0.09), CREAM)
    for k in range(9): i.box(c + V(-0.145 + 0.02, 0.46 + k * 0.11, 0.142), (0.11 if k % 2 else 0.17, 0.02, 0.012), '#d9443a')
    for y in (0.62, 1.2): i.beam((0.58, y, 0.32), c + V(-0.15, y, 0), 0.04, 0.04, IRON)
    umbrella(i, (-0.98, 0.78, 0.86), (0.95, -0.5, 0.0), 0.62, '#ef5a4a', '#ffd34a'); boot(i, 0.42, 0.98, 0.3, '#f2b632'); boot(i, 0.58, 1.02, -0.1, '#f2b632')
    q = V(-0.52, 0.0, 1.12); i.lathe([(0.13, 0.02), (0.17, 0.26), (0.18, 0.27), (0.15, 0.25), (0, 0.2)], 10, '#7f96a5', c=q); i.lathe([(0.02, 0.215), (0.15, 0.215)], 10, '#7fc4e8', c=q)
    body.ao(0.8, 0.7); return [body, luz, i.ao(0.5, 0.45), g]


# ------------------------------------------------------------------ 11. el embarcadero del barquero
def ferry():
    p, b, c_, luz = Obra('barquero', 23), Obra('barquero.bote', 24), Obra('barquero.campana', 25), Obra('barquero.luz'); PL = ['#c9a070', '#bb9061', '#d4ad7c']
    n = 15  # tablas en abanico que acaban en una plataforma redonda
    for i in range(n):
        z = -0.75 + i * 0.235; hw = 0.56; p.box((0.015 * (-1) ** i, 0.14, z), (hw * 2 + 0.05 * (i % 3), 0.07, 0.215), PL[i % 3], (0, 0.02 * (-1) ** i, 0), 1.0, 0.006)
    for k in range(9): x = (k - 4) * 0.235; h = math.sqrt(max(0.05, 1.12 ** 2 - x * x)); p.box((x, 0.165, 3.15), (0.222, 0.07, h * 2), PL[(k + 1) % 3], tone=1.02, wob=0.004)
    for s in (-1, 1):
        p.beam((s * 0.42, 0.05, -0.8), (s * 0.42, 0.05, 2.4), 0.1, 0.1, W3)
        for z in (-0.1, 1.05, 2.05): p.tube([(s * 0.62, -0.9, z), (s * 0.62, 0.42, z)], [0.085, 0.075], W2, 8); p.lathe([(0.09, 0.42), (0.08, 0.48), (0, 0.5)], 8, CREAM, c=(s * 0.62, 0, z))
        p.tube([V(s * 0.62, 0.34 - 0.13 * math.sin(((z + 0.1) / 1.15 % 1) * PI), z) for z in np.linspace(-0.1, 2.05, 15)], 0.022, '#e6d3a8', 5)
    for a in (0.5, 1.3, 2.1, 2.9, -0.25, -2.9): p.tube([(math.cos(a) * 1.08, -0.9, 3.15 + math.sin(a) * 1.08), (math.cos(a) * 1.08, 0.36, 3.15 + math.sin(a) * 1.08)], [0.08, 0.07], W2, 7)
    # poste de llamada, con tejadillo y campana dorada
    q = V(-0.98, 0, 0.1); p.tube([q, q + V(0, 2.25, 0)], [0.09, 0.075], '#3f7f8a', 9); p.beam(q + V(-0.05, 1.98, 0), q + V(0.78, 1.98, 0), 0.08, 0.09, '#3f7f8a'); p.beam(q + V(0, 1.55, 0), q + V(0.42, 1.95, 0), 0.055, 0.055, '#3f7f8a')
    for s in (-1, 1): p.box(q + V(0.36, 2.27, s * 0.17), (1.12, 0.05, 0.44), '#e0745a', (s * 0.62, 0, 0))
    p.box(q + V(0.36, 2.4, 0), (1.16, 0.07, 0.09), CREAM)
    c_.lathe([(0.03, 0), (0.09, -0.02), (0.13, -0.1), (0.15, -0.24), (0.21, -0.34), (0.21, -0.37), (0.15, -0.35), (0, -0.2)], 14, GOLD); c_.tube([(0, 0.05, 0), (0, 0, 0)], 0.03, IRON, 5); c_.ball((0, -0.38, 0), 0.05, IRON, 7, 4); c_.tube([(0, -0.38, 0), (0.01, -0.62, 0), (0, -0.82, 0)], 0.016, '#e6d3a8', 5); c_.ball((0, -0.84, 0), 0.045, '#d9443a', 7, 4)
    p.box(q + V(0.0, 1.18, 0.1), (0.62, 0.36, 0.05), '#d9ae74'); p.box(q + V(0, 1.18, 0.13), (0.54, 0.28, 0.012), CREAM)  # cartel: una barca
    X = lambda x, y: q + V(x, 1.15 + y, 0.142); p.tri([X(-0.2, 0.02), X(-0.12, -0.07), X(0.12, -0.07), X(0.2, 0.02)], '#3f7f8a', 1, (0, 0, 1), 0.0); p.tri([X(0.01, 0.03), X(0.01, 0.13), X(0.12, 0.03)], '#e0745a', 1, (0, 0, 1), 0.0)
    # farol en la punta
    e = V(0.82, 0, 3.86); p.tube([e + V(0, -0.8, 0), e + V(0, 1.15, 0)], 0.05, W3, 7); p.box(e + V(0, 1.17, 0), (0.24, 0.04, 0.24), IRON); luz.box(e + V(0, 1.31, 0), (0.17, 0.24, 0.17), WHITE); p.lathe([(0.17, 1.43), (0.05, 1.55), (0, 1.57)], 4, IRON, c=e)
    p.lathe([(0.17, 0.2), (0.2, 0.36), (0.17, 0.54), (0, 0.54)], 10, W, c=(-0.55, 0, 3.35))
    for y in (0.27, 0.45): p.lathe([(0.197, y), (0.197, y + 0.035)], 10, IRON, c=(-0.55, 0, 3.35))
    for i in range(3): p.tube(ring(12, 0.17 - i * 0.035, 0.22 + i * 0.035, (0.35, 2.75)), 0.022, '#e6d3a8', 5, caps=False)
    # bote panzudo, blanco y turquesa con franja roja; flota con el agua en y = -0,26
    L = 1.0; K, M = 4, 14
    def sec(u, v): w = 0.52 * (1 - abs(u) ** 2.4) ** 0.62; return w * v ** 0.45, -0.46 + 0.56 * v + 0.2 * abs(u) ** 2.6 * v, u * L
    for s in (-1, 1):
        for k in range(K):
            for i in range(M):
                u0, u1 = -1 + 2 * i / M, -1 + 2 * (i + 1) / M; X = [V(s * a, y, z) for a, y, z in (sec(u0, k / K), sec(u1, k / K), sec(u1, (k + 1) / K), sec(u0, (k + 1) / K))]
                if k == 0: X = X[1:] if i else X[1:3] + X[3:]
                if len({tuple(np.round(x, 4)) for x in X}) < len(X): continue
                b.tri(X, ['#3fa0a8', '#3fa0a8', '#f7f2e6', '#e0533f'][k], 1, V(s, -0.1, u0 * 0.8), 0.0); b.tri([a - V(s * 0.04, -0.01, 0) for a in X], '#d9ae74', 0.85, V(-s, 0.5, 0), 0.0)
        b.tube([V(s * sec(u, 1)[0], sec(u, 1)[1] + 0.01, sec(u, 1)[2]) for u in np.linspace(-1, 1, 15)], 0.04, W2, 6)
    for i in range(5): x = (i - 2) * 0.17; b.box((x, -0.17, 0), (0.16, 0.03, 1.5 * (1 - (abs(x) / 0.5) ** 2)), ('#e0b980', '#cfa267')[i % 2])
    for z, w in ((-0.4, 0.86), (0.25, 0.92)): b.box((0, 0.0, z), (w, 0.05, 0.24), '#e8c48e')
    for s in (-1, 1): r0, r1 = V(s * 0.42, 0.16, 0.0), V(s * 1.0, -0.3, 0.34 * s - 0.1); b.tube([V(s * 0.12, 0.3, -0.12), r1], 0.024, '#c08a55', 5); d = r1 - V(s * 0.12, 0.3, -0.12); d /= np.linalg.norm(d); b.beam(r1 - d * 0.05, r1 + d * 0.3, 0.14, 0.03, '#e0533f')
    b.box((0, 0.05, -0.4), (0.4, 0.07, 0.24), '#f4c95d')
    for a, z in ((-1.35, -0.3), (0.95, -0.55)): p.tuft((a, 0, z), 9, 0.42)
    return [p.ao(0.7, 0.6, False), b.ao(0.4, 0.5, False), c_, luz]


# ------------------------------------------------------------------ 12. el merendero de los domingos
def picnic():
    p, luz = Obra('merendero', 26), Obra('merendero.luz'); RD, CH = '#e2574c', '#fff7ea'; r = random.Random(2)
    for i in range(17): a = i * 2.4; q = 1.32 * math.sqrt((i + 0.5) / 17); disc(p, (math.cos(a) * q, 0.03 + 0.002 * (i % 3), math.sin(a) * q), 0.26 + r.random() * 0.06, (ST2, '#d6cbb8', ST)[i % 3], 8, 0.85, wob=0.1, seed=i)
    # mesa: mantel de cuadros que cae en picos
    hx, hz, y = 0.92, 0.5, 0.66; nx, nz = 10, 6
    for s in (-1, 1): p.beam((s * 0.62, 0, 0.32), (s * 0.62, 0.62, -0.18), 0.09, 0.08, W2); p.beam((s * 0.62, 0, -0.32), (s * 0.62, 0.62, 0.18), 0.09, 0.08, W2)
    p.box((0, y - 0.04, 0), (hx * 2 - 0.03, 0.06, hz * 2 - 0.03), W)
    for i in range(nx):
        for j in range(nz): a, b = -hx + 2 * hx * i / nx, -hz + 2 * hz * j / nz; u, v = 2 * hx / nx, 2 * hz / nz; p.tri([(a, y, b), (a + u, y, b), (a + u, y, b + v), (a, y, b + v)], RD if (i + j) % 2 else CH, 1.02, (0, 1, 0), 0.0)
    def drape(P, Q, o, n):
        P, Q, o = V(*P), V(*Q), V(*o)
        for i in range(n):
            for k in range(2):
                a, b = P + (Q - P) * i / n, P + (Q - P) * (i + 1) / n; h0, h1 = k * 0.12, (k + 1) * 0.12; w = lambda t, h: o * (0.02 + 0.05 * h / 0.24 * (1 + math.sin(t * 9))) - V(0, h, 0)
                p.tri([a + w(i / n, h0), b + w((i + 1) / n, h0), b + w((i + 1) / n, h1), a + w(i / n, h1)], RD if (i + k) % 2 else CH, 0.94, o, 0.0)
    drape((-hx, y, hz), (hx, y, hz), (0, 0, 1), nx); drape((hx, y, hz), (hx, y, -hz), (1, 0, 0), nz); drape((hx, y, -hz), (-hx, y, -hz), (0, 0, -1), nx); drape((-hx, y, -hz), (-hx, y, hz), (-1, 0, 0), nz)
    for s in (-1, 1):  # bancos con cojines
        p.box((0, 0.37, s * 0.92), (1.7, 0.07, 0.32), W, wob=0.006)
        for x in (-0.62, 0.62): p.box((x, 0.17, s * 0.92), (0.1, 0.34, 0.26), W2)
        for x, c in ((-0.45, '#4f9fc0'), (0.42, '#f2b632')): p.ball((x, 0.42, s * 0.92), (0.24, 0.06, 0.15), c, 10, 4)
    # cesta con pan, tarta, jarra, platos y fruta
    c = V(-0.5, y, -0.05); p.lathe([(0.17, 0), (0.22, 0.17), (0.24, 0.18), (0.2, 0.15), (0, 0.1)], 12, '#c08a4a', c=c); p.lathe([(0.205, 0.07), (0.215, 0.1)], 12, '#8f5f30', c=c); p.tube([c + V(0.22 * math.cos(t), 0.17 + 0.26 * math.sin(t), 0) for t in np.linspace(0, PI, 9)], 0.022, '#a06f38', 5)
    for i in range(3): p.at((0, 0, 0), c + V(-0.05 + i * 0.07, 0.14, -0.02)); p.tube([(0, 0, 0.02 * i), (0.05 * (i - 1), 0.28, -0.05 + i * 0.05)], [0.05, 0.04], '#e8b266', 7); p.at()
    t = V(0.12, y, 0.02); p.lathe([(0.2, 0.0), (0.2, 0.02)], 14, CH, c=t); p.lathe([(0.0, 0.02), (0.16, 0.02), (0.17, 0.15), (0, 0.16)], 14, '#f6dca8', c=t); p.lathe([(0.175, 0.12), (0.175, 0.165), (0, 0.17)], 14, '#fff3ee', c=t)
    for i in range(6): a = i / 6 * TAU; p.ball(t + V(math.cos(a) * 0.11, 0.185, math.sin(a) * 0.11), 0.034, '#e23b3b', 6, 4)
    j = V(0.62, y, -0.2); p.lathe([(0.075, 0), (0.105, 0.09), (0.06, 0.2), (0.075, 0.25), (0.05, 0.23)], 10, '#5bb0d0', c=j); p.tube([j + V(0.07, 0.21, 0), j + V(0.15, 0.17, 0), j + V(0.1, 0.07, 0)], 0.015, '#5bb0d0', 5)
    for x, z in ((0.55, 0.27), (-0.15, 0.32), (-0.05, -0.33)): p.lathe([(0.0, 0.012), (0.09, 0.012), (0.125, 0.03)], 12, WHITE, c=(x, y, z)); p.ball((x, y + 0.035, z), (0.05, 0.03, 0.04), ('#8fc35a', '#e8b266', '#e8703a')[int(x * 10) % 3], 6, 3)
    # cuatro postes y la guirnalda de farolillos de papel
    Q = [V(-1.4, 0, -1.3), V(1.4, 0, -1.3), V(1.4, 0, 1.3), V(-1.4, 0, 1.3)]; COL = ['#ff8f5a', '#ffd34a', '#ff6f8f', '#8fdc7a', '#6fc8f0']; k = 0
    for q in Q: p.tube([q, q + V(0, 2.2, 0)], [0.06, 0.045], CREAM, 8); p.ball(q + V(0, 2.24, 0), 0.075, RD, 8, 5); p.lathe([(0.13, 0), (0.1, 0.12), (0.06, 0.14)], 8, ST2, c=q)
    for a, b in ((0, 1), (1, 2), (0, 3)):
        A, B = Q[a] + V(0, 2.14, 0), Q[b] + V(0, 2.14, 0); f = lambda u: A + (B - A) * u - V(0, 0.34 * 4 * u * (1 - u), 0); p.tube([f(i / 12) for i in range(13)], 0.014, '#5a4632', 4, caps=False); n = 5
        for i in range(n):
            c = f((i + 0.5) / n) - V(0, 0.15, 0); L = COL[k % 5]; k += 1; luz.lathe([(0.05, -0.13), (0.11, -0.06), (0.125, 0), (0.11, 0.06), (0.05, 0.13)], 9, L, c=c)
            for s in (-1, 1): p.lathe([(0, s * 0.125), (0.055, s * 0.125), (0.055, s * 0.15), (0, s * 0.155)], 7, '#5a3a2a', c=c)
    for x, z in ((-1.5, 0.4), (1.5, -0.5), (0.3, 1.5)): p.tuft((x, 0, z)); p.flower((x + 0.1, 0, z), '#ffe27a')
    return [p.ao(0.7, 0.6), luz]


# ------------------------------------------------------------------ 13. la orilla de los cisnes
def swan(out, c, a, s=1.0, wings=0.0):
    """Cisne que mira a +Z; `wings` (0 a 1) abre las alas."""
    p = Obra('x'); WH = '#ffffff'
    p.ball((0, 0.1, 0), (0.25, 0.21, 0.44), WH, 14, 8, 0.97)
    for i, (x, y, z) in enumerate(((0, 0.34, -0.66), (0.07, 0.29, -0.62), (-0.07, 0.29, -0.62))): p.tube([(x * 0.6, 0.14, -0.28), (x, y - 0.05, -0.52), (x, y, z)], [0.14, 0.07, 0.015], WH, 7, 1 - 0.04 * i)
    N = [V(0, 0.14, 0.3), V(0, 0.32, 0.48), V(0, 0.52, 0.47), V(0, 0.72, 0.37), V(0, 0.88, 0.36), V(0, 0.95, 0.47)]; p.tube(N, [0.14, 0.095, 0.075, 0.066, 0.064, 0.07], WH, 9); h = N[-1]; d = V(0, -0.3, 1) / np.linalg.norm(V(0, -0.3, 1))
    p.ball(h, (0.078, 0.078, 0.1), WH, 9, 6); p.tube([h + d * 0.06, h + d * 0.24], [0.045, 0.022], '#ff8a2a', 7); p.ball(h + d * 0.085 + V(0, 0.034, 0), 0.032, '#26222a', 6, 3)
    for e in (-1, 1):
        p.ball(h + V(e * 0.064, 0.02, 0.035), 0.016, '#26222a', 5, 3)
        for i in range(4):  # ala: plumas gordas en capas, de delante hacia atrás
            L = 0.3 + 0.05 * i; p.at((0.28 + 0.75 * wings - 0.1 * i, -e * (0.1 + 0.55 * wings), -e * (0.25 + 0.5 * wings)), (e * 0.2, 0.2 + 0.06 * wings, 0.16 - 0.1 * i)); p.ball((e * (0.02 + 0.012 * i), 0.03, -L * 0.62), (0.045, 0.15 - 0.012 * i, L), WH, 9, 6, 1 - 0.05 * (i % 2))
        p.at()
    p.v = [tuple(V(*v) * s) for v in p.v]; out.at((0, a, 0), c); out.merge(p); out.at()


def cygnet(p, c, a, s=0.42):
    p.at((0, a, 0), c); G = '#b9b3ad'; p.ball(V(0, 0.1, 0) * s, V(0.27, 0.23, 0.36) * s, G, 9, 5); p.tube([V(0, 0.2, 0.22) * s, V(0, 0.55, 0.32) * s], [0.13 * s, 0.1 * s], G, 7); p.ball(V(0, 0.62, 0.36) * s, 0.16 * s, '#c6c0ba', 8, 5); p.tube([V(0, 0.6, 0.48) * s, V(0, 0.56, 0.66) * s], [0.07 * s, 0.03 * s], '#4a4348', 5)
    for e in (-1, 1): p.ball(V(e * 0.13, 0.68, 0.43) * s, 0.03 * s, '#1d1a22', 5, 3)
    p.at()


def swans():
    """El agua queda hacia -X."""
    p, a, b, e = Obra('cisnes', 27), Obra('cisnes.uno', 28), Obra('cisnes.dos', 29), Obra('cisnes.crias', 30); r = random.Random(6)
    # nido de juncos con huevos
    for i in range(56): t = i * 2.39996; q = 0.42 + r.uniform(-0.1, 0.12); y = 0.08 + 0.2 * r.random(); c = V(-0.25 + math.cos(t) * q, y, -0.1 + math.sin(t) * q); d = V(-math.sin(t), r.uniform(-0.25, 0.25), math.cos(t)) * 0.26; p.tube([c - d, c + d * 0.2 + V(math.cos(t), 0, math.sin(t)) * 0.03, c + d], 0.022, ('#d8b876', '#c09a58', '#a8834a')[i % 3], 4, caps=False)
    p.lathe([(0.62, 0.0), (0.52, 0.2), (0.4, 0.24), (0.2, 0.12), (0, 0.1)], 14, '#b8934f', c=(-0.25, 0, -0.1))
    for x, z in ((-0.33, -0.18), (-0.13, -0.14), (-0.24, 0.04)): p.ball((x, 0.22, z), (0.085, 0.1, 0.085), '#dff0e4', 9, 6)
    def reed(x, z, y, h, cat):
        a0 = r.random() * TAU; e = V(x + math.cos(a0) * 0.1, y + h, z + math.sin(a0) * 0.1); p.tube([(x, y, z), e], [0.018, 0.012], '#6f9a45', 4, caps=False)
        if cat: p.tube([V(x, y, z) + (e - V(x, y, z)) * 0.8, V(x, y, z) + (e - V(x, y, z)) * 1.0], 0.045, '#7a4a2c', 7)
        for i in range(4): t = a0 + i * 1.7; w = V(-math.sin(t), 0, math.cos(t)) * 0.035; o = V(x, y, z); m = o + V(math.cos(t) * 0.1, h * 0.55, math.sin(t) * 0.1); f = o + V(math.cos(t) * 0.36, h * (0.7 + 0.25 * r.random()), math.sin(t) * 0.36); [p.tri([o - w, o + w, m + w, m - w], '#7fae4c', [0.7, 0.7, 1, 1], (math.cos(t) * sg, 0.8, math.sin(t) * sg), 0.0) or p.tri([m - w, m + w, f], '#8fbf58', [1, 1, 1.15], (math.cos(t) * sg, 0.8, math.sin(t) * sg), 0.0) for sg in (1,)]
    for i in range(20): t = i / 19; back = i % 2; x, z = (-1.15 + 1.75 * t + r.uniform(-.1, .1), -1.1 + r.uniform(-.2, .18)) if back else (-1.3 + r.uniform(-.2, .2), -1.0 + 0.55 * t + r.uniform(-.1, .1)); reed(x, z, -0.3 if x < -0.8 else 0, 1.0 + r.random() * 0.6, i % 3 != 1)
    # poste con cazo de grano y banquito para sentarse a mirar
    c = V(0.72, 0, 0.35); p.tube([c, c + V(0, 0.72, 0)], 0.055, W2, 7); p.lathe([(0.08, 0.68), (0.24, 0.8), (0.25, 0.84), (0.2, 0.82), (0, 0.78)], 11, '#4f9fc0', c=c); p.ball(c + V(0, 0.79, 0), (0.18, 0.08, 0.18), '#f2c95a', 9, 3, y0=0.0)
    p.box((0.55, 0.3, 1.02), (0.3, 0.07, 0.72), W, (0, -0.25, 0), wob=0.006); p.box((0.49, 0.14, 0.77), (0.24, 0.28, 0.09), W2, (0, -0.25, 0)); p.box((0.61, 0.14, 1.27), (0.24, 0.28, 0.09), W2, (0, -0.25, 0))
    stones(p, 190, [(-0.75, 0.72, 0.22, 0.2), (0.85, -0.65, 0.26, 0.3), (-0.72, -0.72, 0.2, 0.2)], '#a9a196')
    for x, z in ((0.3, -0.75), (0.95, 0.85), (0.1, 0.85)): p.tuft((x, 0, z))
    for x, z in ((-0.02, 0.5), (0.25, 0.32)): p.beam((x, 0.015, z), (x + 0.16, 0.02, z - 0.1), 0.05, 0.008, WHITE)  # plumas caídas
    swan(a, (0, -0.28, 0), 0.0, 1.12, 0.75); swan(b, (0, -0.28, 0), 0.0, 1.05, 0.0); [cygnet(e, *q) for q in (((0, 0.03, -0.1), 0.0, 0.42), ((-0.62, -0.29, -0.15), 0.2, 0.5), ((-0.5, -0.29, -0.8), -0.1, 0.5))]  # las crías, aparte: solo en primavera
    return [p.ao(0.6, 0.6), a.ao(0.35, 0.4, False), b.ao(0.35, 0.4, False), e.ao(0.35, 0.4, False)]


# ------------------------------------------------------------------ 14. la hoya del koi
def koi_fish(p, c, a, s, cols):
    p.at((0, a, 0), c); L = [(0.0, 0.0), (0.06, 0.05), (0.105, 0.17), (0.1, 0.32), (0.06, 0.5), (0.03, 0.62)]; bend = lambda t: 0.09 * math.sin(t * 6.0)
    for i in range(len(L) - 1):
        (r0, t0), (r1, t1) = L[i], L[i + 1]; p.tube([V(bend(t0), 0, 0.3 - t0) * s, V(bend(t1), 0, 0.3 - t1) * s], [max(r0, 0.012) * s, r1 * s], cols[i % len(cols)], 8, 1.05, caps=False)
    e = V(bend(0.62), 0, -0.32) * s
    for sg in (-1, 1): p.tri([e, e + V(sg * 0.17, 0.02, -0.24) * s, e + V(sg * 0.02, 0.01, -0.13) * s], cols[0], 1.1, (0, 1, 0), 0.0); p.tri([V(sg * 0.08, 0, 0.12) * s, V(sg * 0.25, 0.0, 0.0) * s, V(sg * 0.09, 0, -0.02) * s], cols[-1], 1.1, (0, 1, 0), 0.0); p.ball(V(sg * 0.05, 0.035, 0.24) * s, 0.018 * s, '#1d1a22', 5, 3)
    p.at()


def koipond():
    p, g, f, luz = Obra('koi', 30), Obra('koi.agua'), Obra('koi.peces', 31), Obra('koi.luz'); R = 1.12; r = random.Random(8)
    disc(p, (0, 0.03, 0), R, '#1f5f6a', 24, 1, '#3f8a86'); disc(g, (0, 0.23, 0), R + 0.02, '#4fb0b8', 28, 1, '#a8e6dc')
    for k in range(2):
        n = 17 - k; q = R + 0.13 + 0.02 * k
        for i in range(n): a = (i + 0.5 * k) / n * TAU; w = TAU * q / n * 0.94; p.box((math.cos(a) * q, 0.09 + k * 0.17, math.sin(a) * q), (0.3 - k * 0.02, 0.18, w), (ST, ST2, ST3, '#b8b0a4')[(i * 5 + k) % 4], (0, -a, 0), r.uniform(0.92, 1.1), 0.02, 0.9)
    for i in range(7): a = i * 0.9 + 0.4; p.ball((math.cos(a) * (R + 0.13), 0.33, math.sin(a) * (R + 0.13)), (0.13, 0.035, 0.1), MOSS, 7, 2, y0=0.0)
    def pad(x, z, s, a, lotus=None):
        n = 12; c = V(x, 0.245, z); g0, g1 = np.array(lin('#5fa84a')), np.array(lin('#86c95f')); m = [c + V(math.cos(a + 0.3 + (TAU - 0.6) * i / n) * s, 0.012, math.sin(a + 0.3 + (TAU - 0.6) * i / n) * s) for i in range(n + 1)]
        p.add([c] + m, [V(0, 1, 0)] * (n + 2), [g0] + [g1] * (n + 1), [(0, i + 2, i + 1) for i in range(n)], 0.0)
        if lotus:
            for q, (cnt, rr, up) in enumerate(((8, 0.15, 0.08), (6, 0.1, 0.14))):
                for i in range(cnt): t = i / cnt * TAU + q * 0.4; d = V(math.cos(t), 0, math.sin(t)); w = V(-math.sin(t), 0, math.cos(t)) * 0.045; b = c + V(0, 0.03, 0); p.tri([b, b + d * rr * 0.6 + w + V(0, up * 0.5, 0), b + d * rr + V(0, up, 0), b + d * rr * 0.6 - w + V(0, up * 0.5, 0)], lotus, [0.85, 1, 1.12, 1], (d[0] * 0.3, 1, d[2] * 0.3), 0.0)
            p.ball(c + V(0, 0.07, 0), (0.035, 0.03, 0.035), GOLD, 6, 3)
    pad(-0.62, -0.42, 0.29, 0.5, '#ff9fc4'); pad(-0.25, -0.72, 0.22, 2.0); pad(-0.82, 0.08, 0.2, 3.5); pad(0.72, 0.5, 0.25, 1.2, '#fff0f6'); pad(0.45, 0.78, 0.18, 4.0); pad(0.62, -0.6, 0.19, 5.0)
    RE, WH, OR = '#f0402a', '#ffffff', '#ff8a2a'
    koi_fish(f, (0.05, 0.2, 0.12), 0.9, 0.98, [WH, RE, RE, WH, RE]); koi_fish(f, (-0.38, 0.19, 0.5), 2.3, 0.78, [OR, OR, WH, OR, OR]); koi_fish(f, (0.42, 0.19, -0.18), -0.9, 0.78, [WH, WH, RE, WH, WH]); koi_fish(f, (0.0, 0.19, -0.42), 1.9, 0.62, [RE, RE, RE, WH, RE])
    # farol bajo de piedra, de ala ancha y tres patas
    c = V(-0.98, 0, -0.98); k = lambda pr, n, col: p.lathe(pr, n, col, c=c)
    for i in range(3): a = i / 3 * TAU + 0.5; p.tube([c + V(math.cos(a) * 0.34, 0, math.sin(a) * 0.34), c + V(math.cos(a) * 0.3, 0.32, math.sin(a) * 0.3), c + V(math.cos(a) * 0.12, 0.5, math.sin(a) * 0.12)], [0.08, 0.07, 0.07], ST2, 6)
    k([(0, 0.46), (0.3, 0.48), (0.32, 0.56), (0.22, 0.6)], 6, ST2); luz.lathe([(0.16, 0.6), (0.16, 0.86)], 6, WHITE, c=c)
    for i in range(6): a = i / 6 * TAU; p.box(c + V(math.cos(a) * 0.185, 0.73, math.sin(a) * 0.185), (0.055, 0.28, 0.055), ST2, (0, -a, 0))
    k([(0.1, 0.84), (0.55, 0.86), (0.56, 0.92), (0.34, 1.04), (0.12, 1.12), (0.1, 1.16), (0.13, 1.22), (0.06, 1.32), (0, 1.36)], 10, ST); p.ball(c + V(0.12, 1.0, 0.18), (0.2, 0.05, 0.16), MOSS, 7, 2, y0=-0.2)
    # caño de bambú que llena la hoya
    b0 = V(0.98, 0, -1.02)
    for s in (-1, 1): p.tube([b0 + V(s * 0.12, 0, s * 0.05), b0 + V(s * 0.1, 0.78, s * 0.04)], 0.045, '#8fae52', 7)
    a, e = b0 + V(0.22, 0.86, -0.24), b0 + V(-0.42, 0.52, 0.44); p.tube([a, e], 0.07, '#a9c662', 9)
    for t in (0.1, 0.45, 0.8): p.tube([a + (e - a) * t, a + (e - a) * (t + 0.03)], 0.08, '#87a448', 9)
    g.tube([e, e + V(-0.07, -0.08, 0.07), e + V(-0.1, -0.3, 0.1)], [0.035, 0.035, 0.05], '#dff8ff', 6); disc(g, e + V(-0.1, -0.28, 0.1), 0.16, WHITE, 10)
    stones(p, 210, [(1.35, 0.55, 0.22, 0.22), (-1.3, 0.55, 0.28, 0.3), (-1.42, -0.1, 0.18, 0.18)], '#a9a196')
    for x, z in ((1.35, -0.45), (-1.25, 0.95), (0.95, 1.2), (-0.4, -1.42)): p.tuft((x, 0, z), 9, 0.4, '#6fa348', 0.16)
    return [p.ao(0.6, 0.6), g, f.ao(0.3, 0.3, False), luz]


SITES = [postman, tidepools, saltpans, kitehill, bottles, rainhut, ferry, picnic, swans, koipond]


def main(argv):
    bpy.ops.wm.read_factory_settings(use_empty=True); P = [q for fn in SITES for q in fn()]
    for p in P: p.object()
    path = os.path.abspath(argv[argv.index('--out') + 1] if '--out' in argv else OUT); os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_materials='NONE', export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True, export_all_vertex_colors=False, export_texcoords=False, export_animations=False, export_yup=True)
    compacta(path); print('>> ' + ' · '.join(f'{p.name} {len(p.f)}' for p in P)); print(f'>> {os.path.getsize(path) / 1024:.0f} KB')


if __name__ == '__main__': main(sys.argv)
