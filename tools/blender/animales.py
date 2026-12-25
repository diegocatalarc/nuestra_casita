"""Animales de Nuestra Casita: modelo, huesos y animaciones, generados con Blender.

    blender -b -P tools/blender/animales.py -- [--blend carpeta] [nombre …]
    python  tools/blender/animales.py [--blend carpeta] [nombre …]        (con `pip install bpy`)

Escribe src/assets/animals/<nombre>.glb y, con --blend, un .blend por animal para retocarlo a mano en Blender
(si lo retocas, exporta tú el .glb encima: volver a ejecutar este script lo sobrescribe). Ver docs/blender.md.
Todos comparten los mismos clips: idle, walk, eat, sleep, scratch, happy.
"""
import math
import os
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy  # noqa: E402
from compacta import compacta  # noqa: E402
from kit import Animal, S, hold, smooth  # noqa: E402

OUT = os.path.join(HERE, '..', '..', 'src', 'assets', 'animals')
PI = math.pi
SHUT = 0.14  # ojos cerrados (escala vertical)


def blink(u, *at):
    """Escala de los ojos: 1 abiertos; se cierran un instante en cada momento de `at`."""
    return min([1] + [max(SHUT, min(1, abs(u - a) / 0.03)) for a in at])


def eyes(p, k):
    a = 0.55 * (1 - k)  # al cerrarse caen por fuera: cara de gusto, no de enfado
    p['eyeL'], p['eyeR'] = (0, 0, -a, 0, 0, 0, k), (0, 0, a, 0, 0, 0, k); return p


# ------------------------------------------------------------------ cuadrúpedos
def quad(A, *, h, lz, rx, ry, leg, zf, zb, x, fat, color, foot, neck, head, cb=None, belly=None, k=0.02):
    """Cuerpo, cuello y cuatro patas de dos tramos. h = altura del centro del cuerpo; neck/head = (base, punta) de esos huesos."""
    A.dims = dict(h=h, leg=leg, fat=fat)
    A.bone('root', (0, 0, 0), (0, h * 0.5, 0))
    A.bone('body', (0, h, -lz * 0.55), (0, h, 0), 'root'); A.bone('chest', (0, h, 0), (0, h, lz * 0.55), 'body')
    A.bone('neck', neck[0], neck[1], 'chest'); A.bone('head', head[0], head[1], 'neck')
    A.ell('body', (0, h, -lz * 0.3), (rx, ry, lz * 0.72), color); A.ell('chest', (0, h * 1.01, lz * 0.32), (rx * 0.97, ry * 0.98, lz * 0.68), color)
    if belly: A.paint((0, h - ry * 0.95, 0), (rx * 0.85, ry * 0.75, lz * 0.95), belly)

    def side(s, d):
        for n, z, p in (('F', zf, 'chest'), ('B', zb, 'body')):
            top, mid, low = leg, leg * 0.52, fat * 0.75; bend = 0.02 if n == 'F' else -0.02
            A.bone(f'{n}{d}1', (s * x, top, z), (s * x, mid, z + bend), p); A.bone(f'{n}{d}2', (s * x, mid, z + bend), (s * x, low, z), f'{n}{d}1')
            A.tube(f'{n}{d}1', (s * x, top, z), (s * x, mid, z + bend), fat * 1.25, fat, cb or color, k); A.tube(f'{n}{d}2', (s * x, mid, z + bend), (s * x, low, z), fat * 0.95, fat * 0.8, cb or color, k)
            foot(s, f'{n}{d}2', s * x, z)
    A.both(side)


def gait(u, amp=0.5, run=False):
    """Patas al paso (diagonales) o al trote."""
    p = {}
    for n, ph in (('FL', 0), ('BR', 0.06), ('FR', 0.5), ('BL', 0.56)):
        a = S(u, 1, ph); lift = max(0, S(u, 1, ph + 0.25)) if n[0] else 0
        p[n + '1'] = (a * amp - 0.05,); p[n + '2'] = (lift * amp * (1.5 if n[0] == 'F' else 1.2),)
    return p


def fold(front, back, w=1.0):
    p = {}
    for d in 'LR':
        p[f'F{d}1'], p[f'F{d}2'], p[f'B{d}1'], p[f'B{d}2'] = (front[0] * w,), (front[1] * w,), (back[0] * w,), (back[1] * w,)
    return p


def quad_clips(A, *, drop, graze, tail=(), wag=1.0, ears=(), lie=((-1.3, 2.5), (-1.2, 2.4)), rest=(0.5, 0.3), flank=None, sit=None, curl=(0, 0.35), walk=0.7, amp=0.5, bob=0.012, perk=0.12):
    """Los seis clips. drop = cuánto baja al tumbarse; graze = giro de (cuello, cabeza) para comer del suelo; rest = (cuello, cabeza) al dormir;
    sit = datos de «sentarse a rascarse» (gato, perro, conejo) o, si no, se mordisquea el costado."""
    def tails(p, u, n, a, up=0.0):
        for i, b in enumerate(tail): p[b] = (up, 0, S(u, n, -0.12 * i) * a * (1 + 0.3 * i))
        return p

    def ear(p, u, a=0.0, flick=()):
        for b, s in ears:
            f = sum(max(0, 1 - abs(u - t) / 0.035) for t in flick if (s > 0) == (int(t * 100) % 2 == 0)); p[b] = (0, 0, s * (a + 0.45 * f))
        return p

    def idle(u):
        look = 0.32 * (hold(u, 0.22, 0.28, 0.42, 0.48) - hold(u, 0.62, 0.68, 0.82, 0.88))
        p = {'body': (0, 0, 0, 0, S(u, 3) * 0.003, 0), 'chest': (S(u, 3) * 0.012,), 'neck': (S(u, 1.0) * 0.03, look * 0.5), 'head': (S(u, 2, 0.1) * 0.02, look, look * 0.15)}
        return ear(tails(eyes(p, blink(u, 0.2, 0.55, 0.9)), u, 2 * wag, 0.22), u, 0, (0.13, 0.36, 0.74))

    def walk_(u):
        p = gait(u, amp); p['body'] = (0, 0, S(u) * 0.035, 0, abs(S(u, 1, 0.12)) * bob, 0); p['chest'] = (0, S(u) * 0.04); p['neck'] = (S(u, 2, 0.1) * 0.06,); p['head'] = (-S(u, 2) * 0.05,)
        return ear(tails(p, u, 1, 0.3, perk), u, S(u, 2) * 0.06)

    def eat(u):
        w = hold(u, 0.0, 0.14, 0.86, 1.0); m = max(0, S(u, 9)) * w
        p = {'body': (0.05 * w,), 'chest': (0.08 * w,), 'neck': (graze[0] * w,), 'head': (graze[1] * w + m * 0.14, 0, S(u, 2) * 0.05 * w)}
        for d in 'LR': p[f'F{d}1'] = (-0.13 * w,)
        return ear(tails(eyes(p, blink(u, 0.3, 0.66)), u, 2 * wag, 0.25), u, 0.05 * w, (0.44, 0.71))

    def lying(u, w=1.0):
        p = fold(*lie, w); p['body'] = (0, 0, 0, 0, -drop * w + S(u, 2) * 0.004, 0); p['chest'] = (S(u, 2) * 0.02,); p['neck'] = (rest[0] * w + S(u, 2) * 0.02, 0.35 * w); p['head'] = (rest[1] * w, 0.2 * w, 0.12 * w)
        for i, b in enumerate(tail): p[b] = (curl[0] * w if i == 0 else 0, (curl[1] + S(u) * 0.04) * w * (0.4 if i == 0 else 1), 0)
        return ear(eyes(p, SHUT), u, 0.18 * w, (0.61,))

    def scratch(u):
        w = hold(u, 0, 0.18, 0.84, 1.0); r = S(u, 11) * hold(u, 0.2, 0.26, 0.74, 0.8)
        if not sit:  # se vuelve a mordisquear el costado
            n, hd = flank or ((0.35, 1.0), (0.3, 0.9))
            p = {'chest': (0, 0.16 * w), 'neck': (n[0] * w, n[1] * w), 'head': (hd[0] * w + r * 0.12, hd[1] * w, r * 0.05), 'body': (0, 0.05 * w, -0.03 * w)}
            return ear(tails(eyes(p, 1 - 0.55 * w), u, 4, 0.4), u, 0.1 * w)
        p = {'body': (-sit['pitch'] * w, 0, 0.06 * w, 0, -sit['drop'] * w, sit.get('back', 0) * w), 'chest': (0.1 * w, 0, 0.05 * w), 'neck': (sit['pitch'] * 0.45 * w, 0.15 * w, 0.25 * w), 'head': (0.15 * w, 0.1 * w, (0.3 + r * 0.05) * w)}
        for d in 'LR': p[f'F{d}1'] = (sit['pitch'] * w,); p[f'B{d}1'], p[f'B{d}2'] = ((sit['pitch'] - 1.35) * w,), (1.35 * w,)
        p['BL1'], p['BL2'] = ((sit['leg'][0] + r * 0.22) * w, 0, 0.25 * w), ((sit['leg'][1] - r * 0.3) * w,)
        return ear(tails(eyes(p, 1 - (1 - SHUT) * w), u, 2, 0.2), u, 0.25 * w)

    def happy(u):
        j = abs(S(u, 1.5)) * hold(u, 0, 0.1, 0.9, 1); q = S(u, 3) * hold(u, 0, 0.1, 0.9, 1)
        p = {'body': (-0.12 * j, 0, q * 0.09, 0, j * A.dims['leg'] * 0.42, 0), 'neck': (-0.2 * j,), 'head': (-0.1 * j, 0, q * 0.16)}
        for d in 'LR': p[f'F{d}1'] = (-0.75 * j,); p[f'F{d}2'] = (0.9 * j,); p[f'B{d}1'] = (0.4 * j,); p[f'B{d}2'] = (0.35 * j,)
        return ear(tails(eyes(p, 1 - 0.75 * hold(u, 0.05, 0.15, 0.85, 0.95)), u, 6, 0.55, perk), u, 0.3 * j)
    A.clip('idle', 6, idle, 6); A.clip('walk', walk, walk_, 14); A.clip('eat', 5, eat, 10); A.clip('sleep', 4, lying, 3); A.clip('scratch', 3, scratch, 22); A.clip('happy', 1.6, happy, 14)


def hoof(A, color, r, hh=0.03):
    return lambda s, b, x, z: A.bit(b, 'y', (x, hh, z), (r, hh, r * 1.12), color, seg=(8, 1))


def paw(A, color, r):
    def f(s, b, x, z): A.ell(b, (x, r * 0.62, z + r * 0.35), (r * 1.05, r * 0.72, r * 1.45), color, k=0.012)
    return f


def dog():
    A = Animal('dog', 1500, 0.035); c, w, d = '#c08a58', '#f3e2c4', '#8a5a38'
    quad(A, h=0.29, lz=0.23, rx=0.125, ry=0.125, leg=0.24, zf=0.16, zb=-0.17, x=0.082, fat=0.04, color=c, foot=paw(A, w, 0.042), neck=((0, 0.33, 0.17), (0, 0.43, 0.24)), head=((0, 0.43, 0.24), (0, 0.6, 0.27)), belly=w)
    A.tube('neck', (0, 0.33, 0.16), (0, 0.44, 0.24), 0.095, 0.085, c); A.paint((0, 0.3, 0.31), (0.075, 0.12, 0.1), w)
    A.ell('head', (0, 0.5, 0.26), (0.145, 0.13, 0.135), c); A.ell('head', (0, 0.455, 0.375), (0.07, 0.055, 0.08), w, k=0.025); A.paint((0, 0.54, 0.4), (0.028, 0.1, 0.08), w)
    A.bit('head', 's', (0, 0.482, 0.45), (0.03, 0.023, 0.02), '#33262a'); A.bit('head', 's', (0, 0.412, 0.408), (0.024, 0.009, 0.03), '#ee8790', (0.45, 0, 0), (8, 5))
    def s_(s, n):
        A.bone('ear' + n, (s * 0.1, 0.59, 0.24), (s * 0.17, 0.48, 0.25), 'head'); A.ell('ear' + n, (s * 0.148, 0.515, 0.25), (0.03, 0.095, 0.058), d, (0.1, 0, s * 0.28), 0.012)
        A.eye(s, n, (s * 0.02, 0.5, 0.27), (s * 0.52, 0.18, 1), 0.021)
    A.both(s_); A.paint((0.075, 0.54, 0.36), (0.058, 0.062, 0.07), d, ['head'])
    A.bone('tail1', (0, 0.35, -0.24), (0, 0.45, -0.31), 'body'); A.bone('tail2', (0, 0.45, -0.31), (0, 0.55, -0.3), 'tail1')
    A.tube('tail1', (0, 0.35, -0.24), (0, 0.45, -0.31), 0.03, 0.028, c); A.tube('tail2', (0, 0.45, -0.31), (0, 0.545, -0.29), 0.028, 0.018, w)
    A.bit('neck', 'y', (0, 0.385, 0.198), (0.101, 0.014, 0.101), '#d9453f', (0.63, 0, 0), (14, 1)); A.bit('neck', 's', (0, 0.355, 0.305), (0.02, 0.02, 0.014), '#ffd24a', seg=(8, 5))
    quad_clips(A, drop=0.165, graze=(0.85, 0.35), tail=('tail1', 'tail2'), wag=3, ears=(('earL', 1), ('earR', -1)), lie=((-1.45, 0.05), (-1.2, 2.35)), rest=(0.48, -0.05), curl=(-1.15, 0.7), sit=dict(pitch=0.55, drop=0.085, back=-0.02, leg=(-1.55, 0.75)), walk=0.55, amp=0.55)
    return A


def cat():
    A = Animal('cat', 1500, 0.03); c, w, d = '#eba65f', '#fbeedb', '#c97a36'
    quad(A, h=0.235, lz=0.2, rx=0.1, ry=0.1, leg=0.195, zf=0.135, zb=-0.14, x=0.062, fat=0.031, color=c, foot=paw(A, w, 0.034), neck=((0, 0.27, 0.14), (0, 0.33, 0.19)), head=((0, 0.33, 0.19), (0, 0.5, 0.21)), belly=w)
    A.tube('neck', (0, 0.27, 0.13), (0, 0.35, 0.19), 0.078, 0.075, c); A.paint((0, 0.235, 0.25), (0.06, 0.11, 0.09), w)
    A.ell('head', (0, 0.4, 0.21), (0.138, 0.115, 0.115), c); A.ell('head', (0, 0.365, 0.295), (0.055, 0.036, 0.04), w, k=0.02)
    A.bit('head', 's', (0, 0.386, 0.332), (0.013, 0.01, 0.009), '#ee8f98', seg=(8, 5))
    for z in (0.02, -0.07, -0.16): A.paint((0, 0.345, z), (0.085, 0.055, 0.02), d)
    for xx in (-0.045, 0, 0.045): A.paint((xx, 0.51, 0.235), (0.013, 0.05, 0.075), d)
    def s_(s, n):
        A.bone('ear' + n, (s * 0.085, 0.475, 0.2), (s * 0.11, 0.58, 0.2), 'head'); A.tube('ear' + n, (s * 0.08, 0.47, 0.2), (s * 0.108, 0.57, 0.195), 0.045, 0.01, c, 0.015)
        A.bit('ear' + n, 'c', (s * 0.086, 0.488, 0.222), (0.024, 0.062, 0.012), '#f4b7b0', (-0.12, 0, -s * 0.26), (6, 1))
        A.eye(s, n, (s * 0.02, 0.4, 0.22), (s * 0.6, 0.06, 1), 0.02, '#2c3a2a')
        for y in (0.0, -0.5): A.bit('head', 's', (s * 0.105, 0.362 + y * 0.03, 0.292), (0.05, 0.0022, 0.0022), '#fffaf0', (0, 0.25 * s, s * (0.1 + y * 0.5)), (4, 4))
    A.both(s_)
    A.bone('tail1', (0, 0.28, -0.2), (0, 0.38, -0.28), 'body'); A.bone('tail2', (0, 0.38, -0.28), (0, 0.49, -0.28), 'tail1'); A.bone('tail3', (0, 0.49, -0.28), (0, 0.58, -0.24), 'tail2')
    A.tube('tail1', (0, 0.28, -0.19), (0, 0.38, -0.28), 0.024, 0.022, c); A.tube('tail2', (0, 0.38, -0.28), (0, 0.49, -0.28), 0.022, 0.021, d); A.tube('tail3', (0, 0.49, -0.28), (0, 0.57, -0.24), 0.022, 0.016, w)
    quad_clips(A, drop=0.135, graze=(0.8, 0.4), tail=('tail1', 'tail2', 'tail3'), wag=1, ears=(('earL', -1), ('earR', 1)), lie=((-1.35, 2.5), (-1.2, 2.35)), rest=(0.32, 0.02), curl=(-1.05, 0.95), sit=dict(pitch=0.6, drop=0.07, back=-0.015, leg=(-1.6, 0.8)), walk=0.6, amp=0.5)
    return A


def rabbit():
    A = Animal('rabbit', 1500, 0.035); c, w, p = '#efe4d4', '#fffaf2', '#f4b0b8'
    quad(A, h=0.17, lz=0.17, rx=0.12, ry=0.12, leg=0.13, zf=0.115, zb=-0.08, x=0.07, fat=0.03, color=c, foot=lambda s, b, x, z: A.ell(b, (x, 0.024, z + (0.045 if z < 0 else 0.015)), (0.034, 0.025, 0.08 if z < 0 else 0.042), w, k=0.01), neck=((0, 0.2, 0.1), (0, 0.27, 0.15)), head=((0, 0.27, 0.15), (0, 0.42, 0.16)), belly=w)
    A.ell('body', (0, 0.19, -0.09), (0.135, 0.135, 0.14), c)
    A.ell('head', (0, 0.32, 0.165), (0.118, 0.105, 0.115), c); A.ell('head', (0, 0.285, 0.245), (0.058, 0.04, 0.04), w, k=0.02); A.bit('head', 's', (0, 0.305, 0.282), (0.014, 0.011, 0.009), '#ef8f98', seg=(8, 5))
    A.bone('tail1', (0, 0.2, -0.21), (0, 0.24, -0.27), 'body'); A.ell('tail1', (0, 0.22, -0.23), (0.055, 0.055, 0.05), '#ffffff', k=0.008)
    def s_(s, n):
        A.bone('ear' + n, (s * 0.045, 0.405, 0.15), (s * 0.07, 0.6, 0.12), 'head'); A.ell('ear' + n, (s * 0.062, 0.51, 0.135), (0.034, 0.125, 0.02), c, (-0.14, 0, -s * 0.13), 0.012); A.bit('ear' + n, 's', (s * 0.063, 0.515, 0.151), (0.019, 0.095, 0.007), p, (-0.14, 0, -s * 0.13), (8, 6))
        A.eye(s, n, (s * 0.02, 0.32, 0.17), (s * 0.85, 0.1, 1), 0.02); A.bit('head', 's', (s * 0.075, 0.285, 0.238), (0.02, 0.012, 0.008), '#f6b9b4', (0, s * 0.5, 0), (8, 4))
    A.both(s_)
    quad_clips(A, drop=0.06, graze=(0.65, 0.3), tail=('tail1',), wag=1, ears=(('earL', -1), ('earR', 1)), lie=((-1.4, 0.1), (-0.5, 0.6)), rest=(0.35, 0.1), sit=dict(pitch=0.45, drop=0.03, leg=(-1.5, 0.9)), walk=0.5, amp=0.7, perk=0)
    def hop(u):
        j = max(0, S(u, 0.5)); q = S(u, 1)
        r = fold((-0.5 * q, 0.3 * j), (0.75 * q, 0.2 * j)); r['body'] = (-0.28 * q, 0, 0, 0, 0.11 * j, 0); r['head'] = (0.22 * q,); r['earL'] = r['earR'] = (-0.5 * j,); return r
    A.clips = [c_ for c_ in A.clips if c_[0] != 'walk']; A.clip('walk', 0.45, hop, 18)
    return A


def sheep():
    A = Animal('sheep', 1900, 0.018, 0.017); w, d = '#fdf7ec', '#5d4b47'
    quad(A, h=0.33, lz=0.2, rx=0.18, ry=0.17, leg=0.22, zf=0.14, zb=-0.15, x=0.095, fat=0.03, color=w, cb=d, foot=hoof(A, '#352a2a', 0.032, 0.022), neck=((0, 0.38, 0.22), (0, 0.44, 0.28)), head=((0, 0.44, 0.28), (0, 0.58, 0.3)))
    import random
    r = random.Random(4)
    for i in range(46):  # rizos de lana repartidos en espiral por el lomo y los costados
        t = (i + 0.5) / 46; y = 1 - 1.45 * t; a = i * 2.39996; q = math.sqrt(max(0, 1 - y * y)); z = math.sin(a) * q
        A.ell('chest' if z > 0 else 'body', (math.cos(a) * q * 0.185, 0.345 + y * 0.165, z * 0.265), (0.058 + r.random() * 0.012,) * 3, w, k=0.012)
    A.tube('neck', (0, 0.38, 0.2), (0, 0.45, 0.29), 0.1, 0.085, w)
    A.ell('head', (0, 0.475, 0.335), (0.088, 0.095, 0.115), d, (0.35, 0, 0)); A.ell('head', (0, 0.43, 0.41), (0.055, 0.045, 0.055), '#77625c', k=0.02)
    for q in ((0, 0.57, 0.31), (0.05, 0.555, 0.29), (-0.05, 0.555, 0.29), (0, 0.555, 0.25)): A.ell('head', q, (0.055, 0.045, 0.05), w, k=0.01)
    A.bone('tail1', (0, 0.38, -0.27), (0, 0.3, -0.33), 'body'); A.ell('tail1', (0, 0.345, -0.3), (0.045, 0.06, 0.045), w)
    def s_(s, n):
        A.bone('ear' + n, (s * 0.08, 0.52, 0.31), (s * 0.18, 0.5, 0.31), 'head'); A.ell('ear' + n, (s * 0.128, 0.508, 0.31), (0.062, 0.022, 0.034), d, (0, 0, -s * 0.25), 0.01)
        A.eye(s, n, (s * 0.01, 0.485, 0.34), (s * 0.75, 0.22, 1), 0.019, white='#fffaf0'); A.bit('head', 's', (s * 0.018, 0.44, 0.462), (0.006, 0.006, 0.004), '#3a2c2c', seg=(6, 4))
    A.both(s_)
    quad_clips(A, drop=0.17, graze=(1.0, 0.45), tail=('tail1',), wag=1, ears=(('earL', 1), ('earR', -1)), rest=(0.35, 0.25), flank=((0.1, 0.9), (0.1, 0.9)), walk=0.65, amp=0.45, perk=0)
    return A


def cow():
    A = Animal('cow', 1700, 0.045, 0.02); w, d, p = '#fdf6ec', '#40343a', '#f5c0b4'
    quad(A, h=0.43, lz=0.3, rx=0.19, ry=0.19, leg=0.33, zf=0.21, zb=-0.23, x=0.115, fat=0.052, color=w, foot=hoof(A, '#4a3a38', 0.053, 0.035), neck=((0, 0.5, 0.27), (0, 0.6, 0.36)), head=((0, 0.6, 0.36), (0, 0.78, 0.38)))
    A.tube('neck', (0, 0.48, 0.25), (0, 0.61, 0.37), 0.135, 0.11, w); A.ell('body', (0, 0.265, -0.16), (0.075, 0.05, 0.075), p, k=0.02)
    A.ell('head', (0, 0.66, 0.42), (0.135, 0.135, 0.145), w); A.ell('head', (0, 0.595, 0.525), (0.098, 0.07, 0.07), p, k=0.03)
    for c_, r_ in (((0.17, 0.52, 0.06), (0.12, 0.12, 0.14)), ((-0.17, 0.5, -0.17), (0.12, 0.13, 0.14)), ((0.13, 0.55, -0.32), (0.1, 0.1, 0.09)), ((-0.13, 0.6, 0.17), (0.08, 0.08, 0.09)), ((0.1, 0.73, 0.42), (0.085, 0.1, 0.13))): A.paint(c_, r_, d)
    A.bone('tail1', (0, 0.55, -0.42), (0, 0.38, -0.49), 'body'); A.bone('tail2', (0, 0.38, -0.49), (0, 0.2, -0.49), 'tail1')
    A.tube('tail1', (0, 0.56, -0.41), (0, 0.38, -0.49), 0.022, 0.016, w); A.tube('tail2', (0, 0.38, -0.49), (0, 0.26, -0.49), 0.016, 0.015, w); A.ell('tail2', (0, 0.225, -0.49), (0.032, 0.055, 0.032), d, k=0.01)
    def s_(s, n):
        A.bone('ear' + n, (s * 0.12, 0.73, 0.38), (s * 0.24, 0.72, 0.37), 'head'); A.ell('ear' + n, (s * 0.178, 0.722, 0.375), (0.075, 0.024, 0.042), d if s > 0 else w, (0, 0, -s * 0.15), 0.012)
        A.bit('head', 'c', (s * 0.075, 0.77, 0.38), (0.026, 0.085, 0.026), '#efe0be', (0, 0, -s * 0.45), (7, 1))
        A.eye(s, n, (s * 0.03, 0.67, 0.43), (s * 0.6, 0.12, 1), 0.024, white='#ffffff'); A.bit('head', 's', (s * 0.038, 0.612, 0.588), (0.012, 0.014, 0.007), '#a86a68', seg=(7, 5))
    A.both(s_); A.bit('neck', 'y', (0, 0.545, 0.308), (0.142, 0.018, 0.142), '#c9573f', (0.75, 0, 0), (16, 1)); A.bit('neck', 's', (0, 0.455, 0.44), (0.034, 0.038, 0.03), '#ffd24a', seg=(9, 6))
    quad_clips(A, drop=0.225, graze=(1.0, 0.4), tail=('tail1', 'tail2'), wag=1, ears=(('earL', 1), ('earR', -1)), rest=(0.3, 0.3), flank=((0.0, 0.8), (0.05, 0.9)), walk=0.8, amp=0.42, perk=0)
    return A


def equine(name, c, belly, mane, muzzle, saddle, ear, ew, spot=None):
    """Burro y caballo: silla a la misma altura que las monturas de siempre (el jinete se coloca ahí; ver SEAT_Y en Mount.jsx)."""
    A = Animal(name, 1900, 0.05, 0.022)
    quad(A, h=0.67, lz=0.36, rx=0.19, ry=0.19, leg=0.56, zf=0.29, zb=-0.31, x=0.11, fat=0.055, color=c, foot=hoof(A, mane, 0.062, 0.04), neck=((0, 0.75, 0.33), (0, 1.02, 0.5)), head=((0, 1.02, 0.5), (0, 1.22, 0.53)), belly=belly)
    A.tube('neck', (0, 0.72, 0.31), (0, 1.04, 0.5), 0.145, 0.095, c)
    A.ell('head', (0, 1.08, 0.55), (0.112, 0.12, 0.13), c); A.tube('head', (0, 1.06, 0.58), (0, 0.975, 0.75), 0.095, 0.072, c); A.ell('head', (0, 0.965, 0.77), (0.085, 0.072, 0.08), muzzle, k=0.025)
    if spot: A.paint((0, 1.12, 0.69), (0.035, 0.09, 0.1), spot)
    for i in range(6):  # crin: mechones solapados
        t = i / 5; A.ell('neck' if t < 0.75 else 'head', (0, 0.93 + t * 0.26, 0.31 + t * 0.19), (0.032, 0.075, 0.05), mane, (0.5, 0, 0), 0.012)
    A.ell('head', (0, 1.2, 0.57), (0.045, 0.04, 0.07), mane, (0.5, 0, 0), 0.012)
    A.bone('tail1', (0, 0.76, -0.47), (0, 0.58, -0.57), 'body'); A.bone('tail2', (0, 0.58, -0.57), (0, 0.36, -0.57), 'tail1')
    if name == 'donkey': A.tube('tail1', (0, 0.76, -0.46), (0, 0.58, -0.57), 0.028, 0.02, c); A.tube('tail2', (0, 0.58, -0.57), (0, 0.47, -0.57), 0.02, 0.018, c); A.ell('tail2', (0, 0.42, -0.57), (0.038, 0.08, 0.038), mane, k=0.012)
    else: A.tube('tail1', (0, 0.76, -0.46), (0, 0.58, -0.57), 0.04, 0.06, mane, 0.02); A.tube('tail2', (0, 0.58, -0.57), (0, 0.34, -0.56), 0.06, 0.02, mane)
    def s_(s, n):
        A.bone('ear' + n, (s * 0.055, 1.17, 0.5), (s * 0.095, 1.17 + ear * 2, 0.48), 'head'); A.ell('ear' + n, (s * 0.078, 1.16 + ear, 0.49), (ew, ear, 0.022), c, (-0.08, 0, -s * 0.16), 0.014); A.bit('ear' + n, 's', (s * 0.079, 1.165 + ear, 0.507), (ew * 0.58, ear * 0.75, 0.009), belly, (-0.08, 0, -s * 0.16), (7, 6))
        A.eye(s, n, (s * 0.02, 1.09, 0.58), (s * 0.95, 0.2, 0.75), 0.026, white=belly if name == 'donkey' else None); A.bit('head', 's', (s * 0.034, 0.985, 0.838), (0.011, 0.014, 0.008), '#5a4642', seg=(7, 5))
    A.both(s_)
    # silla, manta, cincha y riendas
    A.bit('body', 'y', (0, 0.845, -0.03), (0.2, 0.028, 0.2), '#efe2c8', seg=(12, 1)); A.bit('body', 's', (0, 0.88, -0.03), (0.165, 0.045, 0.18), saddle, seg=(12, 7)); A.bit('body', 's', (0, 0.915, -0.19), (0.13, 0.05, 0.035), saddle, seg=(10, 6)); A.bit('body', 's', (0, 0.925, 0.13), (0.045, 0.05, 0.035), saddle, seg=(8, 6))
    A.both(lambda s, n: (A.bit('body', 's', (s * 0.19, 0.76, -0.02), (0.018, 0.12, 0.1), saddle, seg=(8, 6)), A.bit('body', 's', (s * 0.21, 0.6, 0.0), (0.012, 0.035, 0.04), '#d9b45a', seg=(8, 5))))
    A.bit('head', 'y', (0, 1.008, 0.685), (0.094, 0.011, 0.094), saddle, (2.03, 0, 0), (14, 1))
    quad_clips(A, drop=0.42, graze=(1.15, 0.3), tail=('tail1', 'tail2'), wag=1, ears=(('earL', -1), ('earR', 1)), rest=(0.35, 0.35), flank=((-0.1, 0.8), (0.1, 0.95)), walk=0.55, amp=0.55, bob=0.045, perk=0.2)
    return A


def donkey(): return equine('donkey', '#a29890', '#ece4d8', '#54473f', '#f0e8dc', '#c9573f', 0.145, 0.042)
def horse(): return equine('horse', '#9a6440', '#c08a62', '#3c281e', '#7a4f36', '#4f7fbf', 0.07, 0.034, '#f6ecdc')


# ------------------------------------------------------------------ gallina
def chicken():
    A = Animal('chicken', 1200, 0.03, 0.015); w, d, r, o = '#fffaf0', '#f0dfc2', '#e5483f', '#f2a23c'
    A.bone('root', (0, 0, 0), (0, 0.1, 0)); A.bone('body', (0, 0.2, -0.08), (0, 0.2, 0.08), 'root'); A.bone('neck', (0, 0.26, 0.1), (0, 0.36, 0.15), 'body'); A.bone('head', (0, 0.36, 0.15), (0, 0.48, 0.16), 'neck')
    A.ell('body', (0, 0.215, -0.01), (0.135, 0.13, 0.17), w); A.tube('neck', (0, 0.25, 0.08), (0, 0.39, 0.15), 0.095, 0.075, w); A.ell('head', (0, 0.41, 0.155), (0.082, 0.082, 0.082), w)
    A.bone('tail1', (0, 0.27, -0.14), (0, 0.4, -0.25), 'body')
    for x, a in ((0, 0), (0.045, 0.3), (-0.045, -0.3)): A.ell('tail1', (x, 0.345, -0.2), (0.022, 0.105, 0.05), d if x else w, (-0.65, 0, -a), 0.012)
    for i, (z, h) in enumerate(((0.205, 0.022), (0.165, 0.03), (0.122, 0.024))): A.bit('head', 's', (0, 0.49 + h * 0.3, z), (0.013, h, 0.024), r, seg=(8, 5))
    A.bit('head', 'c', (0, 0.4, 0.222), (0.026, 0.06, 0.02), o, (PI / 2 + 0.1, 0, 0), (6, 1)); A.bit('head', 's', (0, 0.355, 0.22), (0.015, 0.026, 0.012), r, seg=(7, 5))
    def s_(s, n):
        A.bone('wing' + n, (s * 0.11, 0.27, 0.05), (s * 0.15, 0.2, -0.1), 'body'); A.ell('wing' + n, (s * 0.135, 0.22, -0.025), (0.026, 0.075, 0.115), d, (0.35, 0, s * 0.1), 0.008)
        A.eye(s, n, (s * 0.01, 0.42, 0.16), (s * 0.9, 0.1, 0.75), 0.015)
        A.bone('F' + n + '1', (s * 0.05, 0.12, 0.01), (s * 0.05, 0.06, 0.02), 'body'); A.bone('F' + n + '2', (s * 0.05, 0.06, 0.02), (s * 0.05, 0.01, 0.01), 'F' + n + '1')
        A.bit('F' + n + '1', 'y', (s * 0.05, 0.09, 0.012), (0.011, 0.035, 0.011), o, seg=(6, 1)); A.bit('F' + n + '2', 'y', (s * 0.05, 0.035, 0.014), (0.01, 0.035, 0.01), o, seg=(6, 1))
        for a in (-0.5, 0, 0.5): A.bit('F' + n + '2', 's', (s * 0.05 + math.sin(a) * 0.026, 0.008, 0.014 + math.cos(a) * 0.028), (0.01, 0.008, 0.03), o, (0, a, 0), (6, 4))
    A.both(s_)
    fly = lambda p, a, b=0: p.update(wingL=(b, 0, a), wingR=(b, 0, -a)) or p
    def idle(u):
        k = lambda *t: sum(hold(u, x, x + 0.02, x + 0.13, x + 0.15) for x in t); l = 0.7 * (k(0.1, 0.62) - k(0.32)); p = {'body': (S(u, 2) * 0.02,), 'neck': (0, l * 0.4), 'head': (0.1 * k(0.45), l, 0.2 * k(0.45)), 'tail1': (S(u, 2) * 0.05,)}
        return fly(eyes(p, blink(u, 0.3, 0.58, 0.85)), 0.03 + 0.5 * abs(S(u, 14)) * hold(u, 0.8, 0.83, 0.92, 0.95))
    def walk(u): return fly({'FL1': (S(u) * 0.75,), 'FR1': (-S(u) * 0.75,), 'FL2': (max(0, S(u, 1, 0.25)) * 0.9,), 'FR2': (max(0, S(u, 1, 0.75)) * 0.9,), 'body': (0.05, 0, S(u) * 0.07, 0, abs(S(u)) * 0.012, 0), 'neck': (S(u, 2) * 0.2,), 'head': (-S(u, 2) * 0.17,), 'tail1': (0, 0, S(u) * 0.12)}, 0.05)
    def eat(u):
        w_ = hold(u, 0, 0.1, 0.9, 1); pk = max(0, S(u, 6)) ** 2 * hold(u, 0.08, 0.12, 0.86, 0.92); return fly(eyes({'body': (0.5 * w_ + 0.12 * pk, S(u, 1) * 0.1 * w_), 'FL1': (-0.5 * w_,), 'FR1': (-0.5 * w_,), 'neck': (0.55 * w_ + 0.5 * pk,), 'head': (0.35 * w_ + 0.25 * pk,), 'tail1': (0.15 * pk,)}, blink(u, 0.5)), 0.08 * w_)
    def sleep(u): return fly(eyes({'body': (S(u, 2) * 0.02, 0, 0, 0, -0.075 + S(u, 2) * 0.004, 0), 'FL1': (-1.3,), 'FR1': (-1.3,), 'FL2': (1.3,), 'FR2': (1.3,), 'neck': (-0.35, 0.5), 'head': (0.5, 0.6, 0.1), 'tail1': (-0.1,)}, SHUT), 0.1 + S(u, 2) * 0.02)
    def scratch(u):
        w_ = hold(u, 0, 0.15, 0.85, 1); q = S(u, 9) * hold(u, 0.18, 0.25, 0.75, 0.82); p = {'body': (0, 0, -0.08 * w_), 'neck': (0.2 * w_, 0.9 * w_), 'head': ((0.45 + q * 0.18) * w_, 1.0 * w_), 'tail1': (0, 0, q * 0.12)}; p = fly(eyes(p, 1 - 0.6 * w_), 0); p['wingL'] = (0, 0, (0.55 + q * 0.12) * w_); return p
    def happy(u):
        w_ = hold(u, 0, 0.1, 0.9, 1); j = abs(S(u, 1.5)) * w_; return fly(eyes({'body': (-0.15 * j, 0, S(u, 3) * 0.08 * w_, 0, 0.12 * j, 0), 'FL1': (0.5 * j,), 'FR1': (0.5 * j,), 'neck': (-0.2 * w_,), 'tail1': (0, 0, S(u, 5) * 0.25 * w_)}, 1 - 0.7 * w_), (0.6 + 0.6 * S(u, 8)) * w_)
    A.clip('idle', 5, idle, 12); A.clip('walk', 0.42, walk, 20); A.clip('eat', 4, eat, 14); A.clip('sleep', 4, sleep, 3); A.clip('scratch', 2.6, scratch, 18); A.clip('happy', 1.4, happy, 22)
    return A


# ------------------------------------------------------------------ fauna austral
def kangaroo():
    A = Animal('kangaroo', 1900, 0.045, 0.021); c, b, d = '#c98f5e', '#f3dfbf', '#8f6242'
    A.bone('root', (0, 0, 0), (0, 0.2, 0)); A.bone('body', (0, 0.46, -0.1), (0, 0.66, 0.0), 'root'); A.bone('chest', (0, 0.66, 0.0), (0, 0.9, 0.09), 'body'); A.bone('neck', (0, 0.9, 0.09), (0, 1.07, 0.14), 'chest'); A.bone('head', (0, 1.07, 0.14), (0, 1.27, 0.17), 'neck')
    A.ell('body', (0, 0.5, -0.06), (0.185, 0.23, 0.2), c, (0.35, 0, 0)); A.ell('chest', (0, 0.74, 0.03), (0.135, 0.19, 0.125), c, (0.3, 0, 0)); A.tube('neck', (0, 0.86, 0.07), (0, 1.08, 0.14), 0.088, 0.072, c)
    A.paint((0, 0.56, 0.2), (0.12, 0.4, 0.19), b); A.ell('body', (0, 0.5, 0.125), (0.115, 0.115, 0.05), b, (0.15, 0, 0), 0.02); A.bit('body', 's', (0, 0.585, 0.165), (0.088, 0.016, 0.02), d, (0.3, 0, 0), (12, 5))
    A.ell('head', (0, 1.16, 0.17), (0.108, 0.105, 0.115), c); A.tube('head', (0, 1.135, 0.23), (0, 1.1, 0.34), 0.078, 0.05, c); A.paint((0, 1.06, 0.32), (0.07, 0.06, 0.14), b); A.bit('head', 's', (0, 1.128, 0.385), (0.032, 0.024, 0.018), '#3a2a26')
    A.bone('tail1', (0, 0.4, -0.22), (0, 0.2, -0.46), 'body'); A.bone('tail2', (0, 0.2, -0.46), (0, 0.07, -0.74), 'tail1'); A.bone('tail3', (0, 0.07, -0.74), (0, 0.045, -1.02), 'tail2')
    A.tube('tail1', (0, 0.42, -0.18), (0, 0.2, -0.46), 0.11, 0.075, c, 0.06); A.tube('tail2', (0, 0.2, -0.46), (0, 0.075, -0.74), 0.075, 0.052, c); A.tube('tail3', (0, 0.075, -0.74), (0, 0.045, -1.0), 0.052, 0.032, d)
    def s_(s, n):
        x = s * 0.155
        A.bone('B' + n + '1', (x, 0.46, -0.06), (x, 0.28, 0.1), 'body'); A.bone('B' + n + '2', (x, 0.28, 0.1), (x, 0.08, -0.12), 'B' + n + '1'); A.bone('B' + n + '3', (x, 0.05, -0.12), (x, 0.04, 0.2), 'B' + n + '2')
        A.ell('B' + n + '1', (x, 0.37, 0.0), (0.085, 0.17, 0.13), c, (-0.75, 0, 0), 0.03); A.tube('B' + n + '2', (x, 0.27, 0.09), (x, 0.08, -0.11), 0.058, 0.04, c, 0.02); A.tube('B' + n + '3', (x, 0.048, -0.12), (x, 0.036, 0.19), 0.046, 0.036, d, 0.015)
        A.bone('F' + n + '1', (s * 0.12, 0.8, 0.09), (s * 0.145, 0.68, 0.15), 'chest'); A.bone('F' + n + '2', (s * 0.145, 0.68, 0.15), (s * 0.12, 0.6, 0.25), 'F' + n + '1')
        A.tube('F' + n + '1', (s * 0.115, 0.8, 0.08), (s * 0.145, 0.68, 0.15), 0.045, 0.032, c, 0.015); A.tube('F' + n + '2', (s * 0.145, 0.68, 0.15), (s * 0.12, 0.605, 0.24), 0.031, 0.026, c, 0.01); A.ell('F' + n + '2', (s * 0.115, 0.588, 0.262), (0.028, 0.032, 0.032), d, k=0.01)
        A.bone('ear' + n, (s * 0.055, 1.24, 0.15), (s * 0.11, 1.45, 0.13), 'head'); A.ell('ear' + n, (s * 0.088, 1.335, 0.14), (0.04, 0.12, 0.02), c, (-0.08, 0, -s * 0.26), 0.014); A.bit('ear' + n, 's', (s * 0.09, 1.34, 0.156), (0.024, 0.09, 0.008), '#f2b9a6', (-0.08, 0, -s * 0.26), (8, 6))
        A.eye(s, n, (s * 0.02, 1.17, 0.19), (s * 0.85, 0.12, 0.85), 0.024)
    A.both(s_)
    ear = lambda p, u, *t: p.update(earL=(0, 0.6 * sum(max(0, 1 - abs(u - x) / 0.04) for x in t), 0), earR=(0, -0.6 * sum(max(0, 1 - abs(u - x - 0.09) / 0.04) for x in t), 0)) or p
    def idle(u):
        l = 0.55 * (hold(u, 0.2, 0.25, 0.4, 0.45) - hold(u, 0.6, 0.65, 0.8, 0.85)); up = hold(u, 0.18, 0.25, 0.8, 0.87)
        return ear(eyes({'body': (-0.06 * up,), 'chest': (S(u, 3) * 0.015 - 0.08 * up,), 'neck': (-0.05 * up, l * 0.4), 'head': (0.1 * up, l), 'tail1': (0.06 * up, S(u) * 0.06), 'tail2': (0, S(u, 1, -0.1) * 0.1), 'tail3': (0, S(u, 1, -0.2) * 0.14), 'FL1': (S(u, 3) * 0.04,), 'FR1': (S(u, 3, 0.1) * 0.04,)}, blink(u, 0.19, 0.5, 0.92)), u, 0.3, 0.7)
    def hop(u):  # un salto por ciclo: el impulso va de 0 a 0,18, el aire hasta 0,86 y el resto amortigua (la altura la pone el juego)
        a = hold(u, 0.06, 0.24, 0.5, 0.78); f = hold(u, 0.5, 0.74, 0.86, 1.0); q = 1 - hold(u, 0.0, 0.14, 0.84, 1.0)
        p = {'body': (0.34 + 0.16 * a - 0.12 * f, 0, 0, 0, -0.07 * q, 0), 'chest': (0.1,), 'neck': (-0.22 - 0.12 * a,), 'head': (-0.1 + 0.05 * f,), 'tail1': (0.1 - 0.42 * a + 0.3 * f,), 'tail2': (0.12 - 0.3 * a + 0.2 * f,), 'tail3': (0.1 - 0.2 * a,)}
        for d_ in 'LR': p[f'B{d_}1'] = (-0.3 + 1.15 * a - 0.65 * f + 0.1 * q,); p[f'B{d_}2'] = (-0.35 * a + 0.35 * f,); p[f'B{d_}3'] = (0.85 * a - 0.45 * f - 0.1 * q,); p[f'F{d_}1'] = (0.35 - 0.25 * f,); p[f'F{d_}2'] = (-0.35,); p['ear' + d_] = (-0.45 * a,)
        return p
    def eat(u):
        w = hold(u, 0, 0.16, 0.84, 1); m = max(0, S(u, 8)) * hold(u, 0.16, 0.2, 0.8, 0.84); p = {'body': (0.62 * w, 0, 0, 0, -0.05 * w, 0), 'chest': (0.72 * w,), 'neck': (0.35 * w,), 'head': (-0.1 * w + m * 0.12, 0, S(u, 2) * 0.06 * w), 'tail1': (-0.5 * w,), 'tail2': (-0.1 * w,)}
        for d_ in 'LR': p[f'B{d_}1'] = (-0.62 * w,); p[f'F{d_}1'] = (-1.0 * w,); p[f'F{d_}2'] = (0.45 * w,)
        return ear(eyes(p, blink(u, 0.4, 0.7)), u, 0.35, 0.6)
    def sleep(u):  # tumbado de costado, como duermen de verdad
        p = {'body': (0.15, 0.2, 1.32, 0.05, -0.33 + S(u, 2) * 0.004, 0), 'chest': (0.1 + S(u, 2) * 0.02, 0, 0.05), 'neck': (0.25, 0, 0.1), 'head': (0.2, 0, 0.12), 'tail1': (0.2, -0.12, 0), 'tail2': (-0.25, -0.05), 'tail3': (-0.3,)}
        for d_ in 'LR': p[f'B{d_}1'] = (0.15,); p[f'B{d_}2'] = (-0.2,); p[f'B{d_}3'] = (0.5,); p[f'F{d_}1'] = (0.2,)
        return eyes(p, SHUT)
    def scratch(u):  # se rasca la barriga con la manita
        w = hold(u, 0, 0.15, 0.85, 1); q = S(u, 9) * hold(u, 0.16, 0.22, 0.78, 0.84); return ear(eyes({'body': (-0.12 * w,), 'chest': (-0.05 * w, 0, 0.05 * w), 'head': (0.3 * w, 0.1 * w, 0.14 * w), 'FL1': ((0.45 + q * 0.1) * w, 0, -0.35 * w), 'FL2': ((0.75 - q * 0.35) * w, 0, -0.35 * w), 'FR1': (0.1 * w, 0, 0.15 * w), 'tail1': (0.1 * w, S(u, 2) * 0.05)}, 1 - 0.7 * w), u, 0.5)
    def happy(u):
        w = hold(u, 0, 0.1, 0.9, 1); j = abs(S(u, 1.5)) * w; p = {'body': (0.05 * j, 0, 0, 0, 0.2 * j, 0), 'head': (-0.15 * w, 0, S(u, 3) * 0.12 * w), 'tail1': (-0.25 * j, S(u, 3) * 0.2 * w), 'tail2': (-0.2 * j,)}
        for d_, s in (('L', 1), ('R', -1)): p[f'B{d_}1'] = (0.5 * j,); p[f'B{d_}2'] = (-0.3 * j,); p[f'B{d_}3'] = (0.7 * j,); p[f'F{d_}1'] = ((-0.9 + 0.3 * S(u, 6)) * w, 0, s * 0.35 * w)
        return eyes(p, 1 - 0.75 * w)
    A.clip('idle', 6, idle, 7); A.clip('walk', 0.72, hop, 22); A.clip('eat', 5.5, eat, 9); A.clip('sleep', 4, sleep, 3); A.clip('scratch', 3, scratch, 18); A.clip('happy', 1.6, happy, 16)
    return A


def koala():
    """Origen a la altura del culete, abrazado a un tronco que queda justo detrás (−Z): así se coloca en Austral.jsx."""
    A = Animal('koala', 1700, 0.035, 0.017); c, w, n_ = '#a9aebb', '#f5f1ea', '#352b31'
    A.bone('root', (0, 0, 0), (0, 0.06, 0)); A.bone('body', (0, 0.05, 0.02), (0, 0.18, 0.03), 'root'); A.bone('head', (0, 0.24, 0.05), (0, 0.42, 0.07), 'body')
    A.ell('body', (0, 0.13, 0.03), (0.145, 0.155, 0.135), c); A.paint((0, 0.12, 0.17), (0.1, 0.14, 0.1), w)
    A.ell('head', (0, 0.34, 0.08), (0.165, 0.14, 0.135), c); A.bit('head', 's', (0, 0.325, 0.215), (0.04, 0.058, 0.032), n_, seg=(10, 7)); A.paint((0, 0.255, 0.2), (0.075, 0.04, 0.09), w)
    def s_(s, n):
        A.bone('ear' + n, (s * 0.13, 0.4, 0.05), (s * 0.23, 0.48, 0.05), 'head'); A.ell('ear' + n, (s * 0.175, 0.435, 0.05), (0.088, 0.088, 0.04), c, k=0.015); A.ell('ear' + n, (s * 0.178, 0.43, 0.078), (0.056, 0.056, 0.025), w, k=0.008); A.bit('ear' + n, 's', (s * 0.172, 0.425, 0.098), (0.034, 0.036, 0.008), '#eec3c0', seg=(8, 5))
        A.bone('F' + n + '1', (s * 0.12, 0.2, 0.04), (s * 0.19, 0.17, -0.06), 'body'); A.bone('F' + n + '2', (s * 0.19, 0.17, -0.06), (s * 0.1, 0.2, -0.18), 'F' + n + '1')
        A.tube('F' + n + '1', (s * 0.11, 0.2, 0.05), (s * 0.18, 0.17, -0.05), 0.052, 0.045, c, 0.015); A.tube('F' + n + '2', (s * 0.18, 0.17, -0.05), (s * 0.12, 0.2, -0.17), 0.043, 0.036, c, 0.012); A.ell('F' + n + '2', (s * 0.105, 0.205, -0.19), (0.036, 0.034, 0.03), n_, k=0.008)
        A.bone('B' + n + '1', (s * 0.1, 0.05, 0.05), (s * 0.18, 0.05, 0.02), 'body'); A.tube('B' + n + '1', (s * 0.1, 0.04, 0.05), (s * 0.18, 0.045, 0.02), 0.07, 0.055, c, 0.02); A.tube('B' + n + '1', (s * 0.18, 0.04, 0.02), (s * 0.13, 0.02, -0.13), 0.048, 0.036, c, 0.015); A.ell('B' + n + '1', (s * 0.12, 0.02, -0.16), (0.036, 0.032, 0.032), n_, k=0.008)
        A.eye(s, n, (s * 0.04, 0.35, 0.08), (s * 0.38, 0.06, 1), 0.017)
    A.both(s_)
    def base(u, k): return eyes({'body': (S(u, 2) * 0.02, 0, 0, 0, S(u, 2) * 0.003, 0), 'head': (0.03 + S(u, 2) * 0.02,)}, k)
    def idle(u): p = base(u, blink(u, 0.2, 0.5, 0.56, 0.9)); l = 0.4 * (hold(u, 0.2, 0.32, 0.42, 0.52) - hold(u, 0.6, 0.7, 0.8, 0.9)); p['head'] = (0.03, l, l * 0.25); p['earL'] = p['earR'] = (0, 0.4 * max(0, 1 - abs(u - 0.4) / 0.04), 0); return p
    def eat(u):  # se lleva una hoja a la boca y mastica
        w = hold(u, 0, 0.15, 0.85, 1); p = base(u, 1 - 0.35 * w); g = hold(u, 0.1, 0.2, 0.3, 0.4) + hold(u, 0.5, 0.6, 0.7, 0.8); p['head'] = (0.12 * g + max(0, S(u, 10)) * 0.07 * w, 0.12 * w, 0.06 * w); p['FL1'] = (-0.35 * g, 1.35 * w, 0.25 * g); p['FL2'] = (0, (0.55 + 0.6 * g) * w, 0.5 * g); return p
    def sleep(u): p = base(u, SHUT); p['head'] = (0.3 + S(u, 2) * 0.03, 0.12, 0.2); p['body'] = (0.05, 0, 0.06, 0, S(u, 2) * 0.004, 0); return p
    def scratch(u): w = hold(u, 0, 0.18, 0.82, 1); q = S(u, 8) * hold(u, 0.2, 0.26, 0.74, 0.8); p = base(u, 1 - 0.8 * w); p['head'] = (0.05, 0.1 * w, (-0.22 + q * 0.03) * w); p['FL1'] = (-0.6 * w, 1.2 * w, 0.7 * w); p['FL2'] = ((-0.2 + q * 0.25) * w, 0.3 * w, (0.9 + q * 0.2) * w); return p
    def happy(u): w = hold(u, 0, 0.12, 0.88, 1); p = base(u, 1 - 0.8 * w); p['head'] = (-0.12 * w, 0, S(u, 3) * 0.17 * w); p['body'] = (0, 0, S(u, 3) * 0.07 * w, 0, abs(S(u, 3)) * 0.015 * w, 0); p['earL'] = (0, 0, S(u, 6) * 0.2 * w); p['earR'] = (0, 0, -S(u, 6) * 0.2 * w); return p
    A.clip('idle', 6, idle, 6); A.clip('walk', 1.2, idle, 4); A.clip('eat', 6, eat, 9); A.clip('sleep', 4, sleep, 3); A.clip('scratch', 3, scratch, 16); A.clip('happy', 1.8, happy, 14)
    return A


def quokka():
    A = Animal('quokka', 1500, 0.035, 0.017); c, b, d = '#b5835a', '#ecd4ad', '#83593f'
    quad(A, h=0.2, lz=0.13, rx=0.13, ry=0.145, leg=0.16, zf=0.09, zb=-0.07, x=0.085, fat=0.032, color=c, foot=lambda s, bo, x, z: A.ell(bo, (x, 0.026, z + (0.05 if z < 0 else 0.015)), (0.036, 0.027, 0.085 if z < 0 else 0.042), d, k=0.01), neck=((0, 0.27, 0.05), (0, 0.33, 0.08)), head=((0, 0.33, 0.08), (0, 0.5, 0.11)), belly=b)
    A.ell('chest', (0, 0.26, 0.05), (0.105, 0.12, 0.1), c); A.paint((0, 0.2, 0.17), (0.085, 0.14, 0.1), b)
    A.ell('head', (0, 0.42, 0.115), (0.128, 0.115, 0.125), c); A.ell('head', (0, 0.385, 0.21), (0.078, 0.052, 0.055), '#deb68a', k=0.03); A.bit('head', 's', (0, 0.42, 0.262), (0.027, 0.019, 0.015), '#33272a')
    for x0, y0, a in ((-0.044, 0.383, -0.75), (-0.016, 0.366, -0.25), (0.016, 0.366, 0.25), (0.044, 0.383, 0.75)): A.bit('head', 's', A.surf((x0, y0, 0.15), (x0 * 3, 0, 1))[0], (0.019, 0.007, 0.007), '#4a3036', (0, x0 * 9, a), (6, 4))  # la sonrisa
    A.bone('tail1', (0, 0.12, -0.17), (0, 0.05, -0.32), 'body'); A.tube('tail1', (0, 0.13, -0.15), (0, 0.045, -0.34), 0.034, 0.016, d)
    def s_(s, n):
        A.bone('ear' + n, (s * 0.075, 0.5, 0.08), (s * 0.115, 0.59, 0.07), 'head'); A.ell('ear' + n, (s * 0.092, 0.53, 0.08), (0.046, 0.055, 0.022), c, (0, 0, -s * 0.3), 0.012); A.bit('ear' + n, 's', (s * 0.092, 0.53, 0.1), (0.028, 0.035, 0.007), '#eeb6a6', (0, 0, -s * 0.3), (8, 5))
        A.eye(s, n, (s * 0.02, 0.44, 0.13), (s * 0.58, 0.12, 1), 0.021); A.bit('head', 's', (s * 0.088, 0.385, 0.205), (0.02, 0.013, 0.008), '#f2a690', (0, s * 0.8, 0), (8, 4))
    A.both(s_)
    quad_clips(A, drop=0.05, graze=(0.75, 0.35), tail=('tail1',), wag=0.5, ears=(('earL', -1), ('earR', 1)), lie=((-0.9, 0.7), (-0.3, 0.3)), rest=(0.4, 0.25), sit=dict(pitch=0.35, drop=0.02, leg=(-1.45, 0.9)), perk=0)
    def hop(u):
        j = max(0, S(u, 0.5)); q = S(u, 1); r = fold((-0.4 * q, 0.3 * j), (0.8 * q, 0.2 * j)); r['body'] = (0.1 - 0.22 * q, 0, 0, 0, 0.02 * j, 0); r['head'] = (0.18 * q,); r['earL'] = r['earR'] = (-0.3 * j,); r['tail1'] = (-0.4 * j,); return r
    A.clips = [c_ for c_ in A.clips if c_[0] != 'walk']; A.clip('walk', 0.4, hop, 20)
    return A


def wombat():
    A = Animal('wombat', 1500, 0.05, 0.02); c, b, d = '#9d7c62', '#c8a98c', '#6f5443'
    quad(A, h=0.235, lz=0.25, rx=0.19, ry=0.165, leg=0.17, zf=0.17, zb=-0.2, x=0.115, fat=0.056, color=c, cb=d, foot=paw(A, d, 0.055), neck=((0, 0.27, 0.2), (0, 0.3, 0.27)), head=((0, 0.3, 0.27), (0, 0.46, 0.3)), belly=b)
    A.ell('head', (0, 0.32, 0.33), (0.145, 0.13, 0.14), c); A.ell('head', (0, 0.28, 0.44), (0.085, 0.066, 0.065), b, k=0.035); A.bit('head', 's', (0, 0.312, 0.5), (0.044, 0.028, 0.018), '#3a2a2c')
    A.bone('tail1', (0, 0.2, -0.38), (0, 0.17, -0.43), 'body'); A.ell('tail1', (0, 0.2, -0.37), (0.03, 0.03, 0.035), c)
    def s_(s, n):
        A.bone('ear' + n, (s * 0.09, 0.42, 0.29), (s * 0.13, 0.5, 0.28), 'head'); A.ell('ear' + n, (s * 0.103, 0.445, 0.29), (0.04, 0.048, 0.022), c, (0, 0, -s * 0.35), 0.012); A.bit('ear' + n, 's', (s * 0.103, 0.447, 0.311), (0.023, 0.03, 0.006), '#dcae9c', (0, 0, -s * 0.35), (8, 5))
        A.eye(s, n, (s * 0.04, 0.335, 0.34), (s * 0.62, 0.12, 1), 0.019)
    A.both(s_)
    quad_clips(A, drop=0.1, graze=(0.4, 0.3), tail=('tail1',), wag=0.5, ears=(('earL', -1), ('earR', 1)), lie=((-1.4, 0.2), (-1.2, 1.9)), rest=(0.2, 0.05), sit=dict(pitch=0.4, drop=0.04, leg=(-1.4, 0.7)), walk=0.6, amp=0.5, perk=0)
    return A


ALL = [chicken, rabbit, cat, dog, sheep, cow, donkey, horse, kangaroo, koala, quokka, wombat]


def main(argv):
    blend = None
    if '--blend' in argv: i = argv.index('--blend'); blend = argv[i + 1]; argv = argv[:i] + argv[i + 2:]; os.makedirs(blend, exist_ok=True)
    os.makedirs(OUT, exist_ok=True)
    for f in [f for f in ALL if not argv or f.__name__ in argv]:
        A = f(); ob, arm, nv, nt = A.build(); path = os.path.abspath(os.path.join(OUT, A.name + '.glb'))
        if blend: bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(os.path.join(blend, A.name + '.blend')))
        bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_materials='NONE', export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True, export_all_vertex_colors=False, export_texcoords=False,
                                  export_animation_mode='ACTIONS', export_force_sampling=False, export_optimize_animation_size=True, export_skins=True, export_def_bones=False, export_yup=True)
        compacta(path)
        print(f'>> {A.name}: {nv} vértices, {nt} triángulos, {len(A.bones)} huesos, {os.path.getsize(path) / 1024:.0f} KB', flush=True)


if __name__ == '__main__': main(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [a for a in sys.argv[1:]])
