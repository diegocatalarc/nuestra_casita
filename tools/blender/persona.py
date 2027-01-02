"""Cuerpo de los personajes: un esqueleto y cada prenda como malla suelta (src/assets/animals/persona.glb).

La cabeza, la cara, el pelo y los complementos los sigue haciendo el juego (Avatar.jsx). Aquí cada vértice guarda en el alfa
su REGIÓN (0 color propio · 1 piel · 2 parte de arriba · 3 parte de abajo · 4 zapato · 5 suela · 6 camiseta interior) y en el
color el tono; `personGeo.js` lo tiñe y funde las prendas elegidas en una sola malla. `python persona.py` (unos 10 s).
Huesos sin giro en reposo: girar un hueso es girarlo en los ejes del personaje (x = su izquierda, y = arriba, z = delante).
"""
import json, math, os, struct, sys
sys.dont_write_bytecode = True
import bpy
import numpy as np
from mathutils import Quaternion, Vector
from mathutils.bvhtree import BVHTree
from multiprocessing import get_context
import kit
from kit import Animal, rot, PRIM

V = lambda *a: np.array(a, float); PI = math.pi
REG, GAIN = 10.0, 1.25  # alfa = región / REG; el tono se guarda entre GAIN para que quepa en 0–1
def lin(c): return (1.0, 1.0, 1.0, int(c[1]) / REG) if c[0] == '@' else (*kit.lin(c), 0.0)
def tn(c, t): return np.array(lin(c) if isinstance(c, str) else c) * V(t, t, t, 1)
from lugares import RAYS
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'assets', 'animals')


class Capa(Animal):
    """Una prenda (o la piel): volúmenes fundidos, recortes planos y una sola malla."""
    def __init__(self, tris, k=0.03, voxel=0.0095): super().__init__('c', tris, k, voxel); self.cuts, self.dents = [], []
    def cap(self, bone, a, b, ra, rb, color, k=None): self.blobs.append(('f', bone, V(*a), V(*b), (ra, rb), color, k))  # tubo de extremos planos
    def _d(self, b, p):
        if b[0] != 'f': return super()._d(b, p)
        a, ab = b[2], b[3] - b[2]; L = np.linalg.norm(ab); u = ab / L; t = (p - a) @ u; q = np.clip(t / L, 0, 1); r = b[4][0] + (b[4][1] - b[4][0]) * q
        return np.maximum(np.linalg.norm(p - a - t[:, None] * u, axis=1) - r, np.maximum(-t, t - L))
    def field(self, p):
        d = super().field(p)
        for f in self.dents: d = d + f(p)
        for f in self.cuts: d = np.maximum(d, f(p))
        return d
    def mesh(self):
        P, Q = self._skin(); me = bpy.data.meshes.new('x'); me.from_pydata([tuple(map(float, p)) for p in P], [], Q.tolist()); me.update()
        ob = bpy.data.objects.new('x', me); bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
        m = ob.modifiers.new('s', 'SMOOTH'); m.iterations = 2; m.factor = 0.4; m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, self.tris / (len(Q) * 2))
        for md in list(ob.modifiers): bpy.ops.object.modifier_apply(modifier=md.name)
        X = np.array([tuple(v.co) for v in me.vertices]); F = [tuple(p.vertices) for p in me.polygons]; bpy.data.objects.remove(ob)
        e = 2e-3; N = np.stack([self.field(X + e * a) - self.field(X - e * a) for a in np.eye(3)], 1); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
        D = np.stack([self._d(b, X) for b in self.blobs], 1); C = np.array([lin(b[5]) for b in self.blobs])[D.argmin(1)]
        for c, r, color, _ in self.paints: C[np.linalg.norm((X - c) / r, axis=1) < 1] = lin(color)
        return X, N, F, C, self.weights(X)
    def weights(self, X, soft=0.02):
        D = np.stack([self._d(b, X) for b in self.blobs], 1); E = np.exp(-(D - D.min(1, keepdims=True)) / soft); W = {}
        for i, b in enumerate(self.blobs): W[b[1]] = np.maximum(W.get(b[1], 0), E[:, i])
        return W


# kit._skin mira b[0]=='t' para los límites: con 'f' se lee igual cambiando la etiqueta en la caja
_orig = Animal._skin
def _skin(self):
    raw = self.blobs; lohi = [('t', *b[1:]) if b[0] == 'f' else b for b in raw]; f = self.field
    self.blobs = lohi; self.field = lambda p: (setattr(self, 'blobs', raw), f(p))[1]
    try: return _orig(self)
    finally: self.blobs = raw; self.__dict__.pop('field', None)
Capa._skin = _skin


class Cuerpo:
    def __init__(self): self.v, self.n, self.f, self.c, self.w, self.bones = [], [], [], [], [], {}
    def put(self, X, N, F, C, W):
        b = len(self.v); self.v += list(X); self.n += list(N); self.f += [tuple(b + i for i in f) for f in F]; self.c += list(C); self.w += [{k: float(W[k][i]) for k in W} for i in range(len(X))]
    def bit(self, layer, kind, c, r, color, r3=(0, 0, 0), seg=(10, 6), R=None):
        R = rot(*r3) if R is None else R; pv, pf = PRIM[kind](*seg); X = np.array([V(*c) + R @ (np.array(p) * r) for p in pv]); N = np.array([R @ (np.array(p) / V(*r)) for p in pv]); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
        w = layer if isinstance(layer, str) else None; W = {w: np.ones(len(X))} if w else {k: np.repeat(x, len(X)) for k, x in layer.weights(V(*c)[None]).items()}; self.put(X, N, fix(X, N, pf), [lin(color)] * len(X), W)
    def seam(self, layer, pts, r, color, n=5, off=0.0, flat=1.0, tone=1.0):
        """Cordón, costura, ribete: tubo pegado a la prenda por puntos (origen, dirección)."""
        P, M = [], []
        for o, d in pts: p, m = layer.surf(o, d); P.append(p + m * off); M.append(m)
        self.tube(layer, P, M, r, color, n, flat, tone)
    def tube(self, layer, P, M, r, color, n=5, flat=1.0, tone=1.0):
        X, N, F = [], [], []; k = len(P); rs = r if isinstance(r, (list, tuple)) else [r] * k
        for i, p in enumerate(P):
            d = P[min(i + 1, k - 1)] - P[max(i - 1, 0)]; d = d / (np.linalg.norm(d) + 1e-9); m = M[i] - d * (M[i] @ d); m /= np.linalg.norm(m) + 1e-9; s = np.cross(d, m)
            for j in range(n): a = j / n * 2 * PI; X.append(p + s * math.cos(a) * rs[i] + m * math.sin(a) * rs[i] * flat); q = s * math.cos(a) * flat + m * math.sin(a); N.append(q / np.linalg.norm(q))
        for i in range(k - 1):
            for j in range(n): a, b = i * n + j, i * n + (j + 1) % n; F += [(a, b, b + n), (a, b + n, a + n)]
        F += [tuple(range(n)), tuple(range((k - 1) * n, k * n))]; X, N = np.array(X), np.array(N)
        W = {layer: np.ones(len(X))} if isinstance(layer, str) else layer.weights(X); self.put(X, N, fix(X, N, F), [tn(color, tone)] * len(X), W)
    def patch(self, layer, grid, color, off, nu, nv, tone=1.0, edge=None):
        """Parche (bolsillo, solapa): grid(u, v) → (origen, dirección) proyectado sobre la prenda, con borde remetido."""
        X, N, C = [], [], []
        for j in range(nv + 1):
            for i in range(nu + 1): u, v = i / nu, j / nv; p, m = layer.surf(*grid(u, v)); k = 0 if i in (0, nu) or j in (0, nv) else 1; X.append(p + m * (off * k + 0.0015 * (1 - k))); N.append(m); C.append(tn(color, tone * (1 if k else edge or 0.8)))
        F = [(j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i) for j in range(nv) for i in range(nu)]; X, N = np.array(X), np.array(N); self.put(X, N, fix(X, N, F), C, layer.weights(X))


def fix(X, N, F):
    out = []
    for f in F: g = np.cross(X[f[1]] - X[f[0]], X[f[2]] - X[f[0]]); out.append(tuple(f) if g @ sum(N[i] for i in f) >= 0 else tuple(reversed(f)))
    return out


def ring(B, bone, c, r, th, hh, color, tone=1.0, n=18, depth=None, ribs=False, gap=0.0, rz=0.0):
    """Ribete: anillo ovalado de grosor th y media altura hh."""
    X, N, C, F = [], [], [], []; prof = [(-0.2, -1), (0.6, -1), (1, -0.6), (1, 0.6), (0.6, 1), (-0.2, 1)]; k = len(prof); d = depth or 1; dz = 0.87 if n > 20 else 1.0; m = n if not gap else n + 1
    for i in range(m):
        a = (gap / 2 + (2 * PI - gap) * i / n) if gap else 2 * PI * i / n
        for u, v in prof: q = r + th * u; X.append(c + V(math.sin(a) * q, v * hh, math.cos(a) * q * dz)); z = V(math.sin(a) * max(u, 0.1), v * 0.8 if abs(v) == 1 else 0, math.cos(a) * max(u, 0.1)); N.append(z / np.linalg.norm(z)); C.append(tn(color, tone * ((0.88 if i % 2 else 1.06) if ribs else 1)))
    for i in range(n):
        for j in range(k - 1): p, q = i * k + j, ((i + 1) % m) * k + j; F.append((p, q, q + 1, p + 1))
    X, N = np.array(X), np.array(N)
    if rz: X, N = c + (X - c) @ rot(0, 0, rz).T, N @ rot(0, 0, rz).T
    B.put(X, N, fix(X, N, F), C, {bone: np.ones(len(X))})


def sole(B, bone, a, s, color):
    n = 20; X, N, F = [], [], []; f = lambda g: V(a[0] + s * 0.004 + math.cos(g) * (0.053 + 0.006 * math.sin(g)), 0, a[2] + 0.046 + math.sin(g) * 0.094)
    for y, k in ((0.0, 0.94), (0.006, 1.0), (0.026, 1.02), (0.03, 0.9)):
        for i in range(n): g = 2 * PI * i / n; p = f(g); c0 = V(a[0], 0, a[2] + 0.046); X.append(c0 + (p - c0) * k + V(0, y, 0)); N.append(V(math.cos(g), -0.6 if y == 0 else 0.9 if y == 0.03 else 0, math.sin(g)))
    for j in range(3): F += [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for i in range(n)]
    F.append(tuple(range(n))); X, N = np.array(X), np.array([q / np.linalg.norm(q) for q in N]); B.put(X, N, fix(X, N, F), [lin(color)] * len(X), {bone: np.ones(len(X))})


H = 0.44; SH = H + 0.285 * 1.06; NECK = V(0, SH + 0.03, 0); HEAD = V(0, SH + 0.1, 0); ARM = 0.162; SIDES = ((1, 'L'), (-1, 'R'))
S_ = lambda s: V(s * 0.148, SH, 0)
# Se modela con los brazos abiertos (OPEN) para que la manga no se funda con el costado; en reposo el hueso los deja caer.
OPEN = 0.75; RZ = {s: rot(0, 0, s * OPEN) for s in (1, -1)}; RQ = lambda s, x, y, z: RZ[s] @ V(x, y, z)
E0 = lambda s: V(s * 0.022, -ARM, 0); W0 = lambda s: E0(s) + V(s * 0.013, -ARM * 0.95, 0.008)
E_ = lambda s: S_(s) + RZ[s] @ E0(s); W_ = lambda s: S_(s) + RZ[s] @ W0(s)
Hp = lambda s: V(s * 0.078, H, 0); Kn = lambda s: V(s * 0.086, H * 0.52, 0.006); An = lambda s: V(s * 0.09, 0.075, -0.006)
SKIN, TOP, BOT, SHOE, SOLE, UNDER, CREAM, GOLD = '@1', '@2', '@3', '@4', '@5', '@6', '#fbf6ee', '#e9b84a'


def bones():
    b = {'hips': (V(0, H, 0), None), 'skirt': (V(0, H + 0.07, 0), 'hips'), 'spine': (V(0, H + 0.09, 0), 'hips'), 'chest': (V(0, H + 0.19, 0), 'spine'), 'neck': (NECK, 'chest'), 'head': (HEAD, 'neck')}
    for s, q in SIDES: b.update({'arm' + q: (S_(s), 'chest'), 'fore' + q: (S_(s) + E0(s), 'arm' + q), 'hand' + q: (S_(s) + W0(s), 'fore' + q), 'leg' + q: (Hp(s), 'hips'), 'shin' + q: (Kn(s), 'leg' + q), 'foot' + q: (An(s), 'shin' + q)})
    return b


def crease(A, r, amp, n):  # pliegues alrededor de una articulación
    def f(p): q = p - A; d = np.linalg.norm(q * V(1, 0.9, 1), axis=1); return amp * np.sin(q[:, 1] * n + q[:, 0] * 22 + q[:, 2] * 30) * np.exp(-(d / r) ** 2)
    return f


def cuello(B): c = Capa(200, 0.012, 0.009); c.tube('neck', NECK - V(0, 0.05, 0), HEAD + V(0, 0.03, 0), 0.056, 0.05, SKIN); B.put(*c.mesh())


def manos(B):  # tres dedos y pulgar
    for s, q in SIDES:
        c = Capa(300, 0.011, 0.0058); w, hb = W_(s), 'hand' + q; c.tube('fore' + q, E_(s) * 0.4 + w * 0.6, w, 0.036, 0.029, SKIN); c.ell(hb, w + RQ(s, s * 0.002, -0.04, 0.004), (0.023, 0.037, 0.034), SKIN, (0, 0, s * OPEN))
        for i, z in enumerate((-0.021, -0.0005, 0.02)): l = (0.034, 0.04, 0.035)[i]; p0 = w + RQ(s, s * 0.002, -0.065, z + 0.004); p1 = p0 + RQ(s, -s * 0.003, -l * 0.55, z * 0.12); c.tube(hb, p0, p1, 0.0135, 0.0125, SKIN, 0.004); c.tube(hb, p1, p1 + RQ(s, -s * 0.009, -l * 0.5, 0), 0.0125, 0.01, SKIN, 0.004)
        c.tube(hb, w + RQ(s, -s * 0.006, -0.028, 0.026), w + RQ(s, -s * 0.012, -0.058, 0.046), 0.0135, 0.0105, SKIN, 0.008); B.put(*c.mesh())


def brazos(B):  # brazo desnudo bajo la manga corta
    for s, q in SIDES: c = Capa(190, 0.02, 0.009); c.tube('arm' + q, S_(s) * 0.7 + E_(s) * 0.3, E_(s), 0.043, 0.04, SKIN); c.tube('fore' + q, E_(s), W_(s) + RQ(s, 0, 0.01, 0), 0.04, 0.031, SKIN); B.put(*c.mesh())


def pantalon(B, short=False):
    r = 0.061; t = Capa(700 if short else 1050, 0.03, 0.0098); t.ell('hips', (0, H + 0.03, -0.004), (0.136, 0.085, 0.112), BOT)
    for s, q in SIDES:
        t.ell('leg' + q, Hp(s) + V(s * 0.002, 0.0, -0.045), (0.066, 0.07, 0.062), BOT)
        if short: e = Hp(s) * 0.42 + Kn(s) * 0.58; t.cap('leg' + q, Hp(s) + V(0, 0.02, 0), e, r * 1.18, r * 1.24, BOT, 0.02); ring(B, 'leg' + q, e + V(0, 0.012, 0), r * 1.2, 0.012, 0.014, BOT, 0.86, 14)
        else:
            t.tube('leg' + q, Hp(s) + V(0, -0.005, 0), Kn(s), r * 1.16, r, BOT); t.cap('shin' + q, Kn(s), An(s) + V(0, 0.028, 0), r, r * 0.93, BOT, 0.02); t.dents += [crease(Kn(s), 0.07, 0.0045, 95), crease(An(s) + V(0, 0.06, 0), 0.06, 0.005, 110)]
            ring(B, 'shin' + q, An(s) + V(0, 0.045, 0), r * 0.99, 0.014, 0.022, BOT, 1.14, 14)
    B.put(*t.mesh())
    for s, q in SIDES:
        if not short: B.seam(t, [(V(s * 0.09, y, 0), (s, 0, 0)) for y in np.linspace(H + 0.02, 0.15, 7)], 0.0035, BOT, 4, 0.0, tone=0.74)
        B.patch(t, lambda u, v, s=s: (V(s * 0.07 + (u - .5) * 0.055, H + 0.045 - v * 0.06, 0), (0, 0, -1)), BOT, 0.006, 3, 3, 0.9)


def piernas(B):  # desnudas, con calcetín
    for s, q in SIDES:
        c = Capa(420, 0.02, 0.0095); c.tube('leg' + q, Hp(s), Kn(s), 0.056, 0.045, SKIN); c.tube('shin' + q, Kn(s), An(s) + V(0, 0.02, 0), 0.045, 0.034, SKIN); c.ell('shin' + q, Kn(s) * 0.62 + An(s) * 0.38 + V(0, 0, -0.012), (0.036, 0.05, 0.038), SKIN); B.put(*c.mesh())
        a = An(s); c = Capa(200, 0.02, 0.009); c.cap('shin' + q, a, a + V(0, 0.07, 0), 0.041, 0.041, CREAM); B.put(*c.mesh()); ring(B, 'shin' + q, a + V(0, 0.066, 0), 0.037, 0.012, 0.012, CREAM, 0.93, 14)


def calzon(B): c = Capa(260, 0.03, 0.012); c.ell('hips', (0, H + 0.02, -0.004), (0.125, 0.075, 0.1), CREAM); [c.tube('leg' + q, Hp(s), Hp(s) * 0.7 + Kn(s) * 0.3, 0.064, 0.062, CREAM) for s, q in SIDES]; B.put(*c.mesh())


def zapatos(B):
    for s, q in SIDES:
        a = An(s); fb = 'foot' + q; z = Capa(380, 0.02, 0.009); z.ell(fb, a + V(s * 0.003, -0.03, 0.022), (0.05, 0.04, 0.07), SHOE); z.ell(fb, a + V(s * 0.004, -0.036, 0.075), (0.052, 0.034, 0.052), SHOE); z.tube(fb, a + V(0, -0.02, -0.006), a + V(0, 0.02, -0.008), 0.046, 0.045, SHOE); z.cuts.append(lambda p: 0.018 - p[:, 1]); B.put(*z.mesh())
        sole(B, fb, a, s, SOLE)
        for i in range(3): p0 = a + V(0, 0, 0.03 + i * 0.022); B.seam(z, [(p0 + V(x, -0.03, 0), (0.0, 1, 0.25)) for x in (-0.024, 0, 0.024)], 0.0045, SOLE, 4, 0.002)


def torso(c, col, g=0.0, w=1.0, sleeve=None, low=0.0):
    c.cap('hips', (0, H - low, 0), (0, H + 0.09, 0), 0.128 * w + g, 0.128 * w + g, col); c.ell('spine', (0, H + 0.12, 0.002), (0.133 * w + g, 0.1, 0.108 * w + g), col); c.ell('chest', (0, SH - 0.07, 0.0), (0.15 * w + g, 0.105 + g, 0.112 * w + g), col); c.tube('chest', (-0.1, SH - 0.012, -0.004), (0.1, SH - 0.012, -0.004), 0.05 + g, 0.05 + g, col); c.tube('chest', (0, SH - 0.03, 0), (0, SH + 0.035, 0), 0.075 + g, 0.058 + g, col)
    for s, q in SIDES:
        if not sleeve: continue
        a, e = S_(s), E_(s)
        if len(sleeve) == 2: m = a * 0.4 + e * 0.6; c.cap('arm' + q, a, m, *sleeve, col, 0.02); c.dents.append(crease(m, 0.05, 0.003, 110)); continue
        r1, r2, r3 = sleeve; c.tube('arm' + q, a, e, r1, r2, col); m = W_(s) + RQ(s, 0, 0.022, 0); c.cap('fore' + q, e, m, r2, r3, col, 0.018); c.dents += [crease(e, 0.06, 0.0045, 100), crease(m, 0.045, 0.0035, 130)]
    c.dents.append(lambda p: 0.0022 * np.sin(p[:, 0] * 40 + p[:, 1] * 30) * np.exp(-((p[:, 1] - H - 0.1) / 0.05) ** 2))


o = lambda y, a: (V(0, y, 0), (math.sin(a), 0, math.cos(a)))  # punto del torso: altura y ángulo (0 = delante)
def boton(B, c, y, a, r=0.0095): p, m = c.surf(*o(y, a)); B.bit('chest' if y > H + 0.17 else 'spine' if y > H + 0.08 else 'hips', 's', p + m * 0.004, (r, r, 0.006), GOLD, (0, a, 0), (7, 4))


def camiseta(B):
    c = Capa(1050, 0.03, 0.0098); torso(c, TOP, 0.005, sleeve=(0.058, 0.066)); B.put(*c.mesh()); ring(B, 'chest', V(0, SH + 0.036, 0.004), 0.066, 0.008, 0.009, TOP, 0.8, 16); ring(B, 'hips', V(0, H + 0.012, 0), 0.128, 0.01, 0.012, TOP, 0.84, 24)
    for s, q in SIDES: m = S_(s) * 0.4 + E_(s) * 0.6; ring(B, 'arm' + q, m + RQ(s, 0, 0.01, 0), 0.062, 0.007, 0.01, TOP, 0.84, 14, rz=s * OPEN)
    B.patch(c, lambda u, v: o(SH - 0.105 + v * 0.05, 0.52 + (u - .5) * 0.42), TOP, 0.007, 4, 3, 0.9)


def vestido(B):
    c = Capa(1000, 0.03, 0.0098); torso(c, TOP, -0.002, low=-0.03)
    for s, q in SIDES: a, e = S_(s), E_(s); c.ell('arm' + q, a * 0.72 + e * 0.28, (0.068, 0.062, 0.07), TOP); m = a * 0.45 + e * 0.55; ring(B, 'arm' + q, m, 0.05, 0.009, 0.011, TOP, 0.8, 14, rz=s * OPEN)
    B.put(*c.mesh()); ring(B, 'spine', V(0, H + 0.09, 0), 0.126, 0.012, 0.02, TOP, 0.68, 24)
    for s in (-1, 1):  # lazo a la espalda
        p = V(0, H + 0.09, -0.125); B.tube('spine', [p, p + V(s * 0.045, 0.035, -0.022), p + V(s * 0.085, 0.012, -0.016), p + V(s * 0.05, -0.015, -0.018), p], [V(0, 0, -1)] * 5, [0.01, 0.02, 0.022, 0.018, 0.01], TOP, 6, 0.6, 0.72)
        B.tube('hips', [p, p + V(s * 0.03, -0.06, -0.03), p + V(s * 0.045, -0.13, -0.05)], [V(0, 0, -1)] * 3, [0.01, 0.017, 0.02], TOP, 6, 0.4, 0.66)
        B.patch(c, lambda u, v, s=s: (V(0, SH - 0.005 - v * (0.048 + 0.014 * math.sin(u * PI)), 0), (math.sin(s * (0.06 + u * 1.02)), 0.55 * (1 - v) , math.cos(s * (0.06 + u * 1.02)))), CREAM, 0.01, 8, 3)


def sudadera(B):
    c = Capa(1300, 0.032, 0.0098); torso(c, TOP, 0.012, 1.14, (0.066, 0.06, 0.056)); B.put(*c.mesh()); ring(B, 'hips', V(0, H + 0.012, 0), 0.155, 0.016, 0.03, TOP, 0.84, 28, 0.97, ribs=True)
    for s, q in SIDES: ring(B, 'fore' + q, W_(s) + RQ(s, 0, 0.016, 0), 0.043, 0.012, 0.02, TOP, 0.84, 14, ribs=True, rz=s * OPEN)
    k = Capa(620, 0.03, 0.0095); k.ell('chest', (0, SH + 0.035, -0.085), (0.125, 0.07, 0.062), TOP); P = lambda g: V(math.sin(g) * 0.108, SH + 0.052 - 0.028 * math.cos(g), math.cos(g) * 0.092 - 0.012)
    for i in range(9): g0, g1 = [PI * (-0.86 + 1.72 * j / 9) for j in (i, i + 1)]; k.tube('chest', P(g0), P(g1), 0.03, 0.03, TOP)
    B.put(*k.mesh()); B.patch(c, lambda u, v: (V(0, H + 0.05 + v * 0.085, 0), (math.sin((u - .5) * (1.5 - 0.5 * v)), 0, math.cos((u - .5) * (1.5 - 0.5 * v)))), TOP, 0.013, 8, 4, 0.93)
    for s in (-1, 1): Q = [V(s * 0.042, SH + 0.03, 0.105), V(s * 0.047, SH - 0.01, 0.14), V(s * 0.05, SH - 0.055, 0.142), V(s * 0.047, SH - 0.095, 0.14)]; B.tube('chest', Q, [V(0, 0, 1)] * 4, 0.0065, CREAM, 5); B.bit('chest', 's', Q[-1], (0.009, 0.014, 0.009), CREAM, seg=(7, 4))


def peto(B):
    c = Capa(1150, 0.03, 0.0098); torso(c, TOP, 0.0, sleeve=(0.055, 0.05, 0.046), low=-0.03); B.put(*c.mesh()); ring(B, 'chest', V(0, SH + 0.036, 0.004), 0.064, 0.008, 0.009, TOP, 0.8, 16)
    for s, q in SIDES: ring(B, 'fore' + q, W_(s) + RQ(s, 0, 0.03, 0), 0.047, 0.008, 0.014, TOP, 0.85, 14, rz=s * OPEN)
    d = Capa(420, 0.03, 0.011); d.cap('hips', (0, H - 0.01, 0), (0, H + 0.095, 0), 0.138, 0.136, BOT); d.ell('spine', (0, H + 0.09, 0.002), (0.139, 0.1, 0.114), BOT); d.cuts.append(lambda p: p[:, 1] - H - 0.1); B.put(*d.mesh()); ring(B, 'spine', V(0, H + 0.095, 0), 0.134, 0.008, 0.009, BOT, 0.84, 24)
    B.patch(c, lambda u, v: o(H + 0.085 + v * 0.135, (u - .5) * (1.5 - 0.28 * v)), BOT, 0.012, 7, 5); B.patch(c, lambda u, v: o(H + 0.115 + v * 0.065, (u - .5) * 0.72), BOT, 0.02, 4, 3, 0.86)
    for s in (-1, 1):
        B.seam(c, [o(H + 0.2, s * 0.52), o(H + 0.25, s * 0.62), (V(s * 0.085, H + 0.2, 0), (0, 1, 0.35)), (V(s * 0.085, H + 0.2, 0), (0, 1, -0.3)), o(H + 0.25, PI - s * 0.55), o(H + 0.17, PI - s * 0.25), o(H + 0.1, PI + s * 0.12)], 0.014, BOT, 6, 0.002, 0.45, 0.95); boton(B, c, H + 0.205, s * 0.53, 0.014)


def chaqueta(B):
    u_ = Capa(420, 0.03, 0.0115); torso(u_, UNDER, -0.004); B.put(*u_.mesh()); ring(B, 'chest', V(0, SH + 0.036, 0.004), 0.066, 0.008, 0.009, UNDER, 0.86, 16)
    c = Capa(1350, 0.03, 0.0098); torso(c, TOP, 0.01, sleeve=(0.058, 0.052, 0.049)); half = lambda y: 0.018 + 0.05 * np.clip((y - H - 0.06) / (SH - H - 0.06), 0, 1) ** 1.2
    c.cuts += [lambda p: np.where(p[:, 2] > 0, half(p[:, 1]) - np.abs(p[:, 0]), -1), lambda p: p[:, 1] - SH - 0.045 - 0.25 * np.maximum(0, -p[:, 2]), lambda p: H + 0.022 - p[:, 1]]; B.put(*c.mesh()); s0 = Capa(100, 0.03); torso(s0, TOP, 0.01)
    for s, q in SIDES:
        ring(B, 'fore' + q, W_(s) + RQ(s, 0, 0.03, 0), 0.05, 0.008, 0.016, TOP, 0.85, 14, rz=s * OPEN); B.seam(s0, [o(y, s * (0.17 + (half(y) - 0.018) * 6)) for y in np.linspace(H + 0.03, SH - 0.1, 6)], 0.0065, TOP, 5, 0.002, 0.8, 0.86)
        B.patch(s0, lambda u, v, s=s: o(SH - 0.012 - v * 0.105, s * (0.5 + (u - .5) * (0.62 * (1 - v * 0.75) + 0.02))), TOP, 0.016, 4, 5, 1.12, 0.92)  # solapa
        B.patch(s0, lambda u, v, s=s: o(H + 0.1 + v * 0.045, s * (0.72 + (u - .5) * 0.5)), TOP, 0.007, 4, 3, 0.92); B.patch(s0, lambda u, v, s=s: o(SH - 0.125 + v * 0.02, s * (0.78 + (u - .5) * 0.5)), TOP, 0.009, 4, 2, 0.84)
    for y in (0.06, 0.105, 0.15): boton(B, s0, H + y, -0.24)
    B.seam(s0, [(V(0, SH + 0.02, 0), (math.sin(g), 0.32, math.cos(g))) for g in np.linspace(0.75, 2 * PI - 0.75, 13)], 0.019, TOP, 6, 0.004, 0.75, 1.08); ring(B, 'hips', V(0, H + 0.035, 0), 0.139, 0.01, 0.018, TOP, 0.84, 24, 0.99, gap=0.22)


def falda(B, long, col):
    """Plisada. Cuelga del hueso `skirt`; el bajo sigue en parte a los muslos para que no la atraviesen."""
    N, L, R, nu = 12, 0.3 if long else 0.215, 0.255 if long else 0.24, 48; y0 = H + 0.085
    def f(a, v): w = math.sin(a * N); r = 0.128 + (R - 0.128) * v ** 0.85 + 0.014 * v * w; return V(math.sin(a) * r, y0 - v * (L + 0.006 * w), math.cos(a) * r * (0.87 + 0.08 * v))
    for inner in (0, 1):
        X, N_, C, F = [], [], [], []; rows = (0.0, 0.2, 0.45, 0.72, 0.93, 1.0) if not inner else (0.25, 0.65, 1.0)
        for v in rows:
            for i in range(nu):
                a = 2 * PI * i / nu; p = f(a, v) * (V(1, 1, 1) if not inner else V(0.965, 1, 0.965)); X.append(p); t = f(a + 0.03, v) - f(a - 0.03, v); d = f(a, min(1, v + 0.05)) - f(a, max(0, v - 0.05)); n = np.cross(d, t); n /= np.linalg.norm(n); n = n if n @ V(p[0], 0, p[2]) > 0 else -n; N_.append(-n if inner else n)
                C.append(tn(col, 0.55 if inner else (0.98 + 0.1 * math.sin(a * N) * v) * (0.84 if v > 0.9 else 1)))
        for j in range(len(rows) - 1): F += [(j * nu + i, j * nu + (i + 1) % nu, (j + 1) * nu + (i + 1) % nu, (j + 1) * nu + i) for i in range(nu)]
        X, N_ = np.array(X), np.array(N_); k = np.clip((y0 - X[:, 1]) / L, 0, 1) ** 1.3 * 0.62; l = np.clip(0.5 + X[:, 0] / 0.16, 0, 1); B.put(X, N_, fix(X, N_, F), C, {'skirt': 1 - k, 'legL': k * l, 'legR': k * (1 - l)})


PIEZAS = {'cuello': cuello, 'manos': manos, 'brazos': brazos, 'zapatos': zapatos, 'piernas': piernas, 'calzon': calzon, 'top0': camiseta, 'top1': vestido, 'top2': sudadera, 'top3': peto, 'top4': chaqueta, 'bot0': pantalon, 'bot2': lambda B: pantalon(B, True), 'faldaL': lambda B: falda(B, 1, TOP), 'faldaS': lambda B: falda(B, 0, BOT)}
# quién da sombra a quién (además de la cabeza y de uno mismo)
JUNTO = {'cuello': ['top0'], 'manos': [], 'brazos': ['top0'], 'zapatos': ['bot0'], 'piernas': ['faldaS', 'zapatos'], 'calzon': [], 'bot0': ['top0', 'zapatos'], 'bot2': ['top0'], 'faldaL': ['top1'], 'faldaS': ['top0'], **{f'top{i}': ['cuello', 'bot0'] for i in range(5)}}


def run(k): bpy.ops.wm.read_factory_settings(use_empty=True); B = Cuerpo(); PIEZAS[k](B); return k, np.array(B.v), np.array(B.n), B.f, np.array(B.c), B.w


def sombra(k, G):
    P, F = [], []
    for q in [k] + JUNTO[k]: b = len(P); P += [Vector(p) for p in G[q][0]]; F += [tuple(b + i for i in f) for f in G[q][2]]
    pv, pf = PRIM['s'](14, 9); b = len(P); P += [Vector((p[0] * 0.27, SH + 0.32 + p[1] * 0.25, p[2] * 0.26)) for p in pv]; F += [tuple(b + i for i in f) for f in pf]; T = BVHTree.FromPolygons(P, F); X, N, _, C, _ = G[k]; out = []
    for p, n, c in zip(X, N, C):
        s = np.cross(n, V(1, 0, 0) if abs(n[0]) < 0.8 else V(0, 0, 1)); s /= np.linalg.norm(s) + 1e-9; u = np.cross(n, s); a = p + n * 0.006; q = [T.ray_cast(Vector(a), Vector(s * d[0] + n * d[1] + u * d[2]), 0.16)[3] for d in RAYS]
        out.append(tn(c, 1 - 0.55 * min(1, sum((1 - x / 0.16) ** 0.8 for x in q if x is not None) / len(RAYS) * 1.5)))
    return np.array(out)


def glb(path, G):
    """Escribe el GLB a mano: huesos sin giro, todas las piezas con la misma piel."""
    bn = bones(); names = list(bn); buf, views, acc, nodes, meshes = bytearray(), [], [], [], []
    def add(a, typ, comp, target=None, norm=False, mm=False):
        while len(buf) % 4: buf.append(0)
        views.append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': a.nbytes, **({'target': target} if target else {})}); buf.extend(a.tobytes()); x = {'bufferView': len(views) - 1, 'componentType': comp, 'count': len(a), 'type': typ}
        if norm: x['normalized'] = True
        if mm: x['min'], x['max'] = a.min(0).tolist(), a.max(0).tolist()
        acc.append(x); return len(acc) - 1
    for i, n in enumerate(names): h, p = bn[n]; nodes.append({'name': n, 'translation': (h - (bn[p][0] if p else 0)).tolist(), 'children': [j for j, m in enumerate(names) if bn[m][1] == n]})
    for q in nodes: q['children'] or q.pop('children')
    ibm = []
    for n in names:  # los brazos se enlazan abiertos: su hueso, en el modelo, está girado OPEN
        s = {'L': 1, 'R': -1}.get(n[-1]) if n[:-1] in ('arm', 'fore', 'hand') else 0; R = RZ[s] if s else np.eye(3); p = {'arm': S_, 'fore': E_, 'hand': W_}[n[:-1]](s) if s else bn[n][0]; m = np.eye(4); m[:3, :3] = R.T; m[:3, 3] = -R.T @ p; ibm.append(m.T.ravel())
    ibm = np.array(ibm, np.float32)
    tot = {}
    for k, (X, N, F, C, W) in G.items():
        J, Q = np.zeros((len(X), 4), np.uint8), np.zeros((len(X), 4), np.uint8)
        for i, w in enumerate(W):
            l = sorted(((x, names.index(n)) for n, x in w.items() if x > 0.04), reverse=True)[:4]; s = sum(x for x, _ in l); v = [round(x / s * 255) for x, _ in l]; v[0] += 255 - sum(v)
            for m, (_, j) in enumerate(l): J[i, m], Q[i, m] = j, v[m]
        I = np.array([(f[0], f[i], f[i + 1]) for f in F for i in range(1, len(f) - 1)], np.uint16); tot[k] = len(I); col = np.clip(C / V(GAIN, GAIN, GAIN, 1), 0, 1)
        meshes.append({'name': k, 'primitives': [{'attributes': {'POSITION': add(X.astype(np.float32), 'VEC3', 5126, 34962, mm=True), 'NORMAL': add(N.astype(np.float32), 'VEC3', 5126, 34962), 'COLOR_0': add((col * 65535).round().astype(np.uint16), 'VEC4', 5123, 34962, True), 'JOINTS_0': add(J, 'VEC4', 5121, 34962), 'WEIGHTS_0': add(Q, 'VEC4', 5121, 34962, True)}, 'indices': add(I.reshape(-1), 'SCALAR', 5123, 34963), 'material': 0}]}); nodes.append({'name': k, 'mesh': len(meshes) - 1, 'skin': 0})
    root = len(nodes); nodes.append({'name': 'persona', 'children': [0, *range(len(names), root)]})
    j = {'asset': {'version': '2.0', 'generator': 'tools/blender/persona.py'}, 'scene': 0, 'scenes': [{'nodes': [root]}], 'nodes': nodes, 'meshes': meshes, 'materials': [{'name': 'm', 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': 1}}], 'skins': [{'joints': list(range(len(names))), 'skeleton': 0, 'inverseBindMatrices': add(ibm, 'MAT4', 5126)}], 'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': len(buf)}]}
    t = json.dumps(j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4); buf += b'\0' * (-len(buf) % 4)
    with open(path, 'wb') as f: f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(t) + len(buf)) + struct.pack('<II', len(t), 0x4E4F534A) + t + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf))
    print('>>', ' · '.join(f'{k} {n}' for k, n in tot.items())); print('>>', os.path.getsize(path) // 1024, 'KB')


if __name__ == '__main__':
    with get_context('fork').Pool(4) as pool: G = {k: g for k, *g in pool.imap(run, PIEZAS, 1)}
    C = {k: sombra(k, G) for k in G}
    for k in G: G[k][3] = C[k]
    glb(os.path.join(OUT, 'persona.glb'), G)
