"""El expediente de estación del Ayuntamiento (src/assets/places/expediente.glb; scene/Expediente.jsx).

    python tools/blender/expediente.py [--blend carpeta]

`exp` tablón y mesa (`.luz`, farol; `.techo`, lo único que coge nieve) · `exp.hoja0`…`3` las seis hojas de cada estación · `exp.sello0`…`5` sellos · `exp.acta0`…`3` acta con lacre
`exp.bola0`…`3` copia de la bola sobre la mesa (`exp.pie`, `exp.oro` peanas; `exp.cristal`) · `exp.pendon0`…`3` los dos pendones de la fachada · `exp.vitrina` (`.vidrio`)
`bola0`…`3` la bola como adorno (`.pie`, `.oro`, `.cristal`). Todo lo que empieza por `exp` comparte origen (el centro de la mesa, frente hacia +Z):
así el juego lo junta en una sola malla según lo conseguido. AT y HALL deben coincidir con game/expedienteSite.js y TOWN_BUILDINGS (se mueven juntos).
"""
import math
import sys

sys.dont_write_bytecode = True
import bpy
import numpy as np
import fachadas as K
from costa import letter
from lugares import GOLD, IRON, PI, ST2, TAU, V, W, W2, W3
from mesa import L1, L2, L3, Mesa

CREAM, PAPER, RED, INK = '#fbf3e4', '#fff8e8', '#d9544a', '#3f5478'
SEA = ('#f48aa8', '#f2b93c', '#d9703a', '#6fa3d8')  # primavera, verano, otoño, invierno
CLOTH = ('#d9668a', '#e0a02c', '#b9532a', '#4f7fb8')
LEATHER = '#4d7d63'
AT, HALL = (54.98, 14.5, .38), (58, 11)
T, ZC, ZB = .632, .3, -.42  # alto de la mesa, su centro y el plano del tablón


def onto(p, x, y, z):
    """Del mundo (x, z) al origen de la mesa: la vitrina y los pendones viven en la fachada, pero se dibujan con ella."""
    c, s = math.cos(-AT[2]), math.sin(-AT[2]); dx, dz = x - AT[0], z - AT[1]
    R = lambda q: V(q[0] * c + q[2] * s, q[1], -q[0] * s + q[2] * c)
    p.v = [R((q[0] + dx, q[1] + y, q[2] + dz)) for q in p.v]; p.n = [R(q) for q in p.n]; return p


def flat(p, P, c, t=1.0): p.quad(P, c, t, (0, 0, 1))


def emblem(p, k, c, s, col=None):
    """Dibujo de la estación en un plano que mira a +Z: flor, sol, hoja y copo."""
    x, y, z = c; col = col or SEA[k]
    D = lambda a, r, dz=0: (x + math.cos(a) * r * s, y + math.sin(a) * r * s, z + dz)
    def blob(cx, cy, r, color, dz, n=9, kx=1): p.add([V(cx, cy, z + dz)] + [V(cx + math.cos(i / n * TAU) * r * kx, cy + math.sin(i / n * TAU) * r, z + dz) for i in range(n)], [V(0, 0, 1)] * (n + 1), [np.array(K.lin(color))] * (n + 1), [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)], 0.0)
    if k == 0:
        for i in range(5): a = PI / 2 + i * TAU / 5; q = D(a, .55); blob(q[0], q[1], .4 * s, col, .001 + i * .0004)
        blob(x, y, .27 * s, '#ffe27a', .004)
    elif k == 1:
        for i in range(8): a = i * TAU / 8; flat(p, [D(a - .16, .62, .001), D(a, 1.0, .001), D(a + .16, .62, .001)], col)
        blob(x, y, .52 * s, col, .003, 14); blob(x, y, .34 * s, '#ffe9a0', .004, 12)
    elif k == 2:
        for i, (a, r) in enumerate(((PI / 2, 1.0), (PI / 2 + 1.0, .82), (PI / 2 - 1.0, .82), (PI / 2 + 2.0, .55), (PI / 2 - 2.0, .55))): flat(p, [D(a + 2.6, .18, .001 + i * .0004), D(a - .3, r * .6, .001 + i * .0004), D(a, r, .001 + i * .0004), D(a + .3, r * .6, .001 + i * .0004)], col, .95 + .05 * (i % 2))
        p.beam((x, y - .95 * s, z + .003), (x, y + .5 * s, z + .003), .07 * s, .004, '#8a4a28')
    else:
        for i in range(3):
            a = PI / 2 + i * PI / 3; p.beam(D(a, -.95, .002), D(a, .95, .002), .13 * s, .004, col)
            for q in (-1, 1):
                for e in (-1, 1): p.beam(D(a, q * .55, .003), (D(a, q * .85)[0] + math.cos(a + PI / 2) * e * .24 * s, D(a, q * .85)[1] + math.sin(a + PI / 2) * e * .24 * s, z + .003), .1 * s, .004, col)


def seal(p, x, y, z, s, c, a=0.0):
    """Sello de tinta redondo, un poco torcido."""
    n = 18; Q = lambda i, r: (x + math.cos(i / n * TAU) * r * s, y + math.sin(i / n * TAU) * r * s, z)
    for r0, r1 in ((.8, 1.0), (.56, .64)): [flat(p, [Q(i, r0), Q(i + 1, r0), Q(i + 1, r1), Q(i, r1)], c, .92 + .1 * ((i * 5) % 3) / 2) for i in range(n)]
    p.at((0, 0, a), (x, y, z)); p.beam((-.26 * s, .02 * s, .001), (-.05 * s, -.2 * s, .001), .13 * s, .002, c); p.beam((-.07 * s, -.22 * s, .001), (.32 * s, .28 * s, .001), .13 * s, .002, c); p.at()


def folder(p, c, a, col, s=1.0, h=.03):
    p.at((0, a, 0), c); p.box((0, h / 2, 0), (.3 * s, h, .22 * s), PAPER, wob=.003); p.box((0, h + .004, 0), (.32 * s, .01, .235 * s), col); p.box((-.09 * s, h + .005, -.125 * s), (.1 * s, .009, .03 * s), col, tone=1.1); p.box((.0, h + .0105, 0), (.026 * s, .004, .236 * s), CREAM); p.at()


def peana(p, c, s, oro=False):
    """Peana de la bola: de madera, o dorada desde la segunda vez que se cierra esa estación."""
    a, b = (GOLD, '#fff0b8') if oro else (W2, GOLD)
    p.lathe([(.1 * s, 0), (.105 * s, .018 * s), (.085 * s, .045 * s), (.075 * s, .06 * s)], 14, a, c=c); p.lathe([(.108 * s, .012 * s), (.112 * s, .02 * s), (.106 * s, .028 * s)], 14, b, c=c)
    if oro: [p.ball(V(*c) + V(math.cos(i / 8 * TAU) * .1 * s, .038 * s, math.sin(i / 8 * TAU) * .1 * s), .011 * s, '#fff0b8', 5, 3) for i in range(8)]


def cristal(g, c, s):
    r = .115 * s; m = V(c[0], c[1] + .06 * s + r * .8, c[2]); g.ball(m, r, '#dff3fb', 16, 10); g.ball(m + V(-r * .42, r * .46, r * .62), (r * .13, r * .2, r * .1), '#ffffff', 7, 4)


def bola(p, k, c, s=1.0):
    """El paisajito de cada estación: cerezo, faro, calabaza y muñeco de nieve."""
    x, y, z = c; r = .115 * s
    m = V(x, y + .06 * s + r * .8, z); base = m[1] - r * .42; p.ball((x, base, z), (r * .84, r * .24, r * .84), ('#93cc68', '#f0d58a', '#cf9a4a', '#f4f9ff')[k], 12, 3, y0=0)
    if k == 0: p.tube([(x, base, z), (x, base + r * .7, z)], .011 * s, '#8a5f40', 5); [p.ball((x + math.cos(i * 1.57) * r * .27, base + r * (.78 + .12 * (i % 2)), z + math.sin(i * 1.57) * r * .27), r * .3, ('#f7a8c4', '#fbc4d6')[i % 2], 7, 4) for i in range(4)]; p.ball((x, base + r * 1.02, z), r * .29, '#ffd3e0', 7, 4)
    if k == 1: p.lathe([(r * .3, 0), (r * .2, r * .85)], 8, CREAM, c=(x, base + .008, z)); p.lathe([(r * .27, r * .3, RED), (r * .24, r * .55, RED)], 8, RED, c=(x, base + .008, z)); p.ball((x, base + r * .98, z), r * .17, '#ffd35a', 7, 4); p.lathe([(r * .26, r * 1.08), (0, r * 1.3)], 8, RED, c=(x, base, z))
    if k == 2: p.ball((x - r * .12, base + r * .33, z + r * .1), (r * .42, r * .33, r * .42), '#ee8230', 8, 5); p.tube([(x - r * .12, base + r * .6, z + r * .1), (x - r * .05, base + r * .8, z + r * .1)], .01 * s, '#6f8f45', 5); [p.ball((x + math.cos(i * 1.9) * r * .5, base + r * (.5 + .22 * i), z + math.sin(i * 1.9) * r * .35), (r * .12, r * .03, r * .08), ('#d9543a', '#f2b93c', '#cf703a')[i % 3], 5, 2) for i in range(4)]
    if k == 3:
        p.ball((x, base + r * .28, z), r * .34, '#ffffff', 9, 5); p.ball((x, base + r * .76, z), r * .23, '#ffffff', 9, 5); p.lathe([(r * .24, 0), (r * .26, r * .08)], 8, RED, c=(x, base + r * .55, z)); p.lathe([(r * .17, 0), (r * .15, r * .24), (0, r * .24)], 8, '#3d3f4a', c=(x, base + r * .93, z)); p.lathe([(r * .27, 0), (r * .27, r * .03), (0, r * .03)], 10, '#3d3f4a', c=(x, base + r * .92, z))
        [p.ball((x + math.cos(i * 2.4) * r * .6, base + r * (.4 + .16 * i), z + math.sin(i * 2.4) * r * .5), r * .05, '#ffffff', 5, 3) for i in range(7)]

def expediente(p, luz, q):
    """Tablón techado, mesa de Remedios y caja de cartas. Lo que se gana va aparte."""
    r = p.rnd
    # ---- tablón: dos postes, marco, corcho y tejadillo
    zb = ZB; w = 1.12
    for s in (-1, 1): p.box((s * w, 1.02, zb), (.12, 2.04, .12), W2); p.puff((s * w, .05, zb), (.32, .12, .3), ST2, 6, 9, 4); p.beam((s * w, 1.86, zb), (s * (w + .22), 2.07, zb), .06, .06, W3)
    p.box((0, 1.27, zb - .03), (2.2, 1.24, .05), W3); p.box((0, 1.27, zb), (2.08, 1.12, .03), '#cf9f66')
    for y in (.68, 1.86): p.box((0, y, zb + .02), (2.3, .1, .1), W2)
    for i in range(60): a, b = r.uniform(-1, 1), r.uniform(.75, 1.8); flat(p, [(a, b, zb + .0165), (a + .02, b, zb + .0165), (a + .02, b + .014, zb + .0165), (a, b + .014, zb + .0165)], '#b98348')
    c = K.Casa('t', 2.4, .56, 1, W, '#66789c', seed=3); c.p = q; c.r = r
    for s in (-1, 1):  # tejadillo a dos aguas de tejas azules como el Ayuntamiento
        c.slope(lambda u, v, s=s: V(u * 1.22 * s, 2.06 + .3 * v, zb + s * .37 * (1 - v)), lambda v: 2.44, 4, tw=.24, lip=.03, alt='#7f90b0', under=True)
        q.tri([(s * 1.14, 2.05, zb - .34), (s * 1.14, 2.05, zb + .34), (s * 1.14, 2.34, zb)], '#efe3cf', .95, (s, 0, 0), 0.0)
    q.tube([(-1.23, 2.37, zb), (1.23, 2.37, zb)], .045, '#5a6b8d', 7); [q.ball((s * 1.24, 2.38, zb), .06, GOLD, 7, 5) for s in (-1, 1)]
    # rótulo con las cuatro estaciones
    p.box((0, 1.71, zb + .035), (1.5, .2, .03), INK); p.box((0, 1.71, zb + .03), (1.56, .255, .02), GOLD)
    for k in range(4): x = -.54 + .36 * k; p.add([V(x, 1.71, zb + .053)] + [V(x + math.cos(i / 16 * TAU) * .082, 1.71 + math.sin(i / 16 * TAU) * .082, zb + .053) for i in range(16)], [V(0, 0, 1)] * 17, [np.array(K.lin(CREAM))] * 17, [(0, 1 + i, 1 + (i + 1) % 16) for i in range(16)], 0.0); emblem(p, k, (x, 1.71, zb + .056), .066)
    # farol colgado
    p.tube([(w, 1.96, zb), (w + .02, 2.0, zb + .24)], .014, IRON, 5); q = V(w + .02, 1.8, zb + .24); luz.ball(q, (.055, .075, .055), '#ffd98a', 9, 6); p.lathe([(.075, .08), (.03, .13), (0, .15)], 8, IRON, c=q); p.lathe([(.07, -.09), (.07, -.07), (0, -.07)], 8, IRON, c=q); [p.beam(q + V(sx * .058, -.08, sz * .058), q + V(sx * .058, .09, sz * .058), .009, .009, IRON) for sx in (-1, 1) for sz in (-1, 1)]; p.beam(q + V(0, .14, 0), q + V(0, .2, 0), .01, .01, IRON)
    # ---- mesa de despacho
    y, zc = .62, ZC; p.box((0, y - .03, zc), (1.72, .06, .62), W2); p.box((0, y + .003, zc), (1.6, .012, .5), LEATHER); [p.box((0, y + .004, zc + s * .262), (1.66, .014, .016), GOLD) for s in (-1, 1)]
    for s in (-1, 1):
        p.box((s * .62, .3, zc), (.42, .58, .54), W); p.box((s * .62, .03, zc), (.46, .06, .58), W3)
        for j in range(3): p.box((s * .62, .15 + j * .165, zc + .275), (.36, .14, .02), L1, tone=1.04); p.ball((s * .62, .15 + j * .165, zc + .292), .017, GOLD, 6, 4)
    p.box((0, .46, zc - .2), (.86, .26, .03), W2)
    # carpetas de las cuatro estaciones, sello grande, almohadilla y tintero
    for i, (k, a) in enumerate(((3, .1), (2, -.06), (1, .12), (0, -.03))): folder(p, (-.6, T + i * .044, zc - .02), a, SEA[k], 1.05, .034)
    p.at((0, .1, 0), (-.1, T, zc + .06)); p.box((0, .004, 0), (.34, .006, .26), PAPER); [p.box((-.02 + .02 * (j % 2), .008, -.08 + j * .034), (.2, .003, .008), '#c9b896') for j in range(4)]; p.at()
    n = 16; [p.quad([(-.03 + math.cos(i / n * TAU) * q0, T + .0085, zc + .13 + math.sin(i / n * TAU) * q0) for q0, i in ((.034, i), (.046, i), (.046, i + 1), (.034, i + 1))], '#c23b34') for i in range(n)]
    p.lathe([(.062, 0), (.062, .035), (.05, .045), (.03, .06), (.026, .1), (.04, .13), (.036, .16), (0, .175)], 14, W3, c=(.5, T, zc + .1)); p.lathe([(.064, .004), (.066, .014), (.064, .024)], 14, GOLD, c=(.5, T, zc + .1))
    p.box((.3, T + .012, zc + .12), (.17, .024, .11), IRON); p.box((.3, T + .026, zc + .12), (.145, .006, .085), '#b8332e')
    p.lathe([(.045, 0), (.05, .03), (.03, .05), (.028, .062)], 10, INK, c=(-.36, T, zc - .1)); p.tube([(-.36, T + .05, zc - .1), (-.29, T + .16, zc - .16), (-.23, T + .28, zc - .2)], [.004, .006, .003], CREAM, 4); [p.quad([V(-.3 + .015 * j, T + .1 + .035 * j, zc - .152 - .01 * j), V(-.335 + .02 * j, T + .15 + .035 * j, zc - .15 - .01 * j), V(-.27 + .02 * j, T + .16 + .035 * j, zc - .17 - .01 * j)], CREAM, .95, (0, .2, 1)) for j in range(4)]
    # las cuatro bolas de estación, en fila
    p.box((.27, T + .02, zc - .15), (1.12, .04, .23), W3)
    for k in range(4):  # el hueco de cada una, con su estación
        x = -.13 + k * .267; p.lathe([(.1, .0), (.1, .004), (0, .0045)], 16, LEATHER, c=(x, T + .04, zc - .15)); p.lathe([(.108, .001), (.108, .008), (.1, .008)], 16, GOLD, c=(x, T + .04, zc - .15))
        p.at((-PI / 2, 0, 0), (x, T + .046, zc - .15)); emblem(p, k, (0, 0, 0), .062); p.at()
    # caja de cartas devueltas, en el suelo; dos en la hierba
    p.at((0, .12, 0), (.0, 0, .42)); p.box((0, .02, 0), (.5, .04, .34), W2)
    for s in (-1, 1): [p.box((0, .07 + j * .1, s * .17), (.52, .085, .024), (L1, L3)[j % 2]) for j in range(2)]; [p.box((s * .25, .07 + j * .1, 0), (.024, .085, .34), L2) for j in range(2)]
    p.box((0, .15, 0), (.46, .02, .3), '#efe0c0')
    p.at()
    for i in range(9): a = .12; q = -.18 + i * .045; letter(p, (math.cos(a) * q, .2 + .012 * (i % 3), .42 - math.sin(a) * q), a + PI / 2 + .1 * (i % 3), .23, SEA[i % 4], .62 + .1 * (i % 2))
    letter(p, (.22, .02, .86), .5, .2, SEA[0], .03); letter(p, (-.2, .02, .8), -.5, .2, SEA[3], .03)


# ------------------------------------------------------------------ las seis hojas
def fish(p, x, y, z, s, c, c2):
    p.ball((x - .012 * s, y, z), (.06 * s, .027 * s, .012), c, 10, 5); flat(p, [(x + .04 * s, y, z + .006), (x + .078 * s, y + .034 * s, z + .006), (x + .068 * s, y, z + .006), (x + .078 * s, y - .034 * s, z + .006)], c2)
    flat(p, [(x - .03 * s, y + .022 * s, z + .004), (x + .02 * s, y + .022 * s, z + .004), (x - .002 * s, y + .044 * s, z + .004)], c2); p.ball((x - .048 * s, y + .006 * s, z + .011), .006 * s, '#2b2024', 5, 3)


def bowl(p, x, y, z, c, food):
    p.lathe([(.022, -.045), (.06, -.018), (.066, .008), (0, .009)], 12, c, c=(x, y, z)); [p.ball((x + dx, y + .012 + dy, z + .012), r, q, 7, 4) for dx, dy, r, q in food]


def shroom(p, x, y, z, s, c): p.tube([(x, y - .05 * s, z), (x, y + .01 * s, z)], .014 * s, CREAM, 6); p.ball((x, y, z), (.046 * s, .045 * s, .014), c, 10, 5, y0=0); [p.ball((x + dx * s, y + dy * s, z + .012), .007 * s, CREAM, 5, 3) for dx, dy in ((-.02, .014), (.012, .026), (.022, .01))]


def sprout(p, x, y, z, c='#6cae4a'): p.box((x, y - .035, z), (.13, .032, .012), '#6a4630'); [p.beam((x, y - .02, z + .006), (x + sx * .035, y + .045, z + .006), .014, .006, c) for sx in (-1, 0, 1)]


def arrow(p, x, y, z, r, a0, a1, c):
    """Flecha curva: la parcela que cambia de cultivo."""
    n = 7; Q = lambda i, q: (x + math.cos(a0 + (a1 - a0) * i / n) * q, y + math.sin(a0 + (a1 - a0) * i / n) * q, z); [flat(p, [Q(i, r - .007), Q(i + 1, r - .007), Q(i + 1, r + .007), Q(i, r + .007)], c) for i in range(n)]
    d = .35 if a1 > a0 else -.35; flat(p, [Q(n, r - .02), (x + math.cos(a1 + d) * r, y + math.sin(a1 + d) * r, z), Q(n, r + .02)], c)


def leafy(p, x, y, z):
    for i, (dx, dy, r, c) in enumerate(((-.03, 0, .038, '#7cc257'), (.03, 0, .038, '#7cc257'), (0, .022, .04, '#8fd068'), (0, -.016, .036, '#a8e07e'))): p.ball((x + dx, y + dy, z + .003 * i), (r, r * .9, .012), c, 8, 4)


ICON = {
    'strawberry': lambda p, x, y, z: (p.ball((x, y - .005, z), (.043, .05, .02), '#e2454a', 9, 5), [p.ball((x + dx, y + .042, z + .006), (.022, .01, .01), '#5fae45', 5, 3) for dx in (-.02, .02)], [p.ball((x + dx, y + dy, z + .018), .0045, '#ffe08a', 4, 2) for dx, dy in ((-.016, .008), (.014, .01), (0, -.018), (-.02, -.02))]),
    'tomato': lambda p, x, y, z: (p.ball((x, y - .004, z), (.052, .046, .02), '#e0483a', 10, 6), [p.beam((x, y + .038, z + .012), (x + math.cos(a) * .03, y + .038 + math.sin(a) * .016, z + .012), .01, .004, '#5fa348') for a in (.3, 1.6, 2.9, 4.2, 5.3)]),
    'pumpkin': lambda p, x, y, z: ([p.ball((x + dx, y - .006, z + .002 * (2 - abs(i - 2))), (.024, .042, .014), '#ee8230', 7, 5, 1 - .05 * (i % 2)) for i, dx in enumerate((-.04, -.02, 0, .02, .04))], p.beam((x, y + .03, z + .01), (x + .012, y + .062, z + .01), .014, .006, '#6f8f45')),
    'lettuce': leafy,
    'salad': lambda p, x, y, z: bowl(p, x, y, z, '#4d93a3', ((-.034, .006, .022, '#8fd068'), (.0, .014, .024, '#7cc257'), (.034, .006, .022, '#8fd068'), (-.014, .018, .012, '#e0483a'), (.022, .018, .012, '#e0483a'))),
    'pie': lambda p, x, y, z: (p.lathe([(.05, -.035), (.068, 0), (0, .001)], 12, '#c9d3de', c=(x, y, z)), p.ball((x, y, z), (.066, .035, .016), '#d9954a', 12, 5, y0=0), [p.beam((x - .035 + .035 * i, y + .002, z + .016), (x - .025 + .03 * i, y + .028, z + .012), .008, .004, '#8a4a28') for i in range(3)]),
    'stew': lambda p, x, y, z: (bowl(p, x, y, z, '#a8583c', ((-.025, 0, .018, '#ee8230'), (.01, .002, .02, '#c98438'), (.034, 0, .014, '#8fd068'))), [p.tube([(x + dx, y + .032, z), (x + dx + .012, y + .046, z), (x + dx, y + .062, z)], .005, '#b9b0a4', 4) for dx in (-.025, .012)]),
    'mulch': lambda p, x, y, z: (sprout(p, x, y, z), [p.ball((x + dx, y - .016, z + .008), (.018, .011, .008), c, 6, 3) for dx, c in ((-.045, '#8a6a3c'), (-.02, '#5a3d28'), (.022, '#5a3d28'), (.046, '#8a6a3c'))]),
    'swap': lambda p, x, y, z: (sprout(p, x, y - .012, z), arrow(p, x, y + .012, z + .001, .06, 2.7, 1.75, '#d9703a'), arrow(p, x, y + .012, z + .001, .06, .45, 1.4, '#3f8f5a')),
    'trout': lambda p, x, y, z: (fish(p, x, y, z, 1, '#7fa9c9', '#5f8fb5'), [p.ball((x + dx, y + .008, z + .011), .004, '#c9557a', 4, 2) for dx in (-.02, 0, .018)]),
    'shrimp': lambda p, x, y, z: ([p.ball((x + math.cos(a) * .036, y + math.sin(a) * .032, z), (.02 - .0016 * i, .02 - .0016 * i, .011), ('#f0876a', '#f7a88c')[i % 2], 7, 4) for i, a in enumerate((2.5, 1.9, 1.3, .7, .1, -.5))], p.beam((x + .03, y - .024, z), (x + .012, y - .045, z), .02, .006, '#e0694c'), [p.tube([(x - .035, y + .026, z), (x - .07, y + .03 + dy, z)], .003, '#e0694c', 3) for dy in (0, .02)], p.ball((x - .036, y + .028, z + .011), .005, '#2b2024', 5, 3)),
    'fishes': lambda p, x, y, z: [fish(p, x + dx, y + dy, z + .002 * i, .72, *c) for i, (dx, dy, c) in enumerate(((-.022, .034, ('#7fa9c9', '#5f8fb5')), (.018, 0, ('#e0a24e', '#c98438')), (-.022, -.034, ('#8fae6a', '#6f8f45'))))],
    'carp': lambda p, x, y, z: (fish(p, x, y, z, 1.08, '#e0a24e', '#c98438'), [p.tube([(x - .07, y - .006, z + .004), (x - .082, y - .024, z + .004)], .003, '#8a5f40', 3)]),
    'flower': lambda p, x, y, z: [(p.tube([(x + dx, y - .05, z), (x + dx, y + dy, z)], .005, '#5fa348', 4), [p.ball((x + dx + math.cos(a) * .017, y + dy + math.sin(a) * .017, z + .004), (.014, .014, .006), c, 6, 3) for a in (.3, 1.56, 2.8, 4.07, 5.3)], p.ball((x + dx, y + dy, z + .01), .009, '#ffe27a', 6, 3)) for dx, dy, c in ((-.032, .012, '#f7a8c4'), (.03, .03, '#b49ae0'))],
    'mush': lambda p, x, y, z: (shroom(p, x - .018, y + .004, z, 1.15, '#d9544a'), shroom(p, x + .042, y - .018, z + .004, .7, '#c98438')),
    'spark': lambda p, x, y, z: (p.ball((x, y - .05, z), (.07, .026, .012), '#f0d58a', 10, 4, y0=0), [flat(p, [(x + dx, y + dy + r, z + .006), (x + dx + r * .24, y + dy, z + .006), (x + dx, y + dy - r, z + .006), (x + dx - r * .24, y + dy, z + .006)], '#f2b93c') or flat(p, [(x + dx - r, y + dy, z + .007), (x + dx, y + dy + r * .24, z + .007), (x + dx + r, y + dy, z + .007), (x + dx, y + dy - r * .24, z + .007)], '#f7cf5e') for dx, dy, r in ((-.008, .018, .044), (.046, -.006, .022))]),
    'catfish': lambda p, x, y, z: (fish(p, x + .004, y - .018, z, 1.05, '#66789c', INK), [p.tube([(x - .055, y - .024, z + .006), (x - .086, y - .02 - s * .018, z + .006)], .003, INK, 3) for s in (-1, 0, 1)], p.ball((x + .044, y + .045, z), (.024, .024, .006), '#f2b93c', 10, 4), p.ball((x + .034, y + .051, z + .002), (.021, .021, .0065), PAPER, 10, 4)),
    'compost': lambda p, x, y, z: ([p.box((x, y - .034 + .026 * j, z), (.1, .02, .012), (W, L2)[j % 2]) for j in range(3)], [p.box((x + s * .05, y - .006, z + .003), (.013, .085, .014), W2) for s in (-1, 1)], [p.ball((x + dx, y + .038, z + .003), (.022, .014, .008), c, 6, 3) for dx, c in ((-.03, '#8fd068'), (0, '#ee8230'), (.028, '#7cc257'))]),
    'gift': lambda p, x, y, z: (p.box((x, y - .018, z), (.09, .062, .014), '#4f9f8a'), p.box((x, y + .018, z + .001), (.102, .018, .017), '#63b59f'), p.box((x, y - .01, z + .0055), (.016, .078, .012), RED), [p.ball((x + s * .02, y + .038, z + .004), (.02, .012, .007), RED, 7, 4) for s in (-1, 1)]),
}
# calidad, cocina, tierra / pesca, paseo, otra (el orden de ORDEN en game/expediente.js)
SHEETS = (('strawberry', 'salad', 'mulch', 'trout', 'flower', 'spark'), ('tomato', 'salad', 'swap', 'shrimp', 'mush', 'catfish'), ('pumpkin', 'pie', 'swap', 'fishes', 'mush', 'compost'), ('lettuce', 'stew', 'mulch', 'carp', 'mush', 'gift'))
AT_SHEET = [(-.76 + (i % 3) * .43 + .03 * math.sin(i * 7), 1.37 - (i // 3) * .42 + .014 * math.cos(i * 5), .05 * math.sin(i * 3.3 + .5)) for i in range(6)]


def hojas(p, k):
    for i, name in enumerate(SHEETS[k]):
        x, y, a = AT_SHEET[i]; p.at((0, 0, a), (x, y, ZB + .02)); p.box((0, 0, .004), (.3, .355, .008), PAPER); flat(p, [(.09, -.177, .0095), (.15, -.177, .0095), (.15, -.12, .0095)], '#e6d6b4'); ICON[name](p, 0, .065, .016)
        [flat(p, [(-.1, -.03 - j * .032, .0098), (.1 - .05 * (j % 2), -.03 - j * .032, .0098), (.1 - .05 * (j % 2), -.02 - j * .032, .0098), (-.1, -.02 - j * .032, .0098)], '#c9b896') for j in range(3)]; p.ball((0, .155, .014), .016, SEA[k], 7, 4)
    p.at()


def sello(p, i): x, y, _ = AT_SHEET[i]; seal(p, x + .075, y - .085, ZB + .0335, .082, ('#c23b34', '#b8332e')[i % 2], .15 - .1 * i)


def acta(p, k):
    x = .78; zb = ZB; p.box((x, 1.18, zb + .024), (.4, .66, .008), '#fff3d6'); p.box((x, 1.18, zb + .021), (.43, .69, .006), GOLD, tone=.92); emblem(p, k, (x, 1.36, zb + .032), .1)
    [flat(p, [(x - .13, 1.2 - j * .042, zb + .0295), (x + .13 - .06 * (j % 3 == 2), 1.2 - j * .042, zb + .0295), (x + .13 - .06 * (j % 3 == 2), 1.212 - j * .042, zb + .0295), (x - .13, 1.212 - j * .042, zb + .0295)], '#b79f76') for j in range(5)]
    for s in (-1, 1): flat(p, [(x + s * .05 - .028, .95, zb + .031), (x + s * .05 + .028, .95, zb + .031), (x + s * .075 + .028, .8, zb + .031), (x + s * .075, .825, zb + .031), (x + s * .075 - .028, .8, zb + .031)], SEA[k], .95)
    p.ball((x, .95, zb + .034), (.062, .062, .02), RED, 12, 5); p.ball((x, .95, zb + .05), (.04, .04, .008), '#e8736a', 10, 4)


# ------------------------------------------------------------------ pendones y vitrina (fachada del Ayuntamiento)
def pendon(p, k, x):
    """Tela colgada de una vara delante de la columna, con cola de golondrina y fleco dorado."""
    w, h, y0 = .46, 1.2, 2.4; z = 2.86; nx, ny = 4, 8; c = CLOTH[k]
    p.tube([(x - w / 2 - .07, y0 + .02, z), (x + w / 2 + .07, y0 + .02, z)], .018, W3, 6); [p.ball((x + s * (w / 2 + .08), y0 + .02, z), .034, GOLD, 7, 5) for s in (-1, 1)]; [p.beam((x + s * .12, y0 + .02, z), (x + s * .12, y0 + .02, z - .16), .02, .02, IRON) for s in (-1, 1)]
    def Q(i, j): u, v = i / nx - .5, j / ny; tail = .2 * (1 - abs(u) * 2) if j == ny else 0; return V(x + u * w, y0 - v * h + tail, z + .02 + .022 * math.sin(u * 7 + v * 5) * (.3 + v))
    for i in range(nx):
        for j in range(ny): edge = i in (0, nx - 1); p.quad([Q(i, j + 1), Q(i + 1, j + 1), Q(i + 1, j), Q(i, j)], c, (.96, 1.05)[(i + j) % 2] * (.93 if edge else 1), (0, 0, 1))
    for i in range(nx): a, b = Q(i, ny), Q(i + 1, ny); d = V(0, .035, .004); e = V(0, -.03, .004); p.quad([a + e, b + e, b + d, a + d], GOLD, 1.05, (0, 0, 1))
    for s in (0, nx): [p.quad([Q(s, j + 1) + V(-.011, 0, .005), Q(s, j + 1) + V(.011, 0, .005), Q(s, j) + V(.011, 0, .005), Q(s, j) + V(-.011, 0, .005)], GOLD, 1.0, (0, 0, 1)) for j in range(ny)]
    n = 18; cy = y0 - .44; p.add([V(x, cy, z + .052)] + [V(x + math.cos(i / n * TAU) * .165, cy + math.sin(i / n * TAU) * .165, z + .052) for i in range(n)], [V(0, 0, 1)] * (n + 1), [np.array(K.lin(CREAM))] * (n + 1), [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)], 0.0); emblem(p, k, (x, cy, z + .056), .125)


def vitrina(p, g):
    """Las cuatro bolas, detrás de un cristal, bajo el pórtico."""
    w, d = .78, .36; p.box((0, .05, 0), (w + .08, .1, d + .06), W3); p.box((0, .29, 0), (w, .4, d), W2); [p.box((s * w / 4, .29, d / 2 + .004), (w / 2 - .07, .3, .014), W, tone=1.08) for s in (-1, 1)]; p.box((0, .505, 0), (w + .07, .04, d + .05), W3); p.box((0, .53, 0), (w - .04, .012, d - .04), LEATHER)
    for sx in (-1, 1):
        for sz in (-1, 1): p.box((sx * (w / 2 - .02), .9, sz * (d / 2 - .02)), (.04, .76, .04), W2)
    p.box((0, .9, 0), (w - .06, .022, d - .06), W2); p.box((0, 1.3, 0), (w + .07, .05, d + .05), W3); p.box((0, 1.335, 0), (w - .06, .03, d - .04), W2); p.box((0, .9, -d / 2 + .02), (w - .06, .76, .012), '#8fb0a0')
    for s in (-1, 1): p.ball((s * (w / 2 + .01), 1.345, d / 2), .026, GOLD, 6, 4)
    p.box((0, 1.3, d / 2 + .03), (.4, .07, .012), GOLD); [emblem(p, k, (-.13 + k * .0867, 1.3, d / 2 + .038), .026, W3) for k in range(4)]
    for k in range(4): c = ((-1 if k % 2 == 0 else 1) * .18, .911 if k < 2 else .536, .01); peana(p, c, 1.2); bola(p, k, c, 1.2)
    # solo los brillos del cristal: entero, blanquea lo que hay dentro
    [g.quad([(-.3 + q, .56, d / 2 - .004), (-.22 + q, .56, d / 2 - .004), (.02 + q, 1.25, d / 2 - .004), (-.06 + q, 1.25, d / 2 - .004)], '#ffffff', 1, (0, 0, 1)) for q in (0, .34)]


if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True); out = []
    def part(n, seed=7): q = Mesa(n, seed); out.append(q); return q
    e, l, c = Mesa('exp', 7), part('exp.luz'), part('exp.techo'); expediente(e, l, c); c.ao(.3, .4, False); out.insert(0, e.ao(.45, .55, True))
    for k in range(4):
        hojas(part(f'exp.hoja{k}'), k); acta(part(f'exp.acta{k}'), k); c = (-.13 + k * .267, T + .046, ZC - .15)
        bola(part(f'exp.bola{k}'), k, c, 1.08); peana(part(f'exp.pie{k}'), c, 1.08); peana(part(f'exp.oro{k}'), c, 1.08, True); cristal(part(f'exp.cristal{k}'), c, 1.08)
        q = part(f'exp.pendon{k}')
        for s in (-1, 1): pendon(q, k, s * .75)
        onto(q, HALL[0], 0, HALL[1])
        q = Mesa(f'bola{k}', 7); bola(q, k, (0, 0, 0), 2.5); out.append(q)
    for i in range(6): sello(part(f'exp.sello{i}'), i)
    peana(part('bola.pie'), (0, 0, 0), 2.5); peana(part('bola.oro'), (0, 0, 0), 2.5, True); cristal(part('bola.cristal'), (0, 0, 0), 2.5)
    q, g = Mesa('exp.vitrina', 7), Mesa('exp.vidrio', 7); vitrina(q, g); q.ao(.35, .4, True); out += [onto(q, HALL[0] + 1.3, .31, HALL[1] + 2.25), onto(g, HALL[0] + 1.3, .31, HALL[1] + 2.25)]
    K.save(out, 'expediente', sys.argv)
