"""Muebles de montaña (src/assets/places/monte.glb): estufa de pizarra, banco de alerce para dos, mesita del té y compostador.

    python tools/blender/monte.py [--blend carpeta]

Los dibuja scene/Monte.jsx. `estufa.fuego` va aparte porque se enciende y se apaga; del compostador, `.monton` (se escala en altura), `.tapa` y `.listo`. Origen en el centro de la huella, frente hacia +Z.
La altura del cojín del banco y sus dos sitios están en game/monte.js: si se mueven aquí, cambiarlos allí. Unos 4 s.
"""
import math
import sys

sys.dont_write_bytecode = True
import bpy
import numpy as np
import fachadas as K
import interior as I
from lugares import GOLD, IRON, PI, TAU, V

A1, A2, A3 = '#e0a24e', '#c98438', '#9c5f2a'  # alerce
P1, P2, P3 = '#6d7f94', '#8496ab', '#566779'  # pizarra
HEATH = ('#b06cc0', '#c878b8', '#9a5fb4', '#d79ad0')  # brezo
GREEN, CREAM, RED, SKY = '#6f9670', '#fbf3e4', '#d9655a', '#7fa9c9'


class Monte(I.Mueble):
    def disc(self, c, r, color, n=6):
        """Corte de un tronco: polígono que mira a +Z."""
        P = [V(*c) + V(math.cos(i / n * TAU) * r, math.sin(i / n * TAU) * r, 0) for i in range(n)]
        for i in range(1, n - 1): self.tri([P[0], P[i], P[i + 1]], color, 1, (0, 0, 1), 0)

    def bud(self, c, r, color):
        """Flor de brezo: ocho caras."""
        self.ball(c, r, color, 4, 2)


def estufa(p, f):
    r = p.rnd
    for i in range(3): p.puff((-.5 + .5 * i, .04, .05), (.49, .09, .86), (P2, P1, P3)[i], 9, 8, 4)
    for x in (-.3, .3):
        for z in (-.2, .2): p.lathe([(.05, .08), (.05, .2)], 6, IRON, c=(x, 0, z))
    for j in range(4):
        for s in (-1, 1): p.puff((s * .33, .31 + j * .17, 0), (.2 + .03 * ((j + s) % 2), .165, .62), (P1, P2, P3)[(j + s) % 3], 7, 8, 4, wob=.012, tone=r.uniform(.93, 1.1))
        p.box((0, .31 + j * .17, -.2), (.5, .16, .22), (P3, P1)[j % 2], wob=.006)
    p.puff((0, .9, 0), (.98, .1, .74), P3, 9, 16, 4); p.puff((0, .24, .02), (.86, .08, .66), IRON, 9, 8, 4)
    p.box((0, .56, 0), (.5, .5, .1), '#1d1613'); p.box((0, .33, .2), (.46, .05, .2), '#3a2d2a')
    arch = [(math.cos(t) * .235, .6 + math.sin(t) * .22, .315) for t in np.linspace(0, PI, 8)]
    p.tube([(.235, .34, .315)] + arch + [(-.235, .34, .315), (.235, .34, .315)], .028, IRON, 5); p.ball((.27, .56, .34), .035, GOLD, 6, 4)
    for x in (-.08, .08): p.beam((x, .34, .31), (x, .8, .31), .016, .016, IRON)
    for a, b, q in (((-.18, .39, .2), (.18, .4, .14), .05), ((-.15, .46, .13), (.16, .47, .2), .042)): p.tube([a, b], q, A3, 6)
    p.lathe([(.14, .95), (.14, .99), (.1, 1.0), (.1, 1.75), (.13, 1.76), (.13, 1.8), (.1, 1.81), (.1, 2.05), (.19, 2.08), (0, 2.2)], 9, IRON, c=(.2, 0, -.18))
    p.lathe([(.11, .95), (.15, 1.0), (.14, 1.08), (.07, 1.13), (0, 1.14)], 10, RED, c=(-.2, 0, .06)); p.ball((-.2, 1.155, .06), .025, GOLD, 5, 3)  # tetera
    p.tube([(-.32, 1.03, .06), (-.42, 1.08, .06), (-.44, 1.12, .06)], [.028, .022, .016], RED, 5); p.tube([(-.31, 1.08, .06), (-.29, 1.24, .06), (-.11, 1.24, .06), (-.09, 1.08, .06)], .013, IRON, 4)
    for x, y in ((-.09, 0), (0, 0), (.09, 0), (-.045, .075), (.045, .075)): c = V(.67 + x, .135 + y, .16); p.tube([c - V(0, 0, .19), c + V(0, 0, .19)], .047, A3, 6); p.disc(c + V(0, 0, .192), .038, A1)  # leña sobre la losa
    for x, z, h, w in ((0, .2, .34, .1), (-.1, .18, .24, .07), (.11, .19, .27, .075)):
        f.lathe([(w * .5, .4), (w, .4 + h * .25), (w * .7, .4 + h * .55), (0, .4 + h)], 6, '#ff9a3c', c=(x, 0, z)); f.lathe([(w * .3, .4), (w * .55, .4 + h * .2), (0, .4 + h * .62)], 6, '#ffe08a', c=(x, 0, z + .04))


def banco(p, f):
    for s in (-1, 1):
        p.tube([(s * .78, 0, .26), (s * .74, .42, .22), (s * .74, .74, .24)], [.055, .052, .05], A3, 7); p.tube([(s * .78, 0, -.24), (s * .74, .42, -.22), (s * .76, 1.12, -.34)], [.055, .05, .045], A3, 7); p.ball((s * .76, 1.15, -.345), .06, A2, 7, 4)
        p.puff((s * .75, .76, -.02), (.13, .055, .62), A2, 5, 8, 5); p.tube([(s * .74, .22, -.22), (s * .74, .22, .22)], .03, A3, 5)
    p.tube([(-.75, .2, 0), (.75, .2, 0)], .03, A3, 5)
    for i in (0, 2): p.puff((0, .44, -.19 + .19 * i), (1.6, .07, .18), A1, 9, 8, 4)
    p.box((0, .44, 0), (1.5, .06, .24), A2)
    for i in range(3): p.puff((0, .66 + .17 * i, -.265 - .035 * i), (1.5, .13, .045), (A2, A1, A2)[i], 7, 12, 5, (-.17, 0, 0))
    I.heart(p, (0, .92, -.225), .15, '#e0405a')  # centrado en el respaldo, entre el cojín y la manta
    p.puff((0, .51, .02), (1.42, .1, .5), CREAM, 6, 16, 6)
    for x, c, a in ((-.47, HEATH[0], .2), (.47, SKY, -.2)): p.puff((x, .69, -.13), (.38, .34, .14), c, 3.4, 16, 6, (-.3, a, 0), pinch=.15)
    cols = (HEATH[0], CREAM, HEATH[1], HEATH[0], '#6d5a9c', CREAM, HEATH[1])  # manta tejida con brezo, doblada sobre un lado
    v0 = [0, .34, .42, .78, .86, 1]
    p.cloth(lambda u, v: (.27 + .4 * u, np.interp(v, v0, [1.13, .61, .6, .6, .52, .2]) + .008 * math.sin(u * 20), np.interp(v, v0, [-.33, -.19, -.14, .24, .3, .31]) + .012 * math.sin(u * 22) * v), 5, 21, lambda u, v: (cols[int(v * 21) % 7], 1.0 if int(u * 5) % 2 else .95))
    for i in range(9): x = .295 + .35 * i / 8; p.tri([(x - .012, .205, .312), (x + .012, .205, .312), (x + .006, .13, .318), (x - .006, .13, .318)], CREAM, 1, (0, 0, 1), 0)


def te(p, f):
    for i in range(3): a = i / 3 * TAU + .5; p.tube([(math.cos(a) * .42, 0, math.sin(a) * .42), (math.cos(a) * .2, .25, math.sin(a) * .2), (math.cos(a) * .3, .5, math.sin(a) * .3)], [.05, .043, .036], A3, 7)
    p.lathe([(0, .5), (.5, .5), (.54, .52), (.54, .57), (.5, .59), (0, .59)], 22, A2); p.lathe([(.47, .588), (.47, .614)], 9, P1)
    for i in range(9): a, b = i / 9 * TAU, (i + 1) / 9 * TAU; p.tri([(math.cos(a) * .47, .614, math.sin(a) * .47), (math.cos(b) * .47, .614, math.sin(b) * .47), (0, .615, 0)], (P1, P2, P3)[i % 3], 1, (0, 1, 0), 0)
    for x, z, c, e in ((-.26, .2, RED, 2.6), (.26, .2, SKY, .5)):  # platillo y taza de cada uno
        p.lathe([(.06, .615), (.11, .633), (.088, .636)], 11, c, c=(x, 0, z)); p.lathe([(.088, .634), (0, .628)], 11, CREAM, c=(x, 0, z))
        p.lathe([(.042, .63), (.06, .654), (.06, .73), (.05, .73), (.05, .714)], 9, c, c=(x, 0, z)); p.lathe([(.051, .714), (0, .714)], 9, '#b0683a', c=(x, 0, z))
        d = V(math.cos(e), 0, math.sin(e)); o = V(x, .635, z); p.tube([o + d * .058 + V(0, .076, 0), o + d * .102 + V(0, .06, 0), o + d * .096 + V(0, .028, 0), o + d * .055 + V(0, .022, 0)], .011, c, 4)
    p.lathe([(.08, 0), (.115, .05), (.11, .12), (.06, .17), (0, .175)], 12, CREAM, c=(.13, .615, -.2)); p.ball((.13, .8, -.2), .022, A2, 5, 3)  # tetera
    p.tube([(.23, .69, -.2), (.31, .74, -.2), (.33, .78, -.2)], [.024, .018, .013], CREAM, 5); p.tube([(.03, .75, -.2), (-.04, .74, -.2), (-.03, .66, -.2), (.03, .65, -.2)], .013, CREAM, 4)
    p.lathe([(.06, 0), (.08, .06), (.05, .14), (.06, .16), (.045, .155), (0, .13)], 9, P3, c=(-.2, .615, -.17))
    for i in range(13):  # ramo de brezo: cada tallo, cuatro flores
        a = i * 2.4; q = .1 * math.sqrt((i + .5) / 13); b = V(-.2, .75, -.17); d = V(math.cos(a) * q * 1.5, .28 * (.75 + .25 * ((i * 7) % 5) / 4), math.sin(a) * q * 1.5)
        p.tube([b, b + d], .007, GREEN, 3, caps=False)
        for k in range(4): p.bud(b + d * (.5 + .165 * k) + V(.014 * math.cos(k * 2.5), 0, .014 * math.sin(k * 2.5)), .028 - .003 * k, HEATH[(i + k) % 4])
    for i in range(3): p.ball((.01 + .05 * i, .635, .1 + .03 * (i % 2)), (.035, .018, .035), '#e0a458', 7, 3)


def corazon(p, r, colors, y, seed, h=.1, tops=None, w=1.0, d=.84):
    """Relleno del cajón: bloque por capas que se ve entre los listones, y encima una loma."""
    n = len(colors)
    for i, c in enumerate(colors): p.box((-.04, .06 + (y - .06) * (i + .5) / n, 0), (w, (y - .06) / n, d), c, skip=((1, -1), (1, 1)))
    q = lambda u, v: (-.04 + (u - .5) * w, y + h * (math.sin(u * PI) * math.sin(v * PI)) ** .7 + (.022 * math.sin(u * 23 + v * 17 + seed) if 0 < u < 1 and 0 < v < 1 else 0), (v - .5) * d)
    p.cloth(q, 7, 6, lambda u, v: (r.choice(tops or colors), .85 + .3 * r.random()))
    return q


def compostador(p, m, t, l):
    X, Z = .52, .43  # semiejes del cajón; centro en x = −0,04 para dejar sitio a la horca
    r = p.rnd
    for i in range(10):  # piedras de la base
        a = i / 10 * TAU + .2; c, s = math.cos(a), math.sin(a); k = .93 / max(abs(c), abs(s))
        p.puff((-.04 + max(-1, min(1, c * k)) * .52, .05, max(-1, min(1, s * k)) * .44), (.27 + r.uniform(-.04, .04), .13, .2), (I.ST, I.ST2, I.ST3)[i % 3], 4, 8, 4, (0, -a, 0), r.uniform(.92, 1.08), wob=.04)
    for x in (-1, 1):
        for z in (-1, 1): p.tube([(-.04 + x * X, 0, z * Z), (-.04 + x * X, .87 - (z > 0) * .1, z * Z)], [.055, .047], A3, 6); p.ball((-.04 + x * X, .87 - (z > 0) * .1, z * Z), (.05, .025, .05), A1, 6, 3)
    for j in range(4):  # listones con huecos; delante, uno menos: por ahí se echa y se remueve
        y = .16 + j * .185; tn = lambda: r.uniform(.9, 1.1)
        p.box((-.04, y, -Z), (1.12, .115, .045), (A2, A1)[j % 2], (0, 0, r.uniform(-.015, .015)), tn(), .007)
        if j < 3: p.box((-.04, y, Z), (1.12, .115, .045), (A1, A2)[j % 2], (0, 0, r.uniform(-.025, .025)), tn(), .007)
        for s in (-1, 1): p.box((-.04 + s * X, y - .01, 0), (.045, .115, .94), (A2, A1)[(j + (s > 0)) % 2], (r.uniform(-.02, .02), 0, 0), tn(), .007)
        if j < 3:
            for s in (-1, 1): p.ball((-.04 + s * .5, y, Z + .026), .014, IRON, 5, 2)
    a, b = V(.63, .1, .4), V(.55, 1.12, .0); e = (b - a) / np.linalg.norm(b - a); side = V(0, -e[2], e[1])  # horca apoyada en el costado
    p.tube([a + e * .2, b], [.021, .019], '#c89a62', 6); p.tube([b - side * .07, b + side * .07], .021, A3, 6)
    p.tube([a + e * .27, a + e * .18], .027, IRON, 6); p.tube([a + e * .2 - side * .085, a + e * .2 + side * .085], .015, IRON, 4)
    for k in (-1, 0, 1): p.tube([a + e * .2 + side * .08 * k, a + e * .06 + side * .085 * k, a - e * .05 + side * .07 * k], [.014, .012, .006], IRON, 4)

    q = corazon(m, m.rnd, ('#5a3d27', '#75592f', '#654a2c', '#7a6234'), .62, 0, .2, ('#5f4329', '#6b5230', '#74602f', '#574a26'))  # hojas, restos y alguna cáscara
    LEAF = ('#7fa94c', '#d08a35', '#b5562f', '#9bbf5a', '#e0b04a', '#8a6a3a')
    for i in range(44):
        u, v = .1 + .8 * m.rnd.random(), .1 + .8 * m.rnd.random(); c = V(*q(u, v)) + V(0, .02, 0); a = m.rnd.random() * TAU; d = V(math.cos(a), .12, math.sin(a)) * .085; w = V(-math.sin(a), .25, math.cos(a)) * .045
        m.tri([c - d, c + w, c + d + V(0, .03, 0), c - w], LEAF[i % 6], [.85, 1, 1.15, 1], (0, 1, 0), 0)
    for u, v, c, a in ((.3, .68, '#f1e6d2', .4), (.66, .4, '#ecdcc4', 2)): o = V(*q(u, v)) + V(0, .015, 0); m.ball(o, (.052, .045, .052), c, 7, 3, y0=0.0); m.ball(o + V(math.cos(a) * .09, .0, math.sin(a) * .06), (.035, .03, .035), c, 6, 2, y0=0.0)  # cáscaras de huevo
    o = V(*q(.6, .78)) + V(0, .03, 0); m.tube([o + V(-.08, 0, 0), o + V(-.03, .03, .02), o + V(.04, .025, .02), o + V(.09, -.01, 0)], [.012, .024, .024, .01], '#e8c23e', 5)  # piel de plátano
    o = V(*q(.38, .36)) + V(0, .03, 0); m.tube([o, o + V(.05, .05, .02), o + V(.12, .055, .0)], [.03, .022, .008], '#e2742f', 6)  # punta de zanahoria

    for i in range(5): t.box((-.04, .885 - .028 * i, -.4 + .2 * i), (1.2, .04, .19), (A2, A1, A2, A3, A1)[i], (.14, 0, t.rnd.uniform(-.01, .01)), t.rnd.uniform(.93, 1.08), .006)
    for s in (-1, 1): t.beam((-.04 + s * .4, .925, -.46), (-.04 + s * .4, .81, .46), .07, .035, A3)
    t.tube([(-.13, .85, .33), (-.11, .9, .345), (.03, .9, .345), (.05, .85, .33)], .016, IRON, 5); t.puff((.12, .945, -.08), (.24, .13, .19), I.ST2, 3.4, 8, 5, (.14, .5, 0), wob=.04)

    q = corazon(l, l.rnd, ('#3d2616', '#4c301d', '#3d2616'), .6, 2, .17, ('#4a2f1d', '#543622', '#402818'))  # compost hecho: oscuro, suelto y con un brote
    for i in range(16): u, v = .1 + .8 * l.rnd.random(), .12 + .76 * l.rnd.random(); s = l.rnd.uniform(.022, .045); l.ball(V(*q(u, v)) + V(0, .006, 0), (s, s * .8, s), ('#6b4529', '#3a2413', '#7a5232')[i % 3], 5, 2, y0=0.0)
    o = V(*q(.5, .5)); l.tube([o - V(0, .03, 0), o + V(.012, .1, 0), o + V(0, .2, .01)], [.017, .014, .011], '#86b84e', 5)
    for s, k in ((1, 1), (-1, .85)): l.leaf2(o + V(0, .19, .01), o + V(s * .17 * k, .27, .07 * s), .06, '#8fcb55' if s > 0 else '#7dbb48', .25)


def compost():
    P = [Monte('compostador' + s, 7) for s in ('', '.monton', '.tapa', '.listo')]; compostador(*P)
    for q in P: q.ao(.4, .55 if q is P[0] else .4, False)
    return P


def one(fn):
    P = [Monte(fn.__name__, 7), Monte(fn.__name__ + '.fuego', 1)]; fn(*P); P[0].ao(.55, .62, True); return [q for q in P if q.f]


if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    K.save([q for fn in (estufa, banco, te) for q in one(fn)] + compost(), 'monte', sys.argv)
