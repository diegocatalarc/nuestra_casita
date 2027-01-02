"""Lugares especiales del mapa, generados con Blender (ver docs/blender.md).

    python tools/blender/lugares.py [--blend carpeta]      (con `pip install bpy`, o blender -b -P … -- …)

Escribe src/assets/places/lugares.glb: árbol abuelo, faro, santuario, barco encallado, molino y la Roca que Cambia de Color.
Cada lugar es una malla de color por vértice, con la sombra ambiental ya calculada. Van aparte las piezas que el juego mueve o
enciende: `.luz` (ventanas y faroles), `aspas`, `vela`, `cristal`. Origen en el centro de la huella, frente hacia +Z, pies en y = 0.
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
from mathutils import Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402
from compacta import compacta  # noqa: E402
from flora import BARK, WHITE, Bulto, Pieza, crown, leaf, rock, twigs  # noqa: E402
from kit import lin, rot  # noqa: E402

OUT = os.path.join(HERE, '..', '..', 'src', 'assets', 'places', 'lugares.glb')
PI, TAU = math.pi, math.pi * 2
ST, ST2, ST3 = '#a9a196', '#c2b9ab', '#8b8379'
W, W2, W3 = '#b98a5a', '#8a5f40', '#6b4630'
MOSS, GOLD, IRON = '#7f9c4f', '#f2c94c', '#3d3f4a'
V = lambda *a: np.array(a, float)
RAYS = [V(math.cos(i * 2.39996) * math.sqrt(1 - ((i + 0.5) / 26) ** 2), (i + 0.5) / 26, math.sin(i * 2.39996) * math.sqrt(1 - ((i + 0.5) / 26) ** 2)) for i in range(26)]


class Obra(Pieza):
    """Pieza con ayudas para construir: cajas, vigas, tubos, torneados. `at(R, T)` coloca lo que se añada después."""
    def __init__(self, name, seed=1): super().__init__(name); self.R, self.T, self.rnd = np.eye(3), np.zeros(3), random.Random(seed)

    def at(self, r=(0, 0, 0), t=(0, 0, 0)): self.R, self.T = rot(*r), V(*t); return self

    def add(self, P, N, C, F, tint): super().add([self.R @ np.array(p) + self.T for p in P], [self.R @ np.array(n) for n in N], C, F, tint)

    def box(self, c, s, color, r=(0, 0, 0), tone=1.0, wob=0.0, taper=1.0, skip=()):
        """Caja de centro c y medidas s; `taper` estrecha la cara de arriba, `wob` la deforma un poco (piedra, madera vieja)."""
        R = rot(*r); h = V(*s) / 2; j = lambda: V(*[self.rnd.uniform(-wob, wob) for _ in range(3)])
        K = {(x, y, z): V(*c) + R @ (V(x * (taper if y > 0 else 1), y, z * (taper if y > 0 else 1)) * h + j()) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)}
        for ax, sg in ((0, 1), (0, -1), (1, 1), (1, -1), (2, 1), (2, -1)):
            if (ax, sg) in skip or (ax == 1 and sg == -1 and c[1] - h[1] < 0.03 and not any(r)): continue
            a, b = [i for i in range(3) if i != ax]; q = []
            for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1)): k = [0, 0, 0]; k[ax], k[a], k[b] = sg, u, v; q.append(K[tuple(k)])
            n = V(0, 0, 0); n[ax] = sg; self.tri(q, color, tone * (1.06 if ax == 1 and sg > 0 else 1), R @ n, 0.0)

    def beam(self, a, b, w, h, color, tone=1.0, wob=0.0):
        """Viga de a a b, de ancho w y canto h."""
        a, b = V(*a), V(*b); d = b - a; L = np.linalg.norm(d); d /= L; up = V(0, 1, 0) if abs(d[1]) < 0.9 else V(0, 0, 1); s = np.cross(d, up); s /= np.linalg.norm(s); u = np.cross(s, d)
        c = [[a + s * x * w / 2 + u * y * h / 2, b + s * x * w / 2 + u * y * h / 2] for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        for i, n in enumerate((-u, s, u, -s)): p, q = c[i], c[(i + 1) % 4]; self.tri([p[0], q[0], q[1], p[1]], color, tone, n, 0.0)
        self.tri([k[0] for k in c], color, tone * 1.1, -d, 0.0); self.tri([k[1] for k in c], color, tone * 1.1, d, 0.0)

    def tube(self, pts, r, color, n=6, tone=1.0, caps=True):
        """Tubo liso por una lista de puntos; r = radio o lista de radios."""
        P = [V(*p) for p in pts]; rs = r if isinstance(r, (list, tuple)) else [r] * len(P); X, N, F = [], [], []; s = None
        for i, p in enumerate(P):
            d = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]; d /= np.linalg.norm(d) + 1e-9
            if s is None: s = np.cross(d, V(0.31, 0.9, 0.17) if abs(d[1]) < 0.9 else V(1, 0, 0.2))
            s = s - d * (s @ d); s /= np.linalg.norm(s); u = np.cross(d, s)
            for k in range(n): a = k / n * TAU; q = s * math.cos(a) + u * math.sin(a); X.append(p + q * rs[i]); N.append(q)
        for i in range(len(P) - 1):
            for k in range(n): a, b = i * n + k, i * n + (k + 1) % n; F += [(a, b, b + n), (a, b + n, a + n)]
        c = np.array(lin(color)) * tone; self.add(X, N, [c] * len(X), F, 0.0)
        if caps:
            for i, sg in ((0, -1), (len(P) - 1, 1)):
                if rs[i] < 0.012: continue
                d = (P[1] - P[0]) if i == 0 else (P[-1] - P[-2]); k0 = X[i * n:i * n + n]
                for k in range(1, n - 1): self.tri([k0[0], k0[k], k0[k + 1]], color, tone * 1.12, d * sg, 0.0)

    def lathe(self, prof, n, color, flat=False, c=(0, 0, 0), arc=(0, TAU)):
        """Torneado de un perfil [(radio, altura[, color])]; normales suaves alrededor."""
        c = V(*c)
        for i in range(len(prof) - 1):
            (r0, y0), (r1, y1) = prof[i][:2], prof[i + 1][:2]; col = prof[i][2] if len(prof[i]) > 2 else color; sl = math.atan2(r0 - r1, y1 - y0); L = np.array(lin(col))
            X, N, C, F = [], [], [], []
            for k in range(n + 1):
                a = arc[0] + (k / n) * (arc[1] - arc[0]); d = V(math.cos(a), 0, math.sin(a)); m = d * math.cos(sl) + V(0, math.sin(sl), 0)
                X += [c + d * r0 + V(0, y0, 0), c + d * r1 + V(0, y1, 0)]; N += [m, m]; t = 1 + 0.035 * math.sin(k * 2.7 + i * 1.9); C += [L * t, L * t]
            for k in range(n):
                q = [2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2]
                if r0 > 1e-4: F.append((q[0], q[1], q[3]))
                if r1 > 1e-4: F.append((q[1], q[2], q[3]))
            self.add(X, N, C, F, 0.0)

    def ball(self, c, r, color, n=8, m=5, tone=1.0, y0=-1.0):
        r = V(*r) if hasattr(r, '__len__') else V(r, r, r); X, N, F = [], [], []
        for j in range(m + 1):
            f = y0 * PI / 2 + (1 - y0) * PI / 2 * j / m
            for k in range(n): a = k / n * TAU; d = V(math.cos(a) * math.cos(f), math.sin(f), math.sin(a) * math.cos(f)); X.append(V(*c) + d * r); q = d / r; N.append(q / np.linalg.norm(q))
        for j in range(m):
            for k in range(n):
                a, b = j * n + k, j * n + (k + 1) % n
                if j > 0 or y0 > -1: F.append((a, b + n, b))
                if j < m - 1: F.append((a, a + n, b + n))
        self.add(X, N, [np.array(lin(color)) * tone] * len(X), F, 0.0)

    def ring_stones(self, R, y, h, n, depth=0.16, col=(ST, ST2, ST3), skip=None):
        """Hilada de sillares en círculo."""
        for k in range(n):
            a = (k + 0.5) / n * TAU + y
            if skip and skip(a): continue
            w = TAU * R / n * 0.95; self.box((math.cos(a) * R, y + h / 2, math.sin(a) * R), (depth, h * 0.95, w), col[(k * 7 + int(y * 13)) % len(col)], (0, -a, 0), self.rnd.uniform(0.9, 1.1), 0.012, 0.96, skip=((0, -1),))

    def tuft(self, c, n=6, h=0.28, col='#74a552', spread=0.14):
        for i in range(n):
            a = i * 2.4 + c[0]; b = V(*c) + V(math.cos(a), 0, math.sin(a)) * spread * 0.4; d = V(math.cos(a) * spread, h * self.rnd.uniform(0.7, 1.2), math.sin(a) * spread); w = V(-math.sin(a), 0, math.cos(a)) * 0.032
            self.tri([b - w, b + w, b + d], col, [0.7, 0.7, 1.15], (0.2 * math.cos(a), 1, 0.2 * math.sin(a)), 0.0)

    def flower(self, c, color, h=0.16, s=0.05):
        c = V(*c); self.beam(c, c + V(0, h, 0), 0.014, 0.014, '#5f8f45')
        for i in range(5): a = i / 5 * TAU; d = V(math.cos(a), 0.25, math.sin(a)); w = V(-math.sin(a), 0, math.cos(a)); t = c + V(0, h, 0); self.tri([t, t + d * s + w * s * 0.55, t + d * s * 1.5, t + d * s - w * s * 0.55], color, 1.05, (0, 1, 0), 0.0)
        self.ball(c + V(0, h + 0.012, 0), s * 0.42, GOLD, 5, 2, y0=0.0)

    def mushroom(self, c, r, color, h=None):
        c = V(*c); h = h or r * 1.5; self.tube([c, c + V(0, h, 0)], [r * 0.35, r * 0.28], '#f4e9d8', 6, caps=False); self.ball(c + V(0, h * 0.9, 0), (r, r * 0.75, r), color, 8, 3, y0=-0.1)
        for i in range(3): a = i * 2.1 + r * 9; self.ball(c + V(math.cos(a) * r * 0.6, h * 0.9 + r * 0.55, math.sin(a) * r * 0.6), r * 0.16, '#ffffff', 4, 2, y0=0.0)

    def merge(self, q):
        """Suma otra pieza ya hecha, colocada con at()."""
        P, N, C = q.v, q.n, q.c; b = len(self.v)
        self.v += [tuple(self.R @ np.array(p) + self.T) for p in P]; self.n += [tuple(self.R @ np.array(n)) for n in N]; self.c += list(C); self.f += [tuple(b + i for i in f) for f in q.f]

    def ao(self, reach=0.9, force=0.75, ground=True):
        """Sombra ambiental por vértice: 26 rayos contra la propia pieza y el suelo."""
        P = [Vector(p) for p in self.v]; F = [f for f in self.f]
        if ground: b = len(P); P += [Vector(p) for p in ((-9, 0, -9), (9, 0, -9), (9, 0, 9), (-9, 0, 9))]; F += [(b, b + 1, b + 2), (b, b + 2, b + 3)]
        T = BVHTree.FromPolygons(P, F); out = []
        for p, n, c in zip(self.v, self.n, self.c):
            n = V(*n); n /= np.linalg.norm(n) + 1e-9; s = np.cross(n, V(1, 0, 0) if abs(n[0]) < 0.8 else V(0, 0, 1)); s /= np.linalg.norm(s); u = np.cross(n, s); o = V(*p) + n * 0.02; h = 0.0
            for d in RAYS:
                q = T.ray_cast(Vector(o), Vector(s * d[0] + n * d[1] + u * d[2]), reach)[3]
                if q is not None: h += (1 - q / reach) ** 0.7
            k = 1 - force * min(1, h / len(RAYS) * 1.35); out.append((c[0] * k, c[1] * k, c[2] * k, c[3]))
        self.c = out; return self


def door(p, z, w, h, color, y=0.0, frame=ST2, back=0.08):
    """Puerta de tablas con arco de piedra, herrajes y pomo; en el plano z, mirando a +Z."""
    n = 5; r = w / 2; H = h - r
    for i in range(n):
        x0, x1 = -r + i * w / n, -r + (i + 1) * w / n; top = lambda x: y + H + math.sqrt(max(0, r * r - x * x)); g = 0.008
        p.tri([(x0 + g, y, z), (x1 - g, y, z), (x1 - g, top(x1 - g), z), (x0 + g, top(x0 + g), z)], color, 0.88 + 0.2 * ((i * 3) % 4) / 3, (0, 0, 1), 0.0)
    p.tri([(-r, y, z - 0.012), (r, y, z - 0.012), (r, y + h * 0.98, z - 0.012), (-r, y + h * 0.98, z - 0.012)], '#2b1c14', 1, (0, 0, 1), 0.0)
    for q in (0.24, 0.66): p.box((-r * 0.25, y + h * q, z + 0.012), (w * 0.7, 0.04, 0.02), IRON)
    p.ball((r * 0.62, y + h * 0.44, z + 0.03), 0.032, GOLD, 6, 4)
    for s in (-1, 1):
        for i in range(3): p.box((s * (r + 0.055), y + H * (i + 0.5) / 3, z - back / 2 + 0.05), (0.12, H / 3 * 0.94, 0.1 + back), frame, tone=0.9 + 0.12 * (i % 2), wob=0.006)
    for i in range(5): a = PI * (i + 0.5) / 5; q = r + 0.055; p.box((math.cos(a) * q, y + H + math.sin(a) * q, z - back / 2 + 0.05), (0.13, PI * q / 5 * 0.95, 0.1 + back), frame, (0, 0, a), 0.92 + 0.12 * (i % 2), 0.006)


def window(p, luz, R, T, w, h, frame=W3, shutter=None):
    """Ventana con travesaños: el marco va en `p` y el cristal en `luz` (se enciende de noche)."""
    p.at(R, T); luz.at(R, T); luz.tri([(-w / 2, -h / 2, 0.01), (w / 2, -h / 2, 0.01), (w / 2, h / 2, 0.01), (-w / 2, h / 2, 0.01)], WHITE, 1, (0, 0, 1), 0.0)
    for s in (-1, 1): p.box((s * w / 2, 0, 0.02), (0.05, h + 0.05, 0.08), frame); p.box((0, s * h / 2, 0.02), (w + 0.09, 0.05, 0.1), frame)
    p.box((0, 0, 0.022), (0.026, h, 0.03), frame); p.box((0, 0, 0.022), (w, 0.026, 0.03), frame); p.box((0, -h / 2 - 0.05, 0.05), (w + 0.16, 0.05, 0.14), ST2)
    if shutter:
        for s in (-1, 1): p.box((s * (w / 2 + 0.12), 0, 0.02), (0.17, h, 0.04), shutter); p.box((s * (w / 2 + 0.12), 0, 0.045), (0.17, 0.035, 0.02), shutter, tone=0.75)
    p.at(); luz.at()


# ------------------------------------------------------------------ el árbol abuelo
def grandpa():
    S_ = 2.25; seed = 21
    def body(name, winter):
        p = Obra(name, 5); B = Bulto(0.22, 0.075, 0.035, 4.2); r = random.Random(4)
        B.tube('t', (0, -0.1, 0), (0.05, 1.3, 0), 0.95, 0.66, BARK); B.tube('t', (0.05, 1.3, 0), (-0.06, 2.9, 0), 0.66, 0.5, BARK)
        for i in range(8):  # raíces que serpentean
            a = i / 8 * TAU + 0.25 + r.uniform(-.12, .12); L = 1.55 + r.random() * 0.5; b = a + r.uniform(-.35, .35)
            if abs(math.sin(a) - 1) < 0.12: continue  # deja sitio a la puerta
            m = (math.cos(a) * 1.0, 0.2, math.sin(a) * 1.0); B.tube('t', (math.cos(a) * 0.45, 0.85, math.sin(a) * 0.45), m, 0.32, 0.23, BARK); B.tube('t', m, (math.cos(b) * L, -0.05, math.sin(b) * L), 0.23, 0.1, BARK, 0.12)
        tips = []
        for y, a, L, up, g in [(2.3, 0.35, 1.8, 1.25, 0.24), (2.45, 1.75, 1.35, 1.5, 0.22), (2.2, 2.9, 1.9, 1.2, 0.25), (2.5, 4.1, 1.5, 1.5, 0.22), (2.4, 5.3, 1.7, 1.35, 0.22), (2.75, 0.95, 0.95, 1.95, 0.25), (2.75, 3.6, 0.7, 2.05, 0.23)]:
            d = V(math.cos(a), 0, math.sin(a)); q = V(0, y, 0); m = q + d * L * 0.55 + V(0, up * 0.35, 0); e = q + d * L + V(0, up, 0); B.tube('t', q, m, g, g * 0.72, BARK); B.tube('t', m, e, g * 0.72, g * 0.26, BARK, 0.1); tips.append((m, e, g * 0.5))
            if winter:
                for s in (-1, 1): f = m + (e - m) * 0.3; h = f + (rot(0, s * 0.75, 0) @ d) * L * 0.42 + V(0, up * 0.55, 0); B.tube('t', f, h, g * 0.5, 0.055, BARK, 0.08); tips.append((f, h, g * 0.36))
        P, N, F, _ = B.mesh(1400 if winter else 820); G = B.ao(P, N, 0.5); ang = np.arctan2(P[:, 2], P[:, 0])
        t = (0.6 + 0.42 * G) * (1 + 0.13 * np.sin(ang * 13 + 1.6 * np.sin(P[:, 1] * 2.3)) + 0.05 * np.sin(P[:, 1] * 9 + ang * 3)); C = np.array(lin('#94694a'))[None] * t[:, None]
        g = np.clip((N[:, 1] - 0.35) * 2.2, 0, 1) * np.clip(1.5 - P[:, 1], 0, 1) * (0.75 + 0.25 * np.sin(P[:, 0] * 9 + P[:, 2] * 7)); C = C * (1 - g[:, None]) + np.array(lin(MOSS))[None] * g[:, None]  # musgo en las raíces
        p.add(P, N, C, F, 0.0)
        z = B.surf((0, 0.55, 0), (0, 0, 1))[0][2]; p.at((-0.1, 0, 0), (0, 0, z + 0.05)); door(p, 0.0, 0.52, 0.94, '#b5713c', 0.05, W); p.box((0, 0.03, 0.2), (0.85, 0.09, 0.34), ST2, wob=0.02); p.box((0.05, 0.0, 0.5), (0.62, 0.05, 0.28), ST, wob=0.02); p.at()
        luz = Obra(name + '.luz')
        for (x, y, rr) in ((0.36, 1.62, 0.15), (-0.3, 1.95, 0.12)):  # ojos de buey
            q, n = B.surf((0, y, 0), (x, 0, 0.85)); R = (0, math.atan2(n[0], n[2]), 0); p.at(R, q + n * 0.015); luz.at(R, q + n * 0.03)
            for i in range(10): a, b = i / 10 * TAU, (i + 1) / 10 * TAU; luz.tri([(0, 0, 0), (math.cos(a) * rr, math.sin(a) * rr, 0), (math.cos(b) * rr, math.sin(b) * rr, 0)], WHITE, 1, (0, 0, 1), 0.0)
            p.tube([(math.cos(i / 10 * TAU) * rr, math.sin(i / 10 * TAU) * rr, 0.02) for i in range(11)], 0.035, W, 5, caps=False); p.box((0, 0, 0.03), (rr * 1.9, 0.025, 0.02), W3); p.box((0, 0, 0.03), (0.025, rr * 1.9, 0.02), W3)
        p.at()
        for k, (a, y, s) in enumerate(((0.55, 0.95, 0.2), (0.75, 1.15, 0.15), (2.55, 0.8, 0.18), (2.7, 1.05, 0.13), (3.9, 1.1, 0.2))):  # setas yesqueras
            q, n = B.surf((0, y, 0), (math.cos(a), 0, math.sin(a))); p.ball(q, (s, s * 0.32, s), '#e9b16c' if k % 2 else '#d98a4e', 9, 2, y0=0.0); p.ball(q, (s * 0.95, s * 0.1, s * 0.95), '#f7e6c8', 9, 2, tone=0.9)
        # columpio de rueda en la rama derecha
        b = tips[0][0] + (tips[0][1] - tips[0][0]) * 0.25; e = V(b[0] + 0.02, 0.62, b[2]); p.tube([b, e + V(0, 0.27, 0)], 0.018, '#e0cda0', 5, caps=False); p.tube([e + V(math.cos(i / 12 * TAU) * 0.25, math.sin(i / 12 * TAU) * 0.25, 0) for i in range(13)], 0.085, '#3a3a44', 7, caps=False)
        # casita de pájaros
        q, n = B.surf((0, 2.05, 0), (-0.75, 0, 0.65)); p.at((0, math.atan2(n[0], n[2]), 0), q + n * 0.12); p.box((0, 0, 0), (0.24, 0.26, 0.2), '#d9696a')
        for s in (-1, 1): p.box((s * 0.09, 0.19, 0), (0.24, 0.03, 0.28), '#f6efe6', (0, 0, -s * 0.75))
        p.ball((0, 0.02, 0.1), (0.05, 0.05, 0.015), '#2b1c14', 8, 4); p.tube([(0, -0.07, 0.1), (0, -0.07, 0.17)], 0.012, W2, 4); p.at()
        for i, (x, z_, s) in enumerate(((0.95, 1.45, 0.1), (1.12, 1.28, 0.07), (-0.95, 1.4, 0.09), (-1.5, 0.55, 0.11), (1.65, -0.35, 0.09))): p.mushroom((x, 0, z_), s, ('#d9463c', '#e88a4a')[i % 3 == 2])
        for i, (x, z_) in enumerate(((0.62, 1.5), (-0.6, 1.55), (1.45, 0.75), (-1.3, 1.05), (-1.65, -0.5), (1.2, -1.35))): p.tuft((x, 0, z_)); p.flower((x + 0.12, 0, z_ + 0.05), ('#f48aa8', '#ffe27a', '#c9a6f0')[i % 3])
        return p, luz, tips
    puffs = [((0, 1.62, 0), (0.62, 0.42, 0.6)), ((0.72, 1.5, 0.2), (0.42, 0.32, 0.4)), ((-0.76, 1.48, 0.14), (0.44, 0.33, 0.42)), ((0.26, 1.42, 0.68), (0.38, 0.28, 0.36)), ((-0.36, 1.52, -0.62), (0.44, 0.33, 0.4)), ((0.44, 1.56, -0.56), (0.4, 0.32, 0.38)), ((-0.4, 1.56, 0.6), (0.36, 0.28, 0.34)), ((0.14, 1.98, 0.08), (0.46, 0.34, 0.44)), ((-0.36, 1.92, -0.12), (0.36, 0.28, 0.35))]
    p, luz, tips = body('arbol', False); p.ao(0.8, 0.6); c = Pieza('c'); pts = crown(c, puffs, 420, 230, 0.21, seed); c.v = [tuple(V(*v) * S_) for v in c.v]; p.merge(c)
    w, _, tp = body('arbol.inv', True); twigs(w, tp, 9, 5); w.ao(0.8, 0.6)
    r = random.Random(3); f = Obra('arbol.pri')
    for i, (q, n) in enumerate(pts):
        if n[1] < -0.2 or i % 3: continue
        q = q * S_ + n * 0.1; t = np.cross(n, [0.3, 1, 0.2]); t /= np.linalg.norm(t); u = np.cross(n, t); s = 0.075; f.tri([q + t * s, q + u * s, q - t * s, q - u * s], '#fff3e0', 1, n + V(0, 0.5, 0), 0.0)
    o = Obra('arbol.oto')
    for i in range(46): a = i * 2.39996; d = 1.3 + 1.5 * math.sqrt(r.random()); leaf(o, V(math.cos(a) * d, 0.02 + r.random() * 0.015, math.sin(a) * d), (0, 1, 0), 0.13 + r.random() * 0.04, a * 3, tone=0.82 + r.random() * 0.3, lift=0.03)
    return [p, luz, w, f, o]


# ------------------------------------------------------------------ el faro
def lighthouse():
    p, luz, g = Obra('faro', 2), Obra('faro.luz'), Obra('faro.cristal'); RED, WH = '#cf4238', '#f7f0e4'
    R = lambda y: 0.74 + 0.36 * (1 - (y - 0.55) / 4.6) ** 1.7 if y < 5.15 else 0.74  # se estrecha con curva
    ys = [0.95, 1.3, 1.65, 2.35, 3.05, 3.75, 4.45, 5.15]; col = [WH, WH, RED, WH, RED, WH, RED]
    p.lathe([(R(y), y, col[min(i, 6)]) for i, y in enumerate(ys)], 26, WH)
    for y in ys[2:-1]: p.lathe([(R(y) + 0.004, y - 0.03, '#e4d9c6'), (R(y) + 0.03, y - 0.015, '#e4d9c6'), (R(y) + 0.03, y + 0.015, '#e4d9c6'), (R(y), y + 0.03)], 26, WH)
    front = lambda a: abs((a - PI / 2 + PI) % TAU - PI) < 0.3
    p.ring_stones(1.17, 0.42, 0.28, 18, 0.24, skip=front); p.ring_stones(1.13, 0.69, 0.27, 18, 0.24, skip=front); p.lathe([(1.2, 0.95), (1.0, 1.0)], 18, ST2)
    # peñasco: rocas grandes y losa
    q = rock('r', 6, [(1.25, -0.75, 0.75, 0.8, 14, 0.07), (-1.35, -0.55, 0.85, 0.72, 14, 0.07), (-0.2, -1.45, 0.8, 0.85, 14, 0.07), (1.55, 0.5, 0.55, 0.5, 12, 0.05), (-1.45, 0.75, 0.55, 0.46, 12, 0.05), (0.75, 1.5, 0.3, 0.24, 9, 0), (2.0, -0.2, 0.3, 0.26, 9, 0)])
    q.c = [(*(np.array(c[:3]) * lin('#a79e92')), 0.0) if c[3] else c for c in q.c]; p.merge(q)
    p.lathe([(1.75, -0.05), (1.62, 0.36), (1.5, 0.44), (0.9, 0.44)], 11, '#b3a998')
    for i in range(3): p.box((0, 0.36 - i * 0.13, 1.55 + i * 0.24), (0.86 + i * 0.1, 0.14, 0.32), (ST2, ST, ST2)[i], wob=0.012)
    p.at((-0.055, 0, 0), (0, 0, 1.13)); door(p, 0.06, 0.52, 0.98, '#3f7f8c', 0.44); p.at()
    for y, a in ((2.0, 1.25), (2.75, 2.2), (3.4, 0.55), (4.1, 1.55)): d = V(math.cos(a), 0, math.sin(a)); window(p, luz, (0, PI / 2 - a, 0), d * (R(y) - 0.012) + V(0, y, 0), 0.24, 0.36, W3)
    # galería con ménsulas y barandilla
    for i in range(12): a = i / 12 * TAU; d = V(math.cos(a), 0, math.sin(a)); p.beam(d * 0.7 + V(0, 4.88, 0), d * 1.0 + V(0, 5.16, 0), 0.07, 0.07, IRON)
    p.lathe([(0.74, 5.12), (1.07, 5.17), (1.1, 5.2), (1.1, 5.27), (1.06, 5.29), (0.5, 5.29)], 24, IRON)
    for i in range(16): a = i / 16 * TAU; d = V(math.cos(a), 0, math.sin(a)) * 1.03; p.beam(d + V(0, 5.28, 0), d + V(0, 5.66, 0), 0.025, 0.025, '#e9e2d4')
    for y in (5.47, 5.67): p.tube([(math.cos(i / 24 * TAU) * 1.03, y, math.sin(i / 24 * TAU) * 1.03) for i in range(25)], 0.02 if y < 5.6 else 0.03, '#e9e2d4', 4, caps=False)
    # linterna: zócalo, montantes, óptica, cúpula y veleta
    p.lathe([(0.56, 5.28), (0.56, 5.5), (0.6, 5.52), (0.5, 5.55)], 16, RED)
    for i in range(8):
        a, b = i / 8 * TAU, (i + 1) / 8 * TAU; d = V(math.cos(a), 0, math.sin(a)) * 0.54; e = V(math.cos(b), 0, math.sin(b)) * 0.54; p.beam(d + V(0, 5.5, 0), d + V(0, 6.2, 0), 0.04, 0.04, IRON)
        g.tri([d * 0.98 + V(0, 5.52, 0), e * 0.98 + V(0, 5.52, 0), e * 0.98 + V(0, 6.2, 0), d * 0.98 + V(0, 6.2, 0)], WHITE, 1, d + e, 0.0)
    luz.lathe([(0.1, 5.58), (0.25, 5.68), (0.3, 5.84), (0.25, 6.0), (0.1, 6.1)], 12, WHITE); p.tube([(0, 5.5, 0), (0, 5.6, 0)], 0.12, IRON, 8)
    p.lathe([(0.5, 6.16, IRON), (0.72, 6.19, IRON), (0.72, 6.24, RED), (0.6, 6.44, RED), (0.36, 6.62, RED), (0.1, 6.72, IRON), (0.05, 6.8, IRON), (0, 6.82)], 18, RED)
    for i in range(9): a = i / 9 * TAU; d = V(math.cos(a), 0, math.sin(a)); p.tube([d * 0.71 + V(0, 6.25, 0), d * 0.6 + V(0, 6.455, 0), d * 0.36 + V(0, 6.635, 0), d * 0.09 + V(0, 6.73, 0)], 0.014, '#a8322b', 4, caps=False)
    p.ball((0, 6.86, 0), 0.075, GOLD, 8, 5); p.tube([(0, 6.9, 0), (0, 7.3, 0)], 0.014, IRON, 4); p.beam((-0.2, 7.12, 0), (0.22, 7.12, 0), 0.02, 0.02, IRON); p.tri([(0.2, 7.2, 0), (0.36, 7.12, 0), (0.2, 7.04, 0)], IRON, 1, (0, 0, 1), 0.0); p.tri([(-0.32, 7.22, 0), (-0.16, 7.12, 0), (-0.32, 7.02, 0)], IRON, 1, (0, 0, 1), 0.0)
    # salvavidas, bidones y cabo
    a = 0.95; d = V(math.cos(a), 0, math.sin(a)); p.at((0, PI / 2 - a, 0), d * 1.1 + V(0, 1.32, 0))
    for k in range(8): p.tube([(math.cos((k + j / 3) / 8 * TAU) * 0.15, math.sin((k + j / 3) / 8 * TAU) * 0.15, 0) for j in range(4)], 0.042, WH if k % 2 else '#e8703a', 6, caps=False)
    p.at(); p.lathe([(0.17, 0.44), (0.2, 0.62), (0.17, 0.84), (0, 0.85)], 10, W, c=(-0.75, 0, 1.12))
    for y in (0.52, 0.74): p.lathe([(0.196, y), (0.196, y + 0.04)], 10, IRON, c=(-0.75, 0, 1.12))
    p.tuft((1.2, 0, 1.55)); p.tuft((-1.05, 0, 1.62)); return [p.ao(1.0, 0.72), luz, g]


# ------------------------------------------------------------------ el santuario del río
def shrine():
    p, luz = Obra('santuario', 3), Obra('santuario.luz'); RED, DK = '#d0453a', '#33272a'
    for i in range(7):  # basamento de losas irregulares
        for j in range(5): x, z = (i - 3) * 0.41, (j - 2) * 0.43 - 0.1; p.box((x, 0.08, z), (0.395, 0.17 + 0.02 * ((i * 3 + j) % 3), 0.415), (ST, ST2, ST3, ST)[(i * 5 + j * 3) % 4], wob=0.012, tone=0.95 + 0.08 * ((i + j) % 2), taper=0.95)
    for i in range(5):
        for j in range(3): p.box(((i - 2) * 0.33, 0.23, (j - 1) * 0.33 - 0.48), (0.32, 0.14, 0.32), (ST2, ST)[(i + j) % 2], wob=0.008, taper=0.95)
    for x, z, s in ((-1.3, 0.72, 0.16), (1.25, -0.9, 0.2), (-1.2, -0.95, 0.18), (1.34, 0.4, 0.12)): p.ball((x, 0.15, z), (s, 0.05, s * 0.8), MOSS, 8, 2, y0=0.0)
    # torii
    for s in (-1, 1):
        a, b = V(s * 0.86, 0.15, 0.62), V(s * 0.77, 2.18, 0.62); p.tube([a, a + (b - a) * 0.5, b], [0.105, 0.098, 0.09], RED, 12); p.lathe([(0.17, 0.15), (0.17, 0.27), (0.12, 0.33)], 12, DK, c=(s * 0.86, 0, 0.62)); p.box((s * 0.78, 2.03, 0.62), (0.25, 0.06, 0.25), DK)
    p.box((0, 1.72, 0.62), (1.98, 0.13, 0.11), RED); p.box((0, 1.93, 0.62), (0.2, 0.3, 0.07), DK); p.box((0, 1.93, 0.662), (0.14, 0.23, 0.01), GOLD)
    n = 10; cy = lambda u: 0.2 * abs(u) ** 2.4
    for i in range(n):
        u, v = -1 + 2 * i / n, -1 + 2 * (i + 1) / n
        for y, h, d, L, c in ((2.13, 0.13, 0.17, 1.2, RED), (2.26, 0.1, 0.26, 1.28, DK)):
            P = lambda q, dy, dz: V(q * L, y + dy + cy(q), 0.62 + dz)
            p.tri([P(u, h, -d / 2), P(v, h, -d / 2), P(v, h, d / 2), P(u, h, d / 2)], c, 1.1, (0, 1, 0), 0.0); p.tri([P(u, 0, -d / 2), P(v, 0, -d / 2), P(v, 0, d / 2), P(u, 0, d / 2)], c, 0.8, (0, -1, 0), 0.0)
            for s in (-1, 1): p.tri([P(u, 0, s * d / 2), P(v, 0, s * d / 2), P(v, h, s * d / 2), P(u, h, s * d / 2)], c, 1, (0, 0, s), 0.0)
            if i in (0, n - 1): q = u if i == 0 else v; p.tri([P(q, 0, -d / 2), P(q, h, -d / 2), P(q, h, d / 2), P(q, 0, d / 2)], c, 1.1, (q, 0, 0), 0.0)
    # cuerda trenzada con papeles
    c = lambda u: V(u * 0.74, 1.6 - 0.17 * (1 - u * u), 0.72); p.tube([c(-1 + i / 6) for i in range(13)], [0.03 + 0.03 * (1 - (i / 6 - 1) ** 2) for i in range(13)], '#e6cf96', 7)
    for u in (-0.6, -0.2, 0.2, 0.6):
        q = c(u) + V(0, -0.04, 0.03)
        for k in range(3): x = 0.035 * (-1) ** k; p.box(q + V(x, -0.05 - k * 0.075, 0), (0.075, 0.08, 0.008), WHITE, (0, 0, 0.35 * (-1) ** k))
    # casita del santuario: plataforma, postes, puertas de celosía y tejado curvo
    z0 = -0.52; p.box((0, 0.38, z0), (1.1, 0.12, 0.86), W2)
    for x in (-0.42, 0.42):
        for z in (-0.28, 0.28): p.box((x, 0.8, z0 + z), (0.08, 0.76, 0.08), RED)
    p.box((0, 0.8, z0 - 0.02), (0.8, 0.74, 0.5), '#f1e4c8'); luz.at((0, 0, 0), (0, 0.78, z0 + 0.245)); luz.tri([(-0.27, -0.3, 0), (0.27, -0.3, 0), (0.27, 0.28, 0), (-0.27, 0.28, 0)], WHITE, 1, (0, 0, 1), 0.0); luz.at()
    for i in range(7): p.box((-0.27 + i * 0.09, 0.78, z0 + 0.255), (0.022, 0.6, 0.02), W3)
    for i in range(5): p.box((0, 0.5 + i * 0.14, z0 + 0.255), (0.58, 0.022, 0.02), W3)
    p.box((0, 1.17, z0), (1.0, 0.07, 0.74), RED); m = 6
    for s in (-1, 1):  # faldones curvos por hiladas
        for k in range(m):
            f = lambda t: (0.06 + 0.66 * t, 1.72 - 0.56 * t ** 0.62); (d0, y0), (d1, y1) = f(k / m), f((k + 1) / m); w0, w1 = 0.62 + 0.13 * k / m, 0.62 + 0.13 * (k + 1) / m; t = 0.94 + 0.1 * (k % 2); lip = 0.035
            for e in range(6):
                a, b = -1 + e / 3, -1 + (e + 1) / 3; L = lambda q, w: 0.07 * abs(q) ** 3; X = [V(a * w0, y0 + L(a, w0), z0 + s * d0), V(b * w0, y0 + L(b, w0), z0 + s * d0), V(b * w1, y1 + lip + L(b, w1), z0 + s * d1), V(a * w1, y1 + lip + L(a, w1), z0 + s * d1)]
                p.tri(X, '#4b6f78', t * (0.95 + 0.1 * ((e + k) % 2)), (0, 1, s * 0.8), 0.0); p.tri([X[3], X[2], X[2] - V(0, lip + 0.02, 0), X[3] - V(0, lip + 0.02, 0)], '#33505a', 1, (0, 0, s), 0.0)
        p.tri([(s * 0.5, 1.2, z0 - 0.42), (s * 0.5, 1.2, z0 + 0.42), (s * 0.5, 1.7, z0)], '#f1e4c8', 0.95, (s, 0, 0), 0.0)
        for q in (-1, 1): p.beam((s * 0.66, 1.72, z0), (s * 0.76, 1.2, z0 + q * 0.74), 0.05, 0.07, W3)
    p.box((0, 1.76, z0), (1.44, 0.1, 0.16), DK)
    for s in (-1, 1): p.ball((s * 0.72, 1.76, z0), (0.04, 0.09, 0.1), GOLD, 7, 4)
    # faroles de piedra
    for s in (-1, 1):
        c0 = V(s * 1.17, 0.16, 0.42); L = lambda pr, n, col: p.lathe([(a, b) for a, b in pr], n, col, c=c0)
        L([(0.2, 0), (0.2, 0.08), (0.1, 0.13), (0.085, 0.5), (0.19, 0.57), (0.19, 0.63), (0, 0.63)], 6, ST2); L([(0.3, 0.84), (0.26, 0.9), (0.12, 1.01), (0.06, 1.03), (0.075, 1.09), (0, 1.17)], 6, ST); L([(0.05, 0.83), (0.3, 0.84)], 6, ST3)
        for k in range(4): a = k * PI / 2 + PI / 4; p.box(c0 + V(math.cos(a) * 0.15, 0.735, math.sin(a) * 0.15), (0.05, 0.22, 0.05), ST2)
        luz.box(c0 + V(0, 0.735, 0), (0.17, 0.2, 0.17), WHITE)
    # ofrendas
    p.lathe([(0.05, 0.16), (0.12, 0.18), (0.16, 0.26), (0.14, 0.26), (0.0, 0.22)], 10, '#6f93b8', c=(0, 0.02, 0.1))
    for i in range(6): a = i * 1.05; p.flower((math.cos(a) * 0.07, 0.24, 0.1 + math.sin(a) * 0.07), ('#f48aa8', '#ffe27a', '#ffffff', '#c9a6f0')[i % 4], 0.09, 0.05)
    p.ball((0.3, 0.22, 0.12), 0.06, '#e8883a', 7, 5); p.ball((0.4, 0.22, 0.06), 0.06, '#e8883a', 7, 5); p.ball((0.35, 0.31, 0.09), 0.055, '#e8883a', 7, 5)
    for i, z in enumerate((1.25, 1.62, 2.0)): p.lathe([(0.3, 0), (0.29, 0.05), (0, 0.06)], 7, (ST2, ST, ST2)[i], c=((-1) ** i * 0.09, 0, z))
    for x, z in ((-1.45, 0.95), (1.4, -1.1), (-1.5, -0.6), (0.7, 1.05)): p.tuft((x, 0, z))
    for i, (x, z) in enumerate(((-1.2, 1.08), (1.15, 1.05), (1.5, 0.75), (-1.55, 0.3))): p.flower((x, 0, z), ('#f48aa8', '#ffffff', '#c9a6f0')[i % 3], 0.2, 0.06)
    return [p.ao(0.8, 0.72), luz]


# ------------------------------------------------------------------ el barco encallado
def wreck():
    p, vela = Obra('barco', 7), Obra('vela'); L = 2.05; OLD, TEAL = '#a07a58', '#4d8f92'
    wid = lambda t: 0.8 * (1 - max(t, 0) ** 2.3) * (1 - 0.3 * max(-t, 0) ** 2) + 0.015; top = lambda t: 1.02 + 0.42 * max(t, 0) ** 2 + 0.34 * max(-t, 0) ** 2.2; keel = lambda t: 0.5 * max(t, 0) ** 3.2
    def S(t, v, s, off=0.0):  # v: 0 quilla … 1 borda
        a = v ** 0.8 * PI / 2; w = max(wid(t) - off, 0.004); return V(t * L + 0.1 * max(t, 0) * v, keel(t) + off + (top(t) - keel(t) - off) * (1 - math.cos(a)) ** 0.9, s * w * math.sin(a) ** 0.75)
    p.at((0.24, 0, 0.13), (0, -0.2, -0.05)); vela.at((0.24, 0, 0.13), (0, -0.2, -0.05)); nT, nV = 14, 7
    hole = lambda i, j, s: s > 0 and ((6 <= i <= 8 and 2 <= j <= 5) or (i == 9 and j in (3, 4)) or (i == 5 and j == 4)) or (s < 0 and i in (3, 4) and j == 6)
    for s in (-1, 1):
        for j in range(nV):
            for i in range(nT):
                if hole(i, j, s): continue
                t0, t1 = -1 + 2 * i / nT, -1 + 2 * (i + 1) / nT; g = 0.012; col = TEAL if j == nV - 2 else (OLD if j < nV - 1 else W2); tn = 0.86 + 0.24 * ((i // 3 * 5 + j * 3) % 5) / 4
                X = [S(t0, j / nV + g, s), S(t1, j / nV + g, s), S(t1, (j + 1) / nV - g, s), S(t0, (j + 1) / nV - g, s)]; n = np.cross(X[1] - X[0], X[3] - X[0]); n = n * (1 if n[2] * s > 0 or n[1] < 0 and j == 0 else -1); p.tri(X, col, tn * (0.75 if j == 0 else 1), n, 0.0)
                Y = [S(t0, j / nV, s, 0.05), S(t1, j / nV, s, 0.05), S(t1, (j + 1) / nV, s, 0.05), S(t0, (j + 1) / nV, s, 0.05)]; p.tri(Y, W3, 0.8, -n, 0.0)
        for i in range(nT):  # regala
            t0, t1 = -1 + 2 * i / nT, -1 + 2 * (i + 1) / nT
            if not (s < 0 and i in (3, 4)): p.beam(S(t0, 1, s) + V(0, 0.02, 0), S(t1, 1, s) + V(0, 0.02, 0), 0.11, 0.06, W, 0.95 + 0.1 * (i % 2))
    for t in (-0.2, -0.03, 0.12, 0.27, 0.42): p.tube([S(t, v, 1, 0.045) for v in (0.05, 0.25, 0.45, 0.65, 0.85, 1.0)], [0.045] * 5 + [0.035], '#c39a6c', 5)  # cuadernas a la vista
    p.beam((-L * 0.98, 0.02, 0), (L * 0.6, 0.02, 0), 0.1, 0.14, W3); p.tube([S(t, 0, 1) + V(0.05, 0, 0) for t in (0.6, 0.8, 0.92, 1.0)] + [S(1, 1, 1) + V(0.06, 0.16, 0)], 0.055, W3, 6)
    w = wid(-1); X = [S(-1, v, -1) for v in (1, .7, .45, .2, 0)] + [S(-1, v, 1) for v in (.2, .45, .7, 1)]  # espejo de popa
    for i in range(1, len(X) - 1): p.tri([X[0], X[i], X[i + 1]], OLD, 0.95, (-1, 0, 0), 0.0)
    for s in (-1, 1): p.box((-L - 0.03, 1.0, s * 0.24), (0.06, 0.24, 0.26), GOLD, tone=0.85); p.box((-L - 0.05, 1.0, s * 0.24), (0.05, 0.17, 0.19), '#33434a')
    p.box((-L - 0.04, 1.32, 0), (0.08, 0.08, 1.0), GOLD, tone=0.8)
    # cubierta de tablas, con huecos junto a la brecha
    for i in range(24):
        t = -0.94 + i * 0.076; y = 0.76 + (0.2 if t < -0.45 else 0); h = wid(t) * 0.93
        if i in (13, 16, 17, 19): continue
        a, b = (-h, h) if i not in (12, 14, 15, 18) else (-h, h * (-0.1 + 0.3 * (i % 3))); p.box((t * L, y, (a + b) / 2), (0.142, 0.04, b - a), ('#b8906a', '#a68060', '#c49c72')[i % 3], (0, 0.03 * ((i % 3) - 1), 0), wob=0.008)
    p.box((-0.45 * L, 0.86, 0), (0.05, 0.22, 1.5), OLD)
    # camarote de popa, timón
    p.box((-1.5, 1.2, 0), (0.62, 0.5, 0.86), '#c7a27a'); p.box((-1.5, 1.49, 0), (0.78, 0.07, 1.02), TEAL, (0, 0, 0.04)); p.box((-1.18, 1.15, 0.0), (0.02, 0.4, 0.26), W3)
    for s in (-1, 1): p.at((0.24, 0, 0.13), (0, -0.2, -0.05)); p.ball((-1.5, 1.24, s * 0.435), (0.1, 0.1, 0.02), GOLD, 9, 4); p.ball((-1.5, 1.24, s * 0.445), (0.07, 0.07, 0.02), '#33434a', 9, 4)
    # palo partido, verga y vela rota
    m0, m1 = V(0.3, 0.5, 0), V(0.2, 2.5, 0.05); p.tube([m0, (m0 + m1) / 2, m1], [0.085, 0.075, 0.062], '#b88b5d', 8)
    for k in range(5): a = k / 5 * TAU; p.tri([m1 + V(math.cos(a), 0, math.sin(a)) * 0.06, m1 + V(math.cos(a + 1.2), 0, math.sin(a + 1.2)) * 0.06, m1 + V(math.cos(a + .6) * 0.04, 0.16 + 0.08 * (k % 2), math.sin(a + .6) * 0.04)], '#dcb98a', 1, (math.cos(a + .6), 0.2, math.sin(a + .6)), 0.0)
    for y in (0.95, 1.95): p.lathe([(0.1, y), (0.1, y + 0.06)], 8, IRON, c=(0.3 - 0.05 * (y - 0.5), 0, 0))
    p.tube([(0.26, 2.12, -0.85), (0.24, 2.0, 0), (0.22, 1.78, 0.8)], [0.035, 0.05, 0.035], '#9c7350', 6)
    top_ = lambda u: V(0.25, 2.1 - 0.19 * (u + 0.5) - 0.03, -0.78 + 1.5 * u); nu, nv = 9, 5; low = [0.75, 0.95, 0.9, 1.0, 0.55, 0.35, 0.72, 0.9, 0.62, 0.7]
    Q = lambda i, j: top_(i / nu) + V(0.05 + 0.26 * math.sin(j / nv * PI * 0.75) * math.sin((i + 0.6) / (nu + 1) * PI), -1.05 * low[i] * j / nv, 0)
    for i in range(nu):
        for j in range(nv):
            if (i, j) in ((3, 2), (6, 1)): continue
            c = '#efe3cc' if i % 3 else '#d98f7a'; vela.tri([Q(i, j), Q(i + 1, j), Q(i + 1, j + 1), Q(i, j + 1)], c, 0.95 + 0.06 * (j % 2), (1, 0.25, 0), 0.0)
    p.tube([(0.2, 2.4, 0.04), (1.1, 1.75, 0.1), (2.15, 1.42, 0)], 0.014, '#d8c79c', 4, caps=False); p.tube([(0.2, 2.4, 0.04), (-0.6, 1.8, -0.4), (-1.2, 1.4, -0.68)], 0.014, '#d8c79c', 4, caps=False)
    p.tube([(1.85, 1.3, 0), (2.75, 1.72, 0)], [0.06, 0.035], '#b88b5d', 6)  # bauprés
    p.ball((0.98, 1.0, -0.3), (0.15, 0.12, 0.15), '#d8c79c', 9, 4, y0=0.0); p.at()
    # playa: arena, ancla, barril, cofre, cangrejo de conchas
    for x, z, a, b, h in ((0.1, 0.75, 1.9, 0.75, 0.2), (0.0, -0.7, 1.9, 0.7, 0.26), (-2.0, 0.1, 0.75, 0.8, 0.22), (1.9, 0.1, 0.8, 0.75, 0.2)):
        N_ = 14; P_ = lambda k, q: V(x + math.cos(k / N_ * TAU) * a * q * (1 + 0.08 * math.sin(k * 2.3)), h * (1 - q * q) + 0.004, z + math.sin(k / N_ * TAU) * b * q * (1 + 0.08 * math.sin(k * 2.3)))
        for k in range(N_):
            for q0, q1 in ((0, 0.45), (0.45, 0.8), (0.8, 1.0)): X = [P_(k, q0), P_(k + 1, q0), P_(k + 1, q1), P_(k, q1)]; p.tri(X[1:] if q0 == 0 else X, '#ead6a6', [1.04 - 0.06 * q0] * (3 if q0 == 0 else 4), (math.cos(k / N_ * TAU) * q1 * 0.4, 1, math.sin(k / N_ * TAU) * q1 * 0.4), 0.0)
    p.at((0.35, 0.4, -0.5), (1.55, 0.3, 1.05)); p.tube([(0, 0, 0), (0, 0.72, 0)], 0.035, '#5b6470', 6); p.tube([(math.cos(a) * 0.32, 0.27 - math.sin(a) * 0.3, 0) for a in np.linspace(0.1, PI - 0.1, 8)], [0.02] + [0.04] * 6 + [0.02], '#5b6470', 6); p.box((0, 0.6, 0), (0.42, 0.05, 0.05), W2); p.tube([(math.cos(a) * 0.075, 0.79 + math.sin(a) * 0.075, 0) for a in np.linspace(0, TAU, 9)], 0.018, '#5b6470', 5, caps=False)
    for s in (-1, 1): p.ball((s * 0.32, 0.28, 0), (0.05, 0.08, 0.05), '#5b6470', 5, 3)
    p.at(); p.at((PI / 2 - 0.1, 0.5, 0), (-1.25, 0.24, 1.2)); p.lathe([(0, -0.26), (0.17, -0.26), (0.215, 0), (0.17, 0.26), (0, 0.26)], 11, W)
    for y in (-0.17, 0.13): p.lathe([(0.2, y), (0.2, y + 0.05)], 11, IRON)
    p.at((0, 0.35, 0.05), (0.3, 0.14, 1.32)); p.box((0, 0.13, 0), (0.52, 0.28, 0.34), W2); p.box((0, 0.42, -0.2), (0.54, 0.12, 0.34), W2, (-1.0, 0, 0))
    for x in (-0.19, 0.19): p.box((x, 0.13, 0), (0.05, 0.3, 0.36), GOLD, tone=0.85)
    p.box((0, 0.2, 0.18), (0.08, 0.1, 0.03), GOLD); p.ball((0, 0.27, 0), (0.22, 0.09, 0.13), GOLD, 9, 3, y0=0.0)
    for i in range(6): p.lathe([(0.04, 0), (0.04, 0.015), (0, 0.016)], 6, GOLD, c=(0.3 + 0.09 * (i % 3), 0.0 - 0.02 * i, 0.12 + 0.07 * (i % 2)))
    p.at(); p.tuft((-1.75, 0.05, 0.95), col='#8fae5a'); p.tuft((2.3, 0.02, 0.6), col='#8fae5a'); p.tuft((-0.9, 0.05, -1.2), col='#8fae5a')
    # estrella de mar
    for k in range(5): a = k / 5 * TAU; c = V(-0.45, 0.17, 1.28); d = V(math.cos(a), 0, math.sin(a)); e = V(-d[2], 0, d[0]); p.tri([c + d * 0.13, c + (d + e * 0.9) * 0.05 + V(0, 0.02, 0), c + V(0, 0.035, 0), c + (d - e * 0.9) * 0.05 + V(0, 0.02, 0)], '#e8704f', 1, (0, 1, 0), 0.0)
    return [p.ao(0.9, 0.7), vela]


# ------------------------------------------------------------------ el molino
def windmill():
    p, luz, a_ = Obra('molino', 9), Obra('molino.luz'), Obra('aspas'); PL = '#efe3cd'
    R = lambda y: 1.32 - 0.155 * (y - 0.6) + 0.02 * (y - 0.6) ** 2
    front = lambda a: abs((a - PI / 2 + PI) % TAU - PI) < 0.24
    for k, y in enumerate((0.0, 0.2, 0.4)): p.ring_stones(1.42 - k * 0.03, y, 0.21, 20, 0.22, skip=front)
    p.lathe([(1.47, 0.6), (1.28, 0.65)], 20, ST2); p.lathe([(R(y), y) for y in (0.05, 0.6, 1.2, 1.8, 2.4, 2.86)], 24, PL)
    r = random.Random(5)
    for i in range(24):  # piedras asomando entre el revoco
        a = r.random() * TAU; y = 0.8 + r.random() * 1.9
        if front(a) and y < 2.45: continue
        q = R(y) + 0.0; p.box((math.cos(a) * q, y, math.sin(a) * q), (0.05, 0.1 + r.random() * 0.05, 0.16 + r.random() * 0.1), (ST2, '#cbb89a', ST)[i % 3], (0, -a, 0), wob=0.012, skip=((0, -1),))
    for y in (1.72,): p.lathe([(R(y) + 0.003, y - 0.05), (R(y) + 0.045, y - 0.035), (R(y) + 0.04, y + 0.035), (R(y) - 0.01, y + 0.05)], 24, W2)
    p.lathe([(R(2.8), 2.76, W2), (R(2.8) + 0.1, 2.82, W2), (R(2.8) + 0.1, 2.9, W2), (0.8, 2.92)], 24, W2)
    # caperuza de tejas de madera, con un cono oscuro debajo que cierra las juntas
    p.lathe([(1.2 * (1 - t) ** 0.82, 2.82 + 1.3 * t ** 0.92) for t in (0, 0.2, 0.4, 0.6, 0.8, 1)], 16, '#6e3428')
    rows_ = 8; prof = lambda t: (1.24 * (1 - t) ** 0.82 + 0.02, 2.84 + 1.32 * t ** 0.92)
    for k in range(rows_):
        (r0, y0), (r1, y1) = prof(k / rows_), prof((k + 1.25) / rows_ if k < rows_ - 1 else 1); n = max(7, round(24 * (1 - 0.72 * k / rows_)))
        for i in range(n):
            a, b = (i + 0.5 * (k % 2)) / n * TAU, (i + 1 + 0.5 * (k % 2)) / n * TAU; m = (a + b) / 2; dr = 0.03 + 0.02 * r.random(); D = lambda q, rr, y: V(math.cos(q) * rr, y, math.sin(q) * rr); tn = r.uniform(0.84, 1.14); g = (b - a) * 0.03
            up = V(math.cos(m), 1.0, math.sin(m)); p.tri([D(a + g, r0 + dr, y0), D(b - g, r0 + dr, y0), D(b - g, r1, y1), D(a + g, r1, y1)], ('#b2563f', '#a84d3a', '#bd6246')[(i * 5 + k) % 3], [0.94 * tn, 0.94 * tn, 0.8 * tn, 0.8 * tn], up, 0.0)
            p.tri([D(a + g, r0 + dr, y0), D(b - g, r0 + dr, y0), D(b - g, r0 - 0.02, y0 - 0.035), D(a + g, r0 - 0.02, y0 - 0.035)], '#7d3a2c', 1, V(math.cos(m), -0.6, math.sin(m)), 0.0)
    p.ball((0, 4.2, 0), (0.08, 0.1, 0.08), GOLD, 8, 5)
    p.at((-0.1, 0, 0), (0, 0, 1.34)); door(p, 0.06, 0.64, 1.18, '#7f5233', 0.12); p.at()
    for i in range(2): p.box((0, 0.1 - i * 0.05, 1.62 + i * 0.27), (1.0 + i * 0.16, 0.12 - i * 0.03, 0.34), (ST2, ST)[i], wob=0.012)
    window(p, luz, (-0.13, 0, 0), (0, 2.1, R(2.1) - 0.005), 0.36, 0.4, W3)
    for a, y in ((0.1, 1.35), (2.75, 1.4), (4.4, 1.9)): window(p, luz, (0, PI / 2 - a, 0), (math.cos(a) * (R(y) - 0.012), y, math.sin(a) * (R(y) - 0.012)), 0.32, 0.4, W3, '#4f8a78')
    # buhardilla del eje
    p.box((0, 3.06, 0.86), (0.44, 0.4, 0.5), W2)
    for s in (-1, 1): p.box((s * 0.15, 3.32, 0.88), (0.42, 0.05, 0.62), '#a84d3a', (0, 0, -s * 0.62))
    p.tube([(0, 3.0, 0.8), (0, 3.0, 1.42)], 0.085, W3, 10)
    # viga de orientar por detrás
    p.beam((0.12, 2.95, -0.9), (0.45, 0.5, -1.75), 0.09, 0.09, W3); p.beam((-0.12, 2.95, -0.9), (0.35, 0.8, -1.65), 0.07, 0.07, W3)
    # aspas: largueros, celosía y lona recogida a medias (centro en el origen, giran en Z)
    for k in range(4):
        a_.at((0, 0, k * PI / 2)); a_.beam((0, 0.05, 0), (0, 2.02, 0.0), 0.075, 0.075, W3); wd = 0.42
        for i in range(9): y = 0.42 + i * 0.195; a_.beam((-0.09, y, 0.02), (wd, y, 0.055), 0.024, 0.03, W)
        for x in (-0.09, 0.17, wd): a_.beam((x, 0.38, 0.03 + 0.06 * max(x, 0)), (x, 2.02, 0.03 + 0.06 * max(x, 0)), 0.026, 0.026, W)
        for i in range(7): y0, y1 = 0.42 + i * 0.226, 0.42 + (i + 1) * 0.226; b = 0.05 + 0.035 * math.sin((i + 0.5) / 7 * PI); a_.tri([(0.01, y0, b), (wd - 0.01, y0, b + 0.03), (wd - 0.01, y1, b + 0.03), (0.01, y1, b)], '#fbf3e2' if (i != 5) else '#d9695a', 1, (0.1, 0, 1), 0.0); a_.tri([(0.01, y0, b - 0.012), (wd - 0.01, y0, b + 0.018), (wd - 0.01, y1, b + 0.018), (0.01, y1, b - 0.012)], '#e4d8c2', 0.9, (0, 0, -1), 0.0)
    a_.at((PI / 2, 0, 0)); a_.lathe([(0.17, -0.07), (0.17, 0.08), (0.12, 0.13), (0, 0.17)], 10, GOLD); a_.at()
    # sacos, gavilla, rueda de moler y carretilla de harina
    def sack(x, z, s, a): p.at((0.12, a, 0.05), (x, 0, z)); p.lathe([(0.17 * s, 0.0), (0.225 * s, 0.1 * s), (0.215 * s, 0.26 * s), (0.12 * s, 0.38 * s), (0.055 * s, 0.41 * s), (0.1 * s, 0.49 * s), (0, 0.47 * s)], 9, '#e2cda2'); p.lathe([(0.075 * s, 0.395 * s), (0.075 * s, 0.43 * s)], 7, '#a8603a'); p.at()
    sack(-1.35, 1.12, 1.0, 0.3); sack(-1.02, 1.42, 0.85, 1.0); sack(-1.62, 0.78, 0.9, 2.0)
    p.at((PI / 2 - 0.22, 0.75, 0), (1.42, 0.46, 0.92)); p.lathe([(0.1, -0.08), (0.44, -0.08), (0.46, -0.05), (0.46, 0.05), (0.44, 0.08), (0.1, 0.08), (0.1, -0.08)], 16, ST2)
    for k in range(8): a = k / 8 * TAU; p.box((math.cos(a) * 0.27, 0.083, math.sin(a) * 0.27), (0.3, 0.008, 0.03), ST3, (0, -a, 0))
    p.at()
    for i in range(26): a = i * 2.4; q = 0.03 + 0.09 * math.sqrt(i / 26); b = V(1.6 + math.cos(a) * q, 0.0, 0.1 + math.sin(a) * q); e = b + V(math.cos(a) * q * 1.6, 0.62 + 0.08 * (i % 3), math.sin(a) * q * 1.6); p.beam(b, e, 0.018, 0.018, '#dcb556'); p.ball(e, (0.026, 0.07, 0.026), '#f0cf6a', 4, 2)
    p.lathe([(0.115, 0.27), (0.115, 0.33)], 9, '#a8603a', c=(1.6, 0, 0.1))
    for x, z in ((-1.75, 1.2), (1.85, 0.55), (1.2, -1.45), (-1.4, -1.2)): p.tuft((x, 0, z))
    return [p.ao(0.9, 0.7), luz, a_.ao(0.35, 0.5, False)]


# ------------------------------------------------------------------ la Roca que Cambia de Color
class Monolito(Bulto):
    """Meseta de arenisca: planta alargada, paredes con canales de agua, estratos y cuevas al pie."""
    def field(self, p):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]; a = np.arctan2(z / 1.9, x / 3.4); h = np.clip(y / 2.8, 0, 1.2)
        out = 1 - 0.045 * np.sin(a * 3 + 0.8) - 0.03 * np.sin(a * 5 + 2) - 0.1 * np.clip(h, 0, 1) ** 1.6 - 0.05 * (h > 0.62 + 0.05 * np.sin(a * 4)) - 0.035 * (h > 0.34 + 0.04 * np.sin(a * 3 + 1))
        g = np.abs(np.sin(a * 13 + 1.7 * np.sin(a * 4) + 0.35 * np.sin(y * 2.2))) ** 0.7; out = out - 0.075 * (1 - g) * np.clip(1.25 - np.abs(h - 0.5), 0, 1)  # canales
        out = out + 0.02 * np.sign(np.sin(y * 7.4 + 0.5 * np.sin(a * 2))) * np.minimum(1, np.abs(np.sin(y * 7.4 + 0.5 * np.sin(a * 2))) * 3)  # estratos
        e = (np.abs(x / (3.4 * out)) ** 2.7 + np.abs(z / (1.9 * out)) ** 2.7) ** (1 / 2.7); side = (e - 1) * 1.75
        top = y - (2.72 + 0.2 * np.sin(x * 0.9 + 0.7) + 0.13 * np.sin(z * 2.1 + x * 0.6) + 0.05 * np.sin(x * 5 + z * 4) - 0.2 * np.clip(e, 0, 1) ** 4)
        k = 0.2; q = np.maximum(k - np.abs(side - top), 0) / k; d = np.maximum(side, top) + q * q * k * 0.25
        for cx, cz, r in ((-1.5, 1.75, 0.46), (1.3, 1.85, 0.38), (2.75, 1.05, 0.34), (-2.9, 0.9, 0.3)):  # cuevas
            c = np.sqrt((x - cx) ** 2 + ((y - 0.1) * 0.8) ** 2 + (z - cz) ** 2) - r; q = np.maximum(0.16 - np.abs(d + c), 0) / 0.16; d = np.maximum(d, -c) + q * q * 0.04
        return d


def monolith():
    p, f = Obra('roca', 4), Obra('roca.pie', 4); B = Monolito(0.1, 0.085); B.ell('c', (0, 1.3, 0), (3.45, 1.75, 2.0), WHITE); P, N, F, _ = B.mesh(3000); keep = [t for t in F if max(P[i][1] for i in t) > -0.03]
    a = np.arctan2(P[:, 2] / 1.9, P[:, 0] / 3.4); G = B.ao(P, N, 0.55); band = np.sin(P[:, 1] * 7.4 + 0.5 * np.sin(a * 2)); steep = 1 - np.clip(N[:, 1], 0, 1)
    t = (0.55 + 0.47 * G) * (0.9 + 0.09 * band * steep + 0.05 * np.sin(P[:, 1] * 19 + a * 3)) * (0.88 + 0.14 * np.clip(P[:, 1] / 2.6, 0, 1)); s = np.clip(np.sin(a * 13 + 1.7 * np.sin(a * 4) + 1.4) - 0.72, 0, 1) * steep * np.clip(P[:, 1] / 2, 0, 1); t = t * (1 - 1.0 * s) * 1.08
    p.add(P, N, np.ones((len(P), 3)) * t[:, None], keep, 0.0)
    for i, (x, z, r) in enumerate(((-3.35, 1.55, 0.34), (-2.95, 2.0, 0.2), (2.5, 2.05, 0.28), (3.45, 1.3, 0.4), (3.15, -1.8, 0.3), (-0.4, 2.12, 0.18), (-0.1, 2.3, 0.11), (3.1, 1.85, 0.16), (-3.5, -1.2, 0.26))):
        q = rock('r', 20 + i, [(0, 0, r, r * 1.05, 11, r * 0.09)]); b = len(p.v); keep = [c[3] > 0.5 for c in q.c]; p.v += [(v[0] + x, v[1], v[2] + z) for v in q.v]; p.n += q.n; p.c += [(c[0], c[1], c[2], 0.0) if k else (1, 1, 1, 0.0) for c, k in zip(q.c, keep)]; p.f += [tuple(b + j for j in t_) for t_ in q.f if all(keep[j] for j in t_)]
    r = random.Random(8)
    for i in range(20):  # matas de espinifex
        a = i / 20 * TAU + r.uniform(-.1, .1); q = 1.1 + r.random() * 0.1; x, z = math.copysign(abs(math.cos(a)) ** 0.74, math.cos(a)) * 3.4 * q, math.copysign(abs(math.sin(a)) ** 0.74, math.sin(a)) * 1.9 * q; f.tuft((x, 0, z), 11, 0.24 + r.random() * 0.1, ('#c9b565', '#b3a758', '#9caa5c')[i % 3], 0.2)
    return [p.ao(0.7, 0.35), f]


def main(argv):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    P = [q for fn in (grandpa, lighthouse, shrine, wreck, windmill, monolith) for q in fn()]
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    for p in P: p.object()
    if '--blend' in argv: d = argv[argv.index('--blend') + 1]; os.makedirs(d, exist_ok=True); bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(os.path.join(d, 'lugares.blend')))
    path = os.path.abspath(OUT)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_materials='NONE', export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True, export_all_vertex_colors=False, export_texcoords=False, export_animations=False, export_yup=True)
    compacta(path); print('>> ' + ' · '.join(f'{p.name} {len(p.f)}' for p in P)); print(f'>> {os.path.getsize(path) / 1024:.0f} KB')


if __name__ == '__main__': main(sys.argv)
