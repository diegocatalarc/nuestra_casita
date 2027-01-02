"""Adelgaza un .glb animado (giros en 16 bits, normales y pesos en 8 bits): menos de la mitad, sin diferencia visible.

    python tools/blender/compacta.py archivo.glb …      (no necesita Blender, solo numpy; animales.py ya lo aplica)
"""
import json
import struct
import sys

import numpy as np

DT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
CT = {np.dtype(v): k for k, v in DT.items()}
N = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


def compacta(path, quant=False, col8=False):
    """quant: posiciones en 16 bits con la escala en el nodo (solo para mallas sin huesos; las lee scene/flora.js). col8: colores en 8 bits (paisaje lejano)."""
    raw = open(path, 'rb').read(); n = struct.unpack('<I', raw[12:16])[0]
    j = json.loads(raw[20:20 + n]); blob = raw[28 + n:]

    def read(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; k = N[a['type']]; dt = np.dtype(DT[a['componentType']])
        st = v.get('byteStride') or dt.itemsize * k; o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        return np.stack([np.frombuffer(blob, dt, k, o + st * r) for r in range(a['count'])]), a
    buf, views, accs, seen = bytearray(), [], [], {}

    def put(arr, kind, norm=False, mm=False, target=None, pad=0):
        key = (arr.tobytes(), kind, arr.dtype.str)
        if key in seen: return seen[key]
        full = np.c_[arr, np.zeros((len(arr), pad), arr.dtype)] if pad else arr
        v = {'buffer': 0, 'byteOffset': len(buf), 'byteLength': full.nbytes}
        if pad: v['byteStride'] = full.dtype.itemsize * full.shape[1]
        if target: v['target'] = target
        buf.extend(full.tobytes()); buf.extend(b'\0' * (-len(buf) % 4)); views.append(v)
        a = {'bufferView': len(views) - 1, 'componentType': CT[arr.dtype], 'count': len(arr), 'type': kind}
        if norm: a['normalized'] = True
        if mm: a['min'], a['max'] = [float(x) for x in arr.min(0)], [float(x) for x in arr.max(0)]
        accs.append(a); seen[key] = len(accs) - 1; return seen[key]
    for m in j['meshes']:
        for p in m['primitives']:
            for k, i in list(p['attributes'].items()):
                d, a = read(i); t = 34962
                if k == 'POSITION' and quant:
                    e = float(np.abs(d).max()); r = put(np.round(d / e * 32767).astype(np.int16), 'VEC3', True, True, t, 1)
                    for o in j['nodes']:
                        if o.get('mesh') == j['meshes'].index(m): o['scale'] = [e] * 3
                elif k == 'POSITION': r = put(d.copy(), 'VEC3', mm=True, target=t)
                elif k == 'NORMAL': r = put(np.round(d * 127).astype(np.int8) if d.dtype.kind == 'f' else d.copy(), 'VEC3', True, target=t, pad=1)
                elif k == 'COLOR_0' and col8 and d.dtype == np.uint16: r = put(np.round(d / 257).astype(np.uint8), a['type'], True, target=t)
                elif k == 'WEIGHTS_0' and d.dtype.kind == 'f':
                    q = np.round(d * 255).astype(int); q[np.arange(len(q)), q.argmax(1)] += 255 - q.sum(1); r = put(q.astype(np.uint8), 'VEC4', True, target=t)
                else: r = put(d.copy(), a['type'], a.get('normalized', False), target=t)
                p['attributes'][k] = r
            d, a = read(p['indices']); p['indices'] = put(d.copy(), 'SCALAR', target=34963)
    for s in j.get('skins', []): s['inverseBindMatrices'] = put(read(s['inverseBindMatrices'])[0].copy(), 'MAT4')
    for an in j.get('animations', []):
        for s in an['samplers']:
            ch = next(c for c in an['channels'] if an['samplers'][c['sampler']] is s); path_ = ch['target']['path']
            s['input'] = put(read(s['input'])[0].copy(), 'SCALAR', mm=True); d, a = read(s['output'])
            if path_ == 'rotation' and d.dtype.kind == 'f': s['output'] = put(np.round(d * 32767).astype(np.int16), 'VEC4', True)
            else: s['output'] = put(d.copy(), a['type'], a.get('normalized', False))
    j['accessors'], j['bufferViews'], j['buffers'] = accs, views, [{'byteLength': len(buf)}]
    for k in ('extensionsUsed', 'extensionsRequired'): j[k] = sorted(set(j.get(k, [])) | {'KHR_mesh_quantization'})
    js = json.dumps(j, separators=(',', ':'), ensure_ascii=False).encode(); js += b' ' * (-len(js) % 4)
    out = struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf)
    open(path, 'wb').write(out); return len(out)


if __name__ == '__main__':
    for f in sys.argv[1:]: print(f, f'{compacta(f) / 1024:.0f} KB')
