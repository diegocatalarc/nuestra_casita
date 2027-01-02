"""Árboles, arbustos y rocas del mapa, generados con Blender (ver docs/blender.md).

    python tools/blender/flora.py [--blend carpeta]        (con `pip install bpy`, o blender -b -P … -- …)

Escribe src/assets/nature/flora.glb: una malla por forma, para dibujarla instanciada en Nature.jsx. El color va en los vértices
y su canal alfa dice cuánto lo tiñe el juego (1 hojas y piedra, 0 corteza, musgo, fruta). Pies en y = 0, mirando a +Z.
Nombres: `<forma>` (primavera y verano), `<forma>.inv` (invierno, sin hojas); `.pri`, `.ver`, `.oto` son añadidos que el juego
suma a la forma en esa estación (flores, fruta, hojas caídas).
"""
import math
import os
import random
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy  # noqa: E402 (primero: trae bmesh)
import bmesh  # noqa: E402
import numpy as np  # noqa: E402
from compacta import compacta  # noqa: E402
from kit import Animal, bl, lin, rot  # noqa: E402

OUT = os.path.join(HERE, '..', '..', 'src', 'assets', 'nature', 'flora.glb')
PI = math.pi
BARK, WHITE = '#8a5f40', '#ffffff'
HEAD = 0.7  # los colores se guardan a 0,7 para que quepan brillos de más de 1 (flora.js lo deshace)


class Pieza:
    """Malla que se va sumando por trozos: vértices, normales, color (ya con su sombra) y teñido."""
    def __init__(self, name): self.name, self.v, self.n, self.c, self.f = name, [], [], [], []

    def add(self, V, N, C, F, tint):
        b = len(self.v); self.v += [tuple(x) for x in V]; self.n += [tuple(x) for x in N]
        self.c += [(*x, tint) for x in C]; self.f += [tuple(b + i for i in f) for f in F]

    def tri(self, P, color, tone=1.0, n=None, tint=1.0):
        """Cara suelta de 3 o 4 puntos; `n` fuerza la normal (hojas que heredan la de la copa)."""
        P = [np.array(p, float) for p in P]; g = np.cross(P[1] - P[0], P[2] - P[0]); g /= np.linalg.norm(g) + 1e-9
        n = g if n is None else np.array(n, float) / (np.linalg.norm(n) + 1e-9)
        if g @ n < 0: P = P[::-1]; tone = tone[::-1] if isinstance(tone, (list, tuple)) else tone
        c = np.array(lin(color)); t = tone if isinstance(tone, (list, tuple)) else [tone] * len(P)
        self.add(P, [n] * len(P), [c * k for k in t], [(0, 1, 2)] if len(P) == 3 else [(0, 1, 2), (0, 2, 3)], tint)

    def object(self):
        self.f = list({frozenset(f): f for f in self.f if len(set(f)) == len(f)}.values())  # sin caras repetidas ni degeneradas
        me = bpy.data.meshes.new(self.name); me.from_pydata([bl(p) for p in self.v], [], self.f); me.update()
        a = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.clip(np.array(self.c) * [HEAD, HEAD, HEAD, 1], 0, 1).ravel().astype(np.float32)); me.color_attributes.active_color = a
        me.shade_smooth(); me.normals_split_custom_set_from_vertices([bl(p) for p in self.n])
        ob = bpy.data.objects.new(self.name, me); bpy.context.scene.collection.objects.link(ob); return ob


class Bulto(Animal):
    """Volúmenes fundidos en una piel, sin huesos. `rough` añade irregularidad a la superficie."""
    def __init__(self, k=0.08, voxel=0.05, rough=0.0, freq=6.0): super().__init__('b', 0, k, voxel); self.rough, self.freq = rough, freq

    def field(self, p):
        d = super().field(p); f = self.freq
        if self.rough: d = d + self.rough * (np.sin(p[:, 0] * f + 1.3 * np.sin(p[:, 1] * f * 0.8)) + np.sin(p[:, 1] * f * 1.1 + 2 + np.sin(p[:, 2] * f)) + np.sin(p[:, 2] * f * 0.9 + 4)) / 3
        return d

    def grad(self, P, e=0.01):
        G = np.stack([self.field(P + e * a) - self.field(P - e * a) for a in np.eye(3)], 1); return G / (np.linalg.norm(G, axis=1, keepdims=True) + 1e-9)

    def ao(self, P, N, reach=0.3):
        """Luz ambiente: 1 al descubierto, menos en los pliegues entre bultos."""
        return np.mean([np.clip(self.field(P + N * d) / d, 0, 1) for d in (reach * 0.25, reach * 0.5, reach)], 0)

    def mesh(self, tris):
        """Piel simplificada con Decimate → (vértices, normales, triángulos) en el espacio del juego."""
        P, Q = self._skin(); me = bpy.data.meshes.new('t'); me.from_pydata([bl(p) for p in P], [], Q.tolist()); ob = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(ob)
        bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
        m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris / (len(Q) * 2)); bpy.ops.object.modifier_apply(modifier='d')
        me.calc_loop_triangles(); V = np.array([(v.co.x, v.co.z, -v.co.y) for v in me.vertices]); F = [tuple(t.vertices) for t in me.loop_triangles]
        bpy.data.objects.remove(ob); bpy.data.meshes.remove(me); return V, self.grad(V), F, (P, None)


# ------------------------------------------------------------------ árboles de hoja ancha
def trunk(p, h, r, branches, tris, seed, lean=0.0, voxel=0.03):
    """Tronco con raíces y ramas. branches = [(altura, ángulo, largo, subida, grosor)]."""
    B = Bulto(0.05, voxel); rnd = random.Random(seed); top = np.array([lean, h, 0])
    mid = np.array([lean * 0.2, h * 0.45, 0.02]); B.tube('t', (0, -0.04, 0), mid, r * 1.12, r * 0.8, BARK); B.tube('t', mid, top, r * 0.8, r * 0.52, BARK)
    for i in range(4):
        a = i * PI / 2 + 0.5 + rnd.random() * 0.6; L = r * (2.0 + rnd.random() * 0.7); B.tube('t', (math.cos(a) * r * 0.4, r * 1.1, math.sin(a) * r * 0.4), (math.cos(a) * L, -0.03, math.sin(a) * L), r * 0.5, r * 0.26, BARK, 0.06)
    tips = []
    for y, a, L, up, g in branches:
        b = np.array([lean * y / h, y, 0]); m = b + np.array([math.cos(a) * L * 0.55, up * 0.4, math.sin(a) * L * 0.55]); e = b + np.array([math.cos(a) * L, up, math.sin(a) * L])
        B.tube('t', b, m, g, g * 0.8, BARK); B.tube('t', m, e, g * 0.8, max(g * 0.5, voxel * 0.8), BARK); tips.append((m, e, g))
    V, N, F, _ = B.mesh(tris); ao = B.ao(V, N, 0.14); t = (0.62 + 0.42 * ao) * np.clip(0.72 + V[:, 1] * 0.9, 0, 1.08) * (1 + 0.07 * np.sin(V[:, 1] * 31 + V[:, 0] * 23))
    p.add(V, N, np.array(lin(BARK))[None] * t[:, None], F, 0.0); return tips


def leaf(p, at, N, s, tw, color=WHITE, tone=1.0, tint=1.0, lift=0.2):
    """Hoja en rombo pegada a la copa, que cuelga y despega la punta."""
    N = np.array(N, float); T = np.array([0, 1.0, 0]) - N * N[1]; T = T / np.linalg.norm(T) if np.linalg.norm(T) > 0.15 else np.array([1.0, 0, 0]); B = np.cross(N, T)
    D = -T * math.cos(tw) + B * math.sin(tw); W = np.cross(D, N); q = lambda d, w, o: at + N * o * s + D * d * s + W * w * s
    p.tri([q(-0.45, 0, -0.1), q(0.15, 0.46, lift * 0.6), q(0.9, 0, lift * 1.7), q(0.15, -0.46, lift * 0.6)], color, [0.78 * tone, 1.02 * tone, 1.24 * tone, 1.02 * tone], N * 0.85 + D * -0.25 + np.array([0, 0.3, 0]), tint)


def crown(p, puffs, tris, cards, size, seed, rough=0.045, k=0.03):
    """Copa: bultos fundidos con pliegues sombreados y hojas que rompen la silueta. Devuelve puntos de la superficie."""
    C = Bulto(k, 0.05, rough, 9.0); rnd = random.Random(seed)
    for c, r in puffs: C.ell('c', c, r, WHITE)
    V, N, F, _ = C.mesh(tris); lo, hi = V[:, 1].min(), V[:, 1].max()
    tone = lambda P, N_: (0.52 + 0.46 * C.ao(P, N_, 0.4)) * (0.8 + 0.3 * (P[:, 1] - lo) / (hi - lo)) * (0.93 + 0.1 * N_[:, 1])
    p.add(V, N, np.ones((len(V), 3)) * (tone(V, N) * 0.84)[:, None], F, 1.0)
    pts = []
    for i in range(cards * 9):  # reparto parejo por bultos, solo donde el bulto asoma
        c, r = puffs[rnd.choices(range(len(puffs)), [q[1][0] ** 2 for q in puffs])[0]]; y = 1 - 1.65 * rnd.random(); a = rnd.random() * 2 * PI; q = math.sqrt(max(0, 1 - y * y)); d = np.array([math.cos(a) * q, y, math.sin(a) * q])
        P = np.array(c) + d * np.array(r)
        for _ in range(3): P = P - C.grad(P[None])[0] * C.field(P[None])[0]
        if len(pts) and min(np.linalg.norm(P - o[0]) for o in pts) < size * 0.62: continue
        pts.append((P, C.grad(P[None])[0]))
        if len(pts) >= cards: break
    A = np.array([q[0] for q in pts]); M = np.array([q[1] for q in pts]); t = tone(A, M)
    for i, (P, n) in enumerate(pts): leaf(p, P, n, size * (0.85 + rnd.random() * 0.4), (rnd.random() - 0.5) * 1.5, tone=t[i] * (0.98 + rnd.random() * 0.16))
    return pts


def twigs(p, tips, seed, n=3):
    """Ramitas de invierno: láminas finas en abanico al final de cada rama."""
    r = random.Random(seed)
    for m, e, g in tips:
        d = (e - m) / np.linalg.norm(e - m)
        for b in range(n + 1):
            o = m + (e - m) * (0.35 + 0.65 * b / n); v = d + np.array([r.uniform(-0.8, 0.8), r.uniform(0.1, 0.9), r.uniform(-0.8, 0.8)]); v /= np.linalg.norm(v); L = 0.2 + r.random() * 0.16; w = np.cross(v, [0.3, 0.2, 0.9]); w = w / np.linalg.norm(w) * g * 0.42; u = np.cross(v, w)
            for s in (w, u): p.tri([o - s, o + s, o + v * L], BARK, 0.92, np.array([0, 0.6, 0]) + v * 0.3, 0.0)


FORMS = {
    # copa: (centro, radios) de cada bulto; ramas: (altura, ángulo, largo, subida, grosor)
    'roble': dict(h=1.15, r=0.125, tris=190, cards=112, size=0.2, br=[(0.7, 0.3, 0.55, 0.5, 0.05), (0.8, 2.3, 0.55, 0.55, 0.05), (0.75, 4.2, 0.5, 0.55, 0.048), (1.05, 5.5, 0.3, 0.6, 0.04)],
                  puffs=[((0, 1.42, 0), (0.46, 0.38, 0.45)), ((0.44, 1.32, 0.14), (0.32, 0.27, 0.31)), ((-0.42, 1.36, 0.16), (0.32, 0.28, 0.31)), ((-0.08, 1.3, -0.44), (0.33, 0.28, 0.3)), ((0.1, 1.28, 0.44), (0.29, 0.24, 0.27)), ((0.2, 1.74, -0.06), (0.32, 0.27, 0.31)), ((-0.2, 1.78, 0.06), (0.27, 0.24, 0.27))]),
    'olmo': dict(h=1.2, r=0.115, tris=190, cards=108, size=0.2, lean=0.1, br=[(0.75, 1.0, 0.5, 0.65, 0.05), (0.85, 3.6, 0.6, 0.45, 0.05), (1.0, 5.4, 0.45, 0.6, 0.042), (1.1, 2.4, 0.2, 0.7, 0.04)],
                 puffs=[((0.1, 1.5, 0), (0.42, 0.33, 0.4)), ((-0.46, 1.28, -0.08), (0.3, 0.23, 0.28)), ((0.42, 1.62, 0.18), (0.29, 0.24, 0.28)), ((0.2, 1.38, -0.4), (0.3, 0.24, 0.28)), ((-0.08, 1.44, 0.4), (0.28, 0.23, 0.26)), ((0.1, 1.96, 0), (0.29, 0.25, 0.28)), ((-0.24, 1.72, -0.12), (0.27, 0.23, 0.26))]),
    'alamo': dict(h=1.35, r=0.095, tris=160, cards=100, size=0.18, br=[(0.8, 0.8, 0.22, 0.75, 0.038), (0.95, 2.9, 0.22, 0.85, 0.038), (1.1, 5.0, 0.2, 1.0, 0.036), (1.3, 1.5, 0.05, 1.05, 0.036)],
                  puffs=[((0, 1.12, 0), (0.32, 0.38, 0.32)), ((0.05, 1.58, 0.04), (0.33, 0.4, 0.32)), ((-0.05, 2.05, -0.03), (0.28, 0.38, 0.28)), ((0.02, 2.48, 0), (0.19, 0.34, 0.19)), ((0.14, 1.32, -0.14), (0.22, 0.28, 0.22)), ((-0.15, 1.72, 0.12), (0.21, 0.27, 0.21))]),
    'frutal': dict(h=0.95, r=0.105, tris=180, cards=100, size=0.18, lean=-0.06, br=[(0.55, 0.2, 0.52, 0.42, 0.048), (0.62, 2.2, 0.5, 0.45, 0.048), (0.6, 4.3, 0.52, 0.42, 0.046), (0.85, 3.3, 0.2, 0.55, 0.04)],
                   puffs=[((-0.04, 1.2, 0), (0.42, 0.34, 0.41)), ((0.42, 1.08, 0.06), (0.29, 0.25, 0.29)), ((-0.36, 1.1, 0.26), (0.28, 0.25, 0.28)), ((-0.18, 1.08, -0.4), (0.29, 0.25, 0.28)), ((0.16, 1.05, 0.4), (0.26, 0.22, 0.25)), ((0.1, 1.5, -0.05), (0.31, 0.26, 0.3))]),
}


def broad(name, seed):
    f = FORMS[name]; r = random.Random(seed); lean = f.get('lean', 0); out = []
    p = Pieza(name); trunk(p, f['h'], f['r'], [b[:4] + (b[4],) for b in f['br'][:3]], 84, seed, lean); pts = crown(p, f['puffs'], f['tris'], f['cards'], f['size'], seed); out.append(p)
    w = Pieza(name + '.inv'); br = [(y, a, L * 1.12, up * 1.15, g) for y, a, L, up, g in f['br']] + [(f['h'] * 0.92, r.random() * 6, 0.34, 0.62, 0.036), (f['h'] * 0.7, r.random() * 6, 0.5, 0.3, 0.036)]; twigs(w, trunk(w, f['h'], f['r'], br, 210, seed, lean, 0.02), seed, 5)
    for i in range(7): a = r.random() * 6.28; q = 0.3 + r.random() * 0.4; leaf(w, np.array([math.cos(a) * q, 0.012, math.sin(a) * q]), (0, 1, 0), 0.1, a, '#8a6a48', 0.9, 0.0, 0.02)
    out.append(w)
    o = Pieza(name + '.oto')  # hojas caídas al pie
    for i in range(20): a = i * 2.39996; q = 0.22 + 0.62 * math.sqrt(r.random()); leaf(o, np.array([math.cos(a) * q, 0.014 + r.random() * 0.012, math.sin(a) * q]), (0, 1, 0), 0.085 + r.random() * 0.03, a * 3, tone=0.82 + r.random() * 0.3, lift=0.03)
    out.append(o)
    b = Pieza(name + '.pri')  # flores y brotes claros sobre la copa
    for i, (P, n) in enumerate(pts):
        if n[1] < -0.2 or i % (2 if name == 'frutal' else 4): continue
        q = P + n * 0.045 + np.array([r.uniform(-.06, .06), r.uniform(-.05, .05), r.uniform(-.06, .06)]); t = np.cross(n, [0.3, 1, 0.2]); t /= np.linalg.norm(t); u = np.cross(n, t); s = 0.05 if name == 'frutal' else 0.036
        b.tri([q + t * s, q + u * s, q - t * s, q - u * s], '#fff6f4' if name == 'frutal' else WHITE, 1.0, n * 0.7 + np.array([0, 0.5, 0]), 0.0 if name == 'frutal' else 0.35)
    out.append(b)
    if name == 'frutal':
        v = Pieza('frutal.ver'); k = 0
        for P, n in pts:
            if n[1] > 0.55 or n[1] < -0.55 or k >= 13: continue
            k += 1; c = P + n * 0.03 - np.array([0, 0.03, 0]); s = 0.052; X = [c + np.array(d) * s for d in ((1, 0, 0), (0, 0, 1), (-1, 0, 0), (0, 0, -1), (0, 1, 0), (0, -1.05, 0))]
            v.add(X, [np.array(x - c) / s for x in X], [np.array(lin('#e2432f')) * q for q in (0.95, 0.95, 0.95, 0.95, 1.15, 0.7)], [(4, 1, 0), (4, 2, 1), (4, 3, 2), (4, 0, 3), (5, 0, 1), (5, 1, 2), (5, 2, 3), (5, 3, 0)], 0.0)
        out.append(v)
    return out


# ------------------------------------------------------------------ pinos, tocón
def pine(name, seed, tiers, r0, h0, h1, n0, droop):
    """Pino de ramas en pisos: cada rama es un pliegue con el lomo claro y los bordes caídos."""
    p = Pieza(name); r = random.Random(seed)
    T = Bulto(0.03, 0.03); T.tube('t', (0, -0.03, 0), (0, h0 + 0.35, 0), 0.075, 0.05, BARK)
    for i in range(4): a = i * PI / 2 + r.random(); T.tube('t', (0, 0.09, 0), (math.cos(a) * 0.15, -0.02, math.sin(a) * 0.15), 0.04, 0.02, BARK, 0.04)
    V, N, F, _ = T.mesh(40); p.add(V, N, np.array(lin('#7a5238'))[None] * np.clip(0.7 + V[:, 1:2] * 1.2, 0, 1.05), F, 0.0)
    for j in range(tiers):
        t = j / (tiers - 1); y = h0 + (h1 - h0) * t ** 0.92; R = r0 * (1 - t) ** 0.85 + 0.055; n = max(4, round(n0 * (1 - t * 0.45))); H = (h1 - h0) / tiers * (1.75 - 0.35 * t); a0 = r.random() * 6
        for i in range(n):
            a = a0 + (i + (r.random() - 0.5) * 0.3) / n * 2 * PI; L = R * (0.88 + r.random() * 0.24); w = PI / n * 1.22; dz = droop * R * (0.85 + r.random() * 0.3)
            P = lambda q, e, h: np.array([math.cos(a + e) * q, h, math.sin(a + e) * q])
            top, mid, tip = P(0.0, 0, y + H), P(L * 0.6, 0, y + H * 0.3), P(L, 0, y - dz); s1, s2 = P(L * 0.72, -w, y - dz * 0.75), P(L * 0.72, w, y - dz * 0.75); k = 0.9 + 0.16 * t + (r.random() - 0.5) * 0.1; out = P(1, 0, 0.75)
            p.tri([top, s1, mid], WHITE, [0.6 * k, 0.72 * k, 0.98 * k], P(1, -w * 0.9, 0.85)); p.tri([top, mid, s2], WHITE, [0.6 * k, 0.98 * k, 0.72 * k], P(1, w * 0.9, 0.85))
            p.tri([mid, s1, tip], WHITE, [0.98 * k, 0.78 * k, 1.2 * k], P(1, -w * 0.7, 0.7)); p.tri([mid, tip, s2], WHITE, [0.98 * k, 1.2 * k, 0.78 * k], P(1, w * 0.7, 0.7))
            if j < tiers - 1: p.tri([P(0, 0, y + H * 0.25), s2, s1], WHITE, 0.42 * k, (0, -1, 0))  # panza oscura: cierra la rama y da sombra
    return p


def stump():
    p = Pieza('tocon'); B = Bulto(0.05, 0.03); B.tube('t', (0, -0.04, 0), (0, 0.17, 0), 0.15, 0.125, BARK)
    for i in range(5): a = i * 1.256 + 0.3; B.tube('t', (0, 0.1, 0), (math.cos(a) * 0.27, -0.03, math.sin(a) * 0.27), 0.06, 0.03, BARK, 0.06)
    V, N, F, _ = B.mesh(90); V[:, 1] = np.minimum(V[:, 1], 0.21); p.add(V, N, np.array(lin(BARK))[None] * np.clip(0.7 + V[:, 1:2] * 1.4, 0, 1.05), F, 0.0)
    for R, c, y in ((0.125, '#d9b483', 0.213), (0.085, '#c79c69', 0.216), (0.045, '#e3c394', 0.219)):  # anillos
        for i in range(9): a, b = i / 9 * 2 * PI, (i + 1) / 9 * 2 * PI; p.tri([(0, y, 0), (math.cos(b) * R, y, math.sin(b) * R), (math.cos(a) * R, y, math.sin(a) * R)], c, 1.0, (0, 1, 0), 0.0)
    return p


# ------------------------------------------------------------------ arbustos y rocas
def bush(name, seed, puffs, berries=None):
    p = Pieza(name); pts = crown(p, puffs, 70, 56, 0.4, seed, 0.06, 0.1)
    p.v = [(x, max(y, -0.08), z) for x, y, z in p.v]
    if berries:
        r = random.Random(seed)
        for P, n in pts:
            if n[1] < 0.1 or r.random() > 0.6: continue
            q = P + n * 0.09; t = np.cross(n, [0.3, 1, 0.2]); t /= np.linalg.norm(t); u = np.cross(n, t); p.tri([q + t * 0.075, q + u * 0.075, q - t * 0.075, q - u * 0.075], berries, 1.0, n + np.array([0, 0.4, 0]), 0.0)
    return p


def rock(name, seed, stones):
    """Piedra tallada: casco de puntos con los cantos biselados y más claros, musgo arriba y una mata al pie."""
    p = Pieza(name); r = random.Random(seed)
    for cx, cz, R, H, n, bev in stones:
        bm = bmesh.new(); pts = []
        for i in range(n):  # anillos a tres alturas: base ancha, hombro y cima partida
            lv = i % 3; a = i * 2.39996 + r.random() * 0.5; q = (1.0, 0.86, 0.5)[lv] * (0.86 + r.random() * 0.2); pts.append((math.cos(a) * q * R + cx, (-0.04, 0.58, 1.0)[lv] * H * (0.88 + r.random() * 0.2 if lv else 1), math.sin(a) * q * R * 0.88 + cz))
        for q in pts: bm.verts.new(bl(q))
        bmesh.ops.convex_hull(bm, input=bm.verts); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
        bmesh.ops.dissolve_limit(bm, angle_limit=0.32, verts=bm.verts, edges=bm.edges); old = len(bm.faces)
        if bev: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if e.calc_length() > 0.12 and min(v.co.z for v in e.verts) > 0.01], offset=bev, segments=1, affect='EDGES', profile=0.5)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); area = sorted(f.calc_area() for f in bm.faces)[-max(1, old // 2)]
        for f in bm.faces:
            P = [np.array((v.co.x, v.co.z, -v.co.y)) for v in f.verts]; N = np.array((f.normal.x, f.normal.z, -f.normal.y)); c = np.mean(P, 0)
            if N[1] < -0.6: continue
            edge = f.calc_area() < area * 0.42; moss = N[1] > 0.72 and c[1] > H * 0.55 and not edge
            tone = lambda q: (0.62 + 0.34 * min(1, max(0, q[1]) / H)) * (1.22 if edge else 0.96 + 0.06 * math.sin(c[0] * 17 + c[2] * 11))
            V = P; p.add(V, [N] * len(V), [np.array(lin(WHITE)) * tone(q) for q in V], [(0, i, i + 1) for i in range(1, len(V) - 1)], 1.0)
            if moss: p.add([c + (q - c) * 0.9 + N * 0.02 for q in P], [N] * len(P), [np.array(lin('#86a055')) * (0.85 + 0.3 * r.random()) for q in P], [(0, i, i + 1) for i in range(1, len(P) - 1)], 0.0)
        bm.free()
    for i in range(6):
        a = 1.0 + i * 0.27; b = np.array([math.cos(a) * 0.86, 0, math.sin(a) * 0.8]); h = 0.3 + r.random() * 0.2; d = np.array([math.cos(a) * 0.18, h, math.sin(a) * 0.18]); w = np.array([-math.sin(a), 0, math.cos(a)]) * 0.05
        p.tri([b - w, b + w, b + d], '#74a552', [0.7, 0.7, 1.15], (0, 1, 0.2), 0.0)
    return p


def main(argv):
    bpy.ops.wm.read_factory_settings(use_empty=True); P = []
    for i, n in enumerate(FORMS): P += broad(n, i + 3)
    P += [pine('pino1', 2, 7, 0.36, 0.34, 1.62, 9, 0.3), pine('pino2', 5, 8, 0.29, 0.3, 1.78, 8, 0.42), pine('pino3', 9, 6, 0.38, 0.42, 1.5, 9, 0.18), stump()]
    P += [bush('mata1', 4, [((0, 0.42, 0), (0.72, 0.6, 0.68)), ((0.55, 0.3, 0.25), (0.5, 0.44, 0.48)), ((-0.5, 0.32, 0.2), (0.5, 0.46, 0.48)), ((0.05, 0.3, -0.5), (0.52, 0.42, 0.46))]),
          bush('mata2', 8, [((-0.1, 0.5, 0), (0.6, 0.66, 0.6)), ((0.5, 0.36, -0.1), (0.52, 0.5, 0.5)), ((-0.45, 0.26, 0.38), (0.46, 0.38, 0.42))], '#f4e3ee')]
    P += [rock('roca1', 3, [(0, 0, 0.82, 0.92, 15, 0.07), (0.76, 0.4, 0.36, 0.42, 9, 0.04), (-0.62, 0.6, 0.27, 0.28, 8, 0)]), rock('roca2', 11, [(-0.18, 0.02, 0.66, 1.2, 14, 0.07), (0.5, 0.1, 0.52, 0.62, 12, 0.055), (-0.66, 0.58, 0.28, 0.26, 8, 0)])]
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    for p in P: p.object()
    if '--blend' in argv: d = argv[argv.index('--blend') + 1]; os.makedirs(d, exist_ok=True); bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(os.path.join(d, 'flora.blend')))
    path = os.path.abspath(OUT)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_materials='NONE', export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True, export_all_vertex_colors=False, export_texcoords=False, export_animations=False, export_yup=True)
    compacta(path); print('>> ' + ' · '.join(f'{p.name} {len(p.f)}' for p in P)); print(f'>> {os.path.getsize(path) / 1024:.0f} KB')


if __name__ == '__main__': main(sys.argv)
