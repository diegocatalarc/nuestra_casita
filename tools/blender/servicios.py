"""Los tres servicios del pueblo (src/assets/places/servicios.glb): huerto y mesa de la escuela, muela del molino y taller de la torre.

    python tools/blender/servicios.py

`esc` mesa de las cosechas · `esc.huerto` bancales (`esc.surco` un trozo de surco) · `mol` muela (`.tejado`, `.viga` eje y viga que se empuja, `.aspas`, `.cinta`
manga de viento, `.comedero`, `.pienso`) · `tor` banco de Íñigo (`.luz` farol) · `tor.marco` caballete (`.rueda`, `.pesa`, `.eslabon`, `.tirador`, `.gatillo`).
Origen en el centro de la huella y frente hacia +Z; lo que se mueve, en su propio eje. Las medidas las repite src/scene/Services.jsx.
"""
import math
import sys

sys.dont_write_bytecode = True
import bpy
import numpy as np
import fachadas as K
import mesa as M
from lugares import GOLD, IRON, PI, ST, ST2, ST3, TAU, V, W, W2, W3
from mesa import L1, L2, L3, L4, Mesa
from olla import put

CREAM, PAPER, RED = '#fbf3e4', '#fff8e8', '#d9544a'
SEA = ('#f48aa8', '#f2b93c', '#d9703a', '#6fa3d8')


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


def star5(p, c, s, col=GOLD, tilt=0.0):
    p.at((tilt, 0, 0), c); X = [(math.sin(i / 10 * TAU) * s * (1 if i % 2 == 0 else .45), math.cos(i / 10 * TAU) * s * (1 if i % 2 == 0 else .45), 0) for i in range(10)]
    for i in range(10): p.quad([(0, 0, s * .3), X[i], X[(i + 1) % 10]], col, 1.1 if i % 2 else .92, (0, 0, 1)); p.quad([(0, 0, -s * .1), X[i], X[(i + 1) % 10]], col, .7, (0, 0, -1))
    p.at()


def escuela(p):
    r = p.rnd
    # mesa de patas cruzadas con mantel de cuadros
    y = .56; hw, hd = .98, .36
    for s in (-1, 1): p.beam((s * .72, 0, -.3), (s * .72, y, .26), .07, .07, W3); p.beam((s * .72, 0, .3), (s * .72, y, -.26), .07, .07, W3)
    p.beam((-.72, .24, 0), (.72, .24, 0), .05, .06, W3); [p.plank(-hw, hw, -hd + i * .24, -hd + .235 + i * .24, y + .02, .05, (L1, L3, L2)[i], 5) for i in range(3)]
    n, m = 14, 6
    for i in range(n):
        for j in range(m):
            x0, x1 = -.7 + i * .1, -.6 + i * .1; f = lambda q: (y + .028, -.375 + q * .15) if q <= 5 else (y + .028 - (q - 5) * .17, .377 + .008 * math.sin((x0 + x1) * 9))
            (a, b), (c, d) = f(j), f(j + 1); col = ('#fbf3e4', '#8fc0d8', '#8fc0d8', '#5f9cc0')[(i % 2) + (j % 2) * 1 + (1 if (i % 2) and (j % 2) else 0)]; p.quad([(x0, a, b), (x1, a, b), (x1, c, d), (x0, c, d)], col, 1, (0, 1, 0) if j < 5 else (0, .1, 1))
    T = y + .03
    # tres cajas con las cosechas y su estrella
    for i, x in enumerate((-.6, 0, .6)):
        p.at((0, .0, 0), (x, T, -.02)); p.box((0, .015, 0), (.44, .02, .34), W2)
        for s in (-1, 1): p.box((0, .06, s * .17), (.46, .1, .022), L3); p.box((s * .222, .06, 0), (.022, .1, .34), L1)
        p.box((0, .07, 0), (.42, .02, .32), '#d9b66a'); p.box((0, .06, .188), (.15, .085, .016), CREAM); p.at(); star5(p, (x, T + .06, .182), .042)
    for x in (-.6, 0, .6): [p.beam((x + r.uniform(-.17, .17), T + .084, r.uniform(-.14, .1)), (x + r.uniform(-.17, .17), T + .088, r.uniform(-.14, .1)), .012, .006, ('#e8c978', '#c99f4c')[j % 2]) for j in range(16)]  # paja, a la espera de la cosecha
    # libreta y bote de lápices
    p.box((-.86, T + .012, .2), (.17, .02, .13), '#e86a6a', (0, .4, 0)); p.box((-.86, T + .024, .2), (.15, .008, .115), PAPER, (0, .4, 0))
    p.lathe([(.04, 0), (.045, .08), (.038, .08), (.036, .02), (0, .02)], 9, '#6aa0c8', c=(.88, T, .2)); [p.tube([(.88 + dx * .3, T + .03, .2), (.88 + dx, T + .16, .2 + dz)], .009, c, 5) for dx, dz, c in ((-.03, .0, '#f2b93c'), (.01, .02, '#d9544a'), (.035, -.02, '#5fae45'))]
    # arco de madera con el cartel y banderines pintados por los peques
    for s in (-1, 1): p.box((s * 1.04, 1.06, -.36), (.07, 2.12, .07), W2)
    p.box((0, 1.98, -.36), (1.62, .3, .05), W); p.box((0, 1.98, -.332), (1.54, .24, .012), '#35564a')
    for k in range(3): emblem(p, (1, 0, 2)[k], (-.52 + k * .52, 1.98, -.322), .085, ('#ffe27a', '#ff9ab4', '#ff9f5a')[k])
    [(p.beam((-.26 + k * .52 - .045, 1.98, -.32), (-.26 + k * .52 + .045, 1.98, -.32), .016, .004, CREAM), p.beam((-.26 + k * .52, 1.935, -.32), (-.26 + k * .52, 2.025, -.32), .016, .004, CREAM)) for k in range(2)]
    P = [V(-1.04 + 2.08 * i / 9, 1.84 - .14 * math.sin(i / 9 * PI), -.32) for i in range(10)]; p.tube(P, .008, CREAM, 4)
    for i in range(9): q = (P[i] + P[i + 1]) / 2; p.quad([P[i] * .82 + q * .18, P[i + 1] * .82 + q * .18, q + V(0, -.15, .015)], ('#f48aa8', '#ffd35a', '#7fc0ea', '#8fce6a')[i % 4], 1, (0, 0, 1)); p.quad([P[i] * .82 + q * .18, P[i + 1] * .82 + q * .18, q + V(0, -.15, .012)], ('#f48aa8', '#ffd35a', '#7fc0ea', '#8fce6a')[i % 4], .8, (0, 0, -1))
    # saco de compost, lo que se lleva la casita, y cubo con pala
    p.at((0, .3, 0), (-1.24, 0, .2)); p.lathe([(.17, 0), (.21, .08), (.2, .26), (.15, .35), (.19, .43), (.17, .44)], 12, '#d9c08a'); p.lathe([(.18, .42), (.1, .47), (0, .49)], 12, '#5a4030'); [p.ball((math.cos(i * 2.4) * .1, .46, math.sin(i * 2.4) * .1), .03, ('#6a4a34', '#7fae4a')[i % 2], 5, 3) for i in range(8)]
    p.quad([(0, .1, .206), (.06, .18, .206), (0, .28, .2), (-.06, .18, .206)], '#5fae45', 1, (0, 0, 1)); p.at()


def huerto(p):
    """Tres bancales de los peques, con letreros en blanco (el nombre lo pinta la escena) y valla de lápices."""
    r = p.rnd
    for i in range(3):
        x = -1.25 + i * 1.25; p.box((x, .09, 0), (.9, .16, 1.5), '#6a4630', wob=.008)
        for s in (-1, 1): p.box((x + s * .49, .13, 0), (.07, .26, 1.66), (L2, L4)[i % 2]); p.box((x, .13, s * .8), (1.05, .26, .07), L1)
        for _ in range(15): a = r.uniform(.02, .038); p.ball((x + r.uniform(-.4, .4), .168, r.uniform(-.68, .68)), (a, a * .7, a), ('#5c3b27', '#7a5238')[_ % 2], 5, 3, y0=0)
        c = V(x, 0, .98); p.box(c + V(0, .2, 0), (.05, .4, .05), W2); p.box(c + V(0, .44, .01), (.6, .26, .035), W3, (0, 0, .04 * (i - 1))); p.box(c + V(0, .44, .022), (.56, .22, .02), CREAM, (0, 0, .04 * (i - 1)))
    for i in range(17):  # valla del fondo, como lápices de colores
        x = -1.92 + i * .24; h = .52 + .05 * math.sin(i * 2.2); c = ('#e86a6a', '#ffd35a', '#7fc0ea', '#8fce6a', '#c9a6f0', '#ff9f5a')[i % 6]; p.lathe([(.055, 0), (.055, h)], 6, c, flat=True, c=(x, 0, -1.02)); p.lathe([(.055, h), (.02, h + .11)], 6, '#f0d2a0', c=(x, 0, -1.02)); p.lathe([(.021, h + .108), (0, h + .15)], 6, c, c=(x, 0, -1.02))
    p.box((0, .3, -1.02), (3.9, .05, .03), CREAM)


def surco(p):
    """Trozo de surco de 7 cm a lo largo de X: dos lomos y el fondo oscuro. Repetido hace el surco entero."""
    for s in (-1, 1): p.ball((0, 0, s * .075), (.05, .05, .05), ('#8a5c3e', '#80553a')[s > 0], 8, 4, y0=0)
    p.quad([(-.04, .006, -.05), (.04, .006, -.05), (.04, .006, .05), (-.04, .006, .05)], '#4a2e1e')


# ------------------------------------------------------------------ molino
PX, PZ0, PZ1 = .96, -.74, .7  # postes


def muela(p):
    r = p.rnd
    for i in range(5):
        for j in range(4): p.puff((-.88 + i * .44 + .04 * (j % 2), .02, -.66 + j * .44), (.43, .08, .42), (ST, ST2, '#b9b0a4', ST3)[(i * 3 + j * 5) % 4], 8, 7, 3, wob=.012, tone=r.uniform(.92, 1.03))
    for x in (-PX, PX): p.box((x, .99, PZ0), (.11, 1.98, .11), W2); p.box((x, .83, PZ1), (.11, 1.66, .11), W2)
    p.box((0, .5, PZ0), (1.9, .07, .07), W3); p.box((0, .2, PZ0), (1.9, .07, .07), W3)  # barandilla: abierto por los cuatro lados
    # solera de piedra y tarima redonda con muescas
    p.lathe([(.58, .02), (.58, .4), (.55, .44), (0, .44)], 26, ST2)
    for k in range(14): a = k / 14 * TAU; p.puff((math.cos(a) * .57, .21, math.sin(a) * .57), (.1, .34, .245), (ST, ST2, ST3, '#cfc5b6')[(k * 3) % 4], 6, 8, 4, (0, -a, 0), wob=.01)
    # canaleta, tina del pienso y sacos con la huella cosida
    p.quad([(.5, .47, .12), (.5, .47, .34), (.72, .36, .46), (.72, .36, .24)], L3, 1, (.2, 1, 0)); p.quad([(.5, .48, .16), (.5, .48, .3), (.72, .37, .42), (.72, .37, .28)], '#dcb45c', 1, (.2, 1, 0))
    c = V(.72, .03, .36)
    for i in range(14): a = i / 14 * TAU; d = V(math.cos(a), 0, math.sin(a)); p.box(c + d * .2 + V(0, .14, 0), (.03, .28, .09), (L2, L4, '#a87444')[i % 3], (0, -a, .08), 1, .003)
    p.lathe([(.21, .07), (.222, .085), (.214, .11)], 18, IRON, c=c); p.lathe([(.195, .23), (.13, .3), (0, .34)], 14, '#dcb45c', c=c)
    def sack(x, z, a, s, col):
        p.at((0, a, 0), (x, 0, z)); p.lathe([(.16 * s, 0), (.215 * s, .07 * s), (.215 * s, .27 * s), (.15 * s, .38 * s), (.07 * s, .42 * s), (.12 * s, .52 * s), (.1 * s, .52 * s), (0, .47 * s)], 13, col); p.lathe([(.08 * s, .405 * s), (.09 * s, .42 * s), (.08 * s, .435 * s)], 10, RED)
        for dx, dy, q in ((0, .15, .05), (-.062, .215, .024), (-.022, .245, .025), (.022, .245, .025), (.062, .215, .024)): p.ball((dx * s, dy * s, .213 * s - abs(dx) * .12), (q * s, q * .85 * s, .012), '#b5713c', 8, 4)
        p.at()
    sack(-.72, .46, .35, .92, '#e8d3a4'); sack(.76, -.42, -.3, .9, '#dfc692'); sack(-.74, -.46, .8, .84, '#dfc692')
    p.tube([(-PX, 1.6, PZ1), (-PX, 2.62, PZ1)], [.04, .028], CREAM, 8); [p.lathe([(.042, y), (.04, y + .17)], 8, RED, c=(-PX, 0, PZ1)) for y in (1.72, 2.1)]; p.ball((-PX, 2.66, PZ1), .05, GOLD, 8, 5)  # mástil de la manga


def tejado(p):
    """Más estrecho que los postes de la muestra, para no meterse en la casa de al lado. Con un hueco para el eje."""
    for z, y in ((PZ0, 1.96), (PZ1, 1.66)): p.box((0, y, z), (2.06, .1, .1), W3)
    for x in (-PX, PX): p.beam((x, 1.99, PZ0), (x, 1.69, PZ1), .07, .07, W3)
    c = K.Casa('t', 1.9, 1.5, 1, W, '#b2563f', seed=4); c.p = p; c.r = p.rnd
    c.slope(lambda u, v: V((u - .5) * 2.16, 1.7 + .36 * v, .9 - 1.78 * v), lambda v: 2.16, 6, tw=.25, lip=.032, alt='#bd6246', under=True)
    p.lathe([(.17, 1.84), (.15, 2.0), (.1, 2.06)], 12, W2)  # collarín del eje


def viga(p):
    """Eje, piedra volandera, viga con su agarre hacia +Z y caperuza; las aspas miran a −Z, al otro lado."""
    p.lathe([(.53, .46), (.56, .49), (.56, .62), (.52, .66), (.12, .66), (.1, .6)], 28, '#dcd3c4'); p.lathe([(.565, .52), (.58, .53), (.58, .575), (.565, .585)], 28, IRON)
    for k in range(10): a = k / 10 * TAU + .1; p.beam((math.cos(a) * .15, .662, math.sin(a) * .15), (math.cos(a + .28) * .5, .662, math.sin(a + .28) * .5), .024, .01, '#9a9184')
    p.tube([(0, .5, 0), (0, 2.55, 0)], .052, W3, 10); p.lathe([(.1, .66), (.1, .74), (.06, .77)], 12, IRON)
    p.beam((0, .86, -.2), (0, .86, .69), .1, .1, L3); p.beam((0, 1.42, 0), (0, .9, .6), .05, .05, W3); p.lathe([(.085, .8), (.09, .83), (.09, .89), (.085, .92)], 12, IRON)
    p.tube([(-.19, .88, .67), (.19, .88, .67)], .038, RED, 9); [p.ball((s * .205, .88, .67), .05, CREAM, 8, 5) for s in (-1, 1)]
    for z in (.3, .5): p.box((0, .86, z), (.115, .115, .03), IRON)
    # caperuza
    p.lathe([(.17, 2.42), (.2, 2.48), (.19, 2.66), (.13, 2.78), (0, 2.88)], 12, '#b2563f'); p.lathe([(.205, 2.46), (.215, 2.49), (.2, 2.52)], 12, W3); p.ball((0, 2.89, 0), .035, GOLD, 7, 4); p.tube([(0, 2.65, 0), (0, 2.65, -.34)], .032, W2, 7)


def aspas(p):
    """Cuatro aspas pequeñas en el plano XY, giran en Z."""
    p.ball((0, 0, 0), .055, GOLD, 9, 6)
    for k in range(4):
        a = k * PI / 2 + .3; d, n = V(math.cos(a), math.sin(a), 0), V(-math.sin(a), math.cos(a), 0); p.beam(d * .03, d * .52, .03, .022, W2)
        q = [d * .16 + n * .01, d * .5 + n * .01, d * .5 + n * .15, d * .16 + n * .15]; col = CREAM
        for s in (-1, 1): p.quad([V(*w) + V(0, 0, .006 * s) for w in q], col, 1.0 if s < 0 else .9, (0, 0, s)); e = [d * .38 + n * .012, d * .45 + n * .012, d * .45 + n * .15, d * .38 + n * .15]; p.quad([V(*w) + V(0, 0, .009 * s) for w in e], RED, 1, (0, 0, s))
        p.beam(d * .16 + n * .15, d * .5 + n * .15, .014, .014, W3)


def cinta(p):
    N, seg = 12, 6
    for k in range(seg):
        X0, X1 = k * .12, (k + 1) * .12; r0, r1 = .11 - .011 * k, .11 - .011 * (k + 1); col = np.array(K.lin((RED, CREAM)[k % 2])); P, Nn, F = [], [], []
        for i in range(N + 1): a = i / N * TAU; n = V(0, math.cos(a), math.sin(a)); P += [V(X0, 0, 0) + n * r0, V(X1, 0, 0) + n * r1]; Nn += [n, n]
        for i in range(N): F += [(2 * i, 2 * i + 1, 2 * i + 3), (2 * i, 2 * i + 3, 2 * i + 2)]
        p.add(P, Nn, [col] * len(P), F, 0.0)
    p.tube([(0, math.cos(i / 12 * TAU) * .112, math.sin(i / 12 * TAU) * .112) for i in range(13)], .01, IRON, 5, caps=False)


def comedero(p, q):
    [p.beam((sx * .52, 0, -.13 * s), (sx * .52, .26, .13 * s), .045, .045, W3) for sx in (-1, 1) for s in (-1, 1)]
    for s in (-1, 1): p.quad([(-.62, .11, 0), (.62, .11, 0), (.62, .26, s * .16), (-.62, .26, s * .16)], L1, (.85, .85, 1.05, 1.05), (0, -.6, s)); p.quad([(-.62, .115, 0), (.62, .115, 0), (.62, .265, s * .15), (-.62, .265, s * .15)], L4, .85, (0, .8, -s)); p.box((0, .265, s * .16), (1.3, .03, .03), L3)
    [p.quad([(s * .62, .1, 0), (s * .62, .28, .16), (s * .62, .28, -.16)], L2, 1, (s, 0, 0)) for s in (-1, 1)]
    q.quad([(-.6, .22, -.1), (.6, .22, -.1), (.6, .22, .1), (-.6, .22, .1)], '#dcb45c'); [q.ball((-.57 + i * .057, .225 + .01 * (i % 2), .05 * math.sin(i * 2.7)), (.035, .025, .035), ('#e3c069', '#c98f3a', '#efd38a', '#a5b85a')[i % 4], 5, 3) for i in range(21)]


# ------------------------------------------------------------------ torre
def cog3(p, c, R, n, h, col, dark, hole=.02, a=0.0, spokes=0):
    """Rueda dentada de pie, mirando a +Z."""
    q = Mesa('x', 2); M.cog(q, R, n, h, col, hole, dark); p.at((PI / 2, 0, a), c); p.merge(q)
    if spokes: p.lathe([(R * .3, h), (R * .24, h + .012), (0, h + .012)], 12, GOLD)
    p.at()


def taller(p, luz):
    r = p.rnd
    # banco con cajonera, toldo de rayas y panel de herramientas
    y, hw = .66, .94
    for i in range(3): p.plank(-hw, hw, -.3 + i * .2, -.105 + i * .2, y, .07, (L1, L3, L2)[i], 5)
    for x in (-.86, .86):
        for z in (-.24, .24): p.box((x, .3, z), (.08, .6, .08), W3)
    p.box((.52, .36, 0), (.6, .46, .5), W); [(p.box((.52, .22 + j * .15, .255), (.52, .125, .02), L1), p.ball((.52, .22 + j * .15, .272), .016, GOLD, 6, 4)) for j in range(3)]; p.box((-.4, .14, 0), (1.0, .04, .46), W2)
    zb = -.34
    for s in (-1, 1): p.box((s * .92, .9, zb), (.08, 1.8, .08), W3)
    p.box((0, 1.13, zb - .01), (1.78, .8, .04), '#7f5a48'); p.box((0, 1.13, zb + .012), (1.68, .7, .012), '#8d6652')
    # toldo a rayas verdes, sobre dos listones
    n = 12
    for i in range(n):
        x0, x1 = -1.05 + 2.1 * i / n, -1.05 + 2.1 * (i + 1) / n; col = ('#3f7f8f', CREAM)[i % 2]; P = lambda x, k: V(x, 1.94 - .34 * k - .02 * math.sin(k * PI), zb - .08 + .8 * k)
        for k in range(4): p.quad([P(x0, k / 4), P(x1, k / 4), P(x1, (k + 1) / 4), P(x0, (k + 1) / 4)], col, 1.04, (0, 1, .35)); p.quad([P(x0, k / 4) - V(0, .012, 0), P(x1, k / 4) - V(0, .012, 0), P(x1, (k + 1) / 4) - V(0, .012, 0), P(x0, (k + 1) / 4) - V(0, .012, 0)], col, .62, (0, -1, -.35))
        q = P((x0 + x1) / 2, 1); e = P(x0, 1), P(x1, 1); p.quad([e[0], e[1], e[1] - V(0, .09, 0), q - V(0, .15, 0), e[0] - V(0, .09, 0)], col, 1, (0, .1, 1))
    for s in (-1, 1): p.box((s * .98, .8, .33), (.06, 1.6, .06), W3)
    p.box((0, 1.6, .33), (2.05, .06, .06), W3)
    # en el panel: esfera de reloj, engranajes y herramientas
    q = V(-.52, 1.2, zb + .03); m = 26; L = np.array(K.lin('#fbf4e4')); p.add([q + V(0, 0, .02)] + [q + V(math.cos(i / m * TAU) * .27, math.sin(i / m * TAU) * .27, .02) for i in range(m)], [V(0, 0, 1)] * (m + 1), [L] * (m + 1), [(0, 1 + i, 1 + (i + 1) % m) for i in range(m)], 0.0)
    p.tube([q + V(math.cos(i / m * TAU) * .28, math.sin(i / m * TAU) * .28, .02) for i in range(m + 1)], .03, GOLD, 6, caps=False); [p.box(q + V(math.sin(i / 12 * TAU) * .215, math.cos(i / 12 * TAU) * .215, .026), (.018, .05, .006), W3, (0, 0, -i / 12 * TAU)) for i in range(12)]
    p.beam(q + V(0, 0, .035), q + V(0, -.18, .035), .03, .01, '#2b2024'); p.beam(q + V(0, 0, .042), q + V(.09, -.1, .042), .034, .01, '#2b2024'); p.ball(q + V(0, 0, .045), .022, GOLD, 7, 4)
    cog3(p, (.02, 1.27, zb + .03), .15, 14, .03, '#e2a93a', '#a8731f', .045, .1, 1); cog3(p, (.205, 1.13, zb + .035), .095, 10, .03, '#97a4b8', '#5f6c80', .02, .2, 1); cog3(p, (.06, 1.02, zb + .045), .07, 8, .03, '#d98a4a', '#9c5a2a', .02, 0, 1)
    for i, (x, h, c) in enumerate(((.42, .24, '#d9655a'), (.53, .3, '#5f9cc0'), (.64, .22, '#d3a670'), (.76, .27, '#6f9670'))): p.tube([(x, 1.36, zb + .04), (x, 1.36 - h * .45, zb + .04)], .022, c, 7); p.tube([(x, 1.36 - h * .45, zb + .04), (x, 1.36 - h, zb + .04)], .011, '#a8b4c4', 6); p.ball((x, 1.375, zb + .04), .024, c, 7, 4)
    p.box((.59, 1.4, zb + .02), (.46, .025, .03), W2)
    # sobre el banco: mecanismo a medio montar entre dos pletinas de latón
    T = y; g = V(-.38, T, -.02); p.box(g + V(0, .025, 0), (.52, .05, .3), W3)
    for z in (-.1, .1): p.beam(g + V(-.2, .06, z), g + V(-.2, .5, z), .05, .025, '#d9a53c'); p.beam(g + V(.2, .06, z), g + V(.2, .5, z), .05, .025, '#d9a53c'); p.beam(g + V(-.22, .49, z), g + V(.22, .49, z), .025, .05, '#e2b14a')
    cog3(p, g + V(-.04, .3, -.02), .19, 18, .035, '#f0b43c', '#b07a22', .05, 0, 1); cog3(p, g + V(.14, .16, .02), .1, 10, .035, '#a8b4c4', '#5f6c80', .02, .3, 1); cog3(p, g + V(.12, .38, .03), .075, 9, .03, '#d98a4a', '#9c5a2a', .02, 0, 1)
    [p.tube([g + V(a, b, -.12), g + V(a, b, .13)], .012, '#7f8a96', 6) for a, b in ((-.04, .3), (.14, .16), (.12, .38))]
    # el muelle del corazón sobre su cojín, lupa, lingote y virutas
    p.puff((.18, T + .03, .1), (.26, .07, .2), '#c0506a', 5, 10, 4); p.tube([(.18 + math.cos(t) * (.012 + .0052 * t), T + .075, .1 + math.sin(t) * (.012 + .0052 * t)) for t in np.linspace(0, 5 * PI, 44)], .0075, '#cfd9e6', 5)
    p.tube([(.46 + math.cos(i / 14 * TAU) * .062, T + .02, .16 + math.sin(i / 14 * TAU) * .062) for i in range(15)], .011, GOLD, 5, caps=False); p.tube([(.52, T + .02, .185), (.65, T + .02, .24)], .015, W3, 6); p.lathe([(.056, .018), (0, .024)], 14, '#bfe6f2', c=(.46, T, .16))
    p.lathe([(.05, 0), (.055, .06), (.03, .085), (.012, .1), (.01, .16)], 10, '#d9a53c', c=(.74, T, .1)); p.tube([(.74, T + .14, .1), (.8, T + .19, .1), (.86, T + .18, .1)], .009, '#d9a53c', 5)  # aceitera
    put(p, M.wp_gear, 1.3, (.34, T, -.14), .4)
    # farol
    q = V(.72, T, -.16); p.lathe([(.075, 0), (.075, .025), (.05, .03)], 10, IRON, c=q); luz.ball(q + V(0, .11, 0), (.055, .075, .055), '#ffd98a', 9, 6); [p.beam(q + V(sx * .055, .02, sz * .055), q + V(sx * .055, .2, sz * .055), .01, .01, IRON) for sx in (-1, 1) for sz in (-1, 1)]; p.lathe([(.08, .2), (.03, .25), (0, .27)], 9, IRON, c=q)
    # debajo: tablones de alerce y lajas de pizarra
    for i in range(5): p.plank(-.86, .1 - .05 * (i % 2), -.16 + (i % 2) * .16, -.02 + (i % 2) * .16, .2 + (i // 2) * .045, .04, ('#e0a24e', '#c98438', '#e8b060')[i % 3], 4)
    for i in range(4): p.puff((-.62 + .02 * (i % 2), .02 + i * .045, .46), (.38, .05, .26), ('#6d7f94', '#8496ab', '#566779')[i % 3], 8, 8, 3, (0, .1 * i, 0), wob=.012)


TOP = 1.72  # altura del travesaño; la rueda va en y = 1.5


def marco(p):
    """Caballete de las pesas, con la escala de las cinco fabricaciones y el cojín donde descansa la pesa."""
    for s in (-1, 1): p.beam((s * .42, 0, 0), (s * .36, TOP, 0), .075, .075, W3); p.beam((s * .42, .05, -.24), (s * .42, .05, .24), .07, .08, W2); p.beam((s * .41, .34, 0), (s * .41, .07, .2), .04, .04, W3)
    p.box((0, TOP, 0), (.94, .1, .12), W2); [p.ball((s * .47, TOP, 0), .05, '#d9a53c', 7, 5) for s in (-1, 1)]; p.beam((-.42, .1, 0), (.42, .1, 0), .05, .05, W3)
    p.box((0, 1.58, -.03), (.06, .24, .05), IRON)
    p.box((-.33, .74, -.03), (.09, .98, .03), CREAM)  # regla
    for i in range(6): y = .34 + i * .16; p.box((-.335, y, -.012), (.07 if i % 5 == 0 else .05, .018, .008), RED if i == 5 else W3)


def rueda(p): cog3(p, (0, 0, 0), .16, 14, .035, '#f0b43c', '#b07a22', .04, .1, 1)


def pesa(p):
    """Pesa de latón: cuelga de y = .36, con la base en 0."""
    p.lathe([(.0, 0), (.085, .02), (.1, .06), (.1, .27), (.065, .31), (.016, .34), (0, .36)], 16, '#e0ab42'); p.lathe([(.102, .1), (.104, .115), (.102, .13)], 16, '#fff0b8')


def eslabon(p):
    for k, h in enumerate((.0225, .0675)): p.ball((0, h, 0), (.018, .026, .01) if k else (.01, .026, .018), IRON, 6, 3)


def tirador(p):
    """Contrapeso y bola roja de la que se tira; cuelga de y = 0."""
    p.lathe([(0, -.3), (.045, -.29), (.055, -.26), (.055, -.1), (.03, -.05), (0, -.03)], 12, '#c9d3de'); [p.ball((0, -.34 - k * .045, 0), .014, IRON, 5, 3) for k in range(3)]; p.ball((0, -.49, 0), .075, RED, 12, 8); p.ball((-.025, -.465, .055), (.018, .022, .01), '#ffb3a8', 6, 4)


def gatillo(p):
    """Trinquete que muerde la rueda: gira en su eje (el origen)."""
    p.beam((0, 0, 0), (-.13, -.05, 0), .035, .03, '#a8b4c4'); p.tri([(-.11, -.065, .016), (-.17, -.085, .016), (-.12, -.03, .016)], '#7f8a96', 1, (0, 0, 1), 0); p.ball((0, 0, .01), .032, GOLD, 8, 5)


if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True); O = lambda n, s=7: Mesa(n, s); out = []
    def one(n, fn, ao=None): q = O(n); fn(q); out.append(q.ao(*ao) if ao else q)
    one('esc', escuela, (.45, .55, True)); one('esc.huerto', huerto, (.45, .55, True)); one('esc.surco', surco)
    one('mol', muela, (.5, .58, True)); one('mol.tejado', tejado, (.3, .6, False)); one('mol.viga', viga, (.3, .6, False)); one('mol.aspas', aspas); one('mol.cinta', cinta)
    a, b = O('mol.comedero'), O('mol.pienso'); comedero(a, b); out += [a.ao(.4, .6, True), b]
    a, b = O('tor'), O('tor.luz'); taller(a, b); out += [a.ao(.45, .55, True), b]
    one('tor.marco', marco, (.4, .6, True))
    for n, fn in (('rueda', rueda), ('pesa', pesa), ('eslabon', eslabon), ('tirador', tirador), ('gatillo', gatillo)): one('tor.' + n, fn)
    K.save(out, 'servicios', sys.argv, True)
