"""Kit para modelar animales con huesos en Blender (se importa desde animales.py).

Un animal es una lista de volúmenes (elipsoides y tubos) colgados de huesos. El kit los funde en una sola piel
continua (campo de distancias con unión suave → malla → Decimate), reparte colores por vértice y pesos de hueso
según la cercanía a cada volumen, y añade piezas nítidas encima (ojos, hocico, pezuñas).

Coordenadas: las del juego. x = izquierda del animal, y = arriba, z = hacia delante; metros; pies en y = 0.
"""
import math
import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

FPS = 24


def bl(p):
    """Del espacio del juego (Y arriba, +Z delante) al de Blender (Z arriba, −Y delante)."""
    return Vector((p[0], -p[2], p[1]))


def lin(hexa):
    c = [int(hexa[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]


def rot(rx=0, ry=0, rz=0):
    cx, sx, cy, sy, cz, sz = math.cos(rx), math.sin(rx), math.cos(ry), math.sin(ry), math.cos(rz), math.sin(rz)
    X = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]); Y = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]); Z = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return Y @ X @ Z


class Animal:
    def __init__(self, name, tris=1500, k=0.03, voxel=0.018):
        self.name, self.tris, self.k, self.voxel = name, tris, k, voxel
        self.bones, self.blobs, self.paints, self.bits, self.clips = {}, [], [], [], []

    # ---- esqueleto
    def bone(self, name, head, tail, parent=None):
        self.bones[name] = (np.array(head, float), np.array(tail, float), parent)

    # ---- volúmenes de la piel
    def ell(self, bone, c, r, color, r3=(0, 0, 0), k=None):
        self.blobs.append(('e', bone, np.array(c, float), np.array(r, float), rot(*r3), color, k))

    def tube(self, bone, a, b, ra, rb, color, k=None):
        self.blobs.append(('t', bone, np.array(a, float), np.array(b, float), (ra, rb), color, k))

    def both(self, fn):
        """Repite a los dos lados: fn(s, 'L'|'R') con s = +1 / −1."""
        fn(1, 'L'); fn(-1, 'R')

    def paint(self, c, r, color, bones=None):
        """Mancha: pinta la piel que cae dentro de un elipsoide."""
        self.paints.append((np.array(c, float), np.array(r, float), color, bones))

    # ---- piezas nítidas (rígidas, un solo hueso)
    def bit(self, bone, kind, c, r, color, r3=(0, 0, 0), seg=(10, 6)):
        self.bits.append((bone, kind, np.array(c, float), np.array(r, float), rot(*r3), color, seg))

    def surf(self, origin, direction, sink=0.0):
        """Punto de la piel saliendo de `origin` hacia `direction`, y la normal ahí."""
        o, d = np.array(origin, float), np.array(direction, float); d /= np.linalg.norm(d)
        t = np.linspace(0, 1.2, 1200); f = self.field(o + t[:, None] * d)
        i = np.argmax(f > 0); p = o + d * (t[i] - sink)
        e = 1e-3; g = np.array([self.field((p + e * a)[None])[0] - self.field((p - e * a)[None])[0] for a in np.eye(3)])
        return p, g / (np.linalg.norm(g) + 1e-9)

    def eye(self, s, side, origin, direction, r, color='#2a1f24', shine=True, parent='head', white=None):
        """Ojo pegado a la piel, con su hueso para parpadear (escala en Y)."""
        p, n = self.surf(origin, direction, sink=r * 0.25)
        ry, rx = math.atan2(n[0], n[2]), -math.asin(np.clip(n[1], -1, 1))
        b = 'eye' + side; self.bone(b, p, p + np.array([0, max(r * 1.5, 0.03), 0]), parent)
        R = (rx, ry, 0)
        if white: self.bit(b, 's', p - n * r * 0.1, (r * 1.35, r * 1.5, r * 0.55), white, R)
        self.bit(b, 's', p, (r, r * 1.22, r * 0.6), color, R)
        if shine: self.bit(b, 's', p + n * r * 0.5 + np.array([-0.32 * r, 0.45 * r, 0]), (r * 0.34, r * 0.36, r * 0.22), '#ffffff', R, (6, 4))

    # ---- campo de distancias
    def _d(self, b, p):
        if b[0] == 'e':
            q = (p - b[2]) @ b[4]
            k0 = np.linalg.norm(q / b[3], axis=1); k1 = np.linalg.norm(q / b[3] ** 2, axis=1)
            return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
        a, ab = b[2], b[3] - b[2]
        t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
        return np.linalg.norm(p - a - t[:, None] * ab, axis=1) - (b[4][0] + (b[4][1] - b[4][0]) * t)

    def field(self, p):
        d = None
        for b in self.blobs:
            e = self._d(b, p); k = b[6] if b[6] is not None else self.k
            if d is None: d = e; continue
            h = np.maximum(k - np.abs(d - e), 0) / k
            d = np.minimum(d, e) - h * h * k * 0.25
        return d

    def _skin(self):
        """Malla cerrada de la superficie field = 0 (surface nets)."""
        lo = np.min([np.minimum(b[2], b[3]) - max(b[4]) if b[0] == 't' else b[2] - max(b[3]) for b in self.blobs], axis=0) - 0.05
        hi = np.max([np.maximum(b[2], b[3]) + max(b[4]) if b[0] == 't' else b[2] + max(b[3]) for b in self.blobs], axis=0) + 0.05
        v = self.voxel; n = np.ceil((hi - lo) / v).astype(int) + 1
        G = np.stack(np.meshgrid(*[lo[i] + v * np.arange(n[i]) for i in range(3)], indexing='ij'), -1)
        F = self.field(G.reshape(-1, 3)).reshape(n); I = F < 0
        acc = np.zeros(tuple(n - 1) + (3,)); cnt = np.zeros(tuple(n - 1))
        cor = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
        cut = lambda c: tuple(slice(c[i], n[i] - 1 + c[i]) for i in range(3))
        for a in cor:
            for ax in range(3):
                if a[ax]: continue
                b = list(a); b[ax] = 1
                fa, fb = F[cut(a)], F[cut(b)]; m = (fa < 0) != (fb < 0)
                t = np.where(m, fa / np.where(m, fa - fb, 1), 0)
                q = np.array(a, float) + 0; pt = np.broadcast_to(q, fa.shape + (3,)).copy(); pt[..., ax] += t
                acc += pt * m[..., None]; cnt += m
        act = cnt > 0; idx = -np.ones(act.shape, int); idx[act] = np.arange(act.sum())
        P = (np.argwhere(act) + acc[act] / cnt[act][:, None]) * v + lo
        quads = []
        for ax in range(3):
            u, w = (ax + 1) % 3, (ax + 2) % 3
            s0 = [slice(1, -1)] * 3; s0[ax] = slice(0, -1); s1 = list(s0); s1[ax] = slice(1, None)
            A, B = I[tuple(s0)], I[tuple(s1)]; off = np.array([1, 1, 1]); off[ax] = 0
            for inside, flip in ((A & ~B, False), (B & ~A, True)):
                c = np.argwhere(inside) + off
                if not len(c): continue
                du, dw = np.zeros(3, int), np.zeros(3, int); du[u] = 1; dw[w] = 1
                Q = np.stack([idx[tuple((c - x).T)] for x in (du + dw, dw, 0 * du, du)], 1)
                quads.append(Q[:, ::-1] if flip else Q)
        return P, np.concatenate(quads)

    # ---- construcción en Blender
    def build(self):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        sc = bpy.context.scene; sc.render.fps = FPS
        P, Q = self._skin()
        me = bpy.data.meshes.new(self.name); me.from_pydata([bl(p) for p in P], [], Q.tolist()); me.update()
        ob = bpy.data.objects.new(self.name, me); sc.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
        m = ob.modifiers.new('suave', 'SMOOTH'); m.iterations = 2; m.factor = 0.5
        m = ob.modifiers.new('ligero', 'DECIMATE'); m.ratio = min(1, self.tris / (len(Q) * 2)); m.use_symmetry = True; m.symmetry_axis = 'X'
        for md in list(ob.modifiers): bpy.ops.object.modifier_apply(modifier=md.name)
        V = np.array([(v.co.x, v.co.z, -v.co.y) for v in me.vertices])
        D = np.stack([self._d(b, V) for b in self.blobs], 1)
        near = D.argmin(1); col = np.array([lin(b[5]) for b in self.blobs])[near]
        bone_of = np.array([b[1] for b in self.blobs])
        for c, r, color, only in self.paints:
            ins = np.linalg.norm((V - c) / r, axis=1) < 1
            if only: ins &= np.isin(bone_of[near], only)
            col[ins] = lin(color)
        names = list(self.bones); W = np.zeros((len(V), len(names)))
        E = np.exp(-(D - D.min(1, keepdims=True)) / 0.016)
        for i, b in enumerate(self.blobs): W[:, names.index(b[1])] = np.maximum(W[:, names.index(b[1])], E[:, i])
        W[W < 0.06] = 0
        keep = np.argsort(-W, 1)[:, 4:]; np.put_along_axis(W, keep, 0, 1); W /= W.sum(1, keepdims=True)
        # piezas nítidas
        vs, fs, cs, ws = [tuple(v.co) for v in me.vertices], [tuple(p.vertices) for p in me.polygons], col.tolist(), W.tolist()
        for bone, kind, c, r, R, color, seg in self.bits:
            pv, pf = PRIM[kind](*seg); base = len(vs); w = [0.0] * len(names); w[names.index(bone)] = 1.0
            for p in pv: vs.append(tuple(bl(c + R @ (np.array(p) * r)))); cs.append(lin(color)); ws.append(w)
            fs += [tuple(base + i for i in f) for f in pf]
        full = bpy.data.meshes.new(self.name + '_malla'); full.from_pydata(vs, [], fs); full.update()
        bm = bmesh.new(); bm.from_mesh(full); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(full); bm.free(); full.shade_smooth()
        ob.data = full; bpy.data.meshes.remove(me)
        a = full.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[np.array(cs), np.ones(len(cs))].ravel().astype(np.float32))
        full.color_attributes.active_color = a
        mat = bpy.data.materials.new('pelaje'); mat.use_nodes = True; full.materials.append(mat)
        nt = mat.node_tree; vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Color'; nt.links.new(vc.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color'])
        # huesos
        ad = bpy.data.armatures.new(self.name + '_huesos'); arm = bpy.data.objects.new(self.name + '_rig', ad); sc.collection.objects.link(arm)
        bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = arm; arm.select_set(True)
        bpy.ops.object.mode_set(mode='EDIT')
        for n, (h, t, p) in self.bones.items():
            e = ad.edit_bones.new(n); e.head, e.tail = bl(h), bl(t); e.roll = 0
            if p: e.parent = ad.edit_bones[p]
        bpy.ops.object.mode_set(mode='POSE')
        for n in names:
            g = ob.vertex_groups.new(name=n); j = names.index(n)
            for i, w in enumerate(ws):
                if w[j] > 0: g.add([i], w[j], 'REPLACE')
        ob.parent = arm; ob.modifiers.new('Huesos', 'ARMATURE').object = arm
        rest = {b.name: b.matrix_local.to_quaternion() for b in ad.bones}
        arm.animation_data_create()
        for cname, dur, fn, fps in self.clips:
            act = bpy.data.actions.new(cname); act.use_fake_user = True; arm.animation_data.action = act
            n = max(4, round(dur * fps)); used = set()
            frames = [fn(i / n) for i in range(n + 1)]
            for f in frames: used |= set(f)
            prev = {}
            for i, pose in enumerate(frames):
                fr = i / n * dur * FPS
                for b in used:
                    v = pose.get(b, ()); v = tuple(v) + (0,) * (6 - len(v)) if len(v) < 6 else tuple(v)
                    pb = arm.pose.bones[b]; q0 = rest[b]; pb.rotation_mode = 'QUATERNION'
                    q = Quaternion(bl((0, 1, 0)), v[1]) @ Quaternion(bl((1, 0, 0)), v[0]) @ Quaternion(bl((0, 0, 1)), v[2])
                    ql = q0.inverted() @ q @ q0
                    if b in prev and prev[b].dot(ql) < 0: ql.negate()
                    prev[b] = ql.copy(); pb.rotation_quaternion = ql; pb.keyframe_insert('rotation_quaternion', frame=fr)
                    if any(f.get(b, ())[3:6] not in ((), (0, 0, 0)) for f in frames if b in f): pb.location = q0.inverted() @ bl(v[3:6]); pb.keyframe_insert('location', frame=fr)
                    if any(len(f.get(b, ())) > 6 for f in frames): s = v[6] if len(v) > 6 else 1; pb.scale = (1, s, 1); pb.keyframe_insert('scale', frame=fr)
            for pb in arm.pose.bones: pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0); pb.scale = (1, 1, 1)
        bpy.ops.object.mode_set(mode='OBJECT')
        arm.animation_data.action = bpy.data.actions.get('idle')
        return ob, arm, len(full.vertices), sum(len(f) - 2 for f in fs)

    def clip(self, name, dur, fn, fps=8):
        self.clips.append((name, dur, fn, fps))


def _sphere(n, m):
    v = [(0, 1, 0)] + [(math.sin(math.pi * j / m) * math.cos(2 * math.pi * i / n), math.cos(math.pi * j / m), math.sin(math.pi * j / m) * math.sin(2 * math.pi * i / n)) for j in range(1, m) for i in range(n)] + [(0, -1, 0)]
    f = [(0, 1 + (i + 1) % n, 1 + i) for i in range(n)]
    for j in range(m - 2):
        a, b = 1 + j * n, 1 + (j + 1) * n
        f += [(a + i, a + (i + 1) % n, b + (i + 1) % n, b + i) for i in range(n)]
    L = len(v) - 1; a = 1 + (m - 2) * n
    return v, f + [(L, a + i, a + (i + 1) % n) for i in range(n)]


def _cone(n, m):
    """Cono con la base en y = 0 y la punta en y = 1."""
    v = [(math.cos(2 * math.pi * i / n), 0, math.sin(2 * math.pi * i / n)) for i in range(n)] + [(0, 1, 0), (0, 0, 0)]
    return v, [(i, n, (i + 1) % n) for i in range(n)] + [((i + 1) % n, n + 1, i) for i in range(n)]


def _cyl(n, m):
    v = [(math.cos(2 * math.pi * i / n), y, math.sin(2 * math.pi * i / n)) for y in (-1, -1, 1, 1) for i in range(n)]
    f = [(n + i, 2 * n + i, 2 * n + (i + 1) % n, n + (i + 1) % n) for i in range(n)]
    return v, f + [tuple(range(n)), tuple(reversed(range(3 * n, 4 * n)))]


PRIM = {'s': _sphere, 'c': _cone, 'y': _cyl}


def smooth(a, b, x):
    t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)


def hold(u, a, b, c, d):
    """0 → 1 entre a y b, se mantiene, y 1 → 0 entre c y d."""
    return smooth(a, b, u) * (1 - smooth(c, d, u))


S = lambda u, n=1, ph=0.0: math.sin(2 * math.pi * (n * u + ph))
