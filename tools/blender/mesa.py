"""Mesa de fabricar de 3×3 (src/assets/places/mesa.glb).

    python tools/blender/mesa.py

`mesa` cuerpo · `mesa.tinta` dibujos del libro (se ocultan de cerca: ahí va el texto del juego) · `mesa.lam` farol · `pz.<id>` cada ingrediente de src/game/patterns.js (uno nuevo: su función aquí y en `PZ`).
Origen en el centro de la huella, frente hacia +Z. Las medidas de abajo las repite src/scene/Mesa.jsx.
"""
import math
import sys

sys.dont_write_bytecode = True
import bpy
import numpy as np
import fachadas as K
from lugares import GOLD, IRON, PI, ST, ST2, ST3, TAU, V, W, W2, W3
from monte import CREAM, Monte
from casita import heart
from kit import lin, rot

L1, L2, L3, L4 = '#c99a63', '#bb8a54', '#d3a670', '#b27f4b'  # tablero
CUT, CUT2 = '#8f6238', '#a87a49'  # madera tallada
T, HW, HD = .76, 1.3, .68  # altura del tablero, medio ancho, medio fondo
CELL, GZ, RIM = .28, .185, .026  # casilla, centro de la cuadrícula en z, listón
TX, TZ = -.88, .02  # centro de la bandeja
TILT = .62  # inclinación del atril


class Mesa(Monte):
    def quad(self, P, c, t=1.0, n=(0, 1, 0)): self.tri(P, c, t, n, 0.0)

    def plank(self, x0, x1, z0, z1, y, h, c, seg=3, b=.009):
        """Tabla con cantos matados y la cara dividida, para que coja sombra y veta."""
        r = self.rnd; X = np.linspace(x0 + b, x1 - b, seg + 1); t = r.uniform(.95, 1.06)
        for i in range(seg): k = t * r.uniform(.98, 1.03); self.quad([(X[i], y, z0 + b), (X[i + 1], y, z0 + b), (X[i + 1], y, z1 - b), (X[i], y, z1 - b)], c, k)
        for z, zi, s in ((z0, z0 + b, -1), (z1, z1 - b, 1)):
            self.quad([(x0, y - b, z), (x1, y - b, z), (x1 - b, y, zi), (x0 + b, y, zi)], c, t * 1.12, (0, .7, s * .7)); self.quad([(x0, y - h, z), (x1, y - h, z), (x1, y - b, z), (x0, y - b, z)], c, t * .9, (0, 0, s))
        for x, xi, s in ((x0, x0 + b, -1), (x1, x1 - b, 1)):
            self.quad([(x, y - b, z0), (x, y - b, z1), (xi, y, z1 - b), (xi, y, z0 + b)], c, t * 1.12, (s * .7, .7, 0)); self.quad([(x, y - h, z0), (x, y - h, z1), (x, y - b, z1), (x, y - b, z0)], c, t * .92, (s, 0, 0))
        for _ in range(int((x1 - x0) / .3)):  # vetas
            a = r.uniform(x0 + .03, x1 - .2); q = r.uniform(z0 + .03, z1 - .03); l = r.uniform(.08, .17); self.quad([(a, y + .001, q), (a + l * .5, y + .001, q - .004), (a + l, y + .001, q), (a + l * .5, y + .001, q + .004)], c, .78)


def grid(p):
    s = CELL; w = s * 3 / 2
    for i in range(3):
        for j in range(3):
            x, z = (i - 1) * s, GZ + (j - 1) * s; o, q = s / 2 - RIM / 2, s / 2 - RIM / 2 - .022; y, f = T + .012, T - .03
            O = [(x - o, y, z - o), (x + o, y, z - o), (x + o, y, z + o), (x - o, y, z + o)]; I = [(x - q, f, z - q), (x + q, f, z - q), (x + q, f, z + q), (x - q, f, z + q)]; tone = 1.04 if (i + j) % 2 else .95
            for u in range(2):
                for v in range(2): a, b = x - q + u * q, z - q + v * q; p.quad([(a, f, b), (a + q, f, b), (a + q, f, b + q), (a, f, b + q)], CUT2, tone)
            for k, n in enumerate(((0, .5, 1), (-1, .5, 0), (0, .5, -1), (1, .5, 0))): a, b = k, (k + 1) % 4; p.quad([O[a], O[b], I[b], I[a]], CUT, 1.0, n)
    for k in range(4):
        c = (k - 1.5) * s; e = RIM / 2 + (.02 if k in (0, 3) else 0)
        p.box((c, T + .004, GZ), (e * 2, .02, w * 2 + .066), '#e0b680', skip=((1, -1),)); p.box((0, T + .0045, GZ + c), (w * 2 + .066, .02, e * 2), '#e0b680', skip=((1, -1),))
    for a in (-1, 1):
        for b in (-1, 1): p.ball((a * w, T + .014, GZ + b * w), (.017, .01, .017), GOLD, 6, 3, y0=0.0)


def tray(p):
    w, d = .66, 1.1; c1 = '#a06c3e'; h = .085
    p.box((TX, T + .008, TZ), (w, .016, d), '#7d5231')
    for i in range(2):
        for j in range(3): x, z = TX + (i - .5) * w / 2, TZ + (j - 1) * d / 3; p.quad([(x - .15, T + .018, z - .17), (x + .15, T + .018, z - .17), (x + .15, T + .018, z + .17), (x - .15, T + .018, z + .17)], '#e9d6b2', 1.0 if (i + j) % 2 else .93)
    for s in (-1, 1): p.box((TX + s * w / 2, T + h / 2, TZ), (.03, h, d + .03), c1); p.box((TX, T + h / 2, TZ + s * d / 2), (w, h, .03), c1)
    p.box((TX, T + h / 2 - .01, TZ), (.022, h - .02, d), c1)
    for s in (-1, 1): p.box((TX, T + h / 2 - .01, TZ + s * d / 6), (w, h - .02, .022), c1)


def slant(p, z, y, x=0): return p.at((TILT, 0, 0), (x, y, z))


def book(p, k):
    slant(p, -.44, T + .15); p.box((0, -.03, 0), (1.04, .035, .5), '#94623a'); p.box((0, .005, .235), (1.04, .06, .03), '#7d5231'); p.at()
    for s in (-1, 1): p.box((s * .4, T + .07, -.52), (.05, .2, .16), '#7d5231')
    slant(p, -.44, T + .15); p.puff((0, 0, -.01), (.98, .035, .46), '#a8434d', 9, 8, 4)
    cur = lambda u: .02 + .03 * math.sin(min(1, u * 1.35) * PI) ** .8 * (1 - .35 * u)
    for s in (-1, 1):
        N = 6; X = [.004 + .462 * i / N for i in range(N + 1)]; Y = [.018 + cur(i / N) * .9 for i in range(N + 1)]
        for i in range(N):
            q = (Y[i + 1] - Y[i]) / (X[1] - X[0]); t = (.86, .96, 1, 1, 1, 1)[i]
            p.quad([(s * X[i], Y[i], -.225), (s * X[i + 1], Y[i + 1], -.225), (s * X[i + 1], Y[i + 1], .205), (s * X[i], Y[i], .205)], CREAM, t, (-s * q, 1, 0)); p.quad([(s * X[i], .01, .205), (s * X[i + 1], .01, .205), (s * X[i + 1], Y[i + 1], .205), (s * X[i], Y[i], .205)], '#e2d2b2', 1, (0, 0, 1))
        p.quad([(s * X[-1], .01, -.225), (s * X[-1], .01, .205), (s * X[-1], Y[-1], .205), (s * X[-1], Y[-1], -.225)], '#e2d2b2', 1, (s, 0, 0))
    p.quad([(.03, .03, .207), (.055, .03, .207), (.05, .012, .27), (.025, .012, .27)], '#4f8fb0', 1, (0, 1, .3)); p.at()
    slant(k, -.44, T + .15); y = .057; ink = '#8a6a50'
    for a in range(3):
        for b in range(3):
            if (a, b) != (1, 2) and b != 2 or b == 1: pass
            x, z = -.33 + a * .075, -.1 + b * .075; k.quad([(x, y, z), (x + .062, y, z), (x + .062, y, z + .062), (x, y, z + .062)], '#c98a4e' if b == 1 or (b == 0 and a != 1) else '#e6d3ae')
    k.quad([(-.35, y, -.18), (-.1, y, -.18), (-.1, y, -.155), (-.35, y, -.155)], '#d9697f')
    for i in range(6): l = (.3, .27, .31, .22, .29, .18)[i]; k.quad([(.09, y, -.15 + i * .05), (.09 + l, y, -.15 + i * .05), (.09 + l, y, -.136 + i * .05), (.09, y, -.136 + i * .05)], ink)
    k.at()


def easel(p):
    x, z = .88, -.32
    p.box((x, T + .012, z + .02), (.68, .024, .56), '#94623a'); slant(p, z - .02, T + .15, x)
    p.box((0, -.02, 0), (.66, .035, .5), '#a06c3e'); p.quad([(-.29, .002, -.215), (.29, .002, -.215), (.29, .002, .2), (-.29, .002, .2)], '#f3e6cb'); p.box((0, .02, .225), (.66, .06, .035), '#7d5231')
    for s in (-1, 1): p.box((s * .31, .008, 0), (.034, .03, .5), '#8a5a35')
    p.box((0, .008, -.235), (.66, .03, .034), '#8a5a35'); p.at()
    for s in (-1, 1): p.box((x + s * .25, T + .08, z - .13), (.045, .2, .1), '#7d5231')


def tools(p):
    z = -.655; Y = T + .44
    # sierra
    p.quad([(-1.14, Y + .1, z + .012), (-.68, Y + .035, z + .012), (-.68, Y - .02, z + .012), (-1.14, Y - .06, z + .012)], '#cfd6dc', 1.05, (0, 0, 1))
    for i in range(11): a = -1.13 + i * .041; b = Y - .058 + i * .0036; p.tri([(a, b, z + .012), (a + .041, b + .003, z + .012), (a + .02, b - .02, z + .012)], '#aeb8c0', 1, (0, 0, 1), 0)
    p.tube([(-1.13, Y + .09, z + .02), (-1.21, Y + .1, z + .02), (-1.235, Y + .01, z + .02), (-1.2, Y - .07, z + .02), (-1.13, Y - .06, z + .02)], .024, '#c0563f', 6)
    # martillo, formones y hacha
    p.tube([(.72, Y + .1, z + .03), (.7, Y - .22, z + .03)], [.017, .021], '#d3a670', 6); p.box((.72, Y + .11, z + .035), (.19, .065, .06), '#7f8a96'); p.box((.635, Y + .11, z + .035), (.03, .08, .075), '#98a3ae')
    for i, c in enumerate(('#d9655a', '#7fa9c9', '#e0a24e')): a = .86 + i * .075; p.tube([(a, Y + .11, z + .03), (a, Y - .01, z + .03)], [.018, .022], c, 6); p.box((a, Y - .085, z + .028), (.026, .15, .01), '#cfd6dc')
    p.box((.935, Y + .02, z + .03), (.26, .03, .05), '#7d5231')
    p.tube([(1.15, Y + .15, z + .03), (1.13, Y - .24, z + .03)], [.018, .022], '#d3a670', 6)
    A = [(1.14, Y + .15), (1.22, Y + .2), (1.26, Y + .1), (1.22, Y + .0), (1.14, Y + .06)]
    for q in (.045, .016): p.quad([(a, b, z + q) for a, b in A[:4]] , '#98a3ae', 1.05, (0, 0, 1)); p.tri([(*A[0], z + q), (*A[3], z + q), (*A[4], z + q)], '#98a3ae', 1, (0, 0, 1), 0)
    for i in range(5): (a, b), (c, d) = A[i], A[(i + 1) % 5]; p.quad([(a, b, z + .016), (c, d, z + .016), (c, d, z + .045), (a, b, z + .045)], '#7f8a96', 1, ((a + c) / 2 - 1.18, (b + d) / 2 - Y - .1, 0))
    p.box((1.12, Y + .105, z + .03), (.05, .08, .045), '#7f8a96')


def mesa(p, k, l):
    r = p.rnd
    for i in range(6):  # tarima
        z = -.86 + i * .3; p.plank(-1.62 + .05 * (i % 2), 1.62 - .05 * ((i + 1) % 2), z, z + .285, .1, .09, ('#a97b4c', '#b58654', '#a07044')[i % 3], 6)
    for sx in (-1, 1):  # patas y travesaños
        for z in (-.53, .53): p.box((sx * 1.13, .4, z), (.15, .62, .15), W2, wob=.004); p.box((sx * 1.13, .15, z), (.2, .1, .2), W3)
        p.box((sx * 1.13, .27, 0), (.09, .1, .95), W2); p.beam((sx * 1.06, .42, .55), (sx * .8, .66, .55), .07, .07, W2)
    for i in range(3): p.plank(-1.08, 1.08, -.42 + i * .28, -.15 + i * .28, .34, .04, L4, 3)  # balda
    p.box((0, .65, .55), (2.3, .13, .07), W2); p.box((0, .65, -.55), (2.3, .13, .07), W2)
    for sx in (-1, 1): p.box((sx * 1.13, .65, 0), (.07, .13, 1.0), W2); p.box((sx * .46, .645, .592), (.62, .105, .03), '#c08a52'); p.ball((sx * .46, .645, .62), .024, GOLD, 7, 4)
    heart(p, (0, .647, .595), .05, '#e0607a')
    for x, q in ((-.7, .1), (-.42, -.02), (-.56, .3)):  # troncos en la balda
        y = .34 + .085 + (.14 if q == .3 else 0); z = .06 if q == .3 else q - .02; p.tube([(x - .0, y, -.35), (x, y, .43)], .085, '#8a5a38', 7, caps=False); p.disc((x, y, .43), .085, '#e4bd86', 7); p.disc((x, y, .432), .045, '#c99a63', 7)
    p.box((.32, .45, .12), (.46, .2, .42), '#a97b4c'); p.box((.32, .52, .335), (.48, .05, .02), '#7d5231'); p.box((.32, .4, .335), (.48, .05, .02), '#7d5231')
    for i, c in enumerate(('#8496ab', '#a9a196', '#c2b9ab')): p.puff((.2 + i * .12, .57, .12 + .05 * (i % 2)), (.17, .13, .17), c, 3, 8, 4, wob=.04)
    for i, c in enumerate(('#d9655a', '#fbf3e4', '#7fa9c9')): p.puff((.83, .37 + .07 * i, .12), (.4 - .03 * i, .07, .38), c, 5, 8, 4)
    g = CELL * 1.5 + .035; Z = np.linspace(-HD, HD, 9)
    for i in range(8):
        c = (L1, L2, L3, L4)[(i * 3) % 4]; a, b = Z[i] + .003, Z[i + 1] - .003
        if b <= GZ - g + .02 or a >= GZ + g: p.plank(-HW, HW, a, b, T, .09, c, 8)
        else:
            e = min(b, GZ + g - .015)
            p.plank(-HW, -g + .02, a, e, T, .09, c, 4); p.plank(g - .02, HW, a, e, T, .09, c, 4)
    p.plank(-HW, HW, GZ + g - .012, HD - .003, T, .09, L2, 8)  # tabla del borde, entera
    p.box((0, T - .05, GZ), (g * 2 + .02, .03, g * 2), CUT)
    grid(p); tray(p); easel(p); book(p, k)
    # placa de «Fabricar»
    p.puff((.88, T + .025, .36), (.7, .06, .42), '#8a5a35', 8, 12, 4); p.puff((.88, T + .055, .36), (.64, .075, .36), '#d3637c', 7, 14, 5)
    # respaldo con tejadillo
    for i in range(4): p.box((0, T + .09 + i * .187, -.68), (2.5, .18, .045), (L1, L3, L1, L3)[i], tone=r.uniform(.98, 1.08))
    for s in (-1, 1): p.box((s * 1.28, .84, -.68), (.12, 1.6, .13), W2, wob=.004)
    p.box((0, T + .81, -.67), (2.62, .09, .12), W2)
    for row, (z, y) in enumerate(((-.6, T + .87),)):
        n = 13 + row
        for i in range(n): x = -1.42 + 2.84 * (i + .5) / n; p.box((x, y, z), (2.84 / n - .012, .035, .2), ('#d2664c', '#e58a60', '#c95c45')[(i * 5 + row) % 3], (.5, 0, 0), r.uniform(.93, 1.07))
    for i in range(12): p.box((-1.42 + 2.84 * (i + .5) / 12, T + .87, -.8), (2.84 / 12 - .012, .035, .19), '#c95c45', (-.5, 0, 0), r.uniform(.93, 1.05))
    p.tube([(-1.44, T + .92, -.7), (1.44, T + .92, -.7)], .04, '#b9523d', 6); tools(p)
    # farol en el poste izquierdo
    x, y, z = -1.5, 1.2, -.6; p.tube([(-1.3, y + .24, z - .04), (x, y + .26, z), (x, y + .15, z)], .016, IRON, 5); p.lathe([(.075, .1), (.03, .16), (0, .17)], 6, IRON, c=(x, y, z)); p.lathe([(0, -.075), (.07, -.07), (.07, -.05)], 6, IRON, c=(x, y, z)); l.lathe([(.055, -.05), (.065, .1)], 6, '#ffe2a0', c=(x, y, z))
    for i in range(3): a = i / 3 * TAU + .5; p.tube([(x + math.cos(a) * .068, y - .06, z + math.sin(a) * .068), (x + math.cos(a) * .072, y + .11, z + math.sin(a) * .072)], .008, IRON, 4)
    # cesta de mimbre en el suelo
    c = V(1.62, .02, .62)
    for j in range(5): R = .2 + .017 * j; p.lathe([(R - .008, .065 * j), (R + .016, .065 * j + .032), (R - .002, .065 * j + .065)], 12, ('#c99a5c', '#b58447')[j % 2], c=c)
    p.lathe([(.27, .325), (.3, .345), (.27, .365), (.24, .345)], 12, '#a87439', c=c); p.lathe([(.25, .25), (0, .25)], 12, '#5a3b22', c=c)
    p.tube([c + V(-.27 * math.cos(t), .34 + .27 * math.sin(t), 0) for t in np.linspace(0, PI, 8)], .016, '#a87439', 5)
    for a, b, q in (((-.1, .24, .1), (-.13, .52, -.05), .05), ((.06, .22, .05), (.16, .56, .08), .045), ((0, .22, -.1), (-.02, .5, -.16), .048)): a, b = c + V(*a), c + V(*b); p.tube([a, b], q, '#8a5a38', 6, caps=False); p.ball(b, (q, .012, q), '#e4bd86', 6, 3, y0=0.0)


# --- ingredientes: `pz.<id>`. Se modelan a ojo y `fit` los centra, los apoya y los lleva todos al mismo tamaño aparente.
PITCH = .97  # inclinación de la cámara de cerca (MESA_CAM en Mesa.jsx)
WIDE, TOP_, LOW = .214, .12, .063  # ancho máximo y lo que puede asomar por detrás y por delante del centro, visto desde esa cámara


def fit(p):
    P = np.array(p.v); a, b = P.min(0), P.max(0); P -= [(a[0] + b[0]) / 2, a[1], (a[2] + b[2]) / 2]
    u = P[:, 1] * math.cos(PITCH) - P[:, 2] * math.sin(PITCH); k = min(WIDE / (b[0] - a[0]), TOP_ / u.max(), LOW / -u.min()); p.v = [tuple(q) for q in P * k]; return p


def pose(p, yaw=0, pitch=0, t=(0, 0, 0), roll=0): p.R, p.T = rot(0, yaw, 0) @ rot(pitch, 0, 0) @ rot(0, 0, roll), V(*t); return p


def slab(p, P, y, h, c, side=None, tone=1.0):
    """Losa: polígono (x, z) con la cara de arriba en y + h."""
    n = len(P); m = V(sum(a for a, _ in P) / n, y + h, sum(b for _, b in P) / n)
    for i in range(n):
        (a, b), (d, e) = P[i], P[(i + 1) % n]; p.tri([m, (a, y + h, b), (d, y + h, e)], c, tone, (0, 1, 0), 0)
        p.tri([(a, y, b), (d, y, e), (d, y + h, e), (a, y + h, b)], side or c, tone * (1 if side else .82), ((a + d) / 2 - m[0], 0, (b + e) / 2 - m[2]), 0)


def strand(p, pts, r, c1, c2, n=5):
    """Cabo retorcido: tramos que alternan de tono."""
    for i in range(len(pts) - 1): p.tube([pts[i], pts[i + 1]], [r, r * .93], c1 if i % 2 else c2, n, caps=False)


def log(p, c, d, bark, dark, r=.045):
    c, d = V(*c), V(*d); L = np.linalg.norm(d); w = d / L; s = np.cross(V(0, 1, 0), w); s /= np.linalg.norm(s); u = np.cross(w, s)
    q = lambda t, R: s * math.cos(t) * R + u * math.sin(t) * R
    p.tube([c - d, c + d], [r, r * .96], bark, 8, caps=False)
    for e in (-1, 1):
        P = [c + d * e + q(i / 8 * TAU, r * .97) for i in range(8)]; m = c + d * e + w * e * .005
        for i in range(8): p.tri([m, P[i], P[(i + 1) % 8]], '#f0cd96', 1, w * e, 0); p.tri([m + w * e * .001, m + w * e * .001 + (P[i] - m) * .5, m + w * e * .001 + (P[(i + 1) % 8] - m) * .5], '#d9a765', 1, w * e, 0)
    for i in range(3): t = .6 + i * .75; o = q(t, r * 1.015); k = s * .0045; p.quad([c + o - d * .75 + k, c + o + d * (.7 - .3 * i) + k, c + o + d * (.7 - .3 * i) - k, c + o - d * .75 - k], dark, 1, o)


def wood(p):
    for x, z, y, a in ((-.062, 0, .056, .5), (.062, .004, .056, .36), (.0, .0, .148, .6)): log(p, (x, y, z), (math.sin(a) * .085, 0, math.cos(a) * .085), '#8f5c39', '#663f26', .057)


def larch(p):
    for z, y, a, x in ((.045, .042, .1, 0), (-.045, .042, -.08, .006), (-.002, .11, .04, -.004)): log(p, (x, y, z), (math.cos(a) * .105, 0, math.sin(a) * .105), '#eda52c', '#b87415', .043)
    a, b = V(-.03, .16, -.06), V(.085, .125, .075); p.tube([a, b], .006, '#8a5a2a', 4, caps=False)  # ramita de acículas doradas
    for i in range(7):
        for s in (-1, 1): o = a + (b - a) * (i / 6.5 + .05); q = V(s * .034 + .015, .012, -s * .026 + .018); w = V(.007, 0, .007); p.quad([o - w, o + q * .55 - w * 1.2, o + q * 1.25, o + q * .55 + w * 1.2], '#ffd944' if i % 2 else '#f7bd2b', 1, (0, 1, .3))


def plank(p):
    for i, (z, y, a, x) in enumerate(((.062, .028, .03, .004), (0, .058, -.05, -.006), (-.062, .088, .04, .004))):
        p.at((0, a, 0), (x, 0, z)); c = ('#efcb93', '#e6bc80', '#f3d3a0')[i]; p.plank(-.118, .118, -.036, .036, y, .028, c, 4, .005)
        for u, v, l in ((-.095, -.016, .1), (-.01, .014, .1), (.03, -.012, .06)): p.quad([(u, y + .0012, v), (u + l / 2, y + .0012, v - .004), (u + l, y + .0012, v), (u + l / 2, y + .0012, v + .004)], '#bb8648')
        k = (-.05, .055, -.02)[i]; p.quad([(k - .012, y + .0014, .004), (k, y + .0014, -.004), (k + .012, y + .0014, .004), (k, y + .0014, .012)], '#a56f38')
        for s in (-1, 1): p.quad([(s * .1185, y - .026, -.034), (s * .1185, y - .026, .034), (s * .1185, y - .005, .034), (s * .1185, y - .005, -.034)], '#c08a4c', 1, (s, 0, 0)); p.ball((s * .1, y, 0), (.006, .003, .006), '#7a6a5c', 5, 2, y0=0.0)
    p.at()


def stone(p):
    for c, s, k in (((-.03, .055, .01), (.17, .12, .15), '#a9a9ad'), ((.065, .04, .05), (.11, .085, .1), '#bfbfc2'), ((.045, .035, -.06), (.1, .075, .09), '#96969c')): p.puff(c, s, k, 2.9, 8, 5, (0, c[0] * 9, 0), wob=.05)


def slate(p):
    r = p.rnd; y = 0
    for i, (x, z, s, c) in enumerate(((0, .0, .118, '#4f6484'), (.012, .006, .11, '#6c84a8'), (-.012, -.002, .1, '#587094'), (.008, -.008, .09, '#7f98bd'), (-.006, -.004, .074, '#6079a0'), (.01, -.01, .055, '#93abcd'))):
        P = [(x + math.cos(j / 7 * TAU + i) * s * r.uniform(.82, 1.12), z + math.sin(j / 7 * TAU + i) * s * .8 * r.uniform(.82, 1.12)) for j in range(7)]; slab(p, P, y, .017, c, '#3f5272'); y += .0175
        p.quad([(P[0][0] * .8, y + .0004, P[0][1] * .8), (P[2][0] * .75, y + .0004, P[2][1] * .75), (P[2][0] * .72, y + .0004, P[2][1] * .72 + .005), (P[0][0] * .78, y + .0004, P[0][1] * .78 + .005)], '#a9bedb')
    for x, z, a in ((.09, .085, .3), (-.1, .08, 1.2)): slab(p, [(x + math.cos(a + j * TAU / 5) * .028, z + math.sin(a + j * TAU / 5) * .018) for j in range(5)], 0, .013, '#7f98bd', '#3f5272')


def clay(p):
    for x, z, y, a in ((-.052, 0, .032, .04), (.055, 0, .032, -.05), (0, -.004, .096, 1.5)): p.puff((x, y, z), (.092, .06, .19), '#c8674a' if y < .09 else '#d97c5b', 8, 8, 4, (0, a, 0))


def cloth(p):
    p.ball((0, .085, 0), .088, '#d4577e', 10, 6)
    for i in range(4):
        for ax, c in ((.5, '#e8789a'), (-.7, '#c3466c')):
            o = (i - 1.5) * .038; q = math.sqrt(.092 ** 2 - o * o); n = V(math.sin(ax), .75, math.cos(ax)); n /= np.linalg.norm(n); u = np.cross(n, V(0, 0, 1)); u /= np.linalg.norm(u); v = np.cross(n, u); s = u if ax > 0 else v; t = np.cross(n, s)
            p.tube([V(0, .085, 0) + t * o + (n * math.sin(b) + s * math.cos(b)) * q for b in np.linspace(.35, PI - .35, 5)], .009, c, 3, caps=False)
    p.tube([(.07, .03, .05), (.105, .012, .06), (.1, .01, .095), (.04, .01, .1)], .009, '#e8789a', 4)


def thread(p):
    p.R, p.T = rot(0, .35, 0) @ rot(0, 0, PI / 2), V(0, .075, 0); w = '#f0cf9a'  # carrete tumbado
    for s in (-1, 1): p.lathe([(.075, .072), (.078, .08), (.075, .1), (.02, .1, '#8a5a35'), (0, .099, '#8a5a35')] if s > 0 else [(0, -.099, '#8a5a35'), (.02, -.1), (.075, -.1), (.078, -.08), (.075, -.072)], 10, w); p.lathe([(.075, s * .072), (.03, s * .07)][::s], 10, '#d9b077')
    Y = np.linspace(-.07, .07, 8); p.lathe([(.058 + .005 * (i % 2), y, ('#3f7fd0', '#63a3ea')[i % 2]) for i, y in enumerate(Y)], 10, '#3f7fd0')
    p.at(); p.tube([(.02, .02, .055), (.03, .006, .095), (.075, .006, .1), (.11, .006, .075)], .006, '#63a3ea', 4)


def rope(p):
    c1, c2 = '#f0d6a0', '#c08e4a'
    for k, (R, y) in enumerate(((.088, .02), (.074, .054))): strand(p, [(math.cos(a) * R, y, math.sin(a) * R * .95) for a in np.linspace(0, TAU, 15)], .023, c1, c2)
    strand(p, [(.074, .06, 0), (.055, .083, .035), (.02, .085, .07), (-.005, .055, .1), (-.012, .02, .12)], .02, c1, c2); p.tube([(-.012, .026, .115), (-.014, .012, .13)], [.024, .023], '#d9655a', 6)


def paint(p):
    p.at((.28, 0, 0), (0, .04, 0)); A = [i / 16 * TAU for i in range(16)]
    slab(p, [(math.cos(a) * .125 * (1 - .34 * math.exp(-((a - 1.15) / .4) ** 2)), math.sin(a) * .1 * (1 - .34 * math.exp(-((a - 1.15) / .4) ** 2))) for a in A], 0, .014, '#f2d9ac', '#a8743f')
    slab(p, [(.045 + math.cos(a) * .017, .026 + math.sin(a) * .014) for a in A[::2]], .0135, .001, '#6e4526')
    for x, z, c in ((-.08, .025, '#e5484d'), (-.085, -.028, '#ffc933'), (-.035, -.062, '#4fb364'), (.025, -.066, '#3f8fe0'), (.078, -.036, '#a05bd0')): p.ball((x, .014, z), (.026, .013, .022), c, 7, 2, y0=0.0)
    a, b = V(-.05, .03, .08), V(.075, .04, -.0); d = b - a; p.tube([a - d * .1, a + d * .6], [.005, .009], '#c0563f', 5); p.tube([a + d * .6, a + d * .8], .011, '#d5dbe0', 6); p.tube([a + d * .8, a + d * .95, a + d * 1.15], [.011, .014, .003], '#e5484d', 6); p.at()


def fabric(p):
    for i, (x, w, c) in enumerate(((0, .22, '#6fc3a4'), (.004, .214, '#a5e0c8'), (-.003, .208, '#7fd0b2'))): p.puff((x, .02 + i * .034, 0), (w, .036, .17 - i * .004), c, 9, 8, 4)
    y = .1065
    for i in range(3):
        for j in range(3):
            x, z = -.07 + i * .05 + .02 * (j % 2), -.05 + j * .045; s = .0095
            if (i, j) != (2, 2): p.quad([(x - s, y, z), (x, y, z - s), (x + s, y, z), (x, y, z + s)], '#fff6e4')
    p.tri([(.03, y + .001, .078), (.098, y + .001, .078), (.098, y + .001, .02)], '#4aa585', 1, (0, 1, 0), 0); p.tri([(.03, y + .002, .078), (.098, y + .012, .02), (.045, y + .016, .03)], '#d6f5e7', 1, (0, 1, .2), 0)
    p.tube([(-.085, y + .008, .075), (.055, y + .012, -.066)], [.0015, .006], '#e9eef3', 5); p.tube([(.05, y + .012, -.06), (.085, y + .02, -.075), (.1, y + .004, -.03), (.108, .06, .0), (.112, .02, .03)], .005, '#e5527c', 4)


def ingot(p):
    for x, y, z, a in ((-.058, 0, .004, .05), (.06, 0, 0, -.05), (0, .052, -.004, .03)):
        p.at((0, a, 0), (x, y, z)); c = '#b4c0d0' if y else '#98a6b8'
        L = [[(sx * w, h, sz * l) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for w, l, h in ((.054, .096, 0), (.044, .086, .044), (.036, .078, .052), (.028, .056, .052), (.024, .052, .046))]
        for k in range(4):
            for i, n in enumerate(((0, .4, -1), (1, .4, 0), (0, .4, 1), (-1, .4, 0))): j = (i + 1) % 4; m = V(*n); p.quad([L[k][i], L[k][j], L[k + 1][j], L[k + 1][i]], '#edf3fa' if k == 1 else c, (1, 1, 1.12, .7)[k], (m[0], (.4, 1.2, 6, .5)[k], m[2]) if k < 3 else (-m[0], .5, -m[2]))
        p.quad(L[4], c, .92); p.quad([(-.014, .0465, .03), (-.004, .0465, .03), (.014, .0465, -.03), (.004, .0465, -.03)], '#edf3fa')
    p.at()


def glass(p):
    for i, (yaw, t, x, z, y) in enumerate(((.2, .75, .02, -.035, .068), (-.12, .5, -.012, .02, .056))):  # dos hojas apoyadas
        pose(p, yaw, t, (x, y, z)); w, h = .088, .078; slab(p, [(-w, -h), (w, -h), (w, h), (-w, h)], -.007, .014, '#5fb7b5', '#3f9896')
        q = .009; p.quad([(-w + q, .0075, -h + q), (w - q, .0075, -h + q), (w - q, .0075, h - q), (-w + q, .0075, h - q)], '#c4ecee' if i else '#9fdadd')
        for a, l in ((-.045, .022), (-.005, .009)): p.quad([(a, .0082, h - .018), (a + l, .0082, h - .018), (a + l + .06, .0082, -h + .018), (a + .06, .0082, -h + .018)], '#ffffff')
        for a, b in ((-w, -h), (w, -h), (w, h), (-w, h)): p.ball((a * .96, .006, b * .96), (.011, .007, .011), '#8a5a35', 5, 2, y0=0.0)
    p.at()


def crystal(p):
    for x, z, h, q, a, c in ((0, -.01, .19, .046, (0, 0, 0), '#7fcdf2'), (.06, .015, .13, .034, (.15, 0, -.45), '#aee2f8'), (-.056, .02, .14, .036, (.2, 0, .45), '#5fb4e4'), (.004, .062, .085, .027, (.5, 0, 0), '#c2ebfa')):
        p.at(a, (x, 0, z))
        for i in range(6):
            A, B = i / 6 * TAU, (i + 1) / 6 * TAU; n = V(math.cos((A + B) / 2), .1, math.sin((A + B) / 2)); C = lambda t, R, y: (math.cos(t) * R, y, math.sin(t) * R); t = (1.1, .92, 1.0, .85, 1.12, .96)[i]
            p.quad([C(A, q * .8, 0), C(B, q * .8, 0), C(B, q, h * .66), C(A, q, h * .66)], c, t, n); p.tri([C(A, q, h * .66), C(B, q, h * .66), (0, h, 0)], c, t * 1.12, n + V(0, .7, 0), 0)
        for y in (.5,): p.quad([(q * .1, h * .2, q * .9), (q * .28, h * .2, q * .89), (q * .28, h * .6, q * .95), (q * .1, h * .6, q * .97)], '#f4fcff', 1, (0, .1, 1))
        p.at()


def flower(p):
    for x, z, s, c, y in ((-.045, -.03, .062, '#f7a8c4', .085), (.055, .0, .055, '#fbd0de', .1), (-.008, .055, .052, '#ef8bb0', .07)):
        p.tube([(x * .3, .005, z * .3 + .02), (x, y, z)], .007, '#5f9b4a', 4, caps=False)
        for i in range(5): a = i / 5 * TAU + x * 9; p.ball((x + math.cos(a) * s * .72, y, z + math.sin(a) * s * .72), (s * .52, .014, s * .52), c, 7, 2, 1.0 + .05 * (i % 2))
        p.ball((x, y + .014, z), s * .3, '#ffd65c', 6, 3)
    for a in (2.4, .3, 4.6): d = V(math.cos(a), 0, math.sin(a)); e = V(-d[2], 0, d[0]); p.quad([d * .03 + V(0, .015, 0), d * .08 + e * .025 + V(0, .03, 0), d * .12 + V(0, .015, 0), d * .08 - e * .025 + V(0, .03, 0)], '#74ad58')


def heather(p):
    C = ('#9a4fc4', '#c274dc', '#7f3fae', '#d99be8'); b = V(0, .018, .085)
    for k, (x, y, z) in enumerate(((-.095, .03, -.045), (-.05, .055, -.09), (.0, .07, -.1), (.052, .05, -.088), (.096, .03, -.04))):
        t = V(x, y, z); p.tube([b, t], .005, '#5d8a4c', 3, caps=False); d = t - b; s = np.cross(d, V(0, 1, 0)); s /= np.linalg.norm(s)
        for i in range(6): f = .42 + i * .115; r = .024 - .0022 * i; p.ball(b + d * f + s * (.013 - .0016 * i) * (-1) ** i + V(0, .008, 0), (r, r * .9, r), C[(i + k) % 4], 4, 2)
    for x, l in ((-.018, .03), (.0, .04), (.02, .032)): p.tube([b, b + V(x, 0, l)], .006, '#5d8a4c', 3)
    p.lathe([(.017, -.012), (.02, 0), (.017, .012)], 6, '#fbf3e4', c=b)
    for s in (-1, 1): p.quad([b + V(0, .02, 0), b + V(s * .035, .026, -.012), b + V(s * .04, .02, .014), b + V(s * .01, .02, .008)], '#fbf3e4')


def fish(p, L, H, prof, bands, tail, fin, spots=(), stripe=True):
    """Pez tumbado, con la cabeza a la izquierda y el lomo hacia atrás. `prof` = medio alto en cada tramo; `bands` = colores de la panza al lomo."""
    N, M = len(prof) - 1, len(bands); X = [-L / 2 + L * .84 * i / N for i in range(N + 1)]
    S = lambda i, a, o=1: V(X[i], .004 + math.sin(a) * prof[i] * H * .62 * o, math.cos(a) * prof[i] * H * o)
    for j, c in enumerate(bands):
        a, b = PI * j / M, PI * (j + 1) / M; Q = []
        for i in range(N + 1): Q += [S(i, a), S(i, b)]
        n = [V(-.25 if i < N / 3 else .1, 1.5 * math.sin(t), math.cos(t)) for i in range(N + 1) for t in (a, b)]; q = np.array(lin(c))
        p.add(Q, [m / np.linalg.norm(m) for m in n], [q] * len(Q), [f for i in range(N) for f in ((2 * i, 2 * i + 3, 2 * i + 1), (2 * i, 2 * i + 2, 2 * i + 3))], 0)
    x, h = X[-1], H * .95; y = .012
    for s in (-1, 1): p.quad([(x - .01, y, 0), (x + L * .1, y + .004, s * h * .55), (x + L * .2, y, s * h), (x + L * .13, y, 0)], tail, 1 if s < 0 else .88)
    m = N // 2; p.quad([S(m - 1, PI * .97), S(m + 1, PI * .97), V(X[m + 1] + .02, y, -H * 1.3), V(X[m] - .005, y, -H * 1.5)], fin); p.tri([S(m, .1), S(m + 1, .1), V(X[m + 1] + .012, y, H * 1.35)], fin, .9, (0, 1, 0), 0)
    e = S(1, PI * .62, 1.02); r = max(.0075, H * .15); p.ball(e, (r, r * .6, r), '#ffffff', 6, 2, y0=0.0); p.ball(e + V(-.001, r * .4, 0), (r * .6, r * .5, r * .6), '#2b2b33', 5, 2, y0=0.0)
    g = [S(2, PI * t, 1.03) for t in (.22, .42, .62, .8)]
    for i in range(3): p.quad([g[i], g[i] + V(.006, 0, 0), g[i + 1] + V(.006, 0, 0), g[i + 1]], bands[-1], .75)
    w = S(3, PI * .4, 1.04); p.quad([w, w + V(.012, .004, -H * .16), w + V(L * .15, .004, H * .16), w + V(L * .08, 0, H * .3)], fin, 1.1)
    for i, a, r in spots: o = S(i, PI * a, 1.04); p.quad([o + V(-r, 0, 0), o + V(0, r * .3, -r), o + V(r, 0, 0), o + V(0, -r * .3, r)], *(('#33402c',) if stripe else ('#fbc36b',)), 1, (0, math.sin(PI * a), math.cos(PI * a)))


def minnow(p):
    for x, z, a, k in ((.01, -.066, .12, 1), (-.018, .002, -.05, 1.06), (.016, .066, .1, .96)): pose(p, a, .0, (x, 0, z)); fish(p, .19 * k, .027, (.35, .8, 1, .95, .7, .42, .2), ('#f4fafd', '#cfe4ef', '#8fc6e0', '#3f86b4'), '#5fa3cb', '#5fa3cb')
    p.at()


def trout(p):
    pose(p, .52, .0); fish(p, .29, .043, (.3, .75, .98, 1, .92, .74, .5, .28), ('#fff1da', '#f6c9b4', '#f0798a', '#8a9a55', '#57703a'), '#6f8446', '#8a9a55', [(i, a, .0062) for i, a in ((3, .72), (3, .88), (4, .8), (4, .66), (5, .74), (5, .9), (6, .8), (2, .84), (4, .93))]); p.at()


def carp(p):
    pose(p, .16, .0); fish(p, .235, .075, (.34, .78, 1, 1, .84, .52, .24), ('#ffe2a4', '#f7a53c', '#ef8426', '#c95f1a'), '#e2601f', '#e2601f', [(i, a, .0085) for i, a in ((3, .5), (3, .7), (4, .6), (4, .78), (5, .55), (3, .32), (4, .4), (3, .86))], False)
    for s in (0, .014): p.tube([(-.115, .015, .016), (-.132 - s * .3, .012, .034 + s), (-.128, .008, .05 + s)], .0035, '#c95f1a', 3)
    p.at()


def shrimp(p):
    N = 9; A = np.linspace(3.75, -.55, N); P = [V(math.cos(a) * .068 * (1 + .12 * math.sin(a)), .034, -math.sin(a) * .068) for a in A]; R = [.018, .034, .038, .036, .033, .029, .025, .02, .014]
    for i in range(N - 1): p.tube([P[i], P[i + 1]], [R[i], R[i + 1] * 1.08], '#f58a6c' if i % 2 else '#ffc3a4', 7, caps=False)
    p.ball(P[0], .018, '#f58a6c', 6, 3); e, d = P[-1], P[-1] - P[-2]; d /= np.linalg.norm(d); s = V(-d[2], 0, d[0])
    for k in (-1, 0, 1): v = d + s * k * .75; w = V(-v[2], 0, v[0]); p.quad([e, e + v * .028 + w * .011, e + v * .052, e + v * .028 - w * .011], '#e8583f', 1 + .1 * k)
    for k, (x, z) in enumerate(((.005, .1), (-.05, .108))): p.tube([P[0] + V(0, .01, 0), P[0] + V(-.012 + .016 * k, .004, .035), P[0] * .4 + V(x + .02 * k, .008, z * .75 + .02)], [.005, .004, .0025], '#e8583f', 3)
    for i in range(1, 6): c = P[i] * .62; p.tube([P[i] * .8 + V(0, -.004, 0), V(c[0] * .75, .01, c[2] * .75 + .006)], [.006, .003], '#e8583f', 3, caps=False)
    q = P[0] * .75 + P[1] * .25 + V(-.012, .032, 0); p.ball(q, .0095, '#2b2b33', 6, 3); p.ball(q + V(-.002, .008, -.002), .003, '#ffffff', 4, 2)


def shell8(p):
    def valve(tilt, c1, c2, lip):
        pose(p, 0, tilt, (0, .02, -.055)); n = 10; B = np.linspace(-1.25, 1.25, n + 1); q = lambda b, r, y: V(math.sin(b) * r, y, math.cos(b) * r)
        for i in range(n):
            a, b = B[i], B[i + 1]; y = .012 * (i % 2 * 2 - 1); r0, r1 = (.125 * (1 - .1 * x * x) for x in (a, b)); c = c1 if i % 2 else c2
            p.tri([q(0, .004, 0), q(a, r0 * .6, -.012), q(b, r1 * .6, -.012)], c, 1, None, 0); p.quad([q(a, r0 * .6, -.012), q(b, r1 * .6, -.012), q(b, r1, .012), q(a, r0, .012)], c, 1.04, (0, 1, -.35)); p.quad([q(a, r0, .012), q(b, r1, .012), q(b, r1 * 1.07, .004), q(a, r0 * 1.07, .004)], lip, 1, (0, 1, .3)); p.quad([q(a, r0 * 1.07, .004), q(b, r1 * 1.07, .004), q(b, r1 * .6, -.03), q(a, r0 * .6, -.03)], lip, .8, (0, -.4, 1))
    valve(-.12, '#fff2ea', '#f3bcc3', '#d97f92'); valve(-2.05, '#ffd9d6', '#ec9fae', '#d97f92'); p.at()
    p.ball((.014, .056, .026), .047, '#4f8df0', 10, 6); p.ball((-.004, .094, .032), (.014, .009, .012), '#eaf4ff', 6, 3); p.ball((0, .022, -.058), (.03, .014, .014), '#e79aa6', 6, 3)


def gem(p, S, L, c, tones):
    """Piedra tallada: el contorno S se repite a cada (escala, altura) de L; caras planas."""
    n = len(S); R = [[V(x * k, y, z * k) for x, z in S] for k, y in L]
    for j in range(len(L) - 1):
        for i in range(n): a, b, d, e = R[j][i], R[j][(i + 1) % n], R[j + 1][(i + 1) % n], R[j + 1][i]; g = np.cross(b - a, e - a) if L[j + 1][0] > 0 else np.cross(b - a, e - b); g = g if g @ ((a + b) / 2 * V(1, 0, 1) + V(0, .02 if L[j + 1][1] > L[j][1] else -.02, 0)) > 0 else -g; p.tri([a, b, d, e] if L[j + 1][0] > 0 else [a, b, d], c, tones[(i * 3 + j) % len(tones)], g, 0)
    m = V(0, L[-1][1], 0)
    for i in range(n): p.tri([m, R[-1][i], R[-1][(i + 1) % n]], c, 1.35 if i % 3 else 1.6, (0, 1, 0), 0)


def min4(p):
    a, b, q = .085, .105, .034; S = [(-a + q, -b), (a - q, -b), (a, -b + q), (a, b - q), (a - q, b), (-a + q, b), (-a, b - q), (-a, -b + q)]  # talla esmeralda
    pose(p, .3, .42, (0, .07, 0)); gem(p, S, [(.35, -.055), (1, 0), (1, .012), (.82, .034), (.62, .046)], '#1fae5a', (.75, 1.25, .95, 1.5, 1.1)); y = .0468
    p.quad([(-.035, y, .03), (-.02, y, .045), (.035, y, -.03), (.022, y, -.045)], '#d8ffe6'); p.at()

def min5(p):
    n = 10; S = [(math.cos(i / n * TAU) * .1, math.sin(i / n * TAU) * .1) for i in range(n)]  # talla redonda, con la culata a la vista
    pose(p, -.2, .42, (0, .075, 0)); r = [.6, 1.2, .85, 1.45, 1.0]
    for i in range(n):
        A, B, M = i / n * TAU, (i + 1) / n * TAU, (i + .5) / n * TAU; C = lambda t, R, y: V(math.cos(t) * R, y, math.sin(t) * R); o = V(math.cos(M), 0, math.sin(M))
        p.tri([C(A, .1, 0), C(B, .1, 0), (0, -.075, 0)], '#c81f3c', r[i % 5], o + V(0, -.6, 0), 0); p.tri([C(A, .1, 0), C(B, .1, 0), C(M, .078, .028)], '#e0294a', r[(i * 2) % 5], o + V(0, 1, 0), 0)
        N = (i + 1.5) / n * TAU; p.tri([C(M, .078, .028), C(B, .1, 0), C(N, .078, .028)], '#e0294a', r[(i * 2 + 2) % 5] * 1.1, V(math.cos(B), 1.2, math.sin(B)), 0); p.tri([C(M, .078, .028), C(N, .078, .028), C(B, .055, .042)], '#f04a66', r[(i + 3) % 5], V(math.cos(B), 2, math.sin(B)), 0)
        a = i / n * TAU; p.tri([C(a, .055, .042), C(B, .055, .042), C(M, .078, .028)], '#f04a66', 1.25, o + V(0, 2.5, 0), 0); p.tri([C(a, .055, .042), C(B, .055, .042), (0, .042, 0)], '#f5647c', 1.1 if i % 3 else 1.35, (0, 1, 0), 0)
    p.quad([(-.034, .0428, .012), (-.022, .0428, .026), (.026, .0428, -.02), (.016, .0428, -.034)], '#ffe3e6'); p.at()


def carrot(p):
    for x, z, a, y, k in ((-.035, .0, .42, .036, 1), (.05, .012, -.3, .036, .94)):
        pose(p, a, -PI / 2, (x, y, z)); s = lambda L: [(r * k, (q - .1) * k) for r, q in L]; p.lathe(s([(0, 0), (.012, .015), (.024, .06), (.034, .115), (.037, .145), (.024, .165), (0, .168)]), 8, '#f5802a')
        for i, q in enumerate((.04, .075, .11, .135)): R = (.02, .027, .034, .037)[i] * k * 1.03; t = 1.9 + .6 * (i % 2) + PI; u = t + .9; f = lambda t, d: V(math.cos(t) * R, (q - .1 + d) * k, math.sin(t) * R); p.quad([f(t, 0), f(u, 0), f(u, .005), f(t, .005)], '#c9581a', 1, f((t + u) / 2, 0) * V(1, 0, 1))
        for i in range(5): t = (i - 2) * .38; d = V(math.sin(t), math.cos(t), .25 * (i % 2)); e = V(d[1], -d[0], 0); o = V(0, .062 * k, 0); l = .07 * (1.1 - .1 * abs(i - 2)); p.quad([o, o + d * l * .6 + e * .014, o + d * l, o + d * l * .6 - e * .014], ('#5fae45', '#83c95a')[i % 2], 1, (0, 0, 1)); p.quad([o, o + d * l * .6 + e * .014, o + d * l, o + d * l * .6 - e * .014], '#4f9a3a', 1, (0, 0, -1))
    p.at()


def egg(p):
    strand(p, [(math.cos(a) * .105, .02, math.sin(a) * .088) for a in np.linspace(0, TAU, 13)], .024, '#f3cf6e', '#cf9a35', 5)
    for i in range(12): a = i * 2.4; d = V(math.cos(a), 0, math.sin(a) * .85); t = V(-math.sin(a), 0, math.cos(a)); o = d * .1 + V(0, .038, 0); e = o + t * .055 + d * .018 * (i % 3 - 1); p.tri([o - d * .005, o + d * .005 + V(0, .006, 0), e], ('#ffe191', '#e0ab42')[i % 2], 1, (0, 1, 0), 0)
    for x, z, a, c, y in ((-.042, .012, .5, '#fff4e2', .052), (.044, .014, -.4, '#e8b48a', .052), (.0, -.04, 0, '#f7dcc0', .058)): p.puff((x, y, z), (.074, .07, .094), c, 2.1, 10, 5, (-.35, a, 0))


def sunflower(p):
    p.tube([(.0, .02, .0), (.03, .008, .09), (.05, .006, .125)], .008, '#5f9b4a', 5)
    for a in (.55, 1.9): d = V(math.cos(a), 0, math.sin(a)); e = V(-d[2], 0, d[0]); o = V(.0, .012, .01); p.quad([o + d * .06, o + d * .105 + e * .03, o + d * .15, o + d * .105 - e * .03], '#74ad58'); p.quad([o + d * .06 + V(0, .001, 0), o + d * .1 + e * .003 + V(0, .001, 0), o + d * .15 + V(0, .001, 0), o + d * .1 - e * .003 + V(0, .001, 0)], '#4f8a3c')
    pose(p, 0, .3, (0, .055, -.01))
    for k, (n, r, c, y) in enumerate(((13, .118, '#f5a81c', 0), (13, .1, '#ffd22e', .009))):
        for i in range(n): a = (i + k * .5) / n * TAU; d = V(math.cos(a), 0, math.sin(a)); e = V(-d[2], 0, d[0]); p.quad([d * .035 + V(0, y, 0), d * r * .72 + e * .021 + V(0, y + .008, 0), d * r + V(0, y - .002, 0), d * r * .72 - e * .021 + V(0, y + .008, 0)], c, 1 + .06 * (i % 2), d * .2 + V(0, 1, 0))
    p.lathe([(.056, .004), (.052, .022), (.034, .03, '#8a5226'), (.018, .031, '#6b3b1c'), (0, .029)], 12, '#5a3018')
    for i in range(10): a = i * 2.4; r = .012 + .0033 * i; x, z = math.cos(a) * r, math.sin(a) * r; p.quad([(x - .004, .033, z), (x, .033, z - .004), (x + .004, .033, z), (x, .033, z + .004)], '#d99a4a')
    p.at()


def wp_envelope(p):
    for i, (yaw, x, z, y, c, d) in enumerate(((-.22, .012, -.03, .012, '#f3b9c4', '#d98a9a'), (.1, -.006, .022, .04, '#fff7e6', '#d5bd93'))):
        pose(p, yaw, .22, (x, y + .02, z)); w, h = .108, .07; slab(p, [(-w, -h), (w, -h), (w, h), (-w, h)], 0, .012, c, d); t = .0125; m = (0, t + .002, .016)
        for s in (-1, 1): p.quad([(s * w, t, h), (s * (w - .006), t, h), (s * .012, t, .006), (s * .018, t, .002)], d); p.quad([(s * w, t + .003, -h), (s * w, t + .003, -h + .007), (0, t + .003, .024), (0, t + .003, .015)], d, .92)
        p.tri([(-w, t + .001, -h), (w, t + .001, -h), m], c, .95, (0, 1, .15), 0)
    p.R, p.T = p.R @ rot(-PI / 2, 0, 0), p.T + p.R @ V(0, .018, .014); heart(p, (0, 0, 0), .026, '#dd3350'); p.at()


def wp_wax(p):
    c = '#cf2438'; n = 16
    pose(p, 0, .3, (0, .03, 0)); k0 = len(p.v); p.lathe([(.09, -.004), (.106, .006), (.102, .022), (.08, .03), (.072, .02), (0, .019)], n, c)
    for i in range(k0, len(p.v)): q = p.R.T @ (V(*p.v[i]) - p.T); a = math.atan2(q[2], q[0]); f = 1 + (.07 * math.sin(3 * a + 1) + .05 * math.sin(5 * a)) * min(1, max(0, (math.hypot(q[0], q[2]) - .073) / .03)); p.v[i] = tuple(p.R @ (q * V(f, 1, f)) + p.T)
    for a in np.linspace(3.6, 4.7, 4): p.ball((math.cos(a) * .09, .028, math.sin(a) * .09), (.012, .004, .007), '#ff9aa2', 5, 2, y0=0.0)  # brillo
    p.R, p.T = p.R @ rot(-PI / 2, 0, 0), p.T + p.R @ V(0, .024, .004); heart(p, (0, 0, 0), .05, '#f25a68'); p.at()


def wp_rope(p):
    yaw = .62; f = 1.5; L = .22; p.at((0, yaw, 0))
    for k, c in enumerate(('#fbe7c0', '#e2574f', '#e9b45a')):
        P = []
        for t in np.linspace(0, 1, 12): h = t * f + k / 3; P.append(((t - .5) * L, .036 + .016 * math.cos(2 * TAU * h), .034 * math.sin(TAU * h)))
        p.tube(P, .0195, c, 4, caps=False)
    for s in (-1, 1):
        p.tube([(s * L * .47, .03, 0), (s * L * .55, .03, 0)], .036, '#8a5a35', 7)
        for i in range(4): z = (i - 1.5) * .014; p.tube([(s * L * .55, .03, z * .7), (s * L * .69, .012, z * 1.9)], [.009, .006], ('#fbe7c0', '#e2574f', '#e9b45a', '#fbe7c0')[i], 3, caps=False)
    p.at()


def wp_fishoil(p):
    p.lathe([(0, 0), (.066, 0), (.076, .014), (.076, .1, '#ffc04a'), (.068, .118, '#ffcf6e'), (.036, .132, '#d5efee'), (.034, .15)], 10, '#f0a01e'); p.lathe([(.043, .148), (.043, .158), (.032, .16, '#a06c3e'), (.03, .19, '#c99a63'), (0, .191)], 10, '#d5efee')
    f = lambda a, y, r=.0785: V(math.sin(a) * r, y, math.cos(a) * r); A = np.linspace(-.72, .72, 6)
    for i in range(5): p.quad([f(A[i], .02), f(A[i + 1], .02), f(A[i + 1], .084), f(A[i], .084)], '#fff5df', 1, f((A[i] + A[i + 1]) / 2, 0))
    g = lambda a, y: f(a, y, .082); Q = [g(-.5, .052), g(-.1, .073), g(.2, .052), g(-.1, .031)]; p.quad(Q, '#3f86b4', 1, (0, 0, 1)); p.tri([g(.12, .052), g(.52, .072), g(.52, .032)], '#3f86b4', 1, (.2, 0, 1), 0); p.quad([g(-.32, .057) + V(0, 0, .001), g(-.28, .061) + V(0, 0, .001), g(-.24, .057) + V(0, 0, .001), g(-.28, .053) + V(0, 0, .001)], '#ffffff', 1, (0, 0, 1))
    for a in (-1.15, 1.2): p.quad([f(a, .02), f(a + .13, .02), f(a + .13, .1), f(a, .1)], '#fff0c4', 1, f(a, 0))


def wp_glass(p):
    pose(p, 0, .42, (0, .055, 0)); p.lathe([(.084, -.012), (.106, -.008), (.11, .01), (.1, .022), (.084, .018), (.08, .0)], 14, '#e2a93a')  # lente gruesa con aro de latón
    p.lathe([(.084, .006, '#7d6ff0'), (.066, .022, '#9d95ff'), (.036, .031, '#beb9ff'), (0, .034)], 14, '#8f86f5')
    for a in (.5, 2.07, 3.64, 5.21): p.ball((math.cos(a) * .1, .018, math.sin(a) * .1), (.011, .009, .011), '#ffd873', 6, 2, y0=0.0)
    for r, w, a, b in ((.057, .012, 3.5, 4.5), (.045, .008, .6, 1.2)):
        T = np.linspace(a, b, 4); h = lambda r: .036 - (r / .084) ** 2 * .022
        for i in range(3): p.quad([(math.cos(t) * q, h(q) + .002, math.sin(t) * q) for t, q in ((T[i], r - w / 2), (T[i + 1], r - w / 2), (T[i + 1], r + w / 2), (T[i], r + w / 2))], '#ffffff')
    p.at()


def cog(p, R, n, h, c, hole, dark):
    m = n * 4; P = [(R if i % 4 in (0, 1) else R * .78, (i - .5 + (.25 if i % 4 == 0 else -.25 if i % 4 == 1 else 0)) / m * TAU) for i in range(m)]; Q = lambda r, a, y: V(math.cos(a) * r, y, math.sin(a) * r)
    for i in range(m):
        (r, a), (s, b) = P[i], P[(i + 1) % m]; o = Q(1, (a + b) / 2, 0) if abs(r - s) < 1e-6 else np.cross(V(0, 1, 0), Q(s, b, 0) - Q(r, a, 0)) * -1
        p.quad([Q(hole, a, h), Q(hole, b, h), Q(s, b, h), Q(r, a, h)], c, 1.0 if i % 4 < 3 else .97); p.quad([Q(r, a, 0), Q(s, b, 0), Q(s, b, h), Q(r, a, h)], dark, 1, o if o @ Q(1, (a + b) / 2, 0) > 0 else -o)


def wp_gear(p):
    pose(p, 0, .26, (-.012, .03, .008)); cog(p, .1, 8, .026, '#97a4b8', .034, '#5f6c80'); p.lathe([(.05, .026), (.047, .034), (.034, .034), (.03, .004), (0, .004, '#4a3526')], 10, '#f0b43c')
    pose(p, .3, .26, (.085, .075, -.062)); cog(p, .048, 6, .02, '#f0b43c', 0, '#b07a22'); p.ball((0, .02, 0), (.014, .008, .014), '#7f8a96', 6, 2, y0=0.0); p.at()


def wp_paper(p):
    pose(p, .14, .26, (0, .03, 0)); w = .09; c = '#ffe3ea'
    prof = [(.012, .07), (.004, .04), (.004, 0), (.004, -.04), (.012, -.07)]
    for i in range(4): (a, b), (d, e) = prof[i], prof[i + 1]; p.quad([(-w, a, b), (w, a, b), (w, d, e), (-w, d, e)], c, 1 if i % 2 else .97, (0, 1, (d - a) * 6)); p.quad([(-w, a - .004, b), (w, a - .004, b), (w, d - .004, e), (-w, d - .004, e)], c, .8, (0, -1, 0))
    for z, r in ((-.08, .023), (.08, .02)):  # extremos enrollados
        p.tube([(-w - .008, .016, z), (w + .008, .016, z)], r, '#fff3f5', 8, caps=False)
        for s in (-1, 1):
            for k, q in ((1, '#f3a9bb'), (.62, '#fff3f5'), (.3, '#f3a9bb')): x = s * (w + .008 + (1 - k) * .002); P = [V(x, .016 + math.sin(t) * r * k, z + math.cos(t) * r * k) for t in np.linspace(0, TAU, 7)[:6]]; [p.tri([P[0], P[i], P[i + 1]], q, 1, (s, 0, 0), 0) for i in range(1, 5)]
    for x, z, a, k in ((-.05, .028, .4, '#f08aa6'), (.045, -.03, 2, '#f08aa6'), (.05, .03, 1.1, '#f6b04f'), (-.04, -.03, 2.7, '#a5cf7a'), (.0, .0, .0, '#f08aa6')):  # pétalos prensados
        for j in (0, 1, 2): t = a + j * TAU / 3; d = V(math.cos(t), 0, math.sin(t)); e = V(-d[2], 0, d[0]); o = V(x, .0062, z); p.quad([o, o + d * .012 + e * .008, o + d * .02, o + d * .012 - e * .008], k)
    p.at()


def wp_wick(p):
    p.lathe([(.05, 0), (.052, .06), (.05, .078, '#fffaf0'), (.036, .072, '#ffe9b8'), (0, .07)], 10, '#fbeeda')
    p.ball((.044, .068, .026), (.012, .022, .012), '#fffaf0', 5, 3)
    strand(p, [(math.cos(a) * .085, .014, math.sin(a) * .078) for a in np.linspace(.2, TAU + .2, 15)], .016, '#ffffff', '#d8b98c', 5)  # cordón de algodón alrededor
    strand(p, [(math.cos(.2) * .085, .014, math.sin(.2) * .078), (.1, .012, .06), (.085, .01, .1)], .013, '#ffffff', '#d8b98c', 5)
    p.tube([(0, .068, 0), (.002, .1, 0), (.008, .12, 0)], .007, '#5a4032', 4); p.lathe([(0, .098), (.02, .118), (.017, .14), (0, .185)], 7, '#ff9a2e', c=(.008, .0, -.002)); p.lathe([(0, .104), (.012, .118), (0, .15)], 6, '#ffe873', c=(.008, .0, .014))


PZ = (wood, stone, clay, cloth, crystal, flower, plank, thread, rope, paint, fabric, ingot, glass, slate, larch, heather, minnow, shrimp, shell8, min4, min5, carrot, egg, sunflower, trout, carp,
      wp_envelope, wp_wax, wp_rope, wp_fishoil, wp_glass, wp_gear, wp_paper, wp_wick)


if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    P = [Mesa('mesa', 5), Mesa('mesa.tinta', 1), Mesa('mesa.lam', 1)]; mesa(*P); P[0].ao(.42, .6, True); out = P
    for fn in PZ: q = Mesa('pz.' + fn.__name__, 3); fn(q); out.append(fit(q).ao(.2, .45, True))
    K.save(out, 'mesa', sys.argv)
