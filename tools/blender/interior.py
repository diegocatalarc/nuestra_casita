"""Muebles de la casita y la cocina (src/assets/places/interior.glb).
La cama va en el mismo sitio que `bedSpots` (game/logic.js) y el armario en el del clic de Buildings.jsx: si se mueven, cambiar los tres."""
import math, sys
sys.dont_write_bytecode = True
import fachadas as K
import bpy
import numpy as np
from casita import heart
from kit import lin, rot
from lugares import GOLD, IRON, PI, ST, ST2, ST3, TAU, V, W, W2, W3, WHITE

CREAM = '#fbf3e4'; ROSE, SKY, SAGE, SUN, LILA = '#e58f8f', '#8fb6d6', '#a3c08c', '#f0c97c', '#c3a6d8'
sgn = lambda x, e: math.copysign(abs(x) ** e, x)


class Mueble(K.Obra):
    def puff(self, c, s, color, e=4.0, n=14, m=6, r=(0, 0, 0), tone=1.0, pinch=0.0, wob=0.0, y0=-1.0):
        """Volumen blando: superelipsoide (e=2 bola, 4 cojín, 8 caja de cantos redondos)."""
        n = max(8, round(n * 0.75 / 4) * 4); m = max(3, m - 1)  # económico: el canto lo da la normal, no la malla
        R = rot(*r); h = V(*s) / 2; q = 2 / e; X, N, C, F = [], [], [], []; L = np.array(lin(color))
        for j in range(m + 1):
            f = y0 * PI / 2 + (1 - y0) * PI / 2 * j / m
            for i in range(n):
                a = (i + 0.5) / n * TAU; ca, sa, cf, sf = math.cos(a), math.sin(a), math.cos(f), math.sin(f)
                d = V(sgn(cf, q) * sgn(ca, q), sgn(sf, q), sgn(cf, q) * sgn(sa, q)); k = 1 + pinch * abs(ca * sa) * 2 * cf; w = wob * math.sin(i * 2.3 + j * 3.1)
                p = V(d[0] * k, d[1] * (1 - pinch * 1.5 * abs(ca * sa) * cf), d[2] * k) * h * (1 + w); nn = V(sgn(cf, 2 - q) * sgn(ca, 2 - q), sgn(sf, 2 - q), sgn(cf, 2 - q) * sgn(sa, 2 - q)) / h; nn /= np.linalg.norm(nn) + 1e-9
                X.append(V(*c) + R @ p); N.append(R @ nn); C.append(L * tone * (0.97 + 0.05 * sf))
        for j in range(m):
            for i in range(n): a, b = j * n + i, j * n + (i + 1) % n; F += [(a, b + n, b), (a, a + n, b + n)]
        self.add(X, N, C, F, 0.0)

    def cloth(self, fn, nu, nv, col, up=(0, 1, 0)):
        """Tela: superficie fn(u, v) con normales suaves; col(u, v) → (color, tono). Colores nítidos por cuadro."""
        P = [[np.array(fn(i / nu, j / nv), float) for i in range(nu + 1)] for j in range(nv + 1)]
        def nor(i, j):
            a = P[j][min(i + 1, nu)] - P[j][max(i - 1, 0)]; b = P[min(j + 1, nv)][i] - P[max(j - 1, 0)][i]; n = np.cross(a, b); n /= np.linalg.norm(n) + 1e-9; return n if n @ V(*up) >= 0 else -n
        Q = [[nor(i, j) for i in range(nu + 1)] for j in range(nv + 1)]
        for j in range(nv):
            for i in range(nu):
                c, t = col((i + 0.5) / nu, (j + 0.5) / nv); L = np.array(lin(c)) * t; k = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]; X = [P[b][a] for a, b in k]; g = np.cross(X[1] - X[0], X[2] - X[0])
                self.add(X, [Q[b][a] for a, b in k], [L] * 4, [(0, 1, 2), (0, 2, 3)] if g @ Q[j][i] > 0 else [(0, 2, 1), (0, 3, 2)], 0.0)

    def legs(self, w, d, h, r=0.045, color=W2, splay=0.0):
        for x in (-1, 1):
            for z in (-1, 1): self.tube([(x * (w + splay), 0, z * (d + splay)), (x * w, h, z * d)], [r * 0.62, r], color, 8)

    def top(self, c, s, color, planks=0):
        """Tablero de cantos redondos con vetas."""
        self.puff(c, s, color, 10, 24, 6)
        for i in range(1, planks): x = c[0] - s[0] / 2 + s[0] * i / planks; self.box((x, c[1] + s[1] / 2 + 0.0005, c[2]), (0.008, 0.003, s[2] * 0.94), W3, tone=0.9)

    def cup(self, c, r, h, color, liquid='#6b3f28', ear=0.0):
        self.lathe([(r * 0.7, 0), (r, h * 0.25), (r, h), (r * 0.86, h), (r * 0.82, h * 0.8)], 12, color, c=c); self.lathe([(r * 0.84, h * 0.8), (0, h * 0.8)], 12, liquid, c=c)
        d = V(math.cos(ear), 0, math.sin(ear)); self.tube([V(*c) + d * r + V(0, h * 0.8, 0), V(*c) + d * r * 1.7 + V(0, h * 0.62, 0), V(*c) + d * r * 1.6 + V(0, h * 0.3, 0), V(*c) + d * r * 0.95 + V(0, h * 0.24, 0)], r * 0.17, color, 5)

    def plate(self, c, r, color=CREAM, rim=SKY): self.lathe([(r * 0.5, 0), (r, 0.018), (r, 0.024)], 16, color, c=c); self.lathe([(r, 0.024), (r * 0.8, 0.018)], 16, rim, c=c); self.lathe([(r * 0.8, 0.018), (0, 0.012)], 16, color, c=c)

    def book(self, c, s, color, r=(0, 0, 0)): self.box(c, s, color, r); self.box(V(*c) + rot(*r) @ V(s[0] * 0.03, 0, s[2] * 0.04), (s[0], s[1] * 0.72, s[2]), CREAM, r)

    def leaf2(self, a, b, w, color, droop=0.3, tone=1.0):
        """Hoja ancha con nervio, de a a b."""
        a, b = V(*a), V(*b); d = b - a; s = np.cross(d, V(0, 1, 0)); s /= np.linalg.norm(s) + 1e-9; n = 6
        def f(u, v): t = v; k = math.sin(PI * min(1, t * 0.94 + 0.03)) ** 0.7 * (1 - 0.25 * t); x = (u - 0.5) * 2; return a + d * t + s * x * w * k + V(0, abs(x) * w * 0.35 * k + droop * np.linalg.norm(d) * (t - t * t * 1.35), 0)
        self.cloth(f, 2, n, lambda u, v: (color, tone * (0.92 + 0.2 * v)))


def cama(p, l):
    p.legs(0.6, 0.94, 0.3, 0.055, W2); p.box((0, 0.27, 0), (1.26, 0.16, 1.94), W)
    for z, h in ((-0.97, 1.02), (0.97, 0.5)):  # cabecero y piecero: postes torneados, arco y barrotes
        for s in (-1, 1): p.lathe([(0.045, 0), (0.06, 0.1), (0.045, 0.2), (0.05, h * 0.6), (0.062, h * 0.66), (0.045, h * 0.72), (0.05, h), (0.03, h + 0.02), (0.058, h + 0.07), (0.035, h + 0.12), (0, h + 0.13)], 10, W2, c=(s * 0.62, 0, z))
        arc = [(x, h - 0.06 + 0.2 * (1 - (x / 0.62) ** 2) * (1 if z < 0 else 0.5), z) for x in np.linspace(-0.62, 0.62, 13)]; p.tube(arc, 0.04, W2, 8); p.tube([(-0.62, 0.42, z), (0.62, 0.42, z)], 0.032, W2, 6)
        for i in range(1, 8):
            x = -0.62 + 1.24 * i / 8; y = np.interp(x, [a[0] for a in arc], [a[1] for a in arc])
            if not (z < 0 and i in (3, 4, 5)): p.tube([(x, 0.42, z), (x, y, z)], 0.018, W, 6)
        if z < 0: p.puff((0, 0.78, z), (0.5, 0.56, 0.06), W, 5, 16, 6); heart(p, (0, 0.82, z + 0.03), 0.12, ROSE)
    p.puff((0, 0.44, 0), (1.2, 0.26, 1.86), CREAM, 9, 24, 6)
    for s in (-1, 1): p.puff((s * 0.3, 0.64, -0.7), (0.54, 0.2, 0.36), '#fffaf2', 3.6, 18, 8, (0.35, s * 0.06, 0), pinch=0.14)
    p.puff((0.02, 0.71, -0.47), (0.36, 0.17, 0.26), SUN, 3.4, 16, 8, (0.7, 0.1, 0), pinch=0.16); heart(p, (0.02, 0.765, -0.375), 0.06, CREAM, (0, 0, 1))
    pal = (ROSE, CREAM, SKY, SUN, '#f3c3c0', SAGE)
    def q(u, v):  # colcha de retales que cae por los lados
        x = (u - 0.5) * 1.72; z = -0.34 + v * 1.3; e = max(0, abs(x) - 0.6); fold = 0.03 * math.sin(z * 17 + (2 if x > 0 else 0)) * min(1, e * 5); y = 0.605 - e * 0.92 + 0.012 * math.sin(x * 9) * math.sin(z * 8) - 0.05 * max(0, e and 0.02)
        bx = math.copysign(min(abs(x), 0.6) + e * 0.12 + 0.03 * min(1, e * 8) + fold, x); pf = abs(math.sin(u * 9 * PI) * math.sin(v * 7 * PI)) ** 0.5 * 0.022
        return (bx + (math.copysign(pf, x) if e else 0), y + (0 if e else pf), z)
    p.cloth(q, 36, 28, lambda u, v: (pal[(int(u * 9) * 2 + int(v * 7) * 3) % 6], 0.86 if min(u * 9 % 1, v * 7 % 1) < 0.14 else 1.03 if (int(u * 9) + int(v * 7)) % 2 else 0.97))
    p.cloth(lambda u, v: (math.copysign(min(abs((u - .5) * 1.72), 0.62) + 0.05 * (abs(u - .5) > .36), u - .5), 0.645 - max(0, abs((u - .5) * 1.72) - 0.6) * 0.92 + 0.03 * math.sin(v * PI), -0.36 + v * 0.2), 20, 4, lambda u, v: ('#fffaf2', 0.98 if v < 0.8 else 0.9))
    def t(u, v): x = (u - 0.5) * 1.78; e = max(0, abs(x) - 0.62); w = 0.02 * math.sin(u * 26); return (math.copysign(min(abs(x), 0.62) + e * 0.12 + 0.055 * min(1, e * 8), x), 0.655 - e * 0.98 + 0.008 * math.sin(v * 9 * PI), 0.5 + v * 0.42 + w)
    p.cloth(t, 32, 9, lambda u, v: (SKY if int(v * 9) % 3 else CREAM, 1.0))  # manta de punto a los pies
    for s in (-1, 1): p.puff((0.86 + s * 0.08, 0.05, 0.45), (0.12, 0.09, 0.26), ROSE, 2.6, 10, 5, (0, s * 0.12, 0)); p.puff((0.86 + s * 0.08, 0.075, 0.5), (0.07, 0.06, 0.11), CREAM, 2.2, 8, 4)


def mesilla(p, l):
    p.legs(0.13, 0.13, 0.2, 0.03, W2); p.box((0, 0.33, 0), (0.36, 0.28, 0.34), W); p.top((0, 0.49, 0), (0.44, 0.05, 0.4), W2); p.box((0, 0.36, 0.175), (0.28, 0.14, 0.02), W2); p.ball((0, 0.36, 0.2), 0.022, GOLD, 8, 4)
    p.book((-0.06, 0.535, 0.04), (0.2, 0.04, 0.15), LILA, (0, 0.3, 0)); p.book((-0.05, 0.572, 0.04), (0.17, 0.035, 0.13), SAGE, (0, -0.1, 0)); p.lathe([(0.05, 0.515), (0.055, 0.53), (0.02, 0.56), (0.05, 0.62), (0.03, 0.68), (0.012, 0.74)], 10, SKY, c=(0.09, 0, -0.06)); l.lathe([(0.1, 0.72), (0.055, 0.86)], 12, WHITE, c=(0.09, 0, -0.06))


def hogar(p, l, f):
    r = p.rnd; cols = (ST, ST2, ST3, '#b7a48f')
    for s in (-1, 1):
        for i in range(5): p.puff((s * 0.56, 0.1 + i * 0.2, 0.0), (0.34 + r.uniform(-.03, .04), 0.205, 0.6 + r.uniform(-.02, .03)), cols[(i + s) % 4], 5, 12, 5, wob=0.02, tone=r.uniform(0.92, 1.08))
    for i in range(7):
        a = PI * (i + 0.5) / 7; p.puff((math.cos(a) * 0.46, 0.62 + math.sin(a) * 0.3, 0.27), (0.19, 0.17, 0.12), cols[(i * 2 + 1) % 4], 4.5, 10, 5, (0, 0, a - PI / 2), r.uniform(0.95, 1.1), wob=0.02)
    p.box((0, 0.96, 0), (0.86, 0.12, 0.56), ST); p.box((0, 0.5, -0.24), (0.86, 1.0, 0.08), '#2c2120'); p.box((0, 0.02, 0.0), (0.84, 0.05, 0.56), '#3a2d2a')
    for i in range(5): p.puff((-0.6 + i * 0.3, 0.02, 0.42), (0.3, 0.09, 0.3), cols[i % 4], 5, 10, 4, wob=0.02)
    p.top((0, 1.09, 0.02), (1.6, 0.1, 0.72), W2); p.box((0, 1.02, 0.02), (1.46, 0.06, 0.64), W3)
    for i in range(5):  # campana de piedra hasta arriba
        k = i / 4; w = 1.02 - 0.2 * k; n = 4 if i % 2 else 3
        for j in range(n): p.puff((-w / 2 + w * (j + 0.5) / n, 1.24 + i * 0.205, -0.12 - 0.03 * k), (w / n * 1.03, 0.215, 0.36 - 0.05 * k), cols[(i * 3 + j) % 4], 5, 10, 5, tone=r.uniform(0.92, 1.08), wob=0.02)
    for a, b, q in (((-0.26, 0.1, 0.12), (0.26, 0.12, 0.05), 0.06), ((-0.2, 0.12, -0.08), (0.24, 0.1, 0.0), 0.055), ((-0.2, 0.2, 0.1), (0.2, 0.24, -0.06), 0.05)): p.tube([a, b], q, W3, 8); p.ball(b, q * 0.8, '#d9a877', 6, 3)
    for x, z, h, w in ((0, 0.04, 0.44, 0.13), (-0.14, 0.06, 0.3, 0.09), (0.15, 0.03, 0.33, 0.1), (0.05, 0.12, 0.24, 0.08)): f.lathe([(w * 0.5, 0.14), (w, 0.14 + h * 0.25), (w * 0.72, 0.14 + h * 0.55), (0, 0.14 + h)], 7, '#ef5a12', c=(x, 0, z)); f.lathe([(w * 0.3, 0.13), (w * 0.62, 0.13 + h * 0.2), (0, 0.13 + h * 0.62)], 6, '#ffae2b', c=(x * 0.9, 0, z + w * 0.72))
    # repisa: reloj, velas, retrato de los dos y jarrón; guirnalda de hojas
    p.puff((0.0, 1.27, 0.12), (0.26, 0.28, 0.12), W, 3, 16, 7); p.lathe([(0.09, 0), (0.09, 0.02), (0, 0.021)], 16, CREAM, c=(0, 0, 0)) if False else None
    p.ball((0, 1.28, 0.165), (0.09, 0.09, 0.03), CREAM, 14, 5); p.beam((0, 1.28, 0.2), (0, 1.34, 0.2), 0.012, 0.01, W3); p.beam((0, 1.28, 0.2), (0.045, 1.27, 0.2), 0.012, 0.01, W3)
    p.box((-0.42, 1.27, 0.12), (0.26, 0.24, 0.035), GOLD, (-0.18, 0.25, 0)); p.box((-0.415, 1.272, 0.14), (0.2, 0.18, 0.02), '#bfe0ee', (-0.18, 0.25, 0)); [p.ball((-0.45 + i * 0.08, 1.25, 0.165), (0.032, 0.04, 0.012), c, 8, 5) for i, c in enumerate(('#8a4a2f', '#3a2520'))]
    for x, h in ((0.3, 0.16), (0.39, 0.1)): p.lathe([(0.045, 0), (0.05, 0.015), (0.024, 0.02), (0.024, 0.02 + h), (0, 0.02 + h)], 10, CREAM, c=(x, 1.14, 0.16)); f.lathe([(0.012, 0), (0.018, 0.02), (0, 0.06)], 6, '#ffd070', c=(x, 1.165 + h, 0.16))
    p.lathe([(0.04, 0), (0.075, 0.07), (0.03, 0.15), (0.045, 0.18)], 12, SKY, c=(0.62, 1.14, 0.08)); [p.flower((0.62 + 0.03 * math.cos(a), 1.3, 0.08 + 0.03 * math.sin(a)), c, 0.12 + 0.04 * (i % 2), 0.05) for i, (a, c) in enumerate(((0, ROSE), (2.1, SUN), (4.2, WHITE)))]
    for i in range(34): u = i / 33; x = -0.78 + 1.56 * u; y = 1.05 - 0.11 * abs(math.sin(u * PI * 2)); a = i * 2.4; p.leaf2((x, y, 0.385), (x + 0.07 * math.cos(a), y - 0.05 + 0.03 * math.sin(a), 0.43), 0.026, '#6f9c55' if i % 3 else '#86b066'); i % 6 == 3 and p.ball((x, y - 0.03, 0.42), 0.026, '#d95a50', 7, 4)


def cesta(p, l):  # leña
    p.lathe([(0.17, 0.0), (0.21, 0.08), (0.215, 0.2), (0.19, 0.2), (0.18, 0.05), (0, 0.05)], 14, '#c79a5c'); [p.tube([(math.cos(a / 14 * TAU) * 0.215, y, math.sin(a / 14 * TAU) * 0.215) for a in range(15)], 0.018, '#a87a42', 5, caps=False) for y in (0.06, 0.13, 0.2)]
    for i, (x, z, a) in enumerate(((-0.07, 0.05, 0.2), (0.07, 0.02, -0.15), (0.0, -0.08, 0.05), (0.02, 0.09, 0.3))): p.tube([(x, 0.08, z), (x + a * 0.4, 0.42 + 0.03 * i, z)], 0.055, W3, 8); p.ball((x + a * 0.4, 0.42 + 0.03 * i, z), (0.05, 0.012, 0.05), '#dcb083', 8, 3)


def mesa(p, l):
    p.legs(0.56, 0.3, 0.68, 0.05, W2, 0.03); p.box((0, 0.63, 0), (1.18, 0.09, 0.66), W2); p.top((0, 0.71, 0), (1.42, 0.07, 0.9), W, 5)
    p.cloth(lambda u, v: ((u - .5) * 0.44, 0.749 - 0.6 * max(0, abs(v - .5) * 1.24 - 0.46), math.copysign(min(abs((v - .5) * 1.24), 0.462), v - .5)), 6, 18, lambda u, v: (ROSE if int(u * 6) in (0, 5) or int(v * 18) in (1, 16) else CREAM, 1.0))
    for s in (-1, 1):
        x = s * 0.45; p.plate((x, 0.746, 0.02), 0.15, rim=ROSE if s > 0 else SKY); p.puff((x, 0.785, 0.02), (0.15, 0.06, 0.1), '#e0a458', 2.4, 10, 5); [p.box((x + s * 0.0 + (k - 1) * 0.035, 0.81, 0.02), (0.012, 0.012, 0.08), '#f6dfae', (0, 0.5, 0)) for k in range(3)]
        p.cup((x + s * 0.0 - 0.02, 0.746, -0.25), 0.055, 0.1, SKY if s < 0 else ROSE, ear=0.6); p.beam((x - 0.2, 0.755, -0.06), (x - 0.2, 0.755, 0.12), 0.016, 0.008, '#c9ccd4'); p.beam((x + 0.2, 0.755, -0.06), (x + 0.2, 0.755, 0.12), 0.02, 0.008, '#c9ccd4')
    p.lathe([(0.05, 0), (0.09, 0.06), (0.075, 0.13), (0.045, 0.17), (0.06, 0.2)], 12, CREAM, c=(0, 0.75, 0))
    for i in range(9): a = i * 2.4; q = 0.03 + 0.012 * i; b = V(math.cos(a) * q, 0.94, math.sin(a) * q); h = 0.17 - 0.008 * i; p.beam(b, b * V(1.6, 1, 1.6) + V(0, h, 0), 0.01, 0.01, '#5f8f45'); p.ball(b * V(1.6, 1, 1.6) + V(0, h, 0), (0.045, 0.035, 0.045), (ROSE, SUN, WHITE, LILA)[i % 4], 7, 4); p.leaf2(b, b * V(2.4, 1, 2.4) + V(0, 0.07, 0), 0.02, SAGE)
    for z, c, a in ((-0.62, SKY, 0.0), (0.64, ROSE, PI)):  # sillas
        R0, T0 = p.R.copy(), p.T.copy(); p.R, p.T = R0 @ rot(0, a, 0), T0 + R0 @ V(0.05 * (1 if a else -1), 0, z); p.legs(0.17, 0.15, 0.4, 0.028, W3, 0.03); p.top((0, 0.42, 0), (0.46, 0.05, 0.42), W2); p.puff((0, 0.465, 0.01), (0.4, 0.08, 0.36), c, 4, 16, 6, pinch=0.08)
        for s in (-1, 1): p.tube([(s * 0.19, 0.42, -0.18), (s * 0.2, 0.92, -0.25)], [0.026, 0.02], W3, 7)
        p.tube([(x, 0.9 + 0.06 * (1 - (x / 0.2) ** 2), -0.25) for x in np.linspace(-0.2, 0.2, 7)], 0.032, W2, 7); [p.tube([(x, 0.43, -0.18), (x, 0.9, -0.245)], 0.013, W2, 5) for x in (-0.1, 0, 0.1)]; p.R, p.T = R0, T0


def alfombra(p, l):
    pal = (CREAM, ROSE, CREAM, SKY, SKY, CREAM, SUN, CREAM, ROSE, CREAM); n = 40
    for i in range(10):
        a, b = 1 - i / 10, 1 - (i + 1) / 10; P = lambda k, q: (math.cos(k / n * TAU) * 1.12 * q, 0.022 + 0.008 * (i % 2), math.sin(k / n * TAU) * 0.8 * q)
        for k in range(n): t = 1.05 if (k + i) % 2 else 0.93; p.tri([P(k, a), P(k + 1, a), P(k + 1, b), P(k, b)], pal[i], t, (0, 1, 0), 0.0)
    for k in range(52): a = k / 52 * TAU; d = V(math.cos(a) * 1.12, 0.02, math.sin(a) * 0.8); e = V(math.cos(a), 0, math.sin(a)); p.beam(d, d + e * 0.08 + V(0, -0.008, 0), 0.02, 0.01, CREAM)


def lampara(p, l):
    for i in range(3): a = i / 3 * TAU + 0.5; p.tube([(math.cos(a) * 0.24, 0, math.sin(a) * 0.24), (0, 1.0, 0)], [0.018, 0.024], W2, 7)
    p.tube([(0, 0.95, 0), (0, 1.2, 0)], 0.018, GOLD, 6); l.lathe([(0.27, 1.12), (0.26, 1.13), (0.15, 1.5)], 20, WHITE); [p.tube([(math.cos(a / 20 * TAU) * q, y, math.sin(a / 20 * TAU) * q) for a in range(21)], 0.013, ROSE, 5, caps=False) for q, y in ((0.272, 1.12), (0.152, 1.5))]
    for k in range(20): a = k / 20 * TAU; p.ball((math.cos(a) * 0.272, 1.085, math.sin(a) * 0.272), 0.018, CREAM, 5, 3)


def planta(p, l):
    p.lathe([(0.15, 0), (0.2, 0.1), (0.21, 0.26), (0.175, 0.28), (0.17, 0.22), (0, 0.22)], 14, '#cfa566'); [p.tube([(math.cos(a / 14 * TAU) * q, y, math.sin(a / 14 * TAU) * q) for a in range(15)], 0.016, c, 5, caps=False) for q, y, c in ((0.19, 0.07, CREAM), (0.208, 0.14, CREAM), (0.213, 0.26, '#a87a42'))]
    p.lathe([(0.17, 0.225), (0, 0.24)], 12, '#5b4030')
    for i in range(13): a = i * 2.39996; k = i / 13; h = 0.45 + 0.62 * k; o = 0.34 - 0.18 * k; t = V(math.cos(a) * o * 0.6, 0.2 + h * 0.75, math.sin(a) * o * 0.6); p.tube([(0, 0.22, 0), t * V(0.6, 0.8, 0.6), t], 0.012, '#6d9a52', 5); p.leaf2(t, t + V(math.cos(a) * 0.3, 0.02, math.sin(a) * 0.3), 0.125, '#4f8f4a' if i % 3 else '#77b05c', 0.35)


def armario(p, l):
    p.legs(0.46, 0.18, 0.14, 0.05, W3); p.box((0, 0.94, 0), (1.06, 1.62, 0.46), '#c79a6b'); p.box((0, 0.17, 0.02), (1.12, 0.1, 0.52), W2); p.box((0, 1.76, 0.02), (1.14, 0.06, 0.54), W2)
    p.tube([(x, 1.8 + 0.13 * (1 - (x / 0.56) ** 2), 0.18) for x in np.linspace(-0.56, 0.56, 11)], 0.045, W2, 7); p.tri([(-0.55, 1.79, 0.19)] + [(0.55, 1.79, 0.19), (0, 1.91, 0.19)], '#c79a6b', 1, (0, 0, 1), 0.0); heart(p, (0, 1.845, 0.21), 0.045, ROSE)
    for s in (-1, 1):
        x = s * 0.265; p.puff((x, 1.0, 0.245), (0.49, 1.42, 0.05), '#e3bd8d', 14, 16, 5)
        if s > 0: p.puff((x, 1.12, 0.27), (0.32, 0.98, 0.03), GOLD, 5, 20, 5); p.puff((x, 1.12, 0.28), (0.28, 0.93, 0.025), '#d3eaf2', 5, 20, 5); p.beam((x - 0.08, 0.98, 0.294), (x + 0.07, 1.36, 0.294), 0.03, 0.002, WHITE)
        else: [p.puff((x, y, 0.27), (0.34, h, 0.03), '#d0a574', 7, 12, 4) for y, h in ((1.36, 0.46), (0.82, 0.48))]; [p.flower((x + q, 1.2, 0.3), c, 0.12, 0.04) for q, c in ((-0.06, ROSE), (0.06, SUN))]
        p.ball((s * 0.05, 0.98, 0.29), 0.028, GOLD, 8, 5)
    p.puff((-0.24, 1.93, -0.06), (0.46, 0.24, 0.3), '#a8623f', 8, 14, 5, (0, 0.1, 0)); [p.box((-0.24 + k * 0.13, 1.93, -0.06), (0.03, 0.25, 0.31), W3, (0, 0.1, 0)) for k in (-1, 1)]; p.lathe([(0.16, 0), (0.16, 0.16), (0, 0.17)], 16, SKY, c=(0.26, 1.8, -0.07)); p.lathe([(0.172, 0.13), (0.172, 0.18), (0, 0.19)], 16, CREAM, c=(0.26, 1.8, -0.07))


def pared(p, l):  # balda sobre la cama y retratos en la pared izquierda; guirnalda de luces
    p.top((0.72, 1.62, 0.29), (0.86, 0.045, 0.24), W2); [p.beam((x, 1.6, 0.2), (x, 1.5, 0.17), 0.03, 0.08, W3) for x in (0.42, 1.02)]
    x = 0.36
    for i, (w, h, c) in enumerate(((0.05, 0.22, ROSE), (0.045, 0.2, SKY), (0.06, 0.24, '#5f7f6a'), (0.045, 0.19, SUN), (0.05, 0.22, LILA))): p.book((x + w / 2, 1.645 + h / 2, 0.28), (w * 0.94, h, 0.16), c); x += w
    p.lathe([(0.045, 0), (0.065, 0.1), (0.055, 0.1), (0, 0.09)], 10, '#d9825b', c=(0.8, 1.645, 0.29)); [p.leaf2((0.8, 1.74, 0.29), (0.8 + 0.13 * math.cos(a), 1.76 + 0.05 * (i % 3), 0.29 + 0.13 * math.sin(a)), 0.03, SAGE if i % 2 else '#6f9c55', 0.5) for i, a in enumerate(np.linspace(0, TAU, 9)[:-1])]
    [p.tube([(0.86 + 0.02 * i, 1.72, 0.36), (0.9 + 0.03 * i, 1.6, 0.41), (0.88 + 0.05 * i, 1.38 - 0.08 * i, 0.4)], 0.008, '#6f9c55', 4) for i in range(2)]; [p.leaf2((0.89, y, 0.41), (0.89 + 0.06 * (-1) ** i, y - 0.05, 0.43), 0.025, SAGE) for i, y in enumerate((1.6, 1.53, 1.46, 1.4, 1.34))]
    for z, y, w, h, c in ((1.0, 1.5, 0.3, 0.36, '#bfe0ee'), (1.42, 1.62, 0.24, 0.24, '#f6dfae'), (1.42, 1.32, 0.24, 0.24, '#f3c3c0'), (1.8, 1.48, 0.28, 0.34, '#d7e6c8')): p.box((0.18, y, z), (0.04, h, w), W2 if c != '#bfe0ee' else GOLD); p.box((0.2, y, z), (0.02, h - 0.07, w - 0.07), c); (heart(p, (0.215, y, z), 0.06, ROSE, (1, 0, 0)) if c == '#f6dfae' else [p.ball((0.21, y - 0.02, z + q), (0.008, 0.055, 0.04), k, 8, 5) for q, k in ((-0.045, '#8a4a2f'), (0.045, '#3a2520'))] if c == '#bfe0ee' else p.ball((0.21, y - 0.03, z), (0.01, 0.07, 0.07), SAGE, 8, 5))
    P = [(0.3 + 2.1 * u, 2.1 - 0.16 * abs(math.sin(u * PI * 2)), 0.2) for u in np.linspace(0, 1, 17)]; p.tube(P, 0.007, W3, 4, caps=False); [l.ball((a, b - 0.045, c + 0.01), 0.03, WHITE, 7, 5) for a, b, c in P[1::2]]


def gato(p, l):  # gata dormida en su cesta
    p.lathe([(0.24, 0), (0.28, 0.06), (0.26, 0.13), (0.22, 0.12), (0.2, 0.05), (0, 0.05)], 16, '#c79a5c'); p.puff((0, 0.08, 0), (0.42, 0.09, 0.42), ROSE, 2.4, 16, 5); O, C = '#e59a55', '#fdf0dc'
    p.ball((0, 0.16, 0), (0.17, 0.1, 0.15), O, 14, 7); p.tube([(-0.14, 0.13, -0.06), (-0.17, 0.12, 0.06), (-0.08, 0.12, 0.16), (0.03, 0.12, 0.17)], [0.035, 0.036, 0.034, 0.02], O, 7); p.ball((0.11, 0.18, 0.09), (0.085, 0.07, 0.075), O, 12, 7); p.ball((0.135, 0.165, 0.145), (0.035, 0.025, 0.03), C, 8, 5)
    for s in (-1, 1): p.lathe([(0.026, 0), (0, 0.05)], 5, O, c=(0.11 + s * 0.045, 0.235, 0.085))
    [p.box((0.0 - 0.05 * k, 0.255 - 0.012 * k, 0), (0.02, 0.012, 0.16), '#c9743a') for k in range(-1, 3)]


# ---- cocina
def encimera(p, l):
    G = '#8fb09a'  # x 0.2 → 3.0, contra la pared
    for i, x in enumerate((0.42, 0.9, 1.38, 1.76)):
        w = (0.44, 0.52, 0.44, 0.32)[i]; p.box((x, 0.45, 0.45), (w, 0.76, 0.54), G)
        if i == 1: p.cloth(lambda u, v, x=x: (x + (u - .5) * 0.48, 0.74 - v * 0.62, 0.725 + 0.02 * math.sin(u * 30) * (0.4 + v)), 24, 5, lambda u, v: (ROSE if int(u * 12) % 2 else CREAM, 1.0), up=(0, 0, 1)); p.tube([(x - 0.25, 0.75, 0.735), (x + 0.25, 0.75, 0.735)], 0.012, GOLD, 5)
        else: p.puff((x, 0.62, 0.725), (w - 0.05, 0.17, 0.03), '#a5c3ae', 9, 12, 4); p.puff((x, 0.32, 0.725), (w - 0.05, 0.4, 0.03), '#a5c3ae', 9, 12, 4); p.puff((x, 0.32, 0.738), (w - 0.15, 0.28, 0.02), G, 9, 12, 4); [p.ball((x, y, 0.755), 0.02, GOLD, 7, 4) for y in (0.62, 0.47)]
    p.box((1.05, 0.05, 0.42), (1.7, 0.1, 0.46), W3); p.top((1.06, 0.865, 0.46), (1.78, 0.07, 0.62), W, 0)
    p.puff((0.9, 0.86, 0.5), (0.54, 0.16, 0.46), CREAM, 8, 16, 5); p.box((0.9, 0.945, 0.48), (0.42, 0.004, 0.32), '#b9d3d8'); p.tube([(0.9, 0.93, 0.24), (0.9, 1.16, 0.24), (0.9, 1.2, 0.32), (0.9, 1.12, 0.42)], 0.018, GOLD, 7); [p.ball((0.9 + s * 0.09, 0.97, 0.25), 0.026, GOLD, 6, 4) for s in (-1, 1)]
    for j in range(3):  # azulejos
        for i in range(19): x = 0.27 + i * 0.147; p.box((x, 0.985 + j * 0.105, 0.185), (0.138, 0.097, 0.02), (CREAM, '#e6efe8', SKY, CREAM)[(i * 5 + j * 3) % 4 if (i + j) % 3 == 0 else 0], tone=0.98 + 0.05 * ((i + j) % 2))
    # sobre la encimera
    p.puff((0.42, 0.93, 0.5), (0.3, 0.03, 0.22), W2, 8, 12, 4, (0, 0.2, 0)); p.puff((0.4, 0.995, 0.5), (0.2, 0.12, 0.12), '#d99a4e', 2.6, 12, 6, (0, 0.2, 0)); [p.box((0.34 + 0.05 * k, 1.05, 0.49), (0.012, 0.012, 0.08), '#f6dfae', (0, 0.6, 0)) for k in range(3)]
    for i, (x, h, c) in enumerate(((1.3, 0.2, ROSE), (1.45, 0.16, CREAM), (1.58, 0.13, SKY))): p.lathe([(0.06, 0), (0.068, 0.02), (0.068, h), (0.05, h + 0.01)], 12, c, c=(x, 0.9, 0.32)); p.lathe([(0.06, 0), (0.06, 0.02), (0.015, 0.03), (0.02, 0.05), (0, 0.055)], 12, W2, c=(x, 0.91 + h, 0.32))
    p.lathe([(0.05, 0), (0.07, 0.08), (0.06, 0.15)], 10, CREAM, c=(1.72, 0.9, 0.34)); [p.tube([(1.72, 0.98, 0.34), (1.72 + 0.05 * (k - 1), 1.2, 0.34 + 0.02 * k)], 0.01, W2, 5) for k in range(3)]; p.ball((1.67, 1.22, 0.34), (0.03, 0.045, 0.012), W2, 7, 4); p.ball((1.77, 1.22, 0.38), (0.03, 0.04, 0.012), W, 7, 4)


def fogon(p, l, f):
    E = '#d9665a'; p.puff((0, 0.46, 0), (0.86, 0.84, 0.6), E, 12, 20, 6); p.box((0, 0.05, 0), (0.8, 0.1, 0.52), IRON); p.puff((0, 0.88, 0.0), (0.92, 0.06, 0.66), IRON, 12, 16, 4)
    p.puff((0, 0.38, 0.3), (0.62, 0.4, 0.05), '#c4544a', 7, 16, 5); f.puff((0, 0.38, 0.32), (0.42, 0.22, 0.025), '#ef6a1a', 6, 14, 4); [p.box((k * 0.1, 0.38, 0.336), (0.012, 0.22, 0.01), IRON) for k in (-1, 0, 1)]; p.tube([(-0.24, 0.62, 0.36), (0.24, 0.62, 0.36)], 0.018, GOLD, 7)
    for i in range(4): p.ball((-0.27 + i * 0.18, 0.75, 0.31), (0.032, 0.032, 0.022), CREAM, 8, 4)
    for x, z in ((-0.22, 0.12), (0.22, 0.12), (-0.22, -0.14), (0.22, -0.14)): p.tube([(x + 0.1 * math.cos(a / 12 * TAU), 0.918, z + 0.1 * math.sin(a / 12 * TAU)) for a in range(13)], 0.014, '#23242c', 5, caps=False)
    p.lathe([(0.15, 0), (0.17, 0.03), (0.17, 0.19), (0.155, 0.2), (0.15, 0.16), (0, 0.16)], 16, SKY, c=(-0.21, 0.92, 0.1)); p.lathe([(0.15, 0.165), (0, 0.17)], 14, '#e8a24a', c=(-0.21, 0.92, 0.1)); [p.ball((-0.21 + 0.07 * math.cos(k * 2.1), 1.09, 0.1 + 0.07 * math.sin(k * 2.1)), 0.03, c, 6, 3) for k, c in enumerate(('#d9583c', '#8fb05a', '#f6dfae', '#d9583c'))]; [p.tube([(-0.21 + s * 0.17, 1.06, 0.06), (-0.21 + s * 0.215, 1.07, 0.1), (-0.21 + s * 0.17, 1.06, 0.14)], 0.014, W3, 5) for s in (-1, 1)]
    K_ = '#e0a94e'; p.lathe([(0.1, 0), (0.12, 0.05), (0.09, 0.14), (0.03, 0.17), (0.03, 0.19), (0, 0.2)], 14, K_, c=(0.22, 0.92, -0.08)); p.tube([(0.32, 0.98, -0.06), (0.39, 1.04, -0.03), (0.42, 1.08, -0.02)], [0.03, 0.02, 0.016], K_, 7); p.tube([(0.14, 1.04, -0.08), (0.17, 1.16, -0.08), (0.27, 1.16, -0.08), (0.3, 1.04, -0.08)], 0.012, W3, 5)
    # campana de cobre
    c = '#cf8a55'; h = lambda x, z, y: (x, y, z); a, b = 0.46, 0.17
    for q in (((-a, 1.52, 0.3), (a, 1.52, 0.3), (b, 1.95, -0.02), (-b, 1.95, -0.02), (0, .5, 1)), ((a, 1.52, 0.3), (a, 1.52, -0.28), (b, 1.95, -0.28), (b, 1.95, -0.02), (1, .5, 0)), ((-a, 1.52, -0.28), (-a, 1.52, 0.3), (-b, 1.95, -0.02), (-b, 1.95, -0.28), (-1, .5, 0))): p.tri(list(q[:4]), c, [0.85, 0.85, 1.12, 1.12], q[4], 0.0)
    p.box((0, 1.5, 0.01), (0.96, 0.07, 0.62), GOLD); p.box((0, 2.05, -0.15), (0.34, 0.24, 0.26), c)


def nevera(p, l):
    M = '#a8d4c8'; p.legs(0.24, 0.2, 0.1, 0.035, IRON); p.puff((0, 0.88, 0), (0.7, 1.6, 0.6), M, 7, 24, 12); p.puff((0, 1.36, 0.29), (0.6, 0.5, 0.06), '#bde2d8', 8, 18, 5); p.puff((0, 0.62, 0.29), (0.6, 0.9, 0.06), '#bde2d8', 8, 18, 5)
    for y0, y1 in ((1.2, 1.42), (0.78, 1.0)): p.tube([(-0.24, y0, 0.32), (-0.24, y0 + 0.02, 0.37), (-0.24, y1 - 0.02, 0.37), (-0.24, y1, 0.32)], 0.016, '#e9ecef', 6)
    p.box((0.1, 0.8, 0.325), (0.17, 0.2, 0.006), '#fffaf2', (0, 0, 0.08)); heart(p, (0.1, 0.8, 0.332), 0.05, ROSE); p.box((-0.04, 0.5, 0.325), (0.16, 0.13, 0.006), '#bfe0ee', (0, 0, -0.1)); [p.ball((x, y, 0.335), 0.02, c, 6, 3) for x, y, c in ((0.1, 0.9, SUN), (-0.04, 0.57, '#d9583c'), (0.2, 1.4, LILA), (0.12, 1.32, ROSE))]
    p.lathe([(0.14, 0), (0.19, 0.08), (0.17, 0.08), (0, 0.04)], 14, '#c79a5c', c=(0, 1.67, 0)); [p.ball((0.08 * math.cos(k * 2.4), 1.76 + 0.03 * (k % 2), 0.08 * math.sin(k * 2.4)), 0.05, c, 8, 5) for k, c in enumerate(('#d9583c', '#e8a83a', '#8fb05a', '#d9583c', '#e8a83a'))]


def baldas(p, l):  # estantería y cazos colgados
    p.top((0.55, 1.42, 0.27), (0.62, 0.04, 0.24), W2); p.top((0.55, 1.78, 0.27), (0.62, 0.04, 0.24), W2); [p.beam((x, 1.4, 0.17), (x, 1.82, 0.17), 0.035, 0.03, W3) for x in (0.3, 0.8)]
    for i in range(4): p.lathe([(0.1, 0), (0.1, 0.008), (0, 0.009)], 14, (CREAM, SKY)[i % 2], c=(0.36, 1.45 + i * 0.014, 0.28))
    [p.cup((0.55 + 0.13 * i, 1.445, 0.3), 0.045, 0.085, c, ear=0.9) for i, c in enumerate((ROSE, SUN))]; [(p.lathe([(0.05, 0), (0.055, 0.01), (0.055, 0.15), (0.04, 0.17)], 10, c, c=(0.33 + 0.15 * i, 1.8, 0.27)), p.lathe([(0.045, 0.165), (0.045, 0.2), (0, 0.205)], 10, W2, c=(0.33 + 0.15 * i, 1.8, 0.27))) for i, c in enumerate(('#e8c06a', '#c9583f', '#8fb05a', '#8a5a3a'))]
    # barra con cobres sobre la pared izquierda
    p.tube([(0.2, 1.75, 2.0), (0.2, 1.75, 2.75)], 0.015, IRON, 6)
    for i, (z, r) in enumerate(((2.1, 0.1), (2.36, 0.13), (2.62, 0.085))): p.tube([(0.21, 1.75, z), (0.22, 1.6, z)], 0.012, W3, 5); p.puff((0.235, 1.6 - r, z), (0.07, r * 2, r * 2), '#d08a52', 3, 14, 6)
    p.box((0.19, 1.16, 2.35), (0.03, 0.34, 0.5), W2); p.box((0.2, 1.16, 2.35), (0.025, 0.28, 0.44), '#3e5247'); [p.beam((0.216, 1.24 - 0.07 * i, 2.5), (0.216, 1.24 - 0.07 * i, 2.5 - 0.3 + 0.07 * i), 0.012, 0.004, CREAM) for i in range(3)]


def isla(p, l):
    p.legs(0.54, 0.28, 0.66, 0.055, CREAM, 0.0); p.box((0, 0.62, 0), (1.16, 0.12, 0.64), CREAM); [p.ball((x, 0.62, 0.33), 0.022, GOLD, 7, 4) for x in (-0.25, 0.25)]; p.top((0, 0.71, 0), (1.4, 0.075, 0.88), W, 5)
    p.puff((-0.32, 0.765, 0.05), (0.46, 0.03, 0.3), W2, 8, 14, 4, (0, -0.15, 0)); [p.lathe([(0.045, 0), (0.05, 0.012), (0, 0.014)], 10, '#e2513f', c=(-0.42 + 0.06 * i, 0.782 + 0.008 * i, 0.1)) for i in range(3)]; p.ball((-0.2, 0.82, 0.0), 0.045, '#e2513f', 9, 6); p.box((-0.3, 0.79, -0.06), (0.2, 0.005, 0.045), '#dfe3e8', (0, 0.3, 0)); p.box((-0.44, 0.795, -0.02), (0.1, 0.025, 0.028), W3, (0, 0.3, 0))
    p.lathe([(0.13, 0), (0.19, 0.05), (0.2, 0.055), (0.17, 0.05), (0, 0.045)], 18, CREAM, c=(0.36, 0.75, 0.08)); p.ball((0.36, 0.795, 0.08), (0.165, 0.055, 0.165), '#e0a04e', 16, 4, y0=0.0); [p.beam((0.36 + 0.13 * math.cos(a), 0.845, 0.08 + 0.13 * math.sin(a)), (0.36 - 0.13 * math.cos(a), 0.845, 0.08 - 0.13 * math.sin(a)), 0.02, 0.016, '#f1c57c') for a in (0.3, 1.35, 2.4)]
    p.lathe([(0.06, 0), (0.11, 0.07), (0.115, 0.09), (0.1, 0.085), (0, 0.05)], 14, SKY, c=(0.02, 0.75, -0.24)); [p.ball((0.02 + 0.05 * math.cos(k * 2.1), 0.84, -0.24 + 0.05 * math.sin(k * 2.1)), 0.038, c, 7, 4) for k, c in enumerate(('#d9583c', '#8fb05a', '#e8a83a'))]
    for x, c in ((-0.36, ROSE), (0.36, SKY)):  # taburetes
        for i in range(4): a = PI / 4 + i * PI / 2; p.tube([(x + 0.17 * math.cos(a), 0, 0.66 + 0.17 * math.sin(a)), (x + 0.1 * math.cos(a), 0.44, 0.66 + 0.1 * math.sin(a))], [0.018, 0.026], W3, 6)
        p.lathe([(0.17, 0.43), (0.17, 0.47), (0, 0.475)], 14, W2, c=(x, 0, 0.66)); p.puff((x, 0.5, 0.66), (0.32, 0.08, 0.32), c, 2.6, 14, 5)


def room(name, w, d, items):
    P = [Mueble('int.' + name, 7), Mueble('int.' + name + '.lam', 1), Mueble('int.' + name + '.fuego', 1)]; ps = {}
    for fn, x, z, a, y in items:
        for q in P: q.at((0, a, 0), (x - w / 2, y, z - d / 2))
        # los tubos y hojas usan at(); cestas que lo reinician van sin giro
        k = fn.__code__.co_argcount; n0 = len(P[0].f); fn(*P[:k]); ps[fn.__name__] = len(P[0].f) - n0
    print(name, ps); P[0].at(); P[0].ao(0.55, 0.62, True); return [q for q in P if q.f]


FL = 0.12
def casa(): return room('house', 5, 4, [(cama, 0.95, 1.3, 0, FL), (mesilla, 1.88, 0.42, 0, FL), (hogar, 3.0, 0.5, 0, FL), (cesta, 3.98, 0.5, 0, FL), (alfombra, 2.6, 2.15, 0, FL), (mesa, 3.6, 2.75, 0, FL), (lampara, 4.48, 0.55, 0, FL), (planta, 4.55, 1.6, 0, FL), (armario, 0.45, 3.15, PI / 2, FL), (gato, 2.12, 1.2, 0.5, FL), (pared, 0, 0, 0, FL - 0.12)])
def cocina(): return room('kitchen', 4, 3, [(encimera, 0, 0, 0, FL), (fogon, 2.42, 0.47, 0, FL), (nevera, 3.42, 0.47, 0, FL), (baldas, 0, 0, 0, 0.1), (isla, 1.95, 1.75, 0, FL), (planta, 0.45, 2.55, 0, FL)])


def run(i): return (casa, cocina)[i]()


if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    with K.get_context('fork').Pool(2) as pool: P = [q for l in pool.map(run, (0, 1)) for q in l]
    K.save(P, 'interior', sys.argv)
