"""Paisaje de los bordes sur y este (src/assets/places/borde.glb).

    python tools/blender/borde.py

La cámara mira desde +x,+z: aquí todo va por debajo del suelo del mapa (y < 0), así nada puede taparlo. Cantil, ladera, valle con agua y colinas.
`s0…s5`, `e0…e5`, `ne`, `so`, `se`: lo cercano, por trozos de 20 casillas. `l0…l4`: lejanías, que el material disuelve en el cielo.
"""
import math
import random
import sys
from multiprocessing import get_context

sys.dont_write_bytecode = True
import bpy
import numpy as np
import fachadas as K
import valle as VA
from lugares import Obra, TAU, V
from valle import GRASS, ROCK, fb, h2, mix, pine, prism, tri
from kit import lin

M, AGUA, LEJOS, FIN = 120, -9.4, 30, 92  # borde del mapa, nivel del agua, donde empiezan las lejanías, hasta dónde llegan


def dd(x, z): return math.hypot(max(0, x - M), max(0, z - M))


def cauce(x, z):
    """Distancia al eje del río, que serpentea a unas 20 casillas del borde; >0 fuera."""
    s = x - z; c = 20.5 + 3.6 * math.sin(s * .055 + .6) + 1.8 * math.sin(s * .13); w = 4.6 + 1.8 * math.sin(s * .037 + 2)
    return abs(dd(x, z) - c) - w


def alto(x, z):
    d = dd(x, z); n = fb(x * .13 + 3, z * .13 + 8) - .5; e = d + 3.4 * (fb(x * .11 + 17, z * .11) - .5) * min(1, d / 1.6)  # los escalones serpentean
    y = float(np.interp(e, [0, 2.3, 3.0, 6.2, 7.0, 11, 15, 30, 42, 60, 95], [-.28, -.95, -2.5, -3.3, -5.4, -7.3, -8.5, -8.0, -5.6, -7.5, -10])) + n * float(np.interp(d, [0, 1, 4, 12, 40, 60], [0, .35, .9, 1.8, 5.0, 6.5]))
    c = cauce(x, z); y = min(y, AGUA + .35 + max(0, c) * .5 + max(0, 10 - d) * 1.3) if c > 0 else min(y, AGUA + .35 + c * .55)
    y = min(y, -.28 - .1 * d)
    k = max(-z, -x)
    if k > 0:  # esquinas: la sierra del norte y del oeste baja hasta la ladera
        h = VA.height(min(x, M + .5), z) if z < 0 else VA.height(x, min(z, M + .5)); t = max(0, 1 - d / 26); t = t * t * (3 - 2 * t); y += (h - y) * t * min(1, k / 3)
    return y


def color(x, y, z, up, k):
    d = dd(x, z)
    if y < AGUA + .3 and cauce(x, z) < 1.2: return mix('#d9c391', '#c9ae7a', k)
    if y > 9.6 and up > .33: return mix('#ffffff', '#dfeaf5', k)
    if up < .6: return mix('#98918e', '#bdb3a6', k)
    a = np.array(mix('#8dc24c', '#6aa342', k * .6 + .7 * (fb(x * .09, z * .09) - .3))); p = fb(x * .06 + 31, z * .06 + 5); q = max(0, min(1, (p - .57) / .1)) * min(1, max(0, d - 12) / 4)
    return tuple(a * (1 - q * .8) + np.array(mix('#cfc869', '#bccb5c', k)) * q * .8)  # prados segados


def pino(p, r, x, y, z, s, lejos):
    """De cerca, el pino del valle; de lejos, dos faldas y sin tronco: un tercio de los vértices."""
    if not lejos: return pine(p, r, x, y, z, s)
    a0 = r.random() * TAU; c = r.choice(['#3f7d47', '#356e40', '#4a8a4c']); n = 5
    for k, (y0, y1, R) in enumerate(((.2, 1.5, .62), (.95, 2.35, .44))):
        L = [V(x + math.cos(a0 + k + i / n * TAU) * R * s, y + y0 * s, z + math.sin(a0 + k + i / n * TAU) * R * s) for i in range(n)]
        for i in range(n): p.tri([L[i], L[(i + 1) % n], V(x, y + y1 * s, z)], c, [.76 + .08 * k, .76 + .08 * k, 1.15], (L[i] + L[(i + 1) % n]) / 2 - V(x, y + y0 * s - R * s * .6, z), 0.0)


def copa(p, r, x, y, z, s, lejos=False):
    c = r.choice(['#5f9f3f', '#74ad45', '#4f8f3c', '#87b84c'])
    if not lejos: p.tube([(x, y - .1, z), (x, y + .7 * s, z)], [.13 * s, .09 * s], '#7c5236', 5, caps=False)
    for q in ((0, 1.25, 0, .72), (.38, .98, .16, .5), (-.32, 1.02, -.2, .52)): p.ball((x + q[0] * s, y + q[1] * s, z + q[2] * s), (q[3] * s, q[3] * .86 * s, q[3] * s), c, 5 if lejos else 6, 3 if lejos else 4, tone=r.uniform(.92, 1.08))


def mata(p, r, x, y, z, s): c = r.choice(['#5f9440', '#6fa348', '#557f3c']); [p.ball((x + r.uniform(-.3, .3) * s, y + .18 * s, z + r.uniform(-.3, .3) * s), (.34 * s, .3 * s, .34 * s), c, 6, 3) for _ in range(3)]


def casa(p, x, y, z, a, s, techo):
    p.at((0, a, 0), (x, y, z)); w, d, h = .8 * s, .6 * s, .75 * s
    p.box((0, h / 2 - .15, 0), (w * 2, h + .3, d * 2), '#f3e3c8'); R = h + .75 * s
    for e in (-1, 1): p.tri([(-w * 1.15, h - .08, e * d * 1.25), (w * 1.15, h - .08, e * d * 1.25), (w * 1.15, R, 0), (-w * 1.15, R, 0)], techo, 1, (0, .8, e * .6), 0.0); p.tri([(e * w, h, -d), (e * w, h, d), (e * w, R - .08, 0)], '#f3e3c8', .95, (e, 0, 0), 0.0)
    p.box((w * .5, R - .05, .12), (.2 * s, .5 * s, .2 * s), '#a89a8c'); p.box((0, .3 * s, d + .01), (.26 * s, .6 * s, .03), '#8a5a38')
    for q in (-.5, .5): p.box((q * w * 1.1, .42 * s, d + .01), (.22 * s, .22 * s, .03), '#7fa9c9')
    p.at()


def borde():
    C = {}; r = random.Random(12)
    def key(x, z):
        if z < 0: return 'ne'
        if x < 0: return 'so'
        if x >= M and z >= M: return 'se'
        return f"e{int(min(119.9, z) // 20)}" if x >= M else f"s{int(min(119.9, x) // 20)}"
    at = lambda x, z: C.setdefault(key(x, z), Obra(key(x, z), 3))
    far = lambda x, z: C.setdefault('l' + str(int(min(4, max(0, (x - z + 210) // 84)))), Obra('l' + str(int(min(4, max(0, (x - z + 210) // 84)))), 3))
    # 1. peñascos sueltos y matas en los escalones
    for i in range(900):
        t, o = r.uniform(-1, M + 6), r.uniform(1.0, 8.5); x, z = (t, M + o) if i % 2 else (M + o, t)
        if r.random() < .05: x, z = M + r.uniform(1, 7), M + r.uniform(1, 7)
        d = dd(x, z); y = alto(x, z); f = alto(*((x, z + .8) if i % 2 else (x + .8, z))); p = at(x, z); u = r.random(); top = .4 * d
        if y - f > .75 and fb(x * .3, z * .3 + 9) > .45: R = r.uniform(.7, 1.15); q = min(y + r.uniform(-.1, .35), -.3); prism(p, r, x, z, R, q - 3.0, q, ROCK, r.choice(GRASS))
        elif y - f > .5 or d < 1.3: continue
        elif u < .3 and i < 520: s_ = min(r.uniform(.8, 1.35), (top - y) / 2.6); (pine if r.random() < .55 else copa)(p, r, x, y, z, s_) if s_ > .5 else None
        elif u < .5: mata(p, r, x, y, z, r.uniform(.6, 1.0))
        elif u < .85: p.tuft((x, y, z), 5, .32, '#8fbf4a', .3)
        else: [p.ball((x + r.uniform(-.5, .5), y + .16, z + r.uniform(-.5, .5)), .09, c, 4, 2) for c in (('#fbf3e4', '#ffd36b', '#f08a9a')[i % 3],) * 4]
    for i in range(1300):  # hierba y flores del primer prado, junto a la cerca
        t, o = r.uniform(0, M + 2), r.uniform(.25, 3.2) if i % 5 else r.uniform(3, 9); x, z = (t, M + o) if i % 2 else (M + o, t); y = alto(x, z)
        if abs(alto(x + .3, z) - y) + abs(alto(x, z + .3) - y) > .5: continue
        at(x, z).tuft((x, y - .02, z), 4, r.uniform(.24, .4), r.choice(('#a5d25c', '#6da83f', '#8dc24c')), .24)
        if i % 9 == 0: c = ('#fbf3e4', '#ffd36b', '#f0645a', '#b58ad8')[(i // 9 + int(x / 9)) % 4]; [at(x, z).ball((x + q[0], y + .24, z + q[1]), (.085, .06, .085), c, 4, 2) for q in ((0, .1), (.3, -.1), (-.2, -.3))]
    # 2. ladera y valle; 3. lejanías con malla más abierta
    for st, lo, hi, side, drop in ((1.0, -.2, 10, at, 0), (2.0, 8.2, LEJOS + 2, at, .06), (4.8, LEJOS - 2.5, FIN + 6, far, .35)):
        G = {}; n0, n1 = int(-34 / st), int((M + hi) / st) + 1
        def P(i, j):
            if (i, j) not in G: x, z = i * st + (h2(i, j) - .5) * st * .5, j * st + (h2(j + 50, i) - .5) * st * .5; x, z = (M if abs(i * st - M) < .01 and z < M + .6 else x), (M if abs(j * st - M) < .01 and x < M + .6 else z); G[i, j] = V(x, alto(x, z) - drop, z)
            return G[i, j]
        for j in range(n0, n1):
            for i in range(n0, n1):
                x, z = (i + .5) * st, (j + .5) * st
                if not (lo < dd(x, z) < hi) or (x < M and z < M): continue
                q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]; p = side(x, z)
                for t in ((0, 1, 2), (0, 2, 3)) if (i + j) % 2 else ((0, 1, 3), (1, 2, 3)):
                    A = [q[k] for k in t]; g = np.cross(A[1] - A[0], A[2] - A[0]); g /= np.linalg.norm(g) + 1e-9; g = g if g[1] > 0 else -g; c = sum(A) / 3; k = h2(i * 3 + t[1], j * 5)
                    if max(a[1] for a in A) < AGUA - .5: continue
                    tri(p, A, color(c[0], c[1], c[2], g[1], k), .88 + .2 * k, (0, 1, 0))
    # 4. agua: la orilla sale del corte con el terreno; clara donde hay poco fondo
    st = 2.0
    for j in range(int(-34 / st), int((M + 30) / st)):
        for i in range(int(-34 / st), int((M + 30) / st)):
            x, z = (i + .5) * st, (j + .5) * st
            if not 8 < dd(x, z) < 31 or cauce(x, z) > 3.2: continue
            Q = [(i * st, j * st), ((i + 1) * st, j * st), ((i + 1) * st, (j + 1) * st), (i * st, (j + 1) * st)]; cs = [mix('#8fdcd8', '#3f9fc0', min(1, max(0, -cauce(a, b) / 4.5))) for a, b in Q]; p = at(x, z); b = len(p.v)
            p.add([V(a, AGUA, c) for a, c in Q], [V(0, 1, 0)] * 4, cs, [(0, 2, 1), (0, 3, 2)], 0.0)
    # 5. arboledas, setos y un par de granjas lejanas
    n = 0
    for _ in range(9000):
        if n > 700: break
        x, z = r.uniform(-26, M + 62), r.uniform(-26, M + 62); d = dd(x, z)
        if not 5.8 < d < 62 or cauce(x, z) < 1.4 or fb(x * .16, z * .16 + 40) < (.5 if d < 30 else .47): continue
        y = alto(x, z); s = r.uniform(.95, 1.6)
        if abs(alto(x + .7, z) - y) + abs(alto(x, z + .7) - y) > 1.3: continue
        if min(x, z) > -2: s = min(s, (.4 * d - y) / 2.6)
        if s < .4: continue
        p = (at if d < LEJOS else far)(x, z); (pino if h2(int(x / 6), int(z / 6)) < .5 else copa)(p, r, x, y, z, s, d >= 20); n += 1
    for x, z, a, s, c in ((141.5, 84, .5, 1.35, '#c9583f'), (150, 81, 1.2, 1.2, '#b8694a'), (92, 152, .3, 1.35, '#c9583f'), (86, 155.5, 1.4, 1.15, '#d08a4a'), (150, 150, .8, 1.4, '#c9583f'), (56, 153, .1, 1.3, '#b8694a')):
        y = alto(x, z)
        if cauce(x, z) < 1: print('casa al agua', x, z, cauce(x, z))
        casa((at if dd(x, z) < LEJOS else far)(x, z), x, y, z, a, s, c)
    return list(C.values())


if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True); VA.ALL = {o.name: o for o in borde()}
    with get_context('fork').Pool() as pool: P = pool.map(VA.shade, sorted(VA.ALL), 1)
    K.save(P, 'borde', sys.argv, col8=True)
