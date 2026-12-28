"""Las variedades del huerto (cruces), en sus dos últimas fases: 2 casi, 3 madura. → src/assets/places/semillas.glb

Uso: python tools/blender/semillas.py [--blend carpeta]. El brote y la planta joven son los del cultivo madre (huerto.py).
`<id><fase>` es la planta y `<id><fase>.luz`, lo que brilla de noche (solo el Tomate Farol).
"""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
import bpy, numpy as np
import fachadas as F
from lugares import Obra, V
from huerto import TAU, dirv, leaf, stem, flower5, bush_leaf, ribbed
from multiprocessing import get_context


def miel(p, s, luz):
    """Zanahoria Miel (zanahoria × fresa): manojo de raíces doradas con pecas y florecillas blancas entre el follaje."""
    k = [0.8, 1][s - 2]
    for i in range(6 + s * 2):
        a, e = i * 2.4, 1.38 - 0.3 * (i % 3) / 2; L = 0.42 * k * (0.85 + 0.1 * (i % 4)); pts = [V(math.cos(a) * 0.05, 0.19 * k, math.sin(a) * 0.05)]
        for j in range(5): pts.append(pts[-1] + dirv(a, e) * L / 5); e -= 0.17
        stem(p, pts, 0.01, '#8fb84a', 4)
        for j in range(2, 6):
            for sd in (-1, 1): leaf(p, pts[j], a + sd * (1.0 - j * 0.08), 0.35, 0.14 * k * (1.15 - j * 0.12), 0.055 * k, ['#86b53f', '#a6cc55'][(i + j) % 2], 0.5, 0.2, 2)
    for i, (x, z, r) in enumerate(((0.02, 0.12, 1), (0.13, -0.02, 0.9), (-0.12, 0.0, 0.95), (0.0, -0.11, 0.85))):
        r *= [0.062, 0.088][s - 2]; c = V(x, 0, z); p.lathe([(r * 0.95, -0.02), (r * 1.05, 0.08), (r * 0.95, 0.15), (r * 0.6, 0.195), (0, 0.205)], 10, ['#ffb92e', '#ffcb4d', '#ffbf38', '#f7ad25'][i], c=c)
        p.tube([c + V(math.cos(t) * r * 1.0, 0.06, math.sin(t) * r * 1.02) for t in np.linspace(0, TAU, 11)], 0.005, '#d98a12', 3)
        for j in range(8): t = j * 2.4; p.ball(c + V(math.cos(t) * r * 0.93, 0.05 + 0.02 * (j % 5), math.sin(t) * r * 0.97), 0.008, '#fff0b0', 4, 2)
    for i, a in enumerate((0.5, 2.1, 3.6, 5.2)): flower5(p, (math.cos(a) * 0.2, 0.4 * k + 0.05 * (i % 2), math.sin(a) * 0.2), 0.045 * k, '#ffffff')


def farol(p, s, luz):
    """Tomate Farol (tomate × calabaza): tomates acanalados y grandes que cuelgan de la guía como farolillos."""
    H = [0.62, 0.76][s - 2]; k = [0.95, 1.05][s - 2]
    if not luz:
        for x, z in ((0.13, 0.05), (-0.13, -0.05)): stem(p, [(x, 0, z), (x * 0.15, H + 0.16, z * 0.15)], 0.017, '#b98a5a')
        p.tube([(-0.03, H + 0.08, 0), (0.03, H + 0.08, 0)], 0.02, '#e6d3a8', 5); stem(p, [(0, 0, 0), (0.02, H * 0.5, -0.01), (0, H, 0)], [0.028, 0.022, 0.014], '#5f8f3f')
        for i in range(10): bush_leaf(p, (0, H * (0.2 + 0.8 * i / 9), 0), i * 2.4 + 0.5, k * (1.05 - 0.4 * i / 9), ['#3f7f3a', '#548f3f'][i % 2])
    R = [0.06, 0.105][s - 2]
    for i in range(5):
        a = i * TAU / 5 + 0.75; y = H * [0.62, 0.3, 0.72, 0.42, 0.55][i]; r = R * [1, 0.95, 0.85, 1.05, 0.9][i]; c = V(math.cos(a) * 0.23, y, math.sin(a) * 0.23)
        if not luz:
            stem(p, [(0, y + 0.13, 0), c * [0.7, 1, 0.7] + V(0, 0.15, 0), c + V(0, r * 0.75, 0)], 0.009, '#5f8f3f', 4); [leaf(p, c + V(0, r * 0.74, 0), j / 5 * TAU, 0.05, r * 0.9, r * 0.34, '#4c8f3a', 0.9, 0.1, 2) for j in range(5)]
        if luz == (s == 3): ribbed(p, c, r, r * 0.9, 6, 0.13, ('#fb6a2a', '#ec501f') if s == 3 else ('#c8d95e', '#a3bf4a'))


def nieve(p, s, luz):
    """Fresa de Nieve (fresa × lechuga): roseta rizada de verde escarchado y fresas blancas con pepitas rojas."""
    k = [0.85, 1][s - 2]
    for ring, n, el, L, col in ((0, 8, 0.2, 0.3, '#5fa583'), (1, 7, 0.65, 0.27, '#93cba9'), (2, 5, 1.05, 0.2, '#d6f0e0')):
        for i in range(n): leaf(p, (0, 0.02 + ring * 0.02, 0), i / n * TAU + ring * 0.4, el, L * k, 0.2 * k, col, 1.0, 0.18, 5, 0.12)
    if s == 2: [flower5(p, (math.cos(a) * 0.17, 0.22 + 0.02 * (i % 2), math.sin(a) * 0.17), 0.045, '#f3f8ff') for i, a in enumerate((0.5, 1.9, 3.3, 4.9))]; return
    for i in range(7):
        a = i / 7 * TAU + 0.3; d = 0.25 if i % 2 else 0.29; y = 0.16 if i % 2 else 0.105; c = V(math.cos(a) * d, y, math.sin(a) * d); stem(p, [c * [0.62, 1, 0.62] + V(0, 0.05, 0), c * [0.85, 1, 0.85] + V(0, 0.115, 0), c + V(0, 0.085, 0)], 0.009, '#6fae86', 4)
        p.lathe([(0, -0.115), (0.042, -0.086), (0.08, -0.015), (0.086, 0.04), (0.054, 0.08), (0, 0.086)], 10, ['#fff6f2', '#ffe3e4'][i % 2], c=c); [leaf(p, c + V(0, 0.082, 0), j / 6 * TAU, 0.1, 0.085, 0.045, '#4f9a72', 0.8, 0.1, 2) for j in range(6)]
        for j in range(16): t = j * 2.4; y = -0.08 + 0.0085 * j; rr = 0.0875 * math.sqrt(max(0.1, 1 - (y / 0.132) ** 2)) * 0.97; p.ball(c + V(math.cos(t) * rr, y, math.sin(t) * rr), 0.0085, '#e0354c', 4, 2)


def rosada(p, s, luz):
    """Lechuga Rosada (lechuga × rosa): por fuera, lechuga; por dentro se abre como una rosa."""
    k = [0.78, 1][s - 2]; G = ('#5fa53e', '#8cc65a'); R = ('#f7b3c4', '#f0809f', '#e25580', '#d13a6c') if s == 3 else ('#cfe59a', '#f3cdd2', '#f0a3b4', '#e8879e')
    for ring, (n, el, L, W, col) in enumerate(((8, 0.2, 0.31, 0.25, G[0]), (8, 0.5, 0.29, 0.24, G[1]), (7, 0.8, 0.27, 0.23, R[0]), (6, 1.05, 0.23, 0.2, R[1]), (5, 1.25, 0.2, 0.17, R[2]), (4, 1.42, 0.16, 0.14, R[3]))):
        for i in range(n): leaf(p, (0, 0.02 + ring * 0.014, 0), i / n * TAU + ring * 0.45, el, L * k, W * k, col, 0.95 - ring * 0.2, 0.2, 5, 0.1 if ring < 3 else 0.04)


FN = dict(miel=miel, farol=farol, nieve=nieve, rosada=rosada)


def job(a): k, s, luz = a; p = Obra(f'{k}{s}' + ('.luz' if luz else ''), 1); FN[k](p, s, luz); p.at(); return p.ao(0.3, 0.5, True)
if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    with get_context('fork').Pool() as pool: P = pool.map(job, [(k, s, False) for k in FN for s in (2, 3)] + [('farol', 3, True)], 2)
    F.save(P, 'semillas', sys.argv)
