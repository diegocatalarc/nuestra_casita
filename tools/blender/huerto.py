"""Los cultivos del huerto en cuatro fases: 0 brote, 1 joven, 2 casi (flor o fruto verde), 3 maduro. → src/assets/places/huerto.glb

Uso: python tools/blender/huerto.py [--blend carpeta]. Cada planta es una función `planta(p, fase)`; el nombre de la malla es `<id del cultivo><fase>`.
"""
import math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
import bpy, numpy as np
import fachadas as F
from lugares import Obra, V
from multiprocessing import get_context
TAU = math.tau


def dirv(a, el): return V(math.cos(a) * math.cos(el), math.sin(el), math.sin(a) * math.cos(el))


def leaf(p, c, a, el, L, W, col, droop=0.9, fold=0.25, n=4, wave=0.0, tip=0.0, tone=1.0):
    """Hoja curva con nervio: sale de c hacia el rumbo a con elevación el, y se vence por su peso."""
    c = V(*c); s = V(-math.sin(a), 0, math.cos(a)); q = []; e = el; o = c.copy()
    for i in range(n + 1):
        t = i / n; w = W * (math.sin(math.pi * min(1, t * 0.86 + 0.07)) ** 0.75) * (1 - tip * t); d = dirv(a, e); u = np.cross(s, d); u = u if u[1] > 0 else -u; k = fold * w + (wave * w * (-1) ** i); q.append((o + s * w / 2 + u * k, o.copy(), o - s * w / 2 + u * k, u)); o = o + d * L / n; e -= droop / n
    for (a0, m0, b0, u0), (a1, m1, b1, u1), t in zip(q, q[1:], np.linspace(0.72, 1.12, n)):
        for P, g in (([a0, m0, m1, a1], 1.0), ([m0, b0, b1, m1], 0.9)): p.tri(P, col, [tone * t * g] * 4, u0 + s * (0.25 if g == 1 else -0.25), 0.0)


def stem(p, pts, r, col='#6b9a45', n=5): p.tube([V(*x) for x in pts], r, col, n, caps=False)


def sprout(p, col='#86c556', h=0.12):
    stem(p, [(0, 0, 0), (0.005, h * 0.6, 0), (0, h, 0)], [0.016, 0.012, 0.01], '#a5d272')
    for a in (0.4, 0.4 + math.pi): leaf(p, (0, h, 0), a, 0.5, 0.13, 0.085, col, 0.9)


def lettuce(p, s):
    if s == 0: return sprout(p, '#9bd662')
    k = [0, 0.5, 0.78, 1][s]
    for ring, n, el, L, col in ((0, 8, 0.25, 0.3, '#5fa53e'), (1, 7, 0.75, 0.28, '#7fc04e'), (2, 6, 1.1, 0.24, '#a3d666'), (3, 5, 1.35, 0.19, '#c9ea8d')):
        if ring > s: continue
        for i in range(n): leaf(p, (0, 0.02 + ring * 0.015, 0), i / n * TAU + ring * 0.4, el, L * k, 0.24 * k, col, 1.0, 0.18, 5, 0.12)


def carrot(p, s):
    if s == 0: return sprout(p, '#7cc050')
    k = [0, 0.5, 0.8, 1][s]
    for i in range(4 + s * 2):
        a, e = i * 2.4, 1.25 - 0.35 * (i % 3) / 2; L = 0.42 * k * (0.85 + 0.1 * (i % 4)); pts = [V(0, 0.05, 0)]; ee = e
        for j in range(5): pts.append(pts[-1] + dirv(a, ee) * L / 5); ee -= 0.16
        stem(p, pts, 0.01, '#6aa544', 4)
        for j in range(1, 6):
            for sd in (-1, 1): leaf(p, pts[j], a + sd * (1.0 - j * 0.08), 0.35, 0.13 * k * (1.15 - j * 0.12), 0.045 * k, ['#5d9e3c', '#74b548'][(i + j) % 2], 0.5, 0.2, 2)
    if s >= 2: r = [0, 0, 0.055, 0.085][s]; p.lathe([(r * 0.9, -0.02), (r, 0.03), (r * 0.8, 0.065), (r * 0.3, 0.085), (0, 0.085)], 10, '#ef7d22'); p.tube([V(math.cos(t) * r * 0.98, 0.02, math.sin(t) * r * 0.98) for t in np.linspace(0, TAU, 11)], 0.006, '#c95f14', 3)


def bush_leaf(p, c, a, k, col): [leaf(p, V(*c) + dirv(a, 0.3) * 0.05 * k, a + d, 0.35, L * k, W * k, col, 0.9, 0.2, 3) for d, L, W in ((0, 0.2, 0.1), (0.9, 0.13, 0.07), (-0.9, 0.13, 0.07))]


def tomato(p, s):
    if s == 0: return sprout(p, '#6cb04a')
    H = [0, 0.32, 0.6, 0.72][s]; k = [0, 0.7, 0.95, 1.05][s]
    if s >= 1: stem(p, [(0.05, 0, 0.03), (0.05, H + 0.14, 0.03)], 0.017, '#b98a5a'); [p.tube([(0.05, y, 0.03), (0.0, y, 0.0)], 0.012, '#e6d3a8', 4) for y in (H * 0.4, H * 0.8)]
    stem(p, [(0, 0, 0), (0.02, H * 0.5, -0.01), (0, H, 0)], [0.026, 0.02, 0.014], '#5f8f3f')
    for i in range(4 + 2 * s): bush_leaf(p, (0, H * (0.22 + 0.78 * i / (3 + 2 * s)), 0), i * 2.4, k * (1.05 - 0.35 * i / (3 + 2 * s)), ['#4c8f3a', '#5fa446'][i % 2])
    if s >= 2:
        for i in range(6):
            a = i * 2.4 + 0.9; y = H * (0.25 + 0.1 * i); r = [0, 0, 0.045, 0.072][s] * (1 - 0.05 * i); c = V(math.cos(a) * 0.17, y, math.sin(a) * 0.17); col = ['#e23b26', '#ee5530', '#d92f22'][i % 3] if s == 3 else ['#a9cf5a', '#c8d95e'][i % 2]
            stem(p, [(0, y + 0.08, 0), c * [0.7, 1, 0.7] + V(0, 0.09, 0), c + V(0, r * 0.8, 0)], 0.007, '#5f8f3f', 3); p.ball(c, (r, r * 0.88, r), col, 10, 6); [leaf(p, c + V(0, r * 0.82, 0), j / 5 * TAU, 0.1, r * 0.95, r * 0.3, '#4c8f3a', 0.9, 0.1, 2) for j in range(5)]
    if s == 2: [flower5(p, (math.cos(a) * 0.12, H + 0.02, math.sin(a) * 0.12), 0.03, '#ffd94a') for a in (0.3, 2.2, 4.4)]


def flower5(p, c, r, col, mid='#ffcf3a'):
    c = V(*c)
    for i in range(5): leaf(p, c, i / 5 * TAU, 0.35, r * 1.3, r * 1.0, col, 0.5, 0.1, 2)
    p.ball(c + V(0, r * 0.25, 0), r * 0.35, mid, 6, 3)


def strawberry(p, s):
    if s == 0: return sprout(p, '#5fa94a')
    k = [0, 0.55, 0.85, 1][s]
    for i in range(5 + s * 2):
        a = i * 2.4; el = 1.0 - 0.3 * (i % 3); L = 0.17 * k; e = V(0, 0.02, 0) + dirv(a, el) * L; stem(p, [(0, 0.02, 0), e], 0.008, '#7aa850', 3)
        for d in (0, 1.25, -1.25): leaf(p, e, a + d, 0.25, 0.13 * k, 0.12 * k, ['#3f8a3a', '#529c43'][i % 2], 0.7, 0.22, 3, 0.06)
    if s == 2: [flower5(p, (math.cos(a) * 0.19, 0.2 + 0.02 * (i % 2), math.sin(a) * 0.19), 0.042, '#ffffff') for i, a in enumerate((0.5, 1.9, 3.3, 4.9))]
    if s == 3:
        for i in range(6):
            a = i / 6 * TAU + 0.3; c = V(math.cos(a) * 0.25, 0.085, math.sin(a) * 0.25); stem(p, [(math.cos(a) * 0.05, 0.12, math.sin(a) * 0.05), (math.cos(a) * 0.19, 0.21, math.sin(a) * 0.19), c + V(0, 0.06, 0)], 0.007, '#7aa850', 3)
            p.lathe([(0, -0.075), (0.028, -0.055), (0.052, -0.01), (0.056, 0.025), (0.035, 0.052), (0, 0.056)], 9, ['#e02a3c', '#ee3d48'][i % 2], c=c); [leaf(p, c + V(0, 0.052, 0), j / 6 * TAU, 0.15, 0.055, 0.03, '#4f9a3f', 0.8, 0.1, 2) for j in range(6)]
            for j in range(9): t = j * 2.4; y = -0.045 + 0.01 * j; rr = 0.057 * math.sqrt(max(0.1, 1 - (y / 0.085) ** 2)) * 0.97; p.ball(c + V(math.cos(t) * rr, y, math.sin(t) * rr), 0.005, '#ffe08a', 3, 2)


def rosehead(p, c, r, cols):
    c = V(*c)
    for ring, (n, el, k) in enumerate(((5, 0.35, 1.25), (5, 0.8, 1.1), (4, 1.15, 0.95), (3, 1.4, 0.8))):
        for i in range(n): leaf(p, c - V(0, r * 0.25, 0), i / n * TAU + ring * 0.65, el, r * k * 1.15, r * 1.25, cols[ring % len(cols)], 0.2 - ring * 0.25, 0.28, 3, tone=0.95 + 0.06 * ring)


def rose(p, s):
    if s == 0: return sprout(p, '#8f7a4a')
    H = [0, 0.26, 0.42, 0.48][s]; n = [0, 3, 5, 6][s]
    for i in range(n):
        a = i * 2.4; t = V(math.cos(a) * 0.17, H * (0.8 + 0.12 * (i % 3)), math.sin(a) * 0.17); stem(p, [(0, 0, 0), t * [0.55, 0.55, 0.55], t], [0.018, 0.013, 0.01], '#4d7a38')
        for j in range(4): q = t * (0.35 + 0.2 * j); [leaf(p, q, a + 1.4 * sd + j, 0.4, 0.13, 0.075, ['#3b7c37', '#4a8f3f'][j % 2], 0.7, 0.25, 3) for sd in (-1, 1)]
        if s == 2: p.ball(t + V(0, 0.025, 0), (0.026, 0.042, 0.026), '#d9486a', 7, 4); [leaf(p, t, j / 4 * TAU, 1.2, 0.05, 0.02, '#4d8f3f', 0, 0.1, 2) for j in range(4)]
        if s == 3: rosehead(p, t + V(0, 0.04, 0), 0.075 + 0.012 * (i % 2), ['#d4325a', '#e64a70', '#f0688a', '#f78fa8'])


def vine(p, s, k, big):
    for i in range(4 + s): a = i * 2.4 + 0.3; e = V(math.cos(a), 0, math.sin(a)) * 0.27 * k; stem(p, [(0, 0.02, 0), e * 0.5 + V(0, 0.13 * k, 0), e + V(0, 0.12 * k, 0)], 0.011, '#7aa850', 4); [leaf(p, e * 0.92 + V(0, 0.12 * k, 0), a + d, 0.15, big * k * L, big * k * 0.62, ['#4c9340', '#5fa64a'][i % 2], 0.9, 0.18, 3, 0.05) for d, L in ((0, 1), (1.0, 0.8), (-1.0, 0.8))]
    for a in (1.0, 3.9): p.tube([V(math.cos(a) * (0.2 + 0.03 * math.cos(t)), 0.05 + 0.007 * t, math.sin(a) * (0.2 + 0.03 * math.cos(t)) + 0.03 * math.sin(t)) for t in np.linspace(0, 12, 18)], 0.005, '#8fc05a', 3) if s >= 2 else None


def ribbed(p, c, r, h, n, depth, cols):
    c = V(*c); M = n * 4; m = 9; X = lambda i, j: (lambda f, a: V(math.cos(a), 0, math.sin(a)) * r * (math.cos(f) ** 0.75 + 0.02) * (1 - depth * (1 - abs(math.sin(a * n / 2))) ** 2) + V(0, math.sin(f) * h - (0.12 * h * max(0, math.sin(f)) ** 8), 0))(-math.pi / 2 + math.pi * j / m, i / M * TAU)
    for i in range(M):
        for j in range(m): q = [X(i, j), X(i + 1, j), X(i + 1, j + 1), X(i, j + 1)]; k = abs(math.sin((i + 0.5) / M * TAU * n / 2)); mid = sum(q) / 4; p.tri([c + x for x in q], cols[0] if k > 0.5 else cols[1], 0.82 + 0.28 * k * (0.6 + 0.4 * j / m), mid / [r * r, h * h, r * r], 0.0)


def pumpkin(p, s):
    if s == 0: return sprout(p, '#7bbd4a', 0.1)
    vine(p, s, [0, 0.65, 0.95, 1][s], 0.2)
    if s >= 2: r = [0, 0, 0.12, 0.25][s]; ribbed(p, (0.02, r * 0.72, 0.02), r, r * 0.74, 9, 0.16, ('#ee7f1f', '#d56612') if s == 3 else ('#b9cf5c', '#95b548')); p.tube([(0.02, r * 1.3, 0.02), (0.03, r * 1.55, 0.02), (0.08, r * 1.72, 0.03)], [0.034, 0.024, 0.028], '#7a8f3f', 6)
    if s == 2: flower5(p, (-0.2, 0.2, 0.1), 0.07, '#ffb52e')


def melon(p, s):
    if s == 0: return sprout(p, '#8ccb55', 0.1)
    vine(p, s, [0, 0.65, 0.95, 1][s], 0.18)
    if s >= 2: r = [0, 0, 0.1, 0.225][s]; ribbed(p, (0.02, r * 0.86, 0.02), r, r * 0.88, 10, 0.05, ('#8fd06a', '#3f8a3c') if s == 3 else ('#b5da7a', '#7fb350')); p.tube([(0.02, r * 1.66, 0.02), (0.05, r * 1.85, 0.04)], 0.014, '#7a8f3f', 5)
    if s == 2: flower5(p, (-0.2, 0.2, 0.1), 0.05, '#ffe04a')


def sunflower(p, s):
    if s == 0: return sprout(p, '#7bbd4a', 0.16)
    H = [0, 0.36, 0.78, 0.95][s]; stem(p, [(0, 0, 0), (0.015, H * 0.5, 0), (0, H, 0.01), (0, H + 0.05, 0.06)], [0.032, 0.026, 0.02, 0.018], '#6b9a45', 6)
    for i in range(2 + 2 * s): leaf(p, (0, H * (0.15 + 0.7 * i / (2 + 2 * s)), 0), i * 2.4, 0.55, 0.24 - 0.02 * i / 2, 0.17 - 0.012 * i, ['#4c9340', '#5fa64a'][i % 2], 1.3, 0.2, 4)
    if s >= 2:
        q = Obra('q', 1); R = [0, 0, 0.09, 0.15][s]
        if s == 3:
            for ring in (0, 1): [leaf(q, (math.cos(i / 15 * TAU + ring * 0.2) * R * 0.8, 0, math.sin(i / 15 * TAU + ring * 0.2) * R * 0.8), i / 15 * TAU + ring * 0.2, 0.15 + ring * 0.25, 0.145, 0.06, ['#ffc21f', '#ffd84a'][ring], 0.3, 0.2, 3) for i in range(15)]
            q.lathe([(R, 0), (R * 0.95, 0.035), (R * 0.6, 0.045), (0, 0.03)], 14, '#6b3f1c'); [q.ball((math.cos(i * 2.4) * R * math.sqrt(i / 40) * 0.9, 0.045, math.sin(i * 2.4) * R * math.sqrt(i / 40) * 0.9), 0.011, ['#4a2a14', '#a8702c'][i % 2], 4, 2, y0=0.0) for i in range(38)]
        else: q.ball((0, 0.02, 0), (R * 0.8, R * 0.7, R * 0.8), '#7fb04a', 9, 5); [leaf(q, (0, 0, 0), i / 9 * TAU, 0.9, 0.15, 0.06, '#5f9a40', -0.6, 0.2, 3) for i in range(9)]
        q.lathe([(0, -0.03), (R * 0.7, -0.015), (R * 0.95, 0)], 12, '#5f9a40'); p.at((0.95, 0.5, 0), (0.01, H + 0.05, 0.07)); p.merge(q); p.at()


def lavender(p, s):
    if s == 0: return sprout(p, '#8fae7a')
    H = [0, 0.2, 0.34, 0.42][s]
    for i in range(10): leaf(p, (0, 0.01, 0), i * 2.4, 0.9 - 0.2 * (i % 3), 0.2, 0.035, ['#7f9f78', '#93b288'][i % 2], 0.5, 0.2, 3)
    for i in range([0, 6, 13, 15][s]):
        a = i * 2.4; r = 0.045 * math.sqrt(i); t = V(math.cos(a) * r * 1.6, H * (1.05 - 0.25 * r), math.sin(a) * r * 1.6); stem(p, [(math.cos(a) * r * 0.4, 0, math.sin(a) * r * 0.4), t], 0.007, '#86a672', 3)
        if s >= 2:
            for j in range(5): k = 0.026 * (1.1 - 0.15 * j) * (0.75 if s == 2 else 1); p.ball(t + V(0, 0.032 * j, 0), (k, k * 0.85, k), (['#8d63d6', '#a884ec'] if s == 3 else ['#a9b78a', '#b7a8c9'])[(i + j) % 2], 6, 3)


def mushroom(p, s, cap='#eadbc0', dot='#fffaf0', under='#d8bfa0', flat=1.0):
    L = [(0, 0, 1), (0.17, 0.4, 0.66), (0.16, 2.6, 0.55), (0.19, 4.6, 0.72), (0.25, 1.5, 0.4)][:[1, 2, 4, 5][s]]; g = [0.32, 0.6, 0.82, 1][s]
    for d, a, k in L:
        k *= g; c = V(math.cos(a) * d, 0, math.sin(a) * d); o = 0.55 + 0.45 * s / 3; p.lathe([(0.062 * k, 0), (0.045 * k, 0.07 * k), (0.042 * k, 0.2 * k), (0.055 * k, 0.24 * k)], 9, '#f6ecd9', c=c); R = 0.17 * k * o
        p.lathe([(0.05 * k, 0.225 * k), (R * 0.96, 0.2 * k)], 14, under, c=c); p.lathe([(R * 0.96, 0.2 * k), (R * 1.03, 0.225 * k), (R * 0.93, (0.225 + 0.05 * flat) * k), (R * 0.65, (0.225 + 0.1 * flat) * k), (R * 0.3, (0.225 + 0.125 * flat) * k), (0, (0.225 + 0.13 * flat) * k)], 14, cap, c=c)
        for j in range(5): t = j * 2.4 + a; p.ball(c + V(math.cos(t) * R * 0.55, (0.225 + 0.107 * flat) * k, math.sin(t) * R * 0.55), (0.02 * k, 0.008, 0.02 * k), dot, 6, 2, y0=0.0)


def shiitake(p, s): mushroom(p, s, '#8f5c38', '#d9b489', '#e8d3ae', 0.7)


def pinkshroom(p, s): mushroom(p, s, '#f08fb4', '#fff3f7', '#fbd3df', 1.45)
FN = dict(lettuce=lettuce, carrot=carrot, tomato=tomato, strawberry=strawberry, rose=rose, pumpkin=pumpkin, sunflower=sunflower, lavender=lavender, melon=melon, mushroom=mushroom, shiitake=shiitake, pinkshroom=pinkshroom)


def job(a): k, s = a; p = Obra(f'{k}{s}', 1); FN[k](p, s); p.at(); return p.ao(0.3, 0.5, True)
if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    with get_context('fork').Pool() as pool: P = pool.map(job, [(k, s) for k in FN for s in range(4)], 2)
    F.save(P, 'huerto', sys.argv)
