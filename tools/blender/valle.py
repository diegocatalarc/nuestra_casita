"""El valle alrededor del mapa: acantilados, montañas y cascada (valle.glb) y el río: puente, barca, muelle y orillas (rio.glb).

Uso: python tools/blender/valle.py [valle|rio] [--blend carpeta]. Todo está fuera de las casillas o es solo dibujo: nada cambia por dónde se anda.
Los bordes norte (z < 0) y oeste (x < 0) van en trozos de 20 unidades (`n0`…`n5`, `o0`…`o5`, `esq`) para dibujar solo los que se ven.
"""
import math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
import bpy, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from multiprocessing import get_context
import fachadas as F
from flora import rock
from kit import lin
from lugares import Obra, RAYS, V

TAU = math.tau; EX = 122; GAP = 36.3  # GAP: por dónde entra el río en el mapa (riverX(0) en game)
ROCK = ['#c4ad95', '#b19b87', '#d0bda3', '#a49386']; GRASS = ['#6f9c3c', '#648f38', '#7aa745']


def h2(x, z): s = math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - math.floor(s)

def vn(x, z):
    i, j = math.floor(x), math.floor(z); f, g = x - i, z - j; f, g = f * f * (3 - 2 * f), g * g * (3 - 2 * g)
    return (h2(i, j) * (1 - f) + h2(i + 1, j) * f) * (1 - g) + (h2(i, j + 1) * (1 - f) + h2(i + 1, j + 1) * f) * g

def fb(x, z): return vn(x, z) * 0.55 + vn(x * 2.1 + 7, z * 2.1) * 0.3 + vn(x * 4.3, z * 4.3 + 3) * 0.15

def dist(x, z): return math.hypot(max(0, -x), max(0, -z))

def mix(a, b, t): t = max(0, min(1, t)); return tuple(np.array(lin(a)) * (1 - t) + np.array(lin(b)) * t)

def tri(p, P, c, tone, n=None):
    P = [np.array(q, float) for q in P]; g = np.cross(P[1] - P[0], P[2] - P[0]); g /= np.linalg.norm(g) + 1e-9
    if n is not None and g @ np.array(n) < 0: P = P[::-1]; g = -g
    p.add(P, [g] * len(P), [np.array(c) * t for t in (tone if isinstance(tone, list) else [tone] * len(P))], [(0, 1, 2)] if len(P) == 3 else [(0, 1, 2), (0, 2, 3)], 0.0)


def prism(p, r, cx, cz, R, y0, y1, cols, grass, n=None):
    n = n or r.randrange(5, 8); a0 = r.random() * TAU; A = [a0 + (k + r.uniform(-0.18, 0.18)) / n * TAU for k in range(n)]; Q = [R * r.uniform(0.88, 1.12) for _ in A]; y = y0; ring = None; k = 0
    def loop(s, yy): return [np.array([cx + math.cos(a) * q * s, yy, cz + math.sin(a) * q * s]) for a, q in zip(A, Q)]
    s = 1.06
    while y < y1 - 0.25:
        t = min(y1 - 0.22, y + r.uniform(0.7, 1.5)); s2 = s * r.uniform(0.955, 0.995); c = lin(cols[(k + int(cx * 3)) % len(cols)]); lo, hi = loop(s, y), loop(s2, t - 0.08); sh = loop(s2 * 0.955, t); tone = r.uniform(0.88, 1.1)
        for i in range(n):
            j = (i + 1) % n; o = lo[i] + lo[j] - np.array([2 * cx, 2 * y, 2 * cz]); tri(p, [lo[i], lo[j], hi[j], hi[i]], c, [tone * 0.8, tone * 0.8, tone * 1.06, tone * 1.06], o); tri(p, [hi[i], hi[j], sh[j], sh[i]], c, tone * 1.22, o + [0, 3, 0])
        s, y, k = s2 * 0.985, t, k + 1
    lo, mid, top = loop(s * 1.03, y - 0.1), loop(s * 1.1, y + 0.1), loop(s * 0.94, y + 0.26); g = lin(grass)
    for i in range(n):
        j = (i + 1) % n; o = lo[i] + lo[j] - np.array([2 * cx, 2 * y - 0.2, 2 * cz]); dr = lo[i] * 0.5 + lo[j] * 0.5 - [0, r.uniform(0.2, 0.6), 0]
        tri(p, [mid[i], mid[j], dr], g, [0.95, 0.95, 0.62], o); tri(p, [mid[i], mid[j], top[j], top[i]], g, 1.02, o + [0, 2, 0]); tri(p, [top[i], top[j], np.array([cx, y + 0.3, cz])], g, 1.12, (0, 1, 0))
    return y + 0.28


def pine(p, r, x, y, z, s):
    """Pino sencillo para lo lejos: tres faldas dentadas, unos 60 triángulos."""
    a0 = r.random() * TAU; c = r.choice(['#3f7d47', '#356e40', '#4a8a4c']); n = 7; p.tube([(x, y - 0.3, z), (x, y + 0.5 * s, z)], 0.09 * s, '#6b4a34', 4)
    for k, (y0, y1, R) in enumerate(((0.35, 1.25, 0.62), (0.85, 1.75, 0.48), (1.35, 2.35, 0.32))):
        L = [V(x + math.cos(a0 + k + i / (2 * n) * TAU) * R * s * (1 if i % 2 else 0.66), y + (y0 - (0.1 if i % 2 else 0)) * s, z + math.sin(a0 + k + i / (2 * n) * TAU) * R * s * (1 if i % 2 else 0.66)) for i in range(2 * n)]
        for i in range(2 * n): m = (L[i] + L[(i + 1) % (2 * n)]) / 2 - V(x, y + y0 * s - R * s * 0.6, z); p.tri([L[i], L[(i + 1) % (2 * n)], V(x, y + y1 * s, z)], c, [0.72 + 0.08 * k, 0.72 + 0.08 * k, 1.15], m, 0.0)


def bush(p, r, x, y, z, s): c = r.choice(['#5f9440', '#6fa348', '#557f3c']); [p.ball((x + r.uniform(-0.3, 0.3) * s, y + 0.18 * s, z + r.uniform(-0.3, 0.3) * s), (0.34 * s, 0.3 * s, 0.34 * s), c, 6, 4) for _ in range(3)]


PEAKS = [(-15, -14, 15, 11), (6, -17, 12.5, 9.5), (22, -18, 16, 11), (37, -21, 19, 12), (52, -17, 13.5, 10), (68, -19, 16, 11), (84, -17, 12, 9), (99, -20, 17, 12), (116, -18, 14, 10),
         (-17, 7, 12.5, 9.5), (-18, 23, 16, 11), (-16, 40, 13, 10), (-19, 57, 17, 12), (-17, 74, 13, 10), (-19, 91, 16, 11), (-17, 110, 14, 10)]

def height(x, z):
    d = dist(x, z); base = float(np.interp(d, [0, 4, 7, 14, 30], [0, 2.5, 5.0, 6.4, 8.0])) + 1.5 * (fb(x * 0.2 + 9, z * 0.2) - 0.5); m = 0
    for cx, cz, h, R in PEAKS:
        a = math.atan2(z - cz, x - cx); q = math.hypot(x - cx, z - cz) / (R * (0.86 + 0.2 * math.sin(a * 3 + cx) + 0.12 * math.sin(a * 7 + cz)))
        if q < 1: m = max(m, h * (1 - q) ** 1.12)
    y = max(base, m + base * 0.35) + (fb(x * 0.8, z * 0.8) - 0.5) * 1.5
    if z < 0 and abs(x - GAP) < 3.4: c = float(np.interp(z, [-17, -13, -9, -4], [14, 11.2, 8.5, 8.4])); y = min(y, c + max(0, abs(x - GAP) - 1.5) * 1.5)
    return y


def valley():
    """Primero cuatro escalones de roca con hierba y pinos; detrás, laderas y picos nevados."""
    C = {}; r = random.Random(8)
    def at(x, z):
        k = 'esq' if x < 0 and z < 0 else f"{'n' if z < 0 else 'o'}{int(max(0, min(119.9, x if z < 0 else z)) // 20)}"
        return C.setdefault(k, Obra(k, 3))
    rows = ((-0.95, 2.2), (-2.75, 3.7), (-4.7, 5.2), (-6.7, 6.5))
    cells = [(ax, s, i) for ax in (0, 1) for i in range(4) for s in np.arange(0.2, EX, 1.95)] + [(2, i, j) for i in range(4) for j in range(4)]
    for ax, s, i in cells:
        if ax == 2: x, z, k = rows[s][0], rows[i][0], max(s, i)
        else: o = rows[i][0] - 0.3 * (int(s / 1.95) % 2) + r.uniform(-0.15, 0.15); t = s + (0.9 if i % 2 else 0) + r.uniform(-0.25, 0.25); (x, z), k = ((t, o) if ax else (o, t)), i
        lev = rows[k][1] + 2.6 * (fb(x * 0.16 + 5, z * 0.16) - 0.5) * (1 + 0.5 * k) + r.uniform(-0.4, 0.4); lev = max(1.5, lev)
        if z < 0 and abs(x - GAP) < 3.6:
            if abs(x - GAP) < 2.3: continue
            lev += 1.2
        p = at(x, z); y = prism(p, r, x, z, 1.42, [-1.6, 0.4, 1.7, 3.2][k], lev, ROCK, r.choice(GRASS)); q = r.random()
        if z < 0 and abs(x - GAP) < 3: continue
        if q < 0.34 and k > 0: pine(p, r, x + r.uniform(-0.3, 0.3), y, z + r.uniform(-0.3, 0.3), r.uniform(0.75, 1.15))
        elif q < 0.55: bush(p, r, x, y, z, r.uniform(0.7, 1.1))
        elif q < 0.8: p.tuft((x, y, z), 7, 0.4, '#6f9d45', 0.3)
    # la pared por la que cae el agua
    p = at(GAP, -1)
    for i in range(3): prism(p, r, GAP - 1.4 + 1.4 * i, -1.75, 0.95, -1.6, 5.1, ROCK, '#8b8f7a')
    for i in range(3): prism(p, r, GAP - 1.5 + 1.5 * i, -4.6, 1.3, -1.6, 8.3, ROCK, '#8b8f7a'); prism(p, r, GAP - 1.5 + 1.5 * i, -6.8, 1.3, 2, 8.3, ROCK, '#8b8f7a')
    for q in (-1, 1): prism(p, r, GAP + q * 2.5, -1.1, 1.0, -1.6, 4.4 - q, ROCK, GRASS[1]); prism(p, r, GAP + q * 2.7, -2.7, 1.2, -1.6, 6.6, ROCK, GRASS[0])
    # fondo oscuro tras las rendijas y hiedra colgando del primer escalón
    for i in range(6):
        a, b = i * 20, i * 20 + 20
        for q in (at(a + 1, -1), ): q.tri([(a, 1.0, -7), (b, 1.0, -7), (b, 1.0, -0.9), (a, 1.0, -0.9)], '#5f4a3c', 1, (0, 1, 0), 0.0) if i != 1 else [q.tri([(u, 1.0, -7), (v, 1.0, -7), (v, 1.0, -0.9), (u, 1.0, -0.9)], '#5f4a3c', 1, (0, 1, 0), 0.0) for u, v in ((20, GAP - 2), (GAP + 2, 40))]
        at(-1, a + 1).tri([(-7, 1.0, a), (-0.9, 1.0, a), (-0.9, 1.0, b), (-7, 1.0, b)], '#5f4a3c', 1, (0, 1, 0), 0.0)
    at(-1, -1).tri([(-7, 1.0, -7), (-0.6, 1.0, -7), (-0.6, 1.0, -0.6), (-7, 1.0, -0.6)], '#5f4a3c', 1, (0, 1, 0), 0.0); prism(at(-1, -1), r, -0.55, -0.55, 1.0, -1.6, 2.4, ROCK, GRASS[0])
    for i in range(130):
        s = r.uniform(0, EX - 2); n = i % 2; x, z = (s, -0.14) if n else (-0.14, s)
        if n and abs(x - GAP) < 3: continue
        for k in range(14): a, y = r.uniform(-0.6, 0.6), 1.9 - k * 0.1 * r.uniform(0.8, 1.2); c = V(x + (a if n else 0), y, z + (0 if n else a)); w = 0.13; o = V(0, 0.2, 1) if n else V(1, 0.2, 0); u = V(1, 0, 0) if n else V(0, 0, 1); at(x, z).tri([c - u * w, c - V(0, w * 1.4, 0) + o * 0.09, c + u * w, c + V(0, w, 0)], '#5d8f3f', r.uniform(0.75, 1.2), o, 0.0)
    # laderas y picos
    st = 1.25; n0, m = -int(30 / st), int(EX / st); G = {}
    def P(i, j):
        if (i, j) not in G: x, z = i * st + (h2(i, j) - 0.5) * 0.7, j * st + (h2(j + 50, i) - 0.5) * 0.7; G[i, j] = np.array([x, height(x, z), z])
        return G[i, j]
    for j in range(n0, m):
        for i in range(n0, m):
            if min(i, j) * st > -5.2: continue
            q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]; cc = sum(q) / 4; p = at(cc[0], cc[2])
            for t in ((0, 1, 2), (0, 2, 3)) if (i + j) % 2 else ((0, 1, 3), (1, 2, 3)):
                A = [q[k] for k in t]; g = np.cross(A[1] - A[0], A[2] - A[0]); g /= np.linalg.norm(g) + 1e-9; g = g if g[1] > 0 else -g; c = sum(A) / 3; k = h2(i * 3 + t[1], j * 5)
                if c[1] > 8.2 + 2.2 * fb(c[0] * 0.5, c[2] * 0.5) and g[1] > 0.33: col = mix('#ffffff', '#dfeaf5', k)
                elif g[1] > 0.76: col = mix('#6f9c3c', '#527f36', k * 0.7 + 0.03 * c[1])
                else: col = mix('#98918e', '#bdb3a6', k * 0.8 + 0.2 * (g[0] + g[2]))
                tri(p, A, col, 0.86 + 0.22 * k, (0, 1, 0))
    n = 0
    for _ in range(6000):
        if n > 420: break
        x, z = r.uniform(-24, EX - 3), r.uniform(-24, EX - 3); d = dist(x, z)
        if min(x, z) > -7.5 or d > 21 or (abs(x - GAP) < 4 and z < 0): continue
        y = height(x, z); s = abs(height(x + 0.6, z) - height(x - 0.6, z)) + abs(height(x, z + 0.6) - height(x, z - 0.6))
        if y < 10 and s < 2.2 and fb(x * 0.25, z * 0.25 + 40) > 0.36: pine(at(x, z), r, x, y - 0.1, z, r.uniform(0.85, 1.4)); n += 1
    return C


def shade(k):
    """Sombra ambiental de un trozo contando también a sus vecinos: sin costuras entre trozos."""
    p = ALL[k]; cen = np.mean(np.array(p.v), 0); vv, ff = [], []
    for q in ALL.values():
        if np.linalg.norm(np.mean(np.array(q.v), 0) - cen) < 45: b = len(vv); vv += [Vector(x) for x in q.v]; ff += [tuple(b + i for i in f) for f in q.f]
    T = BVHTree.FromPolygons(vv, ff); out = []
    for v, n, c in zip(p.v, p.n, p.c):
        n = V(*n); n /= np.linalg.norm(n) + 1e-9; s = np.cross(n, V(1, 0, 0) if abs(n[0]) < 0.8 else V(0, 0, 1)); s /= np.linalg.norm(s); u = np.cross(n, s); o = V(*v) + n * 0.03; h = 0.0
        for d in RAYS[::2]:
            q = T.ray_cast(Vector(o), Vector(s * d[0] + n * d[1] + u * d[2]), 2.2)[3]
            if q is not None: h += (1 - q / 2.2) ** 0.7
        a = 1 - 0.6 * min(1, h / len(RAYS[::2]) * 1.35); out.append((c[0] * a, c[1] * a, c[2] * a, c[3]))
    p.c = out; return p


def bridge():
    p = Obra('puente', 4); r = p.rnd; S = ['#b9ada0', '#a79a8d', '#c9bdae', '#95897d']; x0, x1, z0, z1 = 33.75, 38.25, 22.95, 25.05; n = 15
    for i in range(n):   # losas del suelo
        a, b = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n
        for k in range(4): zz = z0 + 0.2 + (k + 0.5 + (0.22 if i % 2 else -0.05)) * (z1 - z0 - 0.4) / 4.3; p.box(((a + b) / 2, 0.02, zz), ((b - a) * 0.94, 0.09, 0.42), S[(i * 3 + k * 5) % 4], tone=r.uniform(0.92, 1.12), wob=0.012)
    p.box(((x0 + x1) / 2, -0.06, (z0 + z1) / 2), (x1 - x0, 0.1, z1 - z0 - 0.1), '#7d7268')
    for z in (z0 + 0.04, z1 - 0.04):
        N = 17
        for i in range(N):   # pretil que se arquea
            u = (i + 0.5) / N; x = x0 + (x1 - x0) * u; top = 0.36 + 0.3 * math.sin(math.pi * u); y = -0.1; k = 0
            while y < top - 0.05: hh = min(0.2, top - y); p.box((x + (0.07 if k % 2 else -0.05), y + hh / 2, z), ((x1 - x0) / N * 0.97, hh * 0.95, 0.24), S[(i * 7 + k * 3) % 4], tone=r.uniform(0.88, 1.12), wob=0.014, skip=()); y += hh; k += 1
            p.box((x, top + 0.035, z), ((x1 - x0) / N * 1.0, 0.09, 0.33), '#d2c7b8', (0, 0, 0.3 * math.cos(math.pi * u) * 0.6), r.uniform(0.95, 1.08), 0.01)
        for x in (x0, x1):   # pilares con farol
            p.box((x, 0.25, z), (0.42, 0.9, 0.42), '#b3a698', wob=0.015); p.box((x, 0.74, z), (0.52, 0.1, 0.52), '#d2c7b8', wob=0.01); p.box((x, 0.82, z), (0.2, 0.06, 0.2), '#3d3f4a'); p.box((x, 1.12, z), (0.27, 0.05, 0.27), '#3d3f4a', taper=0.5)
            for sx in (-1, 1):
                for sz in (-1, 1): p.beam((x + sx * 0.08, 0.84, z + sz * 0.08), (x + sx * 0.1, 1.1, z + sz * 0.1), 0.025, 0.025, '#3d3f4a')
        for _ in range(70): u = r.random(); x = x0 + (x1 - x0) * u; o = 1 if z > 24 else -1; y = r.uniform(-0.1, 0.5) * (0.6 + 0.4 * math.sin(u * 9)); c = V(x, y, z + o * 0.15); w = 0.055; p.tri([c - V(w, 0, 0), c + V(0, -w * 1.5, 0.03 * o), c + V(w, 0, 0), c + V(0, w, 0)], '#5d8f3f', r.uniform(0.75, 1.2), (0, 0.3, o), 0.0) if math.sin(u * 11 + z) > 0.1 else None
    return p.ao(0.8, 0.6, False)


def boat():
    """Barca de tingladillo, mira a +Z. Flota con el agua en y = -0.26 y el fondo de dentro queda por encima."""
    p = Obra('barca', 4); L = 1.55
    def sec(u, v):  # u -1..1 popa-proa, v 0 quilla..1 borda
        w = 0.66 * (1 - max(0, u) ** 2.6) * (1 - 0.28 * max(0, -u) ** 2); y = -0.42 + 0.66 * v + 0.2 * abs(u) ** 2.4 * v + 0.1 * max(0, u) ** 3; return w * (v ** 0.42) + 0.012, y, u * L
    K = 6; M = 16
    for s in (-1, 1):
        for k in range(K):
            c = ['#a8683c', '#b97a48', '#9c5f38', '#c08350', '#a8683c', '#3f7f8a'][k]
            for i in range(M):
                u0, u1 = -1 + 2 * i / M, -1 + 2 * (i + 1) / M; q = []
                for u, v, o in ((u0, k / K, 0.035), (u1, k / K, 0.035), (u1, (k + 1) / K, 0), (u0, (k + 1) / K, 0)): x, y, z = sec(u, v); q.append(V(s * (x + o), y, z))
                n = V(s, -0.15, 0); p.tri(q, c, [0.82, 0.82, 1.08, 1.08], n, 0.0); p.tri([a - V(s * 0.05, -0.01, 0) for a in q], '#c9995f', 0.8 + 0.05 * k, V(-s, 0.5, 0), 0.0)
        p.tube([V(s * (sec(u, 1)[0] + 0.02), sec(u, 1)[1] + 0.02, sec(u, 1)[2]) for u in np.linspace(-1, 0.985, 17)], 0.045, '#7a4a2c', 6)
        for u in np.linspace(-0.75, 0.7, 7): p.tube([V(s * (sec(u, v)[0] - 0.05), sec(u, v)[1] + 0.02, sec(u, v)[2]) for v in (0.12, 0.35, 0.65, 1)], 0.022, '#8a5636', 4)
    x, y, z = sec(-1, 1); xs = [sec(-1, v) for v in np.linspace(0, 1, 6)]; p.tri([V(-a[0], a[1], -L) for a in xs[::-1]][:4], '#a8683c', 1, (0, 0, -1), 0.0)
    for a, b in zip(xs, xs[1:]):
        for o in (-1, 1): p.tri([V(-a[0], a[1], -L), V(a[0], a[1], -L), V(b[0], b[1], -L), V(-b[0], b[1], -L)], '#b97a48' if o < 0 else '#c9995f', 1, (0, 0, o), 0.0)
    for i in range(7):   # tablas del fondo, por encima del agua
        xx = (i - 3) * 0.155; zz = 1.25 * (1 - (abs(xx) / 0.62) ** 2.4); p.box((xx, -0.17, -0.08), (0.145, 0.04, 2 * zz), ['#d9ae74', '#cfa267', '#e0b980'][i % 3], tone=1.0 + 0.05 * (i % 2))
    p.box((0, -0.2, -0.05), (1.02, 0.03, 2.3), '#8a5636', tone=0.7)
    for z, w, y in ((0.4, 1.02, -0.09), (-0.5, 1.02, -0.09), (-1.15, 1.02, 0.03)): p.box((0, y, z), (w, 0.05, 0.3), '#d9ae74', wob=0.004); p.box((0, y - 0.025, z + 0.15), (w, 0.07, 0.03), '#a8683c')
    p.box((-0.24, 0.09, -1.15), (0.42, 0.09, 0.28), '#e8655a', wob=0.01); p.box((0.24, 0.09, -1.15), (0.42, 0.09, 0.28), '#f4c95d', wob=0.01)
    p.tube([(0, 0.0, 1.35), (0, 0.42, 1.55), (0, 0.62, 1.66)], [0.06, 0.05, 0.035], '#7a4a2c', 6); p.tube([(0, 0.6, 1.62), (0, 0.72, 1.8), (0, 0.62, 1.9)], 0.018, '#3d3f4a', 5)
    p.box((0, 0.58, 1.9), (0.13, 0.025, 0.13), '#3d3f4a'); p.box((0, 0.37, 1.9), (0.13, 0.025, 0.13), '#3d3f4a'); p.ball((0, 0.63, 1.9), (0.05, 0.05, 0.05), '#3d3f4a', 6, 3)
    for s in (-1, 1): p.tube([V(s * 0.66, 0.25, 0.3) + V(0, 0.05 * math.sin(t), 0.06 * math.cos(t)) for t in np.linspace(0, TAU, 9)], 0.012, '#3d3f4a', 4)  # escálamos
    for i in range(3): p.tube([V(0.28 + math.cos(t) * (0.13 - i * 0.03), -0.12 + i * 0.03, 0.95 + math.sin(t) * (0.13 - i * 0.03)) for t in np.linspace(0, TAU, 12)], 0.02, '#e6d3a8', 5)
    o = Obra('remo', 4); a, b = V(-0.4, 0.12, 0.06), V(0.8, -0.42, -0.26); o.beam(a, b, 0.045, 0.045, '#c08a55'); d = (b - a) / np.linalg.norm(b - a); o.beam(b - d * 0.05, b + d * 0.42, 0.16, 0.03, '#3f7f8a')  # gira en el escálamo; el otro es su espejo
    return [p.ao(0.5, 0.55, False), o]


def shore():
    """Rocas y losas de orilla junto al puente y a la cabecera del río."""
    p = Obra('orilla', 6); r = random.Random(12); rx = lambda z: 35 + 3 * math.sin(z * 0.14) + 1.5 * math.sin(z * 0.31 + 1)
    for i in range(150):
        z = r.uniform(0.2, 40); s = r.choice((-1, 1)); q = vn(z * 0.6 + s * 20, 3)
        if q < 0.42 or 22.3 < z < 25.7: continue
        k = r.uniform(0.18, 0.5) * (0.5 + q); a = rock('x', i, [(0, 0, k, k * r.uniform(0.8, 1.35), 13, 0.03)]); a = a[0] if isinstance(a, tuple) else a
        p.at((0, r.random() * TAU, 0), (rx(z) + s * (1.62 + r.uniform(-0.12, 0.5)), -0.3 + 0.1 * r.random(), z)); p.merge(a)
    p.at(); C = np.array(p.c); C[:, :3] *= np.array([0.6, 0.55, 0.49]); C[:, 3] = 0; p.c = [tuple(c) for c in C]
    d = Obra('muelle', 6)  # centrado en el agua del río, mira a +X; la escena le busca una orilla libre
    for i in range(9): z = -1.2 + i * 0.3; d.box((1.75, 0.06, z), (1.75, 0.07, 0.27), ['#c49461', '#b5834f', '#d0a26e'][i % 3], tone=r.uniform(0.92, 1.08), wob=0.01)
    for x in (0.95, 2.5):
        for z in (-1.1, 0.1, 1.2): d.tube([(x, -0.5, z), (x, 0.42, z)], 0.085, '#7a5238', 7); d.tube([(x, 0.22, z), (x, 0.3, z)], 0.1, '#e6d3a8', 7)
    return [p, d.ao(0.5, 0.5, False)]


def water():
    """La cascada (la anima un shader) y su espuma."""
    p = Obra('agua', 2); W = 1.45; prof = [(-13, 11.6), (-9, 8.95), (-3.4, 8.85), (-3.1, 8.6), (-2.95, 5.75), (-1.0, 5.6), (-0.6, 5.35), (-0.45, 4.0), (-0.4, 1.6), (-0.3, -0.24)]; n = 7
    for (z0, y0), (z1, y1) in zip(prof, prof[1:]):
        for i in range(n):
            f = lambda k, y: GAP + (k / n - 0.5) * 2 * W * (0.8 + 0.2 * min(1, max(0, 5 - y) / 5)); b = lambda k: 0.13 * math.sin(k / n * math.pi) + 0.05 * math.sin(k * 2.3); p.tri([(f(i, y0), y0, z0 + b(i)), (f(i + 1, y0), y0, z0 + b(i + 1)), (f(i + 1, y1), y1, z1 + b(i + 1)), (f(i, y1), y1, z1 + b(i))], '#ffffff', 1, (0, 0.5, 1), 0.0)
    q = Obra('espuma', 2)
    for i in range(34): a = i * 2.4; r = 0.25 + 0.24 * (i % 5); q.ball((GAP + math.cos(a) * r * 1.35, -0.24 + 0.1 * (i % 3), 0.05 + math.sin(a) * r * 0.6), 0.13 + 0.09 * h2(i, 2), '#ffffff', 7, 4, y0=-0.2)
    return [p, q]


def made(fn): r = fn(); return r if isinstance(r, list) else [r]


if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True); what = [a for a in sys.argv[1:] if a in ('valle', 'rio')] or ['valle', 'rio']
    for w in what:
        for o in list(bpy.data.objects): bpy.data.objects.remove(o)
        if w == 'valle':
            ALL = valley()
            with get_context('fork').Pool() as pool: P = pool.map(shade, sorted(ALL), 1)
        else:
            with get_context('fork').Pool() as pool: P = [q for l in pool.map(made, (bridge, boat, shore, water), 1) for q in l]
        F.save(P, w, sys.argv)
