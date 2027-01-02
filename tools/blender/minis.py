"""Modelos de los minijuegos de Godot (godot/modelos/*.glb): los propios (obstáculos, premios, meta) y los que se toman del juego.

    python tools/blender/minis.py        (después, `npm run godot:export`)

Godot no lee mallas comprimidas (KHR_mesh_quantization): aquí todo se escribe en coma flotante. El color va en los vértices,
guardado a 0,7; lo deshace godot/dibujo.gdshader. En el alfa, 1 = lo tiñe el juego (flor, zanahoria dorada…)."""
import json, math, os, random, struct, sys
sys.dont_write_bytecode = True
import fachadas as K
import bpy
import numpy as np
from compacta import DT, N
from interior import CREAM, Mueble, ROSE, SUN
from kit import lin
from lugares import GOLD, PI, ST, ST2, ST3, TAU, V, W, W2, W3

HERE = os.path.dirname(os.path.abspath(__file__)); SRC = os.path.join(HERE, '..', '..', 'src', 'assets'); OUT = os.path.join(HERE, '..', '..', 'godot', 'modelos')
HEAD = 0.7


# ------------------------------------------------------------------ modelos propios (miran a +Z; pies en y = 0)
def fardo(p):  # paja: dos pacas, la de arriba girada
    for y, a, s in ((0.31, 0.04, 1.0), (0.9, -0.16, 0.9)):
        p.at((0, a, 0), (0, y, 0)); w, h, d = 1.36 * s, 0.6, 0.82 * s; p.puff((0, 0, 0), (w, h, d), '#e9c25c', 8, 20, 7, wob=0.012)
        for x in (-0.27, 0.27): p.puff((x * s, 0, 0), (0.06, h + 0.035, d + 0.035), '#a8743a', 8, 16, 6)
        for i in range(46):
            r = p.rnd; f = r.choice((0, 1, 2)); x, q = r.uniform(-w / 2, w / 2), r.uniform(-h / 2, h / 2); z = d / 2 + 0.005; c = r.choice(('#f6dc8c', '#d9a945', '#f2cf6e'))
            a_, b_ = ((x, q, z), (x + r.uniform(-.1, .1), q + r.uniform(-.06, .06), z + 0.05)) if f == 0 else ((x, h / 2, r.uniform(-d / 2, d / 2)), (x + r.uniform(-.1, .1), h / 2 + 0.06, r.uniform(-d / 2, d / 2))) if f == 1 else ((x, q, -z), (x + 0.08, q, -z - 0.05)); p.beam(a_, b_, 0.014, 0.014, c)
    p.at()

def valla(p):  # travesaños entre dos postes, con enredadera
    for x in (-0.72, 0.72): p.lathe([(0.085, 0), (0.075, 0.5), (0.085, 0.62), (0.05, 0.7), (0, 0.72)], 9, W2, c=(x, 0, 0))
    for y, a in ((0.24, 0.03), (0.46, -0.025)): p.tube([(-0.8, y - a, 0.02), (0, y + 0.015, 0.03), (0.8, y + a, 0.02)], [0.05, 0.055, 0.05], W, 8)
    for i in range(11): x = -0.7 + 0.14 * i; p.ball((x, 0.5 + 0.05 * math.sin(i * 2.2), 0.05), (0.07, 0.05, 0.06), '#6aa84f' if i % 2 else '#86bf5e', 7, 4); i % 3 == 1 and p.ball((x, 0.55, 0.1), 0.045, (ROSE, CREAM, SUN)[i % 3 - 1 if i < 6 else 2], 7, 4)

def tronco(p):  # caído de lado a lado del carril
    p.tube([(-0.84, 0.24, 0.05), (-0.3, 0.27, -0.02), (0.3, 0.26, 0.03), (0.84, 0.25, -0.04)], [0.25, 0.235, 0.24, 0.225], '#8a5f40', 12)
    for x, z, s in ((-0.85, 0.05, -1), (0.85, -0.04, 1)):
        for k, (r, c) in enumerate(((0.215, '#e3bd88'), (0.15, '#cf9f66'), (0.09, '#ecca98'))): p.tube([(x - s * 0.02, 0.245, z), (x + s * (0.006 + 0.006 * k), 0.245, z)], r, c, 12)
    p.tube([(0.25, 0.42, 0), (0.33, 0.6, 0.05), (0.42, 0.7, 0.03)], [0.06, 0.045, 0.02], '#8a5f40', 7); p.leaf2((0.42, 0.68, 0.03), (0.62, 0.78, 0.1), 0.06, '#7cb858')
    for x, s in ((-0.5, 0.2), (-0.15, 0.14), (0.62, 0.15)): p.ball((x, 0.45, 0.02), (s, 0.06, 0.15), '#7fae4c', 10, 4)
    for x, h in ((-0.62, 0.13), (-0.5, 0.09), (0.05, 0.11)): p.lathe([(0.018, 0), (0.015, h)], 6, CREAM, c=(x, 0.42, 0.13)); p.lathe([(0.055, h - 0.02), (0.045, h + 0.02), (0, h + 0.045)], 9, '#d9483c', c=(x, 0.42, 0.13))

def piedra(p):
    for c, s, t, a in (((0, 0.2, 0), (0.92, 0.62, 0.78), ST, 0.3), ((0.4, 0.13, 0.16), (0.46, 0.38, 0.42), ST2, 1.1), ((-0.4, 0.1, 0.2), (0.34, 0.28, 0.32), ST3, 0.6)): p.puff(c, s, t, 2.7, 14, 7, (0.1, a, 0.08), wob=0.05)
    p.ball((-0.08, 0.47, 0), (0.28, 0.07, 0.22), '#7fae4c', 10, 4)
    for i in range(5): p.leaf2((-0.5 + 0.05 * i, 0, 0.36), (-0.62 + 0.1 * i, 0.26, 0.42), 0.025, '#6aa84f', 0.1)

def charco(p):
    def ring(r0, r1, y, c, t=1.0):
        q = lambda a, r: V(math.cos(a) * r * (1 + 0.09 * math.sin(3 * a + 1) + 0.05 * math.sin(5 * a)) * 0.92, y, math.sin(a) * r * (1 + 0.08 * math.sin(2 * a)) * 1.05); m = 28
        for i in range(m): a, b = TAU * i / m, TAU * (i + 1) / m; P = [q(a, r0), q(b, r0), q(b, r1), q(a, r1)]; p.tri(P if r0 else P[1:], c, t, V(0, 1, 0), 0.0)
    ring(0.70, 0.86, 0.012, '#a97f52'); ring(0.0, 0.72, 0.02, '#6fb4d6'); ring(0.36, 0.42, 0.024, '#c6e8f2'); ring(0.0, 0.14, 0.024, '#aedcec')
    for a in (0.6, 2.4, 4.0): p.puff((math.cos(a) * 0.8, 0.03, math.sin(a) * 0.9), (0.16, 0.12, 0.14), ST2, 2.6, 8, 4)

def corazon(p, k=1.0, c0=(0, 0, 0), color='#ff5f8a'):  # abombado
    P, Nn, C, F = [], [], [], []; nu, nv = 26, 9
    for j in range(nv + 1):
        f = -PI / 2 + PI * j / nv
        for i in range(nu): t = TAU * i / nu; x = 16 * math.sin(t) ** 3 / 17; y = (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) / 17; r = math.cos(f) ** 0.62; P.append(V(x * r, y * r + 0.12 * (1 - r), math.sin(f) * 0.5) * 0.3 * k + V(*c0))
    P = np.array(P); q = lambda i, j: P[(j % (nv + 1)) * nu + i % nu]
    for j in range(nv + 1):
        for i in range(nu): a = q(i + 1, j) - q(i - 1, j); b = q(i, min(j + 1, nv)) - q(i, max(j - 1, 0)); n = np.cross(b, a); l = np.linalg.norm(n); s = -1 if j < nv / 2 else 1; n = n / l if 0 < j < nv and l > 1e-9 else V(0, 0, s); Nn.append(n); C.append(np.array(lin(color)) * (1.0 + 0.22 * max(0, n[1])))
    for j in range(nv):
        for i in range(nu): a, b = j * nu + i, j * nu + (i + 1) % nu; F += [(a, a + nu, b), (b, a + nu, b + nu)]
    p.add(P, Nn, C, F, 0.0); p.ball(V(*c0) + V(-0.12, 0.13, 0.125) * k, V(0.045, 0.03, 0.02) * k, '#ffe3ec', 7, 4)

def zanahoria(p):  # en pie, la punta abajo; el cuerpo se puede teñir de dorado
    p.lathe([(0, -0.3), (0.03, -0.26), (0.062, -0.12), (0.1, 0.04), (0.122, 0.15), (0.105, 0.2), (0.05, 0.225), (0, 0.23)], 12, '#ffffff')
    n = len(p.c); p.c[:] = [(*c[:3], 1.0) for c in p.c[:n]]
    for y, r in ((-0.1, 0.07), (0.03, 0.1), (0.12, 0.12)): p.tube([(r * math.cos(a), y, r * math.sin(a)) for a in np.linspace(0.3, 1.9, 5)], 0.007, '#c9611a', 4)
    for i in range(6): a = i * TAU / 6; p.leaf2((0.02 * math.cos(a), 0.21, 0.02 * math.sin(a)), (0.15 * math.cos(a), 0.44 + 0.05 * (i % 2), 0.15 * math.sin(a)), 0.045, '#5fae4a' if i % 2 else '#7cc35c', 0.15)

def cerca(p):  # tramo de 2 m del borde del camino, a lo largo de Z
    p.lathe([(0.075, 0), (0.065, 0.62), (0.08, 0.72), (0.05, 0.8), (0, 0.82)], 8, W2)
    for y in (0.3, 0.56): p.tube([(0.02, y, -1.02), (0, y + 0.012, 0), (0.02, y, 1.02)], [0.038, 0.045, 0.038], W, 6)

def farol(p):
    p.lathe([(0.12, 0), (0.09, 0.1), (0.05, 0.16), (0.045, 1.7)], 8, W3); p.tube([(0, 1.66, 0), (0, 1.86, 0), (0.18, 1.96, 0), (0.36, 1.88, 0)], 0.032, W3, 6); p.box((0.36, 1.6, 0), (0.2, 0.28, 0.2), '#ffd98a', tone=1.4); p.lathe([(0.17, 1.74), (0.05, 1.88), (0, 1.9)], 8, '#4a4038', c=(0.36, 0, 0)); p.box((0.36, 1.44, 0), (0.24, 0.04, 0.24), '#4a4038')
    p.ball((0, 0.12, 0), (0.24, 0.12, 0.24), '#6aa84f', 9, 4, y0=0.0); [p.ball((0.2 * math.cos(a), 0.2, 0.2 * math.sin(a)), 0.05, c, 6, 4) for a, c in ((0, ROSE), (1.6, SUN), (3.1, CREAM), (4.6, ROSE))]

def flores(p):
    for i in range(6):
        r = p.rnd; x, z, h = r.uniform(-.5, .5), r.uniform(-.5, .5), r.uniform(.2, .42); p.tube([(x, 0, z), (x + .03, h, z)], 0.012, '#5f9e4f', 4); n0 = len(p.c)
        for k in range(5): a = TAU * k / 5; p.ball((x + .03 + .06 * math.cos(a), h, z + .06 * math.sin(a)), (.045, .022, .045), "#ffffff", 5, 2)
        p.c[n0:] = [(*c[:3], 1.0) for c in p.c[n0:]]; p.ball((x + .03, h + .015, z), .032, GOLD, 6, 3)
    for i in range(12): r = p.rnd; x, z = r.uniform(-.6, .6), r.uniform(-.6, .6); p.leaf2((x, 0, z), (x + r.uniform(-.12, .12), r.uniform(.14, .3), z + r.uniform(-.1, .1)), .025, r.choice(('#6fae4a', '#86bf5e')), .1)

def meta(p):  # arco de flores con banderines
    for x in (-3.3, 3.3): p.lathe([(0.2, 0), (0.17, 0.2), (0.1, 0.28), (0.09, 3.0)], 10, W2, c=(x, 0, 0)); p.ball((x, 0.1, 0), (0.42, 0.24, 0.42), '#6aa84f', 10, 4, y0=0.0)
    arc = [V(3.3 * math.cos(a), 3.0 + 1.0 * math.sin(a), 0) for a in np.linspace(0, PI, 19)]; p.tube(arc, 0.09, W2, 8)
    for i, a in enumerate(np.linspace(0, PI, 40)): c = V(3.3 * math.cos(a), 3.0 + math.sin(a), 0); p.ball(c + V(0, 0.03, 0.03 * (i % 3 - 1)), (0.2, 0.17, 0.19), '#6aa84f' if i % 2 else '#86bf5e', 8, 5); i % 2 == 0 and p.ball(c + V(0, 0.05 * (i % 4 - 1), 0.17), 0.1, (ROSE, CREAM, SUN, '#c3a6d8')[i // 2 % 4], 8, 5)
    for i in range(13): x = -3.0 + 0.5 * i; y = 3.0 - 0.45 * (1 - (x / 3.1) ** 2); p.tri([(x - 0.2, y, 0.02), (x, y - 0.42, 0.02), (x + 0.2, y, 0.02)], (ROSE, CREAM, SUN, '#8fb6d6')[i % 4], 1, V(0, 0, 1), 0.0); p.tri([(x + 0.2, y, 0), (x, y - 0.42, 0), (x - 0.2, y, 0)], (ROSE, CREAM, SUN, '#8fb6d6')[i % 4], 0.9, V(0, 0, -1), 0.0)
    p.tube([V(x, 3.0 - 0.45 * (1 - (x / 3.1) ** 2), 0) for x in np.linspace(-3.25, 3.25, 15)], 0.018, CREAM, 4); corazon(p, 1.6, (0, 3.75, 0.24))

def nenufar(p):  # hoja con flor teñible
    m = 20; rim = [V(math.cos(a) * 0.66, 0.05 + 0.02 * math.sin(3 * a), math.sin(a) * 0.66) for a in np.linspace(0.3, TAU - 0.12, m)]
    for i in range(m - 1): p.tri([(0, 0.03, 0), rim[i + 1], rim[i]], '#69b356' if i % 2 else '#5aa64a', 1, V(0, 1, 0), 0.0); a, b = rim[i], rim[i + 1]; p.tri([a, b, b * V(0.96, 0, 0.96), a * V(0.96, 0, 0.96)], '#3f7f3a', 1, None, 0.0)
    n0 = len(p.c)
    for k, (cnt, r, h, w) in enumerate(((8, 0.36, 0.2, 0.1), (6, 0.24, 0.34, 0.09))):
        for i in range(cnt): a = TAU * (i + 0.5 * k) / cnt; p.leaf2((0.04 * math.cos(a), 0.07, 0.04 * math.sin(a)), (r * math.cos(a), h, r * math.sin(a)), w, '#ffffff', 0.12, 1.0 + 0.1 * k)
    p.c[n0:] = [(*c[:3], 1.0) for c in p.c[n0:]]; p.ball((0, 0.14, 0), (0.09, 0.07, 0.09), GOLD, 9, 5)

def juncos(p):
    for i in range(7):
        r = p.rnd; x, z, h = r.uniform(-.4, .4), r.uniform(-.4, .4), r.uniform(.8, 1.35); d = V(r.uniform(-.12, .12), h, r.uniform(-.08, .08)); a = V(x, -0.1, z); p.tube([a, a + d], .016, '#6b9a48', 5)
        if i % 2 == 0: p.tube([a + d * .8, a + d], .045, '#7a4f33', 7)
        p.leaf2(a, a + V(r.uniform(-.4, .4), h * .8, r.uniform(-.2, .2)), .03, '#7fb052', .15)

def espuma(p):
    for k, (r0, r1) in enumerate(((0.95, 1.05), (1.2, 1.26))):
        for i in range(24): a, b = TAU * i / 24, TAU * (i + .8) / 24; q = lambda t, r: V(math.cos(t) * r, .01, math.sin(t) * r); p.tri([q(a, r0), q(b, r0), q(b, r1), q(a, r1)], '#e9f7fb', 1, V(0, 1, 0), 0.0)

PROPIOS = dict(fardo=fardo, valla=valla, tronco=tronco, piedra=piedra, charco=charco, corazon=corazon, zanahoria=zanahoria, cerca=cerca, farol=farol, flores=flores, meta=meta, nenufar=nenufar, juncos=juncos, espuma=espuma)
FLAT = {'charco', 'espuma', 'corazon', 'zanahoria', 'meta'}


# ------------------------------------------------------------------ lectura y escritura de GLB
def read(path):
    raw = open(path, 'rb').read(); n = struct.unpack('<I', raw[12:16])[0]; j = json.loads(raw[20:20 + n]); blob = raw[28 + n:]
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; k = N[a['type']]; dt = np.dtype(DT[a['componentType']]); st = v.get('byteStride') or dt.itemsize * k; o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        d = np.lib.stride_tricks.as_strided(np.frombuffer(blob, np.uint8, offset=o)[:st * (a['count'] - 1) + dt.itemsize * k], (a['count'], dt.itemsize * k), (st, 1)).copy().view(dt)
        return np.maximum(d / np.iinfo(dt).max, -1.0).astype(np.float32) if a.get('normalized') else d
    return j, acc


class Glb:
    def __init__(self): self.buf, self.views, self.acc = bytearray(), [], []
    def put(self, a, typ, target=None, norm=False, mm=False):
        a = np.ascontiguousarray(a); self.buf += b'\0' * (-len(self.buf) % 4); v = {'buffer': 0, 'byteOffset': len(self.buf), 'byteLength': a.nbytes}
        if target: v['target'] = target
        self.views.append(v); self.buf += a.tobytes(); x = {'bufferView': len(self.views) - 1, 'componentType': {'f': 5126, 'H': 5123, 'B': 5121, 'I': 5125}[a.dtype.char if a.dtype.char != 'L' else 'I'], 'count': len(a), 'type': typ}
        if norm: x['normalized'] = True
        if mm: x['min'], x['max'] = a.min(0).tolist(), a.max(0).tolist()
        self.acc.append(x); return len(self.acc) - 1
    def mesh(self, name, X, Nn, C, I, J=None, Q=None):
        at = {'POSITION': self.put(X.astype(np.float32), 'VEC3', 34962, mm=True), 'NORMAL': self.put(Nn.astype(np.float32), 'VEC3', 34962), 'COLOR_0': self.put((np.clip(C, 0, 1) * 65535).round().astype(np.uint16), 'VEC4', 34962, True)}
        if J is not None: at['JOINTS_0'] = self.put(J, 'VEC4', 34962); at['WEIGHTS_0'] = self.put(Q.astype(np.float32), 'VEC4', 34962)
        return {'name': name, 'primitives': [{'attributes': at, 'indices': self.put(I.astype(np.uint16 if len(X) < 65536 else np.uint32).reshape(-1), 'SCALAR', 34963)}]}
    def save(self, name, j):
        j = {'asset': {'version': '2.0', 'generator': 'tools/blender/minis.py'}, 'scene': 0, **j, 'accessors': self.acc, 'bufferViews': self.views}; self.buf += b'\0' * (-len(self.buf) % 4); j['buffers'] = [{'byteLength': len(self.buf)}]
        t = json.dumps(j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4); p = os.path.join(OUT, name + '.glb')
        open(p, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(t) + len(self.buf)) + struct.pack('<II', len(t), 0x4E4F534A) + t + struct.pack('<II', len(self.buf), 0x004E4942) + bytes(self.buf)); print('>>', name, os.path.getsize(p) // 1024, 'KB')


GREEN = {'roble': '#6fae48', 'olmo': '#82b84e', 'alamo': '#9cc457', 'frutal': '#8fc45e', 'pino1': '#4f8f55', 'pino2': '#5a9a52', 'pino3': '#47824f', 'mata1': '#7ab351', 'mata2': '#66a34c', 'roca1': '#b9b0a4', 'roca2': '#a79f97', 'tocon': '#ffffff'}
def del_juego():
    """(nombre, posiciones, normales, color a 0,7 con alfa = teñible, índices)"""
    for f, want in (('nature/flora', {**{k: [k] for k in GREEN}, 'frutal': ['frutal', 'frutal.pri'], 'olmo': ['olmo', 'olmo.pri']}), ('places/lugares', {k: [k] for k in ('molino', 'aspas')}), ('places/casita', {'casita': ['house', 'house.techo', 'house.luz', 'house.techo.luz']}), ('places/rio', {k: [k] for k in ('barca', 'remo')})):
        j, acc = read(os.path.join(SRC, f + '.glb')); M = {m['name']: m['primitives'][0] for m in j['meshes']}; sc = {j['meshes'][n['mesh']]['name']: n.get('scale', [1])[0] for n in j['nodes'] if 'mesh' in n}
        for out, names in want.items():
            X, Q, C, I, b = [], [], [], [], 0
            for n in names:
                a = M[n]['attributes']; x = acc(a['POSITION'])[:, :3].astype(float) * sc[n]; c = acc(a['COLOR_0']).astype(float)
                if out in GREEN: c[:, :3] *= 1 + (np.array(lin(GREEN[out])) - 1) * c[:, 3:]
                if n.endswith('luz'): c[:, :3] = np.array(lin('#ffd489')) * 0.95
                c[:, 3] = 0; X.append(x); Q.append(acc(a['NORMAL'])[:, :3]); C.append(c); I.append(acc(M[n]['indices']).reshape(-1).astype(int) + b); b += len(x)
            yield out, np.vstack(X), np.vstack(Q), np.vstack(C), np.concatenate(I)


def animal(k):
    j, acc = read(os.path.join(SRC, 'animals', k + '.glb')); g = Glb(); p = j['meshes'][0]['primitives'][0]; a = p['attributes']; c = acc(a['COLOR_0']).astype(float); c[:, :3] *= HEAD; c[:, 3] = 0
    m = g.mesh(k, acc(a['POSITION'])[:, :3], acc(a['NORMAL'])[:, :3], c, acc(p['indices']), acc(a['JOINTS_0']), acc(a['WEIGHTS_0'])); s = j['skins'][0]; s['inverseBindMatrices'] = g.put(acc(s['inverseBindMatrices']).astype(np.float32), 'MAT4'); an = []
    for q in j['animations']:
        if q['name'] not in ('walk', 'idle', 'happy'): continue
        for x in q['samplers']: i, o = acc(x['input']).astype(np.float32), acc(x['output']).astype(np.float32); x['input'] = g.put(i, 'SCALAR', mm=True); x['output'] = g.put(o, {1: 'SCALAR', 3: 'VEC3', 4: 'VEC4'}[o.shape[1]])
        an.append(q)
    g.save(k, {'scenes': j['scenes'], 'nodes': j['nodes'], 'meshes': [m], 'skins': j['skins'], 'animations': an})


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); bpy.ops.wm.read_factory_settings(use_empty=True); g = Glb(); M = []
    for i, (k, f) in enumerate(PROPIOS.items()):
        p = Mueble(k, 11 + i); f(p); k in FLAT or p.ao(0.35, 0.7, True); C = np.array(p.c, float); C[:, :3] *= HEAD; I = np.array([(q[0], q[a], q[a + 1]) for q in p.f for a in range(1, len(q) - 1)]); M.append(g.mesh(k, np.array(p.v), np.array(p.n), C, I)); print(k, len(I), end=' · ')
    for k, X, Q, C, I in del_juego(): M.append(g.mesh(k, X, Q, C, I)); print(k, len(I) // 3, end=' · ')
    print(); g.save('minis', {'scenes': [{'nodes': list(range(len(M)))}], 'nodes': [{'name': m['name'], 'mesh': i} for i, m in enumerate(M)], 'meshes': M})
    for k in ('donkey', 'horse'): animal(k)
