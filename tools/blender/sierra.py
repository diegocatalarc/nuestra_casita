"""La Sierra: terreno con alturas, puente colgante, cuevas, refugio, escalas y mirador (docs/blender.md, docs/sierra.md).

  python tools/blender/sierra.py     # src/assets/places/sierra.glb, src/assets/places/paso.glb y src/game/sierraData.js

El terreno se calcula una sola vez aquí: el glb es lo que se ve y sierraData.js lo que se pisa (alturas, casillas, árboles y sitios).
¡OJO! Cambiar la forma cambia por dónde se anda: pasa después `npm test` (tests/sierra.test.js recorre la zona entera).
"""
import sys, os, math, json, random, base64
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
import bpy, numpy as np
import fachadas as FA
from lugares import Obra, V, TAU
from kit import lin
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
W, D, ST = 66, 60, 0.4
# camino: x, z, altura
PATH = [(29, 55.5, 0), (32, 53, 0), (34.5, 49, 0), (38, 46, 0), (48, 43, 1.2), (55, 38.5, 3.0), (49, 34.5, 4.2), (40, 34, 5.2), (33.5, 32, 6.2), (30.5, 30.5, 6.6), (18, 28.5, 6.6), (11, 28.5, 7.0), (7.4, 27.4, 7.0), (5.2, 23.4, 8.3), (10, 18.5, 9.8), (17, 17, 10.6), (17.5, 11, 12.2), (13, 7.5, 13.2), (17, 5, 13.6)]
SIDE = [(49, 34.5, 4.2), (56, 30, 5.4), (56, 23, 7.2), (49, 19.5, 8.6), (42, 19, 9.0)]   # al refugio y la cueva alta
LADDERS = [[(41, 44.4, 41.2), (41, 37.9, 35.6)], [(9, 39.0, 36.9), (9, 33.0, 30.6)]]   # x, z de abajo, z de arriba; dos atajos de dos escalas
PADS = [(17.5, 4.5, 13.6, 4.2), (43, 17.5, 9.0, 4.8), (56, 38.5, 3.0, 3.2), (9, 28.4, 7.0, 2.8), (14, 27, 6.85, 1.9), (41, 40, 2.9, 1.9), (41, 34.6, 5.05, 1.6), (9, 35.2, 3.8, 2.0), (9, 42, 0.0, 3.0), (33, 54, 0.0, 4.5)]
RIVER = [(25, -26), (24.5, 3), (24.5, 14), (25.5, 24), (24, 32), (26, 40), (22, 46), (20, 52), (17, 62), (14, 92)]
rnd = random.Random(5)
def vnoise(x, z, s):
    r = np.random.RandomState(s).rand(64, 64); i, j = np.floor(x).astype(int), np.floor(z).astype(int); f, g = x - i, z - j; f, g = f*f*(3-2*f), g*g*(3-2*g); q = lambda a, b: r[a % 64, b % 64]
    return (q(i, j)*(1-f)+q(i+1, j)*f)*(1-g)+(q(i, j+1)*(1-f)+q(i+1, j+1)*f)*g
def poly(x, z, P):
    """distancia a la línea, altura interpolada y avance"""
    best = np.full(x.shape, 1e9); hh = np.zeros(x.shape); tt = np.zeros(x.shape); acc = 0
    for a, b in zip(P, P[1:]):
        dx, dz = b[0]-a[0], b[1]-a[1]; L = math.hypot(dx, dz); t = np.clip(((x-a[0])*dx+(z-a[1])*dz)/L**2, 0, 1); d = np.hypot(x-a[0]-t*dx, z-a[1]-t*dz); m = d < best
        best = np.where(m, d, best); tt = np.where(m, acc+t*L, tt)
        if len(a) > 2: hh = np.where(m, a[2]+(b[2]-a[2])*t, hh)
        acc += L
    return best, hh, tt
def curve(P, k=3):
    P = [np.array(p, float) for p in P]
    for _ in range(k):
        Q = [P[0]]
        for a, b in zip(P, P[1:]): Q += [a*0.75+b*0.25, a*0.25+b*0.75]
        P = Q + [P[-1]]
    return P
PC, SC, RC = curve(PATH), curve(SIDE), curve(RIVER)
sst = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
WATER = lambda z: np.where(z < 16.5, 11.2, np.where(z < 34, 3.2, -0.25-0.035*np.maximum(z-60, 0)**1.9))
def ground(x, z):
    w = (vnoise(x*0.13, z*0.13, 1)-0.5)*7 + (vnoise(x*0.4, z*0.4, 2)-0.5)*2.2; q = z + w + np.abs(x-30)*0.06; h = np.zeros(x.shape)
    for zz, up in ((43, 3.0), (35.5, 3.0), (27, 3.2), (19, 3.0), (10.5, 2.6)): h += up*sst(0.7, -0.7, q-zz)
    pk = lambda cx, cz, H, R: H*np.clip(1-np.hypot(x-cx, z-cz)/(R*(0.9+0.25*vnoise(x*.3, z*.3, 5))), 0, 1)**1.1
    m = np.maximum.reduce([pk(35, 0, 15, 11), pk(3, -1, 11, 9), pk(51, 1, 12, 12), pk(65, 5, 11, 10)]); h = np.where(m > 0, np.maximum(h, 9 + m*1.1), h)
    h += (vnoise(x*0.9, z*0.9, 3)-0.5)*0.5
    for P, wd in ((SC, 1.5), (PC, 1.6)):
        d, ph, _ = poly(x, z, P); k = sst(wd, wd+1.5, d + (vnoise(x*1.1, z*1.1, 4)-0.5)*0.9); h = ph*(1-k)+h*k
    for cx, cz, y, R in PADS: k = sst(R, R+1.3, np.hypot(x-cx, z-cz)); h = y*(1-k)+h*k
    out = np.maximum(np.maximum(x-W, z-D), 0); h = h - 0.035*out**1.9*(0.7+0.6*vnoise(x*.15, z*.15, 12)); back = np.maximum(np.maximum(-x, -z), 0); h = h + np.minimum(back*0.5, 7)*vnoise(x*.12+3, z*.12, 13) + np.where(back > 0, pk(-9, 14, 13, 10)+pk(-12, 38, 11, 11)+pk(18, -13, 12, 12)+pk(44, -14, 13, 12)+pk(62, -13, 9, 11), 0)
    d, _, _ = poly(x, z, RC); wd = np.where(z < 16.5, 1.5, np.where(z < 34, 2.4, 2.1)) + 1.7*np.exp(-((z-37.5)/2.6)**2) + 1.2*np.exp(-((z-20)/2.4)**2); k = sst(wd, wd+1.6, d+(vnoise(x, z, 6)-0.5)*0.6); return np.minimum(h, WATER(z)-0.8)*(1-k)+h*k
def blur(a, n):
    for ax in (0, 1):
        k = np.ones(2*n+1)/(2*n+1); a = np.apply_along_axis(lambda v: np.convolve(np.pad(v, n, mode='edge'), k, 'valid'), ax, a)
    return a
ROCK = [np.array(lin(c)) for c in ('#b9a08a', '#a58f7d', '#c8b298', '#9a897b', '#bfa58c')]; G = [np.array(lin(c)) for c in ('#6f9c3c', '#7fae48', '#5f8c36')]; DIRT = np.array(lin('#c79a63')); SNOW = np.array(lin('#f4f7fb')); SAND = np.array(lin('#d8bd8c'))
CH = 17
def malla(x0, z0, x1, z1, ST, skip=None):
  nx, nz = round((x1-x0)/ST)+1, round((z1-z0)/ST)+1; X, Z = np.meshgrid(x0+np.arange(nx)*ST, z0+np.arange(nz)*ST, indexing='ij'); B = skip is None; in0 = (X > x0) & (X < x1) & (Z > z0) & (Z < z1); JX = X+in0*(vnoise(X*3.1, Z*2.7, 8)-0.5)*0.42; JZ = Z+in0*(vnoise(X*2.9, Z*3.3, 9)-0.5)*0.42; H = ground(JX, JZ) - (0 if B else 0.12*((X > skip[0]) & (X < skip[2]) & (Z > skip[1]) & (Z < skip[3])))
  AO = np.clip(1 - np.clip(blur(H, 3)-H, 0, 2)*0.3 - np.clip(blur(H, 7)-H, 0, 3)*0.07, 0.42, 1); dR = poly(JX, JZ, RC)[0]; dP = np.minimum(poly(JX, JZ, PC)[0], poly(JX, JZ, SC)[0]+0.25)
  P = np.stack([JX, H, JZ], -1); gy, gx = np.gradient(H, ST)[1], np.gradient(H, ST)[0]; SN = np.stack([-gx, np.ones_like(H), -gy], -1); SN /= np.linalg.norm(SN, axis=-1, keepdims=True)
  OUT = {}; cuts = vnoise(X*0.35, Z*0.35, 11)
  for i in range(nx-1):
      for j in range(nz-1):
          cx, cz = X[i, j]+ST/2, Z[i, j]+ST/2
          if not B and skip[0] < cx-ST and cx+ST < skip[2] and skip[1] < cz-ST and cz+ST < skip[3]: continue
          pos, nor, col = OUT.setdefault((int((cx+60)//CH), int((cz+60)//CH)), ([], [], []))
          for T in (((i, j), (i, j+1), (i+1, j)), ((i+1, j), (i, j+1), (i+1, j+1))) if (i+j) % 2 else (((i, j), (i, j+1), (i+1, j+1)), ((i, j), (i+1, j+1), (i+1, j))):
              q = [P[t] for t in T]; n = np.cross(q[1]-q[0], q[2]-q[0]); n /= np.linalg.norm(n); cy = (q[0][1]+q[1][1]+q[2][1])/3; steep = n[1] < 0.74; t0 = T[0]; rv = rnd.random()
              for t, p in zip(T, q):
                  if steep:
                      b = int((cy+cuts[t0]*1.6)/0.62); c = ROCK[(b*7+3) % 5]*(0.9+0.16*rv)*(0.72+0.42*((cy/0.62+cuts[t0]*2.6) % 1)); m = n
                      if cy > 15.5 and n[1] > 0.5: c = SNOW*(0.92+0.08*rv)
                  else:
                      g = G[0]*(1-cuts[t])+G[1]*cuts[t]; c = g*(0.95+0.1*cuts[t]); m = SN[t]; k = float(sst(1.25, 0.95, np.array(dP[t]+(cuts[t]-0.5)*0.7))); c = c*(1-k)+DIRT*(0.94+0.1*cuts[t])*k
                      lowb = float(sst(0.75, 0.2, np.array(p[1]-WATER(p[2]))))*float(sst(4.6, 3.2, np.array(dR[t]+cuts[t]))); c = c*(1-lowb)+SAND*lowb; s = float(sst(13.6, 15.2, np.array(cy+cuts[t]*1.2))); c = c*(1-s)+SNOW*s
                  pos.append(p); nor.append(m); col.append(np.clip(c*AO[t], 0, 1))
  return OUT
def hat(x, z): return float(ground(np.array([float(x)]), np.array([float(z)]))[0])
PIEZAS = []
def pack(name, pos, nor, col, idx=None):
    """Malla suelta → pieza, juntando los vértices iguales."""
    A = np.c_[np.round(np.array(pos, float), 3), np.round(np.array(nor, float), 2), np.round(np.array(col, float), 3)]; idx = np.arange(len(A)) if idx is None else np.array(idx)
    U, inv = np.unique(A[idx], axis=0, return_inverse=True); inv = inv.ravel(); p = Obra(name); p.v = [tuple(q) for q in U[:, :3]]; p.n = [tuple(q) for q in U[:, 3:6]]; p.c = [(*q, 0.0) for q in U[:, 6:9]]; p.f = [tuple(int(k) for k in q) for q in inv.reshape(-1, 3)]; PIEZAS.append(p)
def obra(name, o): o.name = name; PIEZAS.append(o)
TROZOS = []
for pre, M in (('s', malla(0, 0, W, D, ST)), ('b', malla(-30, -30, W+30, D+30, 1.2, (0, 0, W, D)))):
    for (a, b), (p, n, c) in sorted(M.items()): TROZOS.append(f'{pre}{a}x{b}'); pack(TROZOS[-1], p, n, c)

# --- agua: tramos llanos y saltos
def agua_y(z, z0, z1): return float(WATER(np.array(z))) if z1 > 80 and z > 35 else 11.2 if z1 < 18 else 3.2 if z1 < 36 else -0.25
SALTOS = ((24.7, 17.3, 11.22, 3.1, 1.75), (24.6, 34.8, 3.22, -0.3, 2.5))
def ribbon(z0, z1, wd, lip=None):
    a, n, c, I = [], [], [], []; zs = np.linspace(z0, z1, 40); R = np.array(RC)[:, :2]
    for z in zs:
        k = int(np.argmin(abs(R[:, 1]-z))); xs = np.interp(z, R[:, 1], R[:, 0]); hw = wd
        if lip: q = float(sst(z1-1.5, z1-.1, np.array(z))); xs = xs*(1-q)+lip[0]*q; hw = wd*(1-q)+lip[4]*q   # se estrecha hasta el labio de la cascada
        for s in (-1, 1): a.append((xs+s*hw, agua_y(z, z0, z1), z)); n.append((0, 1, 0)); c.append((0.5, 0.5, 0.5))
    for i in range(len(zs)-1): I += [2*i, 2*i+2, 2*i+1, 2*i+1, 2*i+2, 2*i+3]
    return a, n, c, I
w = [ribbon(-28, 17.3, 2.6, SALTOS[0]), ribbon(17.2, 34.8, 5.2, SALTOS[1]), ribbon(34.6, 88, 5.5)]
a, n, c, I = [], [], [], []
for r in w: I += [k+len(a) for k in r[3]]; a += r[0]; n += r[1]; c += r[2]
pack('agua', a, n, c, I)
a, n, c, I = [], [], [], []
for (xc, z0, y0, y1, wd) in SALTOS:
    for m in range(-1, 14):
        t = max(m, 0)/13; base = len(a)
        for s in range(9):
            u = s/8*2-1; a.append((xc+u*wd*(1+0.12*t), y0+(y1-y0)*t, z0-.3 if m < 0 else z0+0.9*math.sqrt(t)+0.25*(1-u*u)+0.12*math.sin(u*9))); n.append((u*0.3, 0.35, 0.9)); c.append((0.5, 0.5, 0.5))
        if m >= 0: I += [q for s in range(8) for q in (base-9+s, base+s, base-8+s, base-8+s, base+s, base+1+s)]
pack('salto', a, n, c, I)
e = Obra('espuma', 2)
for xc, z, y, R in ((24.7, 18.6, 3.2, 1.9), (24.6, 36.1, -0.25, 2.6)):
    for i in range(40): a0 = i*2.4; r = R*math.sqrt(((i*7) % 40)/40); e.ball((xc+math.cos(a0)*r, y, z+math.sin(a0)*r*0.4), 0.16+0.2*((i*5) % 7)/7, '#ffffff', 7, 4, y0=-0.2)
obra('espuma', e)

# --- puente colgante
b = Obra('puente', 3); A, B = V(30.0, 6.65, 30.4), V(18.7, 6.65, 28.6); d = B-A; L = L0 = np.linalg.norm(d); u = d/L; PA, PU = A, u; s = V(-u[2], 0, u[0]); sag = lambda t: 4*t*(1-t)*-0.95; N = 34
at = lambda t, o, y, A=A, d=d, s=s: A+d*t+s*o+V(0, sag(t)+y, 0); ya = -math.atan2(u[2], u[0])
for i in range(N):
    t = (i+.5)/N; b.box(at(t, 0, 0), (L/N*0.8, 0.09, 1.7), ['#c58f58', '#b57f4b', '#d29c63'][i % 3], (0, ya+rnd.uniform(-.05, .05), rnd.uniform(-.04, .04)), tone=rnd.uniform(.9, 1.1), wob=0.02)
for o in (-0.85, 0.85):
    T = np.linspace(0, 1, 26); b.tube([at(t, o, 1.0+0.35*(2*t-1)**2) for t in T], 0.05, '#e2c992', 5); b.tube([at(t, o, -0.02) for t in T], 0.045, '#cdb079', 5)
    for t in T[1:-1]: b.tube([at(t, o, 0), at(t, o, 1.0+0.35*(2*t-1)**2)], 0.022, '#e2c992', 4)
    for t, k in ((0, -1), (1, 1)): q = at(t, o, 0)+u*k*0.25; b.tube([q-V(0, .7, 0), q+V(0, 1.7, 0)], 0.14, '#7a4f33', 7); b.lathe([(0.2, 1.62), (0.2, 1.8), (0.0, 1.98)], 7, '#e8655a', c=tuple(q))
for i in range(12):
    t = (i+.7)/13; q = at(t, 0.88, 0.86+0.35*(2*t-1)**2); c = ['#ff8fb0', '#ffd23a', '#7ec8e3', '#fff3df'][i % 4]; b.tri([q-u*0.2, q+u*0.2, q-V(0, .34, 0)], c, 1.0, s, 0.0); b.tri([q+u*0.2, q-u*0.2, q-V(0, .34, 0)], c, 1.0, -s, 0.0)
obra('puente', b)
b = Obra('roto', 5)
for o in (-0.85, 0.85):
    for t, k in ((0, -1), (1, 1)): q = at(t, o, 0)+u*k*0.25; b.tube([q-V(0, .7, 0), q+V(0, 1.7, 0)], 0.14, '#7a4f33', 7); b.lathe([(0.2, 1.62), (0.2, 1.8), (0.0, 1.98)], 7, '#a8a39c', c=tuple(q))
    for t, k in ((0, 1), (1, -1)): q = at(t, o, 1.3); b.tube([q, q+u*k*0.5+V(0, -.9, 0), q+u*k*0.75+V(0, -2.4, 0), q+u*k*0.7+V(0, -3.4, 0)], 0.05, '#cdb079', 5)
for t, k in ((0, 1), (1, -1)):
    for i in range(5): b.box(at(t, 0, 0)+u*k*(0.2+i*.12)+V(0, -.35-i*.55, 0), (0.09, 0.3, 1.5), ['#b57f4b', '#9c6b3e'][i % 2], (0, ya, k*(.1+.06*i)), wob=.03)
    b.box(at(t, 0, .75)+u*-k*0.5, (0.1, 0.3, 1.9), '#e8655a', (0.05, ya, 0), wob=.02)
obra('roto', b)

# --- cuevas: arco de roca con interior oscuro y cristales
k = Obra('cuevas', 7); LAMPS = []
def boca(o, x, y, z, rx, ry):
    """Fondo oscuro del túnel, en abanico."""
    A = np.linspace(0, math.pi, 13)
    for a, b in zip(A, A[1:]): o.tri([V(x, y, z)]+[V(x+math.cos(q)*rx, y+max(0, math.sin(q))*ry, z) for q in (a, b)], '#1a1522', 1.0, (0, 0, 1), 0.0)
def cave(x, z, y, s=1.0):
    z += 0.7
    for i in range(13):
        a = math.pi*i/12; R = 1.75*s; c = V(x+math.cos(a)*R, y+math.sin(a)*R*1.15, z); k.box(c, (0.85*s, 0.8*s, 1.3*s), ['#a58f7d', '#b9a08a', '#93826f'][i % 3], (rnd.uniform(-.2, .2), rnd.uniform(-.3, .3), a), rnd.uniform(.9, 1.1), 0.12)
    boca(k, x, y-.05, z+.3, 1.5*s, 1.72*s)
    for i, (dx, h, c) in enumerate(((-1.0, .75, '#8fd3ff'), (-.62, .5, '#c9a6ff'), (.95, .85, '#ff9ed2'), (.6, .45, '#8fd3ff'))): k.at((0, i, 0.15*(-1 if dx < 0 else 1)), (x+dx*s, y, z+0.6)); k.lathe([(0.15, 0), (0.18, h*0.7), (0, h)], 5, c, True); k.at()
    for sx in (-1, 1): q = V(x+sx*2.35*s, y, z+0.9); k.tube([q, q+V(0, 1.35, 0)], 0.06, '#5b3b28', 6); k.box(q+V(0, 1.5, 0), (0.3, 0.06, 0.3), '#3d3f4a'); k.box(q+V(0, 1.86, 0), (0.36, 0.08, 0.36), '#3d3f4a', taper=.5); LAMPS.append(tuple(q+V(0, 1.68, 0)))
cave(14, 24.6, 6.85, 1.0); cave(40.2, 14.4, 9.0, 1.15)
obra('cuevas', k)

# --- refugio, mirador, escala de cuerda, carteles
r = Obra('refugio', 9); X0, Y0, Z0 = 46.6, 9.0, 16.6
for i in range(8):
    for zz in (-1.35, 1.35): r.tube([(X0-1.9, Y0+.15+i*.25, Z0+zz), (X0+1.9, Y0+.15+i*.25, Z0+zz)], 0.14, ['#a8683c', '#b97a48'][i % 2], 7)
    for xx in (-1.7, 1.7): r.tube([(X0+xx, Y0+.15+i*.25, Z0-1.55), (X0+xx, Y0+.15+i*.25, Z0+1.55)], 0.14, ['#b97a48', '#a8683c'][i % 2], 7)
for sg in (-1, 1):
    for i in range(6): t = (i+.5)/6; r.box((X0, Y0+3.35-t*1.45, Z0+sg*t*2.0), (4.5, 0.12, 0.44), ['#c9584c', '#b84c43', '#d6675a'][i % 3], (sg*0.63, 0, 0), rnd.uniform(.93, 1.07), 0.02)
for xx in (-1.84, 1.84): r.tri([V(X0+xx, Y0+2.05, Z0-1.5), V(X0+xx, Y0+2.05, Z0+1.5), V(X0+xx, Y0+3.2, Z0)], '#b97a48', 1, (xx, 0, 0), 0.0)
r.box((X0+.5, Y0+.9, Z0+1.52), (0.85, 1.7, 0.1), '#3f7f8a', wob=.01); r.box((X0-.9, Y0+1.25, Z0+1.5), (0.8, 0.7, 0.08), '#ffd98a'); r.box((X0-.9, Y0+1.25, Z0+1.55), (0.06, 0.7, 0.06), '#7a4a2c'); r.box((X0-.9, Y0+.84, Z0+1.65), (0.95, 0.14, 0.24), '#7a4a2c'); r.box((X0-1.1, Y0+3.3, Z0-.7), (.5, 1.2, .5), '#a79a8d', wob=.03)
for i in range(5): r.ball((X0-1.25+i*.18, Y0+.98, Z0+1.68), .09, ['#ff8fb0', '#ffd23a', '#fff3df'][i % 3], 6, 4)
mx, my, mz = 19.2, 13.6, 6.0   # mirador: barandilla, banco y catalejo
for i in range(8): a = -0.35+i*0.33; q = V(17.2+math.cos(a)*3.5, my-.1, 4.6+math.sin(a)*3.5); r.tube([q, q+V(0, .95, 0)], .08, '#7a4f33', 6); (i and [r.beam(pq+V(0, h, 0), q+V(0, h, 0), .09, .07, '#b57f4b') for h in (.45, .85)]); pq = q
r.box((15.9, my+.42, 4.2), (.55, .1, 1.7), '#d9ae74', wob=.01); [r.box((15.9, my+.2, 4.2+z), (.45, .4, .12), '#7a4a2c') for z in (-.6, .6)]; r.box((15.6, my+.8, 4.2), (.09, .5, 1.7), '#c08350')
q = V(18.9, my, 6.4); [r.tube([q+V(math.cos(a)*.35, 0, math.sin(a)*.35), q+V(0, .95, 0)], .035, '#5b3b28', 5) for a in (0, 2.1, 4.2)]; r.beam(q+V(-.35, .95, -.3), q+V(.4, 1.2, .35), .17, .17, '#d8a63a'); r.beam(q+V(.3, 1.16, .26), q+V(.5, 1.23, .43), .23, .23, '#8a5636')
for n, L in enumerate(LADDERS):
    e, st = Obra(f'escala{n}', 6), Obra(f'estaca{n}', 7)
    for x, z0, z1 in L:
        y0, y1 = hat(x, z0), hat(x, z1); zt = z0+0.35; ym = max(hat(x, z0+(z1-z0)*k/12) for k in range(13))+.12
        for sx in (-.35, .35): e.tube([(x+sx, y0, zt), (x+sx, ym, z1+.9), (x+sx, y1+.12, z1)], .05, '#e2c992', 5)
        for i in range(int((ym-y0)/.36)): t = (.25+i*.36)/(ym-y0); q = V(x, y0+(ym-y0)*t, zt+(z1+.9-zt)*t); e.tube([q-V(.38, 0, 0), q+V(.38, 0, 0)], .055, '#b57f4b', 5)
        for sx in (-.35, .35): st.tube([(x+sx, y1-.3, z1-.1), (x+sx*1.1, y1+.55, z1-.2)], .08, '#7a4f33', 6)
    obra(f'escala{n}', e); obra(f'estaca{n}', st)
# baúl del refugio, farol del mirador y piedras del vado
c = Obra('baul', 8); cx, cy, cz = 43.9, 9.0, 19.0
c.box((cx, cy+.28, cz), (.9, .5, .56), '#a8683c', wob=.01); c.box((cx, cy+.62, cz), (.94, .22, .6), '#b97a48', wob=.01, taper=.8); [c.box((cx+d, cy+.4, cz), (.09, .78, .64), '#d8a63a') for d in (-.3, .3)]; c.box((cx, cy+.5, cz+.3), (.16, .18, .06), '#f4c95d'); obra('baul', c)
c = Obra('farol', 8); fx, fy, fz = 16.6, 13.6, 7.0
c.lathe([(.55, -.1), (.6, .25), (.42, .42), (0, .46)], 8, '#a58f7d', True, c=(fx, fy, fz)); c.box((fx, fy+.5, fz), (.34, .07, .34), '#3d3f4a'); c.box((fx, fy+.98, fz), (.36, .1, .36), '#3d3f4a', taper=.5); c.box((fx, fy+.74, fz), (.22, .38, .22), '#ffd98a')
for a in (-1, 1): [c.box((fx+a*.14, fy+.74, fz+b*.14), (.035, .4, .035), '#3d3f4a') for b in (-1, 1)]
c.tube([V(fx+math.cos(t)*.13, fy+1.08+math.sin(t)*.13, fz) for t in np.linspace(0, math.pi, 7)], .02, '#3d3f4a', 5)
obra('farol', c)
VADO = [(16.3+i*1.25, 50.0+.35*math.sin(i*2.1)) for i in range(9)]
for i, (x, z) in enumerate(VADO): r.lathe([(.62, -.6), (.66, -.1), (.5, .04), (0, .07)], 8, ['#b9a08a', '#a58f7d', '#c8b298'][i % 3], True, c=(x, 0, z))
for x, z in ((35.2, 49), (51.6, 33.2), (7.4, 21.0)):
    y = hat(x, z); r.tube([(x, y-.2, z), (x, y+1.5, z)], .08, '#7a4f33', 6)
    for i, h in enumerate((1.3, .95)): sg = 1 if i else -1; r.box((x+sg*.18, y+h, z+.08), (.95, .26, .07), ['#e8c98d', '#d9ae74'][i], (0, 0, .06*sg), wob=.02)
for t in np.linspace(3, 78, 22):
    d = 0
    for a, c in zip(PC, PC[1:]):
        l = math.hypot(c[0]-a[0], c[1]-a[1])
        if d+l >= t:
            f = (t-d)/l; p = a+(c-a)*f; nn = V(-(c-a)[2] if len(a) == 9 else -(c[1]-a[1]), 0, c[0]-a[0]); nn = nn/np.linalg.norm(nn); break
        d += l
    for sg in (1, -1):
        x, z = p[0]+nn[0]*1.75*sg, p[1]+nn[2]*1.75*sg
        if 17 < x < 32 and 26 < z < 33 or z > 54: continue
        y = hat(x, z)
        if int(t*7) % 3 == 0 and sg > 0: r.tube([(x, p[2]-.3, z), (x, p[2]+1.1, z)], .055, '#5b3b28', 6); r.box((x, p[2]+1.2, z), (.26, .05, .26), '#3d3f4a'); r.box((x, p[2]+1.5, z), (.32, .07, .32), '#3d3f4a', taper=.5); LAMPS.append((x, p[2]+1.35, z))
obra('refugio', r)

# --- paso: peñasco con túnel, se usa en el Valle y al llegar; mira a +Z con la boca en el origen
p = Obra('paso', 4)
for i in range(13):
    a = math.pi*i/12; p.box((math.cos(a)*1.7, math.sin(a)*2.0, 0), (.85, .8, 1.3), ['#a58f7d', '#b9a08a', '#93826f'][i % 3], (rnd.uniform(-.2, .2), rnd.uniform(-.3, .3), a), rnd.uniform(.9, 1.1), .12)
boca(p, 0, 0, .12, 1.45, 1.68)
import valle as VA
for x, z, R, h in ((-2.3, -1.7, 1.7, 2.3), (0, -2.2, 2.2, 3.4), (2.3, -1.6, 1.6, 2.7)): VA.prism(p, rnd, x, z, R, -.3, h, VA.ROCK, '#7fae48', 7)
for sx in (-1, 1): q = V(sx*2.3, 0, 1.0); p.tube([q, q+V(0, 1.35, 0)], .06, '#5b3b28', 6); p.box(q+V(0, 1.45, 0), (.26, .05, .26), '#3d3f4a'); p.box(q+V(0, 1.75, 0), (.32, .07, .32), '#3d3f4a', taper=.5)
p.box((0, 2.75, .72), (1.9, .42, .1), '#e8c98d', wob=.02); p.box((0, 2.75, .7), (2.06, .56, .08), '#7a4f33')
for x, h in ((-.55, .2), (-.2, .3), (.2, .22), (.5, .27)): p.tri([V(x-.2, 2.62, .79), V(x+.2, 2.62, .79), V(x, 2.62+h, .79)], '#6b7f9c', 1, (0, 0, 1), 0.0)
PASO = p

# --- lo que se pisa
N2 = 2; gx, gz = np.meshgrid(np.arange(W*N2+1)/N2, np.arange(D*N2+1)/N2, indexing='ij'); HH = ground(gx, gz)
def seg(x, z, A=PA, u=PU): t = (x-A[0])*u[0]+(z-A[2])*u[2]; return t/L0, abs((x-A[0])*-u[2]+(z-A[2])*u[0])
for i in range(gx.shape[0]):
    for j in range(gx.shape[1]):
        t, d2 = seg(gx[i, j], gz[i, j])
        if 0 <= t <= 1 and d2 < 1.6: HH[i, j] = at(t, 0, .06)[1]
        if 15.6 < gx[i, j] < 27 and 49 <= gz[i, j] <= 51: HH[i, j] = max(HH[i, j], .06)
def hh(x, z): x, z = x*N2, z*N2; a, b = min(int(x), W*N2-1), min(int(z), D*N2-1); f, g = x-a, z-b; return (HH[a, b]*(1-f)+HH[a+1, b]*f)*(1-g)+(HH[a, b+1]*(1-f)+HH[a+1, b+1]*f)*g
TREES, rocks = [], []
FG = np.minimum.reduce([poly(gx, gz, Q)[0] for Q in (PC, SC, RC)])
def far(x, z): return FG[int(round(x*N2)), int(round(z*N2))]
KEEP = [(17.5, 5, 4.4), (43.5, 17.5, 5.2), (9, 27.5, 3.6), (14, 26, 3.4), (29, 55.5, 5.5), (41, 40, 2.4), (9, 35.2, 2.4), (41, 45, 2), (9, 41, 2.6), (15, 50, 2.6), (27, 50, 2.6), (40, 16, 3)]
for i in range(9000):
    x, z = rnd.uniform(.6, W-.6), rnd.uniform(.6, D-.6)
    if far(x, z) < 2.4 or any(math.hypot(x-a, z-c) < R for a, c, R in KEEP) or any(abs(x-l[0]) < 1.5 and l[2]-2 < z < l[1]+2 for q in LADDERS for l in q): continue
    h = hh(x, z); sl = max(abs(hh(min(W, max(0, x+a)), min(D, max(0, z+c)))-h) for a, c in ((.8, 0), (-.8, 0), (0, .8), (0, -.8)))
    if sl > .7 or far(x, z) < 9 and h < float(WATER(np.array(z)))+.2: continue
    small = rnd.random() < .42; gap = 1.3 if small else 2.3
    if any(math.hypot(x-t[1], z-t[3]) < (gap if small else 2.3 if t[6] else 1.3) for t in TREES): continue
    kind = rnd.choice(['mata1', 'mata2', 'roca1', 'roca2', 'tocon']) if small else rnd.choice(['pino1', 'pino2', 'pino3'] if h > 5 or rnd.random() < .5 else ['roble', 'olmo', 'frutal', 'alamo'])
    TREES.append((kind, x, h-.05, z, rnd.uniform(.75, 1.15) if small else rnd.uniform(1.15, 1.7), rnd.random()*TAU, not small))
OUTT = []
while len(OUTT) < 230:
    x, z = rnd.uniform(-20, W+16), rnd.uniform(-20, D+18)
    if -.5 < x < W+.5 and -.5 < z < D+.5 or abs(x-np.interp(z, [q[1] for q in RC], [q[0] for q in RC])) < 5: continue
    h = hat(x, z)
    if h > 15 or max(abs(hat(x+a, z+c)-h) for a, c in ((.7, 0), (0, .7))) > .8 or any(math.hypot(x-t[1], z-t[3]) < 1.8 for t in OUTT): continue
    OUTT.append((rnd.choice(['pino1', 'pino2', 'pino3', 'pino1', 'roble'] if h < 6 else ['pino1', 'pino2']), x, h-.1, z, rnd.uniform(1.2, 1.9), rnd.random()*TAU, True))
B_, P_, G_, BR = 8, 6, 0, 7   # TILE.VOID, PATH, GRASS, BRIDGE
T = np.full((W, D), B_)
for i in range(1, W-1):
    for j in range(1, D-1):
        q = [hh(i+a, j+b) for a in (.05, .5, .95) for b in (.05, .5, .95)]; cx, cz = i+.5, j+.5; t, d2 = seg(cx, cz)
        if 0 <= t <= 1 and d2 < 0.75: T[i, j] = BR; continue
        if 0 <= t <= 1 and d2 < 1.9 and 19.2 < cx < 29.6: continue
        if 16 <= i < 27 and 49 <= j < 51: T[i, j] = BR; continue
        dr = float(poly(np.array([cx]), np.array([cz]), RC)[0][0])
        if dr < 6 and hh(cx, cz) < float(WATER(np.array(cz)))-.1: T[i, j] = 3; continue   # río: no se pisa
        if min(q) < float(WATER(np.array(cz)))+.12 and dr < (4 if cz < 16.5 else 6) or max(q)-min(q) > .95: continue
        T[i, j] = P_ if min(float(poly(np.array([cx]), np.array([cz]), Q)[0][0]) for Q in (PC, SC)) < 1.15 else G_
def stop(x0, z0, x1, z1): T[max(0, int(x0)):int(math.ceil(x1)), max(0, int(z0)):int(math.ceil(z1))] = B_
stop(44.3, 14.6, 49, 18.6); stop(15.3, 3, 16.4, 5.4); stop(18.4, 6, 19.6, 7); stop(43.4, 18.6, 44.6, 19.4)   # refugio, banco, catalejo, baúl
stop(26, 52, 28, 59)   # peñasco de la llegada
for cx, cz in ((14, 25.3), (40.2, 15.1)): stop(cx-2.6, cz-2.4, cx+2.6, cz+.6)
for k, x, y, z, sc, a, big in TREES:
    if big or k.startswith('roca'): T[int(x), int(z)] = B_
for i in range(W):   # escalones demasiado altos entre casillas vecinas: se cierra la más inclinada
    for j in range(D):
        for a, b in ((1, 0), (0, 1), (1, 1), (1, -1)):
            if not (0 <= i+a < W and 0 <= j+b < D) or {B_, 3} & {int(T[i, j]), int(T[i+a, j+b])}: continue
            if abs(hh(i+.5, j+.5)-hh(i+a+.5, j+b+.5)) > 1.15: T[(i, j) if T[i, j] == G_ else (i+a, j+b)] = B_
def flood(starts):
    seen = set(starts); q = list(starts)
    while q:
        i, j = q.pop()
        for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            k = (i+a, j+b)
            if k in seen or not (0 <= k[0] < W and 0 <= k[1] < D) or T[k] in (B_, 3): continue
            seen.add(k); q.append(k)
    return seen
SPOT = dict(gate=(29.6, 55.5), chest=(43.9, 20.6), lamp=(16.6, 8.2), caveW=(14, 27.7), caveE=(40.2, 16.6), bridgeE=(30.9, 30.6), bridgeW=(17.6, 28.5), view=(18.5, 5.2), falls=(33.5, 33.5))
tl = lambda p: (int(p[0]), int(p[1])); BT = [(i, j) for i in range(W) for j in range(D) if T[i, j] == BR and j < 40]
keep = {t: T[t] for t in BT}
for t in BT: T[t] = B_
base = flood([tl(SPOT['gate'])])
for t in BT: T[t] = keep[t]
full = flood([tl(SPOT['gate'])]); links = [tl((x, z)) for q in LADDERS for l in q for x, z in ((l[0], l[1]), (l[0], l[2]))]; allr = flood([tl(SPOT['gate'])]+[t for t in links if T[t] != B_])
print('>> andables sin puente', len(base), 'con puente', len(full), 'con escalas', len(allr), 'escalas pisables', [T[t] != B_ for t in links])
for k, v in SPOT.items(): print('>>  ', k, tl(v), T[tl(v)] != B_, 'sin puente' if tl(v) in base else 'con puente' if tl(v) in full else 'NO SE LLEGA')
for i in range(W):
    for j in range(D):
        if (i, j) not in allr and T[i, j] != 3: T[i, j] = B_
clear = [tl(v) for v in SPOT.values()]+links
free = [t for t in allr if T[t] == G_ and far(t[0]+.5, t[1]+.5) > 2 and all(math.hypot(t[0]-c[0], t[1]-c[1]) > 2 for c in clear)]; free.sort(); rnd.shuffle(free)
FL = [free[0]]
while len(FL) < 8: FL.append(max(free, key=lambda t: min(math.hypot(t[0]-q[0], t[1]-q[1]) for q in FL+[tl(SPOT['gate'])])))
rest = [t for t in free if all(math.hypot(t[0]-q[0], t[1]-q[1]) > 1.6 for q in FL)]; NODES = []
for kind, n in (('rock', 14), ('crystal', 9), ('flower', 12)):
    for t in list(rest):
        if n and all(math.hypot(t[0]-q[1], t[1]-q[2]) > 2 for q in NODES) and (kind != 'crystal' or hh(*t) > 4): NODES.append((kind, *t)); rest.remove(t); n -= 1
R3 = lambda v: round(float(v), 2)
data = dict(w=W, d=D, h=base64.b64encode(np.round((HH.T.ravel()+30)*500).astype('<u2').tobytes()).decode(), t=''.join(str(T[i, j]) for j in range(D) for i in range(W)),
    trees=[[k, R3(x), R3(y), R3(z), R3(sc), R3(a)] for k, x, y, z, sc, a, _ in TREES+OUTT], inner=len(TREES), lamps=[[R3(q) for q in l] for l in LAMPS], flowers=[[a+.5, b+.5] for a, b in sorted(FL)], nodes=NODES, ladders=LADDERS, spots=SPOT, chunks=TROZOS)
open(os.path.join(ROOT, 'src/game/sierraData.js'), 'w').write('// Generado por tools/blender/sierra.py: no editar a mano. Coordenadas locales (casilla − esquina de la zona).\nexport default ' + json.dumps(data, separators=(',', ':')) + ';\n')
bpy.ops.wm.read_factory_settings(use_empty=True)
if '--datos' not in sys.argv:
    FA.save(PIEZAS, 'sierra', sys.argv)
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    FA.save([PASO], 'paso', sys.argv)
if '--mapa' in sys.argv: print('\n'.join('>>m '+''.join('S' if (i, j) in [tl(v) for v in SPOT.values()] else 'L' if (i, j) in links else '*' if (i, j) in FL else {8: '.', 6: '=', 0: 'o' if (i, j) in full else 'x', 7: '#'}[int(T[i, j])] for i in range(W)) for j in range(D)))
print('>> camino', round(sum(math.hypot(b[0]-a[0], b[1]-a[1]) for a, b in zip(PC, PC[1:]))), 'árboles', len(TREES), len(OUTT))
