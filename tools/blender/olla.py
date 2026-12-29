"""Muestra: olla y fragua (src/assets/places/olla.glb).

    python tools/blender/olla.py

`olla` cuerpo, leña y mesita · `olla.caldo` lo que gira (caldo y tropezones) · `olla.cuchara` · `olla.fuego`
`fragua` hogar, yunque y cubo · `fragua.brasa` · `fragua.fuelle` hoja móvil · `fragua.pieza` lo que se golpea · `fragua.martillo` (origen en el puño)
Origen en el centro de la huella, frente hacia +Z. Las piezas que brillan van en blanco: el color lo pone la escena.
"""
import math
import sys

sys.dont_write_bytecode = True
import bpy
import numpy as np
import fachadas as K
import mesa as M
from lugares import GOLD, IRON, PI, ST, ST2, ST3, TAU, V, W, W2, W3
from mesa import L1, L2, L3, L4, Mesa, pose

Y = .9  # altura del caldo
ESM, ESM2, BORDE = '#3f7f8f', '#4d93a3', '#fbf0da'  # esmalte de la olla
AY, AX, AZ = .8, .5, .2  # cara del yunque


def put(p, fn, s, t, yaw=0, seed=3):
    """Un ingrediente de la mesa de fabricar, a otra escala."""
    q = Mesa('x', seed); fn(q); M.fit(q); q.v = [tuple(V(*v) * s) for v in q.v]; p.at((0, yaw, 0), t); p.merge(q); p.at()


def round_(p, c, r, h, c1, c2, n=12, tilt=(0, 0, 0)):
    """Rodaja: canto, cara y corazón."""
    p.at(tilt, c); p.lathe([(r * .94, -h), (r, 0), (r * .93, h)], n, c1); p.lathe([(r * .93, h), (r * .5, h * 1.08)], n, c1, flat=True); p.lathe([(r * .5, h * 1.1), (0, h * 1.12)], n, c2); p.at()


def leaf(p, c, a, l, col):
    d, n = V(math.cos(a), 0, math.sin(a)), V(-math.sin(a), 0, math.cos(a)); c = V(*c); u = V(0, .012, 0)
    p.quad([c, c + d * l * .5 + n * l * .26 + u, c + d * l + u, c + d * l * .5 + u * 2], col, 1.05); p.quad([c, c + d * l * .5 + u * 2, c + d * l + u, c + d * l * .5 - n * l * .26 + u], col, .86)


def olla(p):
    r = p.rnd
    for i in range(16):  # corro de piedras y ceniza
        a = i / 16 * TAU; p.puff((math.cos(a) * .82, .09, math.sin(a) * .82), (.3, .22, .24), (ST, ST2, ST3, '#b9b0a4')[(i * 5) % 4], 4, 8, 4, (0, -a, 0), wob=.02, tone=r.uniform(.93, 1.08))
    p.lathe([(.8, .02), (0, .05)], 16, '#6b5a50')
    for i in range(8): a = i * TAU / 8 + .2; d = V(math.cos(a), 0, math.sin(a)); p.tube([d * .2 + V(0, .3, 0), d * .7 + V(0, .1, 0)], [.05, .062], ('#7c5236', '#8d6040')[i % 2], 7); p.tube([d * .2 + V(0, .3, 0), d * .4 + V(0, .22, 0)], .064, '#3c2a22', 7)
    for i in range(3): a = i * TAU / 3 + PI / 6; d = V(math.cos(a), 0, math.sin(a)); p.tube([d * .46 + V(0, .5, 0), d * .62 + V(0, .28, 0), d * .66 + V(0, .06, 0)], [.05, .042, .05], IRON, 7)
    pr = [(0, .33), (.3, .345), (.48, .41), (.6, .54), (.645, .68), (.64, .82), (.62, .93)]
    p.lathe(pr, 28, ESM); p.lathe([(.62, .93), (.665, .955, BORDE), (.685, .985, BORDE), (.67, 1.015, BORDE), (.625, 1.02, BORDE), (.6, .99, BORDE), (.59, .8, '#e9dcc2')], 28, BORDE)
    p.lathe([(.652, .69), (.66, .705), (.652, .72)], 28, BORDE)
    for i in range(12): a = i / 12 * TAU; d = V(math.cos(a), 0, math.sin(a)); p.ball(d * .648 + V(0, .79, 0), (.034, .034, .034), BORDE, 6, 4)  # lunares del esmalte
    for s in (-1, 1): p.tube([(s * .64, .86, -.13), (s * .76, .89, -.12), (s * .8, .9, 0), (s * .76, .89, .12), (s * .64, .86, .13)], .032, IRON, 7); p.tube([(s * .785, .897, -.075), (s * .8, .9, 0), (s * .785, .897, .075)], .044, '#b5713c', 7)
    # banco de cocina a la izquierda: tabla de cortar, cuencos y especias
    for x in (-1.72, -1.14):
        for z in (-.3, .42): p.box((x, .27, z), (.09, .54, .09), W2)
    for i in range(4): p.plank(-1.82, -1.04, -.42 + i * .24, -.185 + i * .24, .6, .07, (L1, L3, L2, L1)[i], 4)
    p.box((-1.43, .5, .51), (.7, .09, .04), W2)
    p.puff((-1.43, .625, .24), (.56, .045, .36), '#e4bd86', 7, 12, 4); p.puff((-1.43, .65, .24), (.48, .02, .28), '#efcf9d', 7, 12, 4)
    put(p, M.carrot, 1.3, (-1.52, .655, .25), .5)
    for i in range(4): round_(p, (-1.36 + i * .055, .672, .17 + .03 * (i % 2)), .034, .011, '#f5802a', '#ffb066', 9)
    p.box((-1.27, .672, .3), (.17, .008, .045), '#dfe6ec', (0, .5, 0)); p.box((-1.17, .675, .245), (.1, .022, .032), '#8a4f38', (0, .5, 0))
    for x, z, c, f in ((-1.62, -.16, '#d9655a', '#f7efe0'), (-1.3, -.2, '#e0a24e', '#8fbf5a')):
        p.lathe([(.05, .6), (.075, .615), (.125, .7), (.135, .725), (.122, .725), (.1, .69)], 14, c, c=(x, 0, z)); p.ball((x, .69, z), (.105, .035, .105), f, 9, 3, y0=0)
    for i in range(5): a = i * 1.26; p.ball((-1.3 + math.cos(a) * .05, .722, -.2 + math.sin(a) * .05), .026, ('#d9483a', '#e8603f')[i % 2], 6, 4)
    for i, c in enumerate(('#c94f3a', '#e8b23a', '#7a9a4a')): x = -1.13; z = -.05 + i * .13 - .02; p.lathe([(.036, .6), (.04, .61), (.04, .69), (.03, .7)], 9, c, c=(x, 0, z)); p.lathe([(.037, .7), (.037, .725), (0, .73)], 9, '#c79a62', c=(x, 0, z))
    # tocón a la derecha con la pila de platos y pan
    p.tube([(1.38, 0, .12), (1.38, .5, .12)], [.34, .29], '#8a5a38', 12); p.lathe([(.285, .505), (.17, .51)], 12, '#e4bd86', c=(1.38, 0, .12)); p.lathe([(.17, .51), (.13, .512, '#c99a63'), (0, .512, '#e4bd86')], 12, '#d9ad74', c=(1.38, 0, .12))
    for j in range(4): p.lathe([(.07, .51 + j * .028), (.125, .53 + j * .028), (.155, .553 + j * .028), (.142, .555 + j * .028), (.06, .535 + j * .028), (0, .533 + j * .028)], 14, ('#fbf3e4', '#7fa9c9')[j % 2], c=(1.33, 0, .04))
    K.loaf(p, (1.47, .55, .26), .12)
    for i in range(3): c = V(1.12 + i * .13, .08, .72 - i * .02); p.tube([c - V(0, 0, .2), c + V(0, 0, .2)], .068, '#8a5a38', 8, caps=False); p.disc(c + V(0, 0, .202), .066, '#e4bd86', 8)
    c = V(1.18, .195, .71); p.tube([c - V(0, 0, .2), c + V(0, 0, .2)], .066, '#7c5236', 8, caps=False); p.disc(c + V(0, 0, .202), .064, '#d9ad74', 8)


def caldo(p):
    r = p.rnd; n, m = 40, 9; R = .6; a0, a1 = np.array(K.lin('#e8873a')), np.array(K.lin('#ffc164')); X, N, C, F = [], [], [], []
    for j in range(m + 1):
        for i in range(n):
            q = j / m; a = i / n * TAU; s = .5 + .5 * math.sin(3 * a + q * 8.5); k = .28 + .5 * s * (.35 + .65 * q) ; col = a0 * (1 - k) + a1 * k; X.append(V(math.cos(a) * R * q, Y - .035 * (1 - q) ** 2, math.sin(a) * R * q)); N.append(V(0, 1, 0)); C.append(col)
    for j in range(m):
        for i in range(n): a, b = j * n + i, j * n + (i + 1) % n; F += [(a, b, b + n), (a, b + n, a + n)]
    p.add(X, N, C, F, 0.0)
    for i in range(34): a, q = r.uniform(0, TAU), .57 * math.sqrt(r.random()); s = r.uniform(.009, .022); p.ball((math.cos(a) * q, Y + .001, math.sin(a) * q), (s, .004, s), '#ffe39a', 8, 2, y0=0)  # lunares de grasa
    P = lambda a, q, y=.004: (math.cos(a) * q, Y + y, math.sin(a) * q); T = lambda k: (r.uniform(-k, k), r.uniform(0, 6), r.uniform(-k, k))
    for a, q in ((.3, .42), (1.35, .3), (2.5, .46), (3.7, .33), (4.5, .47), (5.5, .26)): round_(p, P(a, q, .014), .066, .018, '#f5802a', '#ffb45e', 12, T(.22))  # zanahoria
    for a, q in ((.85, .45), (2.0, .43), (3.15, .47), (5.05, .42), (4.1, .16)): p.puff(P(a, q, .02), (.115, .1, .1), '#ffe3a2', 5, 8, 4, T(.4), wob=.006)  # patata
    for a, q in ((1.7, .5), (3.42, .18), (5.85, .48)):  # tomate
        c = P(a, q, .012); p.ball(c, (.07, .05, .07), '#dc4030', 10, 4, y0=-.2); p.ball((c[0], c[1] + .046, c[2]), (.03, .008, .03), '#f2705a', 7, 2, y0=0)
    for a, q in ((2.85, .3), (.55, .2), (4.85, .27)):  # setas en láminas
        c = V(*P(a, q, .012)); y = r.uniform(0, 6); p.at((0, y, 0), c); p.puff((0, .006, -.028), (.13, .028, .062), '#c99468', 2.4, 10, 3); p.puff((0, .012, -.024), (.1, .026, .04), '#f7e8d0', 2.4, 10, 3); p.puff((0, .008, .03), (.042, .026, .08), '#f7e8d0', 4, 8, 3); p.at()
    for a, q in ((1.05, .53), (3.95, .5), (5.3, .53)):  # mazorca en rodajas
        c = P(a, q, .02); p.lathe([(.05, -.022), (.056, 0), (.05, .024), (.03, .026, '#fff0bd'), (0, .024, '#fff0bd')], 10, '#ffd24a', c=c); [p.ball((c[0] + math.cos(k * TAU / 10) * .053, c[1] + .004, c[2] + math.sin(k * TAU / 10) * .053), (.017, .02, .017), '#ffdc62', 5, 3) for k in range(10)]
    for i in range(9): a, q = i * 2.4 + .4, .16 + .36 * ((i * 7) % 9) / 9; leaf(p, P(a, q, .014), r.uniform(0, 6), .085, ('#5fae45', '#83c95a', '#4a9440')[i % 3])


def cuchara(p):
    c = V(.3, Y - .015, .0); p.at((0, 0, 0)); h = V(.5, .66, .22)  # pala dentro, mango hacia fuera
    p.ball(c, (.1, .05, .075), '#c98f55', 12, 5); p.ball(c + V(-.004, .034, 0), (.074, .022, .054), '#f0b868', 10, 3, y0=0)
    p.tube([c + V(.05, .02, .02), c + h * .35, c + h, c + h * 1.12], [.026, .024, .03, .034], '#d3a066', 9); p.ball(c + h * 1.13, .037, '#b9834c', 8, 5)
    p.tube([c + h * 1.0, c + h * 1.05], .036, '#d9655a', 9, caps=False)


def llama(f, x, z, h, w, y=.1, k=0):
    """Lengua de fuego: amarilla abajo, naranja en medio y roja en la punta torcida; dentro, una más clara."""
    for s, cols, o in ((1, ('#ffc247', '#ffa02e', '#ff7a1f', '#ef4a1c', '#e03a1a'), 0), (.55, ('#fff3b8', '#ffeb9a', '#ffd561', '#ffb53a', '#ff9a2a'), w * .62)):
        H, R = h * (1 if s == 1 else .62), w * s; n = 8; prof = ((.62, 0), (1, .2), (.72, .46), (.34, .74), (0, 1)); A = lambda j, i: V(x + math.sin(k + j * 1.3) * w * .32 * j / 2 + math.cos(i / n * TAU) * R * prof[j][0], y + H * prof[j][1], z + o + math.sin(i / n * TAU) * R * prof[j][0] * .8)
        X = [A(j, i) for j in range(5) for i in range(n)]; C = [np.array(K.lin(cols[j])) for j in range(5) for i in range(n)]; f.add(X, [V(0, 1, 0)] * len(X), C, [q for j in range(4) for i in range(n) for q in ((j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n), (j * n + i, (j + 1) * n + (i + 1) % n, (j + 1) * n + i))], 0.0)


def fuego(f):
    for i in range(17): a = i / 17 * TAU + .12; q = .52 + .11 * (i % 2); llama(f, math.cos(a) * q, math.sin(a) * q, .4 + .22 * ((i * 3) % 4) / 3, .075 + .02 * (i % 3), .1, i * 1.7)
    for i in range(18): a = i * 2.4; q = .2 + .5 * i / 18; f.puff((math.cos(a) * q, .1, math.sin(a) * q), (.09, .06, .08), ('#ff7a2a', '#ffb347', '#e8502a')[i % 3], 3, 8, 3)


def fragua(p):
    r = p.rnd
    for i in range(6):  # losas del suelo
        for j in range(4): p.puff((-1.36 + i * .545 + .1 * (j % 2), .02, -.72 + j * .47), (.52, .07, .44), (ST, ST2, '#b9b0a4', ST3)[(i * 3 + j * 5) % 4], 8, 8, 3, wob=.012, tone=r.uniform(.9, 1.0))
    # hogar de sillares con cubeta de brasas
    x0, x1, z0, z1 = -1.05, -.05, -.85, .05
    for j in range(3):
        y = .05 + j * .17
        for i in range(4): p.puff((x0 + .13 + i * .247, y + .085, z1 - .08), (.243, .165, .17), (ST, ST2, ST3, '#cfc5b6')[(i * 3 + j) % 4], 7, 8, 4, wob=.008, tone=r.uniform(.93, 1.07))
        for i in range(3):
            for x in (x0 + .08, x1 - .08): p.puff((x, y + .085, z0 + .14 + i * .27), (.17, .165, .262), (ST2, ST3, ST)[(i + j) % 3], 7, 8, 4, wob=.008, tone=r.uniform(.93, 1.07))
    for i in range(4):
        p.puff((x0 + .12 + i * .253, .6, z1 - .07), (.25, .09, .2), ('#a49b92', '#b5aca0')[i % 2], 7, 8, 4)
    for i in range(3):
        for x in (x0 + .07, x1 - .07): p.puff((x, .6, z0 + .13 + i * .25), (.2, .09, .248), ('#b5aca0', '#a49b92')[i % 2], 7, 8, 4)
    for i in range(4): p.puff((x0 + .12 + i * .253, .6, z0 + .04), (.25, .12, .18), ('#a49b92', '#b5aca0')[i % 2], 7, 8, 4)
    p.box((-.55, .3, -.4), (.86, .48, .82), '#4a3f3c'); p.box((-.55, .43, .035), (.34, .02, .02), '#4a3f3c')
    # respaldo y campana de ladrillo
    for j in range(5):
        for i in range(5): x = x0 + .1 + i * .2 + (.05 if j % 2 else -.03); p.puff((min(max(x, x0 + .09), x1 - .09), .72 + j * .115, z0 - .02), (.205, .11, .17), ('#b86a50', '#c97c5e', '#a85c46')[(i * 2 + j) % 3], 8, 8, 4, tone=r.uniform(.93, 1.08))
    H = [[(-.55 + sx * w, y, z0 + .02 + (sz * d if sz > 0 else -.1)) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for w, d, y in ((.52, .3, 1.28), (.5, .29, 1.36), (.2, .1, 1.74), (.19, .1, 2.0))]
    for k in range(3):
        for i, nn in enumerate(((0, 0, -1), (1, .3, 0), (0, .4, 1), (-1, .3, 0))): j = (i + 1) % 4; p.quad([H[k][i], H[k][j], H[k + 1][j], H[k + 1][i]], ('#8a5a44', '#7f8a96', '#7f8a96')[k], (1.1, 1, .92)[k], nn)
    p.quad(H[3], '#2a2320'); p.quad(H[0], '#2f2623', 1, (0, -1, 0)); [p.ball((-.55 + .1 * (i - 2) * 1.9, 1.32, z0 + .33), .018, GOLD, 5, 3) for i in range(5)]
    # herramientas colgadas a la derecha del hogar
    for x in (.18, 1.3): p.box((x, .62, -.8), (.09, 1.24, .09), W2)
    for y in (1.02, .62): p.box((.74, y, -.8), (1.2, .1, .06), W)
    p.box((.74, 1.25, -.8), (1.34, .06, .16), '#c95c45')
    for i in range(4): p.ball((.34 + i * .27, 1.03, -.755), (.018, .018, .03), GOLD, 6, 3)
    for s in (-1, 1): p.tube([(.34 + s * .012, 1.0, -.74), (.34 + s * .05, .72, -.74)], .013, '#5f6c80', 5); p.tube([(.34 + s * .012, 1.0, -.74), (.34 - s * .035, 1.12, -.74), (.34, 1.16, -.74)], .014, '#5f6c80', 5)
    p.tube([(.61, 1.0, -.74), (.61, .62, -.74)], .018, '#d3a670', 6); p.box((.61, .99, -.735), (.16, .075, .07), '#7f8a96')
    p.tube([(.88 + math.sin(t) * .085, .92 + math.cos(t) * .1, -.735) for t in np.linspace(.6, TAU - .6, 12)], .021, '#97a4b8', 6)
    p.tube([(1.15, 1.0, -.74), (1.15, .66, -.74)], .016, '#d3a670', 6); p.quad([(1.09, .68, -.73), (1.21, .68, -.73), (1.2, .54, -.73), (1.1, .54, -.73)], '#cfd6dc', 1, (0, 0, 1))
    # tocón y yunque
    p.tube([(AX, 0, AZ), (AX, .42, AZ)], [.36, .31], '#8a5a38', 14); p.lathe([(.308, .425), (.18, .43), (.12, .43, '#c99a63'), (0, .43, '#e4bd86')], 14, '#d9ad74', c=(AX, 0, AZ)); p.lathe([(.337, .29), (.345, .3), (.335, .35)], 14, IRON, c=(AX, 0, AZ))
    A, A2 = '#5f6c80', '#8a97aa'
    p.puff((AX, .47, AZ), (.46, .1, .3), A, 6, 12, 4); p.puff((AX, .57, AZ), (.24, .18, .19), A, 5, 12, 4); p.puff((AX + .02, .7, AZ), (.6, .17, .27), A, 9, 16, 5)
    p.quad([(AX - .27, AY - .013, AZ - .125), (AX + .31, AY - .013, AZ - .125), (AX + .31, AY - .013, AZ + .125), (AX - .27, AY - .013, AZ + .125)], A2, 1.12)
    p.tube([(AX - .24, .71, AZ), (AX - .38, .728, AZ), (AX - .52, .75, AZ), (AX - .6, .768, AZ)], [.105, .085, .05, .014], A2, 10)
    p.quad([(AX + .22, AY - .011, AZ - .03), (AX + .27, AY - .011, AZ - .03), (AX + .27, AY - .011, AZ + .02), (AX + .22, AY - .011, AZ + .02)], '#39424f')
    # cubo con agua
    c = V(1.28, .03, .22)
    for i in range(14): a = i / 14 * TAU; d = V(math.cos(a), 0, math.sin(a)); p.box(c + d * .243 + V(0, .23, 0), (.035, .46, .105), (L2, L4, '#a87444')[i % 3], (0, -a, .1), 1, 0.003)
    for y, R in ((.1, .243), (.36, .272)): p.lathe([(R, y), (R + .012, y + .02), (R, y + .045)], 20, IRON, c=c)
    p.lathe([(.245, .385), (0, .385)], 20, '#4fa6c4', c=c); p.lathe([(.15, .388), (.135, .39, '#c9eef6')], 18, '#c9eef6', c=c); p.lathe([(.205, .387), (.196, .389, '#a5dcec')], 18, '#a5dcec', c=c)
    p.tube([c + V(math.cos(t) * .27, .44 + math.sin(t) * .16, -.12 * math.sin(t)) for t in np.linspace(0, PI, 10)], .014, IRON, 5)
    # soporte del fuelle
    for z in (-.55, -.05): p.box((-1.6, .3, z), (.1, .6, .1), W2)
    p.box((-1.6, .57, -.3), (.12, .08, .62), W2); p.tube([(-1.32, .66, -.3), (-1.12, .66, -.3), (-.93, .66, -.33)], [.06, .045, .034], IRON, 8)
    fu(p, -1)
    # lingotes y carbón
    put(p, M.ingot, 1.7, (.98, .05, .72), .4); p.lathe([(.17, .05), (.2, .07), (.215, .24), (.2, .24), (.18, .12), (0, .12)], 12, '#a87439', c=(-.3, 0, .55))
    for i in range(12): a = i * 2.4; q = .15 * math.sqrt(i / 12); p.puff((-.3 + math.cos(a) * q, .235 + .03 * (i < 5), .55 + math.sin(a) * q), (.09, .07, .08), ('#4a4148', '#3a333a', '#5a5058')[i % 3], 4, 8, 3, (0, a, 0), wob=.01)


def fu(p, s):
    """Hoja del fuelle: corazón de madera con clavos; s = -1 abajo (fija), 1 arriba (móvil)."""
    y = .66 + s * .02; B = [(-1.27, -.3), (-1.36, -.13), (-1.52, -.02), (-1.72, -.02), (-1.86, -.14), (-1.9, -.3)]; B = B + [(x, -.6 - z) for x, z in B[-2:0:-1]]
    M.slab(p, B[::-1], y - .02, .045, '#b5713c' if s > 0 else '#8d5530', '#8d5530')
    if s > 0:
        for x, z in B: p.ball((-1.6 + (x + 1.6) * .86, y + .027, -.3 + (z + .3) * .86), .015, GOLD, 5, 2, y0=0)
        p.box((-1.95, y + .02, -.3), (.26, .045, .07), L2); p.ball((-2.08, y + .02, -.3), .05, '#d9655a', 8, 5)


def cuero(p):
    """Acordeón de cuero: se estira en vertical (origen abajo)."""
    B = [(-1.3, -.3), (-1.38, -.15), (-1.53, -.05), (-1.71, -.05), (-1.84, -.16), (-1.87, -.3)]; B = B + [(x, -.6 - z) for x, z in B[-2:0:-1]]; n = len(B); m = V(-1.58, 0, -.3)
    for j in range(6):
        k0, k1 = (1.05, .9) if j % 2 == 0 else (.9, 1.05)
        for i in range(n):
            (a, b), (c, d) = B[i], B[(i + 1) % n]; f = lambda x, z, k, y: V(m[0] + (x - m[0]) * k, y / 6, m[2] + (z - m[2]) * k); t = lambda x, h: h * (.25 + .75 * min(1, max(0, (-1.27 - x) / .5)))
            P = [f(a, b, k0, t(a, j)), f(c, d, k0, t(c, j)), f(c, d, k1, t(c, j + 1)), f(a, b, k1, t(a, j + 1))]; p.quad(P, '#a8583f', .8 if j % 2 else 1.1, (a + c - 2 * m[0], .1, b + d - 2 * m[2]))


def brasa(f):
    r = f.rnd
    for i in range(46): a = i * 2.4; q = .92 * math.sqrt(i / 46); f.puff((-.55 + math.cos(a) * q * .36, .585 + .055 * (1 - q) + r.uniform(0, .02), -.4 + math.sin(a) * q * .32), (.11, .09, .1), ('#ff8a3a', '#ffb84a', '#e8502a', '#7a2f28', '#ffd87a')[i % 5], 3.4, 8, 3, (0, a, 0), wob=.012)


def pieza(p):
    """Barra que va tomando forma de gancho; al blanco, el brillo lo pone la escena. Origen en su centro."""
    P = [(-.2, .02, .012), (-.1, .022, .004), (.0, .022, 0), (.1, .021, -.004), (.18, .02, -.03), (.215, .02, -.075), (.19, .02, -.105)]; p.tube(P, [.03, .036, .038, .034, .027, .021, .012], '#ffffff', 8)


def tenaza(p):
    for s in (-1, 1): p.tube([(-.13, .03, .008 + s * .043), (-.21, .034, .01 + s * .05), (-.3, .04, .02 - s * .004), (-.44, .07, .06 - s * .035), (-.72, .13, .16 - s * .05)], [.014, .017, .02, .016, .017], '#4c5767', 7)
    p.ball((-.3, .046, .02), (.028, .024, .028), GOLD, 7, 4)
    for s in (-1, 1): p.tube([(-.58, .1, .11 - s * .044), (-.74, .134, .167 - s * .05)], .024, '#c0563f', 7)


def martillo(p):
    p.tube([(-.02, 0, 0), (.3, .012, 0), (.66, 0, 0)], [.03, .024, .026], '#d3a066', 9); p.tube([(-.02, 0, 0), (.13, .006, 0)], .034, '#7fa9c9', 9)
    p.puff((.63, -.01, 0), (.115, .17, .115), '#7f8a96', 7, 12, 5); p.lathe([(.05, -.17), (.072, -.16), (.072, -.09), (.055, -.075)], 14, '#a8b4c4', c=(.63, 0, 0)); p.lathe([(.05, -.17), (0, -.171)], 14, '#c5cfdb', c=(.63, 0, 0)); p.puff((.63, .1, 0), (.09, .07, .06), '#98a3ae', 5, 8, 4)


if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True); out = []
    for name, fn, ao in (('olla', olla, .5), ('olla.caldo', caldo, .1), ('olla.cuchara', cuchara, 0), ('olla.fuego', fuego, 0), ('fragua', fragua, .5), ('fragua.fuelle', lambda p: fu(p, 1), .15), ('fragua.cuero', cuero, 0), ('fragua.brasa', brasa, 0),
                         ('fragua.pieza', pieza, 0), ('fragua.tenaza', tenaza, 0), ('fragua.martillo', martillo, 0)):
        q = Mesa(name, 7); fn(q); out.append(q.ao(ao, .6, ao > .3) if ao else q)
    K.save(out, 'olla', sys.argv)
