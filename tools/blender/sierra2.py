"""La Laguna Espejo: segundo tramo de la Sierra (docs/blender.md, docs/sierra.md). Hermano de sierra.py, al que NO cambia.

  python tools/blender/sierra2.py     # src/assets/places/sierra2.glb y src/game/sierra2Data.js   (--datos: sin modelos · --mapa: casillas)

Coordenadas locales de la Sierra: x del juego = x + 40, z = z + 180. Este tramo ocupa x 66–118, z 0–60, y trae un borde nuevo (x 58,8–148,8)
que sustituye a los trozos b7*, b8* y b9* del borde de sierra.glb: el juego deja de dibujarlos (CHUNKS en src/game/sierra.js).
Del primer tramo se leen, sin escribir nada, la función del terreno (sierra.py) y las casillas (sierraData.js), para que la costura coincida.
"""
import sys, os, math, json, random, base64
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
import bpy, numpy as np
import fachadas as FA
from lugares import Obra, V, TAU
from kit import lin
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
src = open(os.path.join(ROOT, 'tools/blender/sierra.py')).read(); exec(src[src.index('W, D, ST = 66'):src.index('CH = 17')])   # solo definiciones: caminos, ruido, `ground` y colores
s = open(os.path.join(ROOT, 'src/game/sierraData.js')).read(); D1 = json.loads(s[s.index('export default ')+15:].rstrip().rstrip(';'))
g0 = ground; rnd = random.Random(8); L3 = lambda h: np.array(lin(h)); X0, X1, BX0, BX1, BZ0, BZ1 = 66, 118, 58.8, 148.8, -30, 90

# ---------------------------------------------------------------- terreno
CIMA = [(74.5, 25, 9), (75, 32, 9), (81, 37.8, 9), (92, 40.3, 9), (103, 37.6, 9), (108.4, 31, 9.2), (108.5, 24, 9.6), (103, 18.8, 9.2), (93, 17, 9), (84.5, 17, 9)]   # orilla: del túnel, por el sur y el este, al norte
ENTR = [(71, 21, 9), (72.5, 23, 9), (74.5, 25, 9)]
SUB = [(84.5, 17, 9), (85.5, 13.6, 9.6), (90, 12.6, 10.4), (104, 12.4, 12.4), (109.5, 10.4, 12.9), (104, 8.2, 13.4), (88, 8, 14.6), (83, 6, 15), (88, 3.8, 15.3), (107, 4.6, 16)]   # tres rampas al Balcón
CALZ = [(92, 40.3, 9), (92, 38.4, 8.3), (92, 36.6, 7.95), (92.3, 32.4, 7.95), (92.6, 28.7, 8.9), (92.5, 25, 7.95), (92.5, 21, 7.95), (92.5, 19.2, 8.3), (92.5, 17, 9)]   # el agua alta la tapa
TRIN = [(107, 4.6, 16), (112.6, 6.5, 15.2), (114.9, 14, 13.2), (114.9, 28, 10.6), (112.5, 38, 8.2), (104, 45.2, 5.8), (92, 47.6, 4.2), (79, 49.3, 1.7), (70, 50, 0.2), (61, 50, 0)]   # pista del trineo
CU = {k: curve(v) for k, v in dict(CIMA=CIMA, ENTR=ENTR, SUB=SUB, CALZ=CALZ, TRIN=TRIN).items()}
LAKE, ISLA, CX, GZ = (92, 28.6, 13.4, 8.6), (92.6, 28.7, 3.0), 95.0, 41.9   # laguna, isla y compuerta
ALTA, BAJA = 8.42, 7.6   # nivel del agua antes y después de abrir la compuerta
LAD = [(97, 16.4, 13.9), (97, 11.6, 9.1)]   # escala tercera: x, z de abajo, z de arriba
ARR = curve([(CX, 36.2), (CX, 43), (CX, 49), (94, 54), (96, 59), (93.5, 65), (95, 72), (92, 82), (94, 112)])
FALL = lambda o: 0.035*np.maximum(o, 0)**1.9
Wa = lambda z: np.interp(z, [43.2, 43.9, 44.6, 48.5, 49.8, 51.5, 53.2, 54.6, 56.5, 60], [7.55, 6.6, 3.55, 3.3, 2.75, 1.6, .65, .15, -.1, -.22]) - FALL(z-60)
def dist(n, x, z): return poly(x, z, CU[n])[0]
def d1(n, x, z): return float(dist(n, np.array([float(x)]), np.array([float(z)]))[0])
def dlago(x, z): return np.hypot((x-LAKE[0])/LAKE[2], (z-LAKE[1])/LAKE[3])
def darr(x, z): return poly(x, z, ARR)[0]
def terr(x, z):
    zc = np.minimum(z, 60); h1 = g0(np.minimum(x, 66), z); out = sst(0, 8, np.maximum(-z, z-60)); k0 = sst(66, 71+8*out, x); c = sst(6, 10, z)*sst(46, 43, z); k0 = k0*(1-c)+sst(66.9, 68.2, x+(vnoise(x*.7, z*.7, 34)-.5)*.9)*c   # entre los dos tramos hay un escalón de roca: por ahí no se sube
    w = (vnoise(x*0.13, zc*0.13, 21)-.5)*3.0+(vnoise(x*.4, zc*.4, 22)-.5)*1.2
    q = zc+w*.5; h = 9.0+2.4*sst(.7, -.7, q-15.2)+2.0*sst(.7, -.7, q-10.4)+1.6*sst(.7, -.7, q-6)+3*sst(20.5, 17, q)*sst(80, 76, x)   # cuenco: pared alta al norte y orilla a 9 m
    h = h-5.0*sst(-.7, .7, zc+w*.8-43.2)-4.0*sst(45, 55, zc+w)   # el labio: 5 m a pico y ladera hasta el prado
    pk = lambda cx, cz, HH, RR, s=5, a=.9, b=.25, f=.3, e=1.1: HH*np.clip(1-np.hypot(x-cx, zc-cz)/(RR*(a+b*vnoise(x*f, zc*f, s))), 0, 1)**e
    h = h+np.maximum.reduce([pk(74, 8, 12, 11), pk(79.8, 20, 7, 6.2), pk(82, -6, 14, 10), pk(98, -9, 15, 11), pk(119, -3, 14, 10)])+(vnoise(x*.9, zc*.9, 3)-.5)*.4
    d = np.hypot((x-LAKE[0])/LAKE[2], (zc-LAKE[1])/LAKE[3])+(vnoise(x*.35, zc*.35, 24)-.5)*.10; k = sst(1.0, .8, d); h = h*(1-k)+6.6*k
    k = sst(ISLA[2], ISLA[2]-1, np.hypot(x-ISLA[0], zc-ISLA[1])*.75); h = h*(1-k)+8.9*k
    for n, wd in (('TRIN', 1.5), ('CIMA', 1.6), ('ENTR', 1.6), ('SUB', 1.5), ('CALZ', .9)):
        dd, ph, _ = poly(x, zc, CU[n]); k = sst(wd, wd+(1.4 if n != 'CALZ' else .9), dd); h = ph*(1-k)+h*k
    for cx, cz, y, RR in ((71, 21.2, 9, 2.2), (109.5, 25, 9.6, 3.0), (107.5, 4.8, 16, 2.8), (92, 40.3, 9, 2.2)): k = sst(RR, RR+1.3, np.hypot(x-cx, zc-cz)); h = y*(1-k)+h*k
    # cierre norte: cordillera detrás del Balcón
    n1, n2 = vnoise(x*.13, z*.13, 31), vnoise(x*.35, z*.35, 32)
    pk = lambda cx, cz, HH, RR: HH*np.clip(1-np.hypot(x-cx, z-cz)/(RR*(.85+.35*vnoise(x*.25, z*.25, 33))), 0, 1)**1.05
    m = np.maximum.reduce([pk(88, -19, 20, 15), pk(106, -20, 17, 15), pk(72, -14, 20, 15), pk(124, -14, 13, 14), pk(140, -10, 11, 14), pk(98, -34, 24, 18), pk(76, -34, 24, 18), pk(120, -36, 20, 18)]); h = h+m*sst(3, -3, z)
    # este: baja en repisas y sigue el bosque; el sur cae como en el primer tramo
    e = x+(n1-.5)*7; dw = 2.4*sst(-.8, .8, e-121.5)+3*sst(-4.5, 4.5, e+(n2-.5)*8-129)+2.4*sst(-.9, .9, e+(n2-.5)*5-139+z*.08)
    h = h-np.minimum(dw, np.maximum(h-0.3, 0))*sst(60, 46, z)*sst(-14, 2, z); da = darr(x, z)
    h = h+sst(61, 72, z)*(n1-.35)*2.6*sst(3, 7, da)+sst(116, 128, x)*sst(40, 50, z)*n1*1.4+(n2-.5)*.25-FALL(z-60)*(1+(.6*vnoise(x*.15, z*.15, 12)-.3)*sst(3, 8, da))-FALL(x-134)*.6
    d = dist('TRIN', x, z); on = np.clip(sst(110, 111.5, x)+(z > 10), 0, 1); h = h+on*(.62*(.55+.9*n2)*np.exp(-((d-1.45)/.34)**2)-.12*sst(1.1, .8, d))   # pista: canal con bordillos
    wd = np.interp(z, [36, 44, 46, 54, 62], [.8, .85, 1.1, 1.0, 1.35]); k = np.where(z < 34.5, 1, sst(wd, wd+.55, da)); h = np.minimum(h, Wa(z)-.6)*(1-k)+h*k   # aliviadero y arroyo
    return h1*(1-k0)+h*k0
def hat(x, z): return float(terr(np.array([float(x)]), np.array([float(z)]))[0])

ROCA1 = np.array(ROCK); ROCA2 = np.array([L3(c) for c in ('#64788f', '#536780', '#7d92aa', '#6e839b', '#879cb4')]); VERDE2 = (L3('#8fa65a'), L3('#a9b468'))
DIRT2, NIEVE, GRAVA, MOJ, RAMPA, SURCO = [L3(c) for c in ('#b9976c', '#dceaff', '#8796a6', '#45566a', '#c6bdb0', '#a3c2e8')]
def aoc(H, k=0.0): return np.clip(1-np.clip(blur(H, 3)-H, 0, 2)*(.3-.08*k)-np.clip(blur(H, 7)-H, 0, 3)*(.07-.02*k), .42+.08*k, 1)
def terreno(X, Z, fijo, S, dentro=None, cose=False):
    """Malla de la rejilla X, Z (con margen de sobra): vértices, normales y colores por esquina de cada cara. `fijo`: filas y columnas sin mover."""
    j0 = ~fijo; JX, JZ = X+j0*(vnoise(X*3.1, Z*2.7, 8)-.5)*.42, Z+j0*(vnoise(X*2.9, Z*3.3, 9)-.5)*.42; H = terr(JX, JZ)
    if dentro is not None: H = H-.12*dentro
    nx, nz = X.shape; AO = aoc(H)*(1-sst(66, 72, X))+aoc(H, 1.0)*sst(66, 72, X); gx, gz = np.gradient(H, S)
    if cose:   # en la costura, la misma sombra y las mismas normales que sierra.glb
        c = int(np.argmin(abs(X[:, 0]-66))); q = (Z[0] >= -1e-6) & (Z[0] <= 60+1e-6); A = aoc(H[c-30:c+1][:, q])[-1]; G = (H[c]-H[c-1])/S
        for i in range(9): w = i/8; AO[c+i, q] = A*(1-w)+AO[c+i, q]*w; gx[c+i] = G*(1-min(1, i/3))+gx[c+i]*min(1, i/3)
    P = np.stack([JX, H, JZ], -1).reshape(-1, 3); I = np.arange(nx*nz).reshape(nx, nz); a, b, c, d = I[:-1, :-1], I[1:, :-1], I[:-1, 1:], I[1:, 1:]
    od = (np.add.outer(np.round(X[:-1, 0]/S).astype(int), np.round(Z[0, :-1]/S).astype(int)) % 2 == 1)[..., None]
    F = np.stack([np.where(od, np.stack([a, c, b], -1), np.stack([a, c, d], -1)), np.where(od, np.stack([b, c, d], -1), np.stack([a, d, b], -1))], 2).reshape(-1, 3)   # dos caras seguidas por casilla
    q = P[F]; n = np.cross(q[:, 1]-q[:, 0], q[:, 2]-q[:, 0]); n /= np.linalg.norm(n, axis=1, keepdims=True); SN = np.stack([-gx, np.ones_like(H), -gz], -1).reshape(-1, 3); SN /= np.linalg.norm(SN, axis=1, keepdims=True)
    x, y, z = P.T; cut = vnoise(X*.35, Z*.35, 11).ravel(); fine = vnoise(x*1.3, z*1.3, 12); r2 = sst(67.5, 75, x+(cut-.5)*3-12*sst(60, 70, z))   # cuánto es de pizarra
    mix = lambda C, c, k: C*(1-np.asarray(k)[:, None])+c*np.asarray(k)[:, None]; cu, fi = cut[:, None], fine[:, None]
    g1 = (G_[0]*(1-cu)+G_[1]*cu)*(.95+.1*cu); g2 = VERDE2[0]*(1-cu)+VERDE2[1]*cu; C = mix(g1, g2, r2*sst(3.2, 6.5, y+cut*1.5)); dl = dlago(x, z); zona = r2*(z < 47)*(x < 122)
    C = mix(C, GRAVA*(.9+.2*fi), zona*sst(.58, .72, fine*.5+cut*.5)*.55); C = mix(C, GRAVA, zona*sst(1.25, 1.05, dl+(cut-.5)*.2)*.85)   # calvas de grava y orilla
    j = (cut-.5)*.5+(fine-.5)*.35; nv = sst(10.4, 11.6, y+j)*sst(16.6, 15.2, z)*sst(80, 83, x)*sst(119, 116.5, x)*sst(-7, 1, z)*sst(5.2, 4, dist('SUB', x, z)+j); nv = np.maximum(nv, sst(22, 24, y+cut*3)*r2*sst(.42, .55, cut*.5+fine*.5))
    C = mix(C, ROCA2[2]*(.85+.25*fi), r2*np.maximum(sst(10.0, 11.0, y+j)*(z < 23), sst(15.6, 17.2, y+j))); C = mix(C, NIEVE*(.94+.06*fi), nv); C = mix(C, SNOW, sst(13.6, 15.2, y+cut*1.2)*(1-r2)*sst(74, 68, x))
    dc = np.minimum(poly(x, z, PC)[0], poly(x, z, SC)[0]+.25); C = mix(C, DIRT*(.94+.1*cu), sst(1.25, .95, dc+(cut-.5)*.7)*(x < 67))
    dc = np.minimum(dist('CIMA', x, z), dist('ENTR', x, z)); C = mix(C, DIRT2*(.92+.12*fi), sst(1.3, .95, dc+j)*(1-nv)); C = mix(C, RAMPA*(.95+.08*fi), sst(1.15, .7, dist('SUB', x, z)+j)*.8)
    for cx, cz, R in ((71, 21.2, 1.9), (109.6, 25, 2.6)): C = mix(C, DIRT2*(.95+.1*fi), sst(R, R-.6, np.hypot(x-cx, z-cz)+j)*.9)
    dt = dist('TRIN', x, z); tr = sst(1.95, 1.6, dt+j*.4)*np.clip((x > 110)+(z > 9), 0, 1); C = mix(C, NIEVE, tr); C = mix(C, SURCO, tr*sst(1.1, .7, dt)*(.32+.2*fine))
    C = mix(C, L3('#8f9a8c'), (z > 43)*sst(2.0, 1.4, darr(x, z)+j)*.85*(1-tr)); C = mix(C, MOJ*(.9+.25*fi), sst(8.75, 8.35, y+(fine-.5)*.25)*sst(1.35, 1.2, dl))   # cauce y piedra mojada
    C = mix(C, g2, sst(3.1, 2.4, np.hypot(x-ISLA[0], z-ISLA[1])+j*.8)*sst(8.6, 8.8, y))
    c0 = C[F]; cy = q[..., 1].mean(1); rv = np.random.RandomState(3).rand(len(F)); ck = cut[F[:, 0]]; r2f = r2[F[:, 0]][:, None]; k = (np.floor((cy+ck*1.6)/.62).astype(int)*7+3) % 5; fr = (cy/.62+ck*2.6) % 1
    rc = (ROCA1[k]*(.72+.42*fr)[:, None]*(1-r2f)+ROCA2[k]*((.74+.4*fr)*1.12)[:, None]*r2f)*(.9+.16*rv)[:, None]; r2f = r2f[:, 0]
    sn = (((cy+ck*3 > 23) & (n[:, 1] > .6) | (cy+ck*4 > 28) & (n[:, 1] > .48)) & (r2f > .5)) | ((cy > 15.5) & (n[:, 1] > .5) & (r2f <= .5)); rc[sn] = NIEVE*(.9+.1*rv[sn, None])
    mx, mn = H.copy(), H.copy()
    for i in range(-3, 4):
        for k_ in range(-3, 4): r_ = np.roll(H, (i, k_), (0, 1)); mx = np.maximum(mx, r_); mn = np.minimum(mn, r_)
    steep = (n[:, 1] < .74) & ((x[F[:, 0]] < 68) | (tr[F].min(1) < .6) & ((mx-mn).reshape(-1)[F].max(1) > np.where(z[F[:, 0]] > 49, 2.3, 1.75)) & ((SN[:, 1][F] < .86).sum(1) >= 2))
    wv = (sst(8.55, 8.3, y)*sst(1.35, 1.25, dl))[F][..., None]; rcv = rc[:, None, :]*(1-wv)+MOJ*(.75+.4*rv[:, None, None])*wv; rcv = rcv*(1-tr[F][..., None])+NIEVE*tr[F][..., None]
    col = np.where(steep[:, None, None], rcv, c0)*AO.reshape(-1)[F][..., None]; nor = np.where(steep[:, None, None], n[:, None, :], SN[F]); return P[F], nor, np.clip(col, 0, 1.4), tr[F]
G_ = [np.array(c) for c in G]
PIEZAS, TROZOS = [], []
def pack(name, pos, nor, col):
    """Caras sueltas → pieza, juntando los vértices iguales. El terreno, al centímetro: el juego lo vuelve a ajustar y no quedan rendijas entre trozos (scene/placeGeo.js)."""
    A = np.c_[np.round(pos.reshape(-1, 3), 2 if name[0] in 'ct' and 'x' in name else 3), np.round(nor.reshape(-1, 3), 2), np.round(col.reshape(-1, 3), 3)]; U, inv = np.unique(A, axis=0, return_inverse=True); p = Obra(name)
    p.v = [tuple(q) for q in U[:, :3]]; p.n = [tuple(q) for q in U[:, 3:6]]; p.c = [(*q, 0.0) for q in U[:, 6:9]]; p.f = [tuple(int(k) for k in q) for q in inv.ravel().reshape(-1, 3)]; PIEZAS.append(p)
def trocea(pre, T, ok, CH, ox=-60, oz=-60):
    pos, nor, col, _ = T; c = pos.mean(1)[::2]; key = (np.floor((c[:, 0]-ox)/CH)*100+np.floor((c[:, 2]-oz)/CH)).astype(int); key = np.repeat(key, 2); ok = np.repeat(ok.ravel(), 2)
    for k in sorted(set(key[ok])): m = ok & (key == k); TROZOS.append(f'{pre}{k//100}x{k % 100}'); pack(TROZOS[-1], pos[m], nor[m], col[m])
def rejilla(i0, i1, j0, j1, S, ox=0, oz=0): return np.meshgrid(ox+np.arange(i0, i1+1)*S, oz+np.arange(j0, j1+1)*S, indexing='ij')
if '--datos' not in sys.argv:
    M = 32; X, Z = rejilla(165-M, 295+M, -M, 150+M, ST); near = lambda A, v: abs(A-v) < 1e-6; cx, cz = X[:-1, :-1]+ST/2, Z[:-1, :-1]+ST/2
    T = terreno(X, Z, near(X, 66) | near(X, 118) | near(Z, 0) | near(Z, 60), ST, cose=True); trocea('t', T, (cx > 66) & (cx < 118) & (cz > 0) & (cz < 60), 18)
    ok = (cx > 57) & (cx < 66) & (cz > 45) & (cz < 55) & (T[3].max(1).reshape(-1, 2).max(1).reshape(cx.shape) > .02); T[0][..., 1] += .005+.03*sst(66, 65, T[0][..., 0]); T[1][:] = T[1]*.6+V(0, .4, 0); trocea('p', T, ok, 200)   # final de la pista sobre el terreno del primer tramo
    M = 12; X, Z = rejilla(74-M, 149+M, -M, 100+M, 1.2, -30, -30); cx, cz = X[:-1, :-1]+.6, Z[:-1, :-1]+.6
    T = terreno(X, Z, near(X, BX1) | near(Z, BZ0) | near(Z, BZ1), 1.2, dentro=(X > 0) & (X < 118) & (Z > 0) & (Z < 60)); hole = (cx+1.2 < 118) & (cz-1.2 > 0) & (cz+1.2 < 60)
    trocea('c', T, (cx > BX0) & (cx < BX1) & (cz > BZ0) & (cz < BZ1) & ~hole, 30.1, BX0-.05, BZ0-.05)

# ---------------------------------------------------------------- agua
def malla(name, P, F, C): N = np.zeros((len(F), 3, 3)); N[..., 1] = 1; pack(name, P[F], N, C[F])
def laguna():
    """Superficie de la laguna con y = 0: el juego la pone a `lake.hi` o `lake.lo`. Llega por el canal hasta la compuerta."""
    S = .5; X, Z = np.meshgrid(np.arange(76.5, 108, S), np.arange(18, 42.4, S), indexing='ij'); nx, nz = X.shape; Z = np.minimum(Z, GZ-.05); X = X+(vnoise(X*5, Z*5, 41)-.5)*S*.7; P = np.stack([X, np.zeros(X.shape), Z], -1).reshape(-1, 3); I = np.arange(nx*nz).reshape(nx, nz)
    F = np.concatenate([np.stack([I[:-1, :-1], I[:-1, 1:], I[1:, 1:]], -1).reshape(-1, 3), np.stack([I[:-1, :-1], I[1:, 1:], I[1:, :-1]], -1).reshape(-1, 3)]); x, z = P[:, 0], P[:, 2]; hh = terr(x, z)
    F = F[((dlago(x, z) < 1.12) | (abs(x-CX) < 1.7) & (z > 34))[F].all(1) & (hh < 8.7)[F].any(1)]
    prof = sst(7.9, 6.7, hh)*.55+.45*sst(.92, .45, dlago(x, z)); prof = prof*(1-.45*sst(5.2, 3.2, np.hypot(x-ISLA[0], z-ISLA[1])*.9)); prof = np.clip(prof+(vnoise(x*.35, z*.35, 43)-.5)*.16, 0, 1)[:, None]
    C = L3('#74b4c8')*(1-prof)+L3('#25638c')*prof; C = C*(1+.3*sst(.55, .85, vnoise(x*.16+z*.10, z*.55-x*.2, 44)))[:, None]; k = (sst(7.0, 7.6, hh)*.36)[:, None]; malla('laguna', P, F, C*(1-k)+L3('#bfe0e4')*k)
def cinta(name, tramos):
    """Agua que corre entre dos z, siguiendo el cauce."""
    A = np.array(ARR); a, b = [], []
    for z0, z1, dz in tramos:
        z = np.linspace(z0, z1, max(2, round((z1-z0)/dz)+1)); xx = np.interp(z, A[:, 1], A[:, 0]); hw = np.interp(z, [41, 43, 45, 50, 60], [.95, .95, 1.2, 1.4, 1.8]); u = np.linspace(-1, 1, 7); y = np.where(z < 43.2, 7.58, Wa(z))
        P = np.stack([xx[:, None]+u*hw[:, None], np.repeat(y[:, None], 7, 1), z[:, None]+np.where((z > 43.1) & (z < 45), .2, 0)[:, None]*(1-u*u)], -1).reshape(-1, 3); I = np.arange(len(P)).reshape(len(z), 7)
        F = np.concatenate([np.stack([I[:-1, :-1], I[1:, 1:], I[:-1, 1:]], -1).reshape(-1, 3), np.stack([I[:-1, :-1], I[1:, :-1], I[1:, 1:]], -1).reshape(-1, 3)]); q = P[F]; n = np.cross(q[:, 1]-q[:, 0], q[:, 2]-q[:, 0]); n *= np.sign(n[:, 1:2]+1e-9); n /= np.linalg.norm(n, axis=1, keepdims=True); a.append(q); b.append(np.repeat(n[:, None], 3, 1))
    a, b = np.concatenate(a), np.concatenate(b); pack(name, a, b, np.full(a.shape, .5))
laguna(); cinta('cascada', [(GZ+.05, 45.6, .15)]); cinta('arroyo', [(45.6, 55, .4), (55, 89.5, 1)])

# ---------------------------------------------------------------- piezas
PIZ = ('#667a90', '#7f94ab', '#55697f'); MAD = ['#c58f58', '#b57f4b', '#d29c63']; HIE = '#3d3f4a'; f = Obra('fijo', 5); VID = Obra('vidrios'); LAMPS = []   # `fijo`: todo lo que nunca cambia, en tres mallas (oeste, centro y este)
def farol(o, x, y, z, h=1.35):
    q = V(x, y, z); o.tube([q-V(0, .4, 0), q+V(0, h, 0)], .06, '#5b3b28', 6); o.box(q+V(0, h+.06, 0), (.3, .06, .3), HIE); o.box(q+V(0, h+.42, 0), (.36, .08, .36), HIE, taper=.5); VID.box(q+V(0, h+.24, 0), (.18, .24, .18), '#ffffff'); LAMPS.append((x, y+h+.24, z))
def cueva(o, x, y, z, s, cols, lado=(-1, 1)):
    for i in range(13): a = math.pi*i/12; R = 1.75*s; o.box((x+math.cos(a)*R, y+math.sin(a)*R*1.15, z), (.85*s, .8*s, 1.5*s), cols[i % 3], (rnd.uniform(-.2, .2), rnd.uniform(-.3, .3), a), rnd.uniform(.9, 1.1), .12)
    A = np.linspace(0, math.pi, 13)
    for a, b in zip(A, A[1:]): o.tri([V(x, y-.05, z+.3)]+[V(x+math.cos(q)*1.5*s, y-.05+math.sin(q)*1.72*s, z+.3) for q in (a, b)], '#1a1522', 1, (0, 0, 1), 0)
    for sx in lado: farol(o, x+sx*2.4*s, hat(x+sx*2.4*s, z+1.1), z+1.1)
cueva(f, 71, 9, 20.3, 1.15, PIZ); cueva(f, 61, 5.9, 25.6, 1.05, ('#a58f7d', '#b9a08a', '#93826f'))
def dens(P, paso=.25):
    Q = []
    for a, b in zip(P, P[1:]): n = max(1, int(math.hypot(b[0]-a[0], b[1]-a[1])/paso)); Q += [a+(b-a)*i/n for i in range(n)]
    return Q+[P[-1]]
def lado(P, off, paso, ok):
    acc = 0; out = []
    for a, b in zip(P, P[1:]):
        dx, dz = b[0]-a[0], b[1]-a[1]; l = math.hypot(dx, dz); acc += l
        if acc >= paso and l > 0: acc = 0; x, z = b[0]-dz/l*off, b[1]+dx/l*off; out.append((x, z) if ok(x, z) else None)
    return out
# calzada: losas en dos hileras; el agua alta las tapa
o = Obra('calzada', 4); acc = 0; pts = []
for a, b in zip(CU['CALZ'], CU['CALZ'][1:]):
    d = math.hypot(b[0]-a[0], b[1]-a[1]); t = 0
    while acc+(d-t) >= .62: t += .62-acc; acc = 0; pts.append((a+(b-a)*t/d, math.atan2(b[0]-a[0], b[1]-a[1])))
    acc += d-t
for i, (p, an) in enumerate(pts):
    x, z = p[0], p[1]
    if math.hypot(x-ISLA[0], z-ISLA[1]) < 1.7 or z > 38.6 or z < 18.6: continue
    y = max(hat(x, z), 8.02); s = V(math.cos(an), 0, -math.sin(an)); two = i % 3 == 0
    for sg in ((-1, 1) if two else (0,)):
        c0 = V(x, y+.03, z)+s*(sg*.44+rnd.uniform(-.07, .07)); w = rnd.uniform(.74, .82) if two else rnd.uniform(1.4, 1.7)
        o.box(c0, (w, .22, .52), ['#8b949c', '#7c8791', '#9aa2a6'][(i+sg) % 3], (rnd.uniform(-.03, .03), an+rnd.uniform(-.09, .09), rnd.uniform(-.03, .03)), rnd.uniform(.92, 1.12), .035, .93)
        if rnd.random() < .5: o.box(c0+s*rnd.uniform(-.3, .3)*w+V(0, .1, 0), (rnd.uniform(.3, .6), .045, rnd.uniform(.3, .46)), ['#6d7f60', '#768764'][i % 2], (0, rnd.random()*3, 0), 1, .03, .8)
    for sg in (-1, 1):
        if rnd.random() < .75: o.ball(V(x, 7.62, z)+s*sg*rnd.uniform(1.0, 1.35), (rnd.uniform(.16, .34), rnd.uniform(.14, .26), rnd.uniform(.16, .3)), rnd.choice(['#56626d', '#4b5661', '#616d78']), 6, 3, rnd.uniform(.9, 1.1))
PIEZAS.append(o)
# isla: base del hito y, aparte, lo que pondrán los días: una piedra, el farolillo y los banderines
HX, HZ = 93.7, 27.8; HY = hat(HX, HZ); o = Obra('hito', 6)
for i in range(9): a = i/9*TAU; o.box((HX+math.cos(a)*.72, HY+.05, HZ+math.sin(a)*.72), (.44, .2, .36), PIZ[i % 3], (0, -a+.2, 0), rnd.uniform(.95, 1.15), .05, .85)
o.lathe([(.66, -.1), (.64, .1), (.5, .15), (0, .16)], 9, '#8f98a1', True, c=(HX, HY, HZ)); PIEZAS.append(o)
o = Obra('piedra', 2); o.lathe([(.4, -.065), (.5, -.01), (.48, .03), (.41, .065), (0, .065)], 7, '#ffffff', True); PIEZAS.append(o)
o = Obra('farolillo', 2); o.box((0, .03, 0), (.34, .06, .34), HIE); o.box((0, .2, 0), (.24, .27, .24), '#ffd98a'); o.box((0, .39, 0), (.4, .1, .4), HIE, taper=.35)
for sx in (-1, 1): [o.box((sx*.13, .2, sz*.13), (.03, .32, .03), HIE) for sz in (-1, 1)]
PIEZAS.append(o); o = Obra('banderines', 2); PO = [(90.3, 29.4), (92.0, 26.6), (95.1, 27.2)]
for x, z in PO: y = hat(x, z); o.tube([(x, y-.2, z), (x, y+2.1, z)], .05, '#7a4f33', 5)
for (xa, za), (xb, zb) in zip(PO, PO[1:]):
    A, B = V(xa, hat(xa, za)+2.0, za), V(xb, hat(xb, zb)+2.0, zb); at = lambda t: A+(B-A)*t-V(0, 1.4*t*(1-t), 0); o.tube([at(t) for t in np.linspace(0, 1, 9)], .018, '#e2c992', 4); u = (B-A)/np.linalg.norm(B-A)
    for i in range(6):
        for sg in (1, -1): q = at((i+.7)/6.6); o.tri([q-u*.15, q+u*.15, q-V(0, .32, 0)], ['#ff8fb0', '#ffd23a', '#7ec8e3', '#fff3df'][i % 4], 1, V(-u[2], 0, u[0])*sg, 0)
PIEZAS.append(o)
for i, (x, z) in enumerate(((91.4, 30.1), (95.2, 29.4))): f.box((x, hat(x, z)+.17, z), (.8, .42, .62), PIZ[i], (0, .5+i, 0), 1.05, .07, .85)
# compuerta: marco fijo; la hoja sube y la rueda gira (las dos en su sitio con la compuerta cerrada; la rueda, en el origen)
GY = 9.0
for sx in (-1, 1):
    f.box((CX+sx*1.15, GY+.75, GZ), (.26, 3.1, .26), '#7a4f33', wob=.02); f.box((CX+sx*1.15, GY+2.35, GZ), (.36, .14, .36), '#e8655a')
    for j in range(3): f.box((CX+sx*1.25, 7.55+j*.5, GZ), (.55, .48, 2.3), PIZ[(j+sx) % 3], (0, 0, 0), 1, .05)
    for j in range(4): f.box((CX+sx*(1.5+.12*j), 3.5+j*1.15, 44.3-.22*j), (.9, 1.25, .9), PIZ[(j+sx) % 3], (rnd.uniform(-.2, .2), rnd.random()*3, rnd.uniform(-.2, .2)), rnd.uniform(.9, 1.1), .14, .75)
f.box((CX, GY+2.05, GZ), (2.9, .24, .3), '#8a5f40', wob=.02)
o = Obra('hoja', 3); o.box((CX, 8.0, GZ), (2.0, 1.9, .12), '#e8655a', wob=.01); [o.box((CX, 7.35+q, GZ+sg*.08), (2.0, .09, .05), HIE) for q in (.3, .85, 1.4) for sg in (-1, 1)]; o.tube([(CX, 8.9, GZ), (CX, GY+2.6, GZ)], .05, HIE, 6); PIEZAS.append(o)
RUE = (CX, GY+2.62, GZ); o = Obra('rueda', 3); o.tube([(math.cos(a)*.46, 0, math.sin(a)*.46) for a in np.linspace(0, TAU, 13)], .055, HIE, 5); [o.tube([(0, 0, 0), (math.cos(a)*.46, 0, math.sin(a)*.46)], .035, HIE, 4) for a in (0, TAU/3, 2*TAU/3)]; PIEZAS.append(o)
for i in range(7): f.box((CX, 9.08, 38.75+i*.36), (3.0, .1, .32), MAD[i % 3], (0, rnd.uniform(-.03, .03), 0), rnd.uniform(.9, 1.1), .02)   # tablones para pasar sobre el canal
o = Obra('espuma', 2)
for xc, y, zc, R in ((CX, 3.5, 45.0, 1.25), (95.0, .1, 55.2, 1.1)):
    for i in range(26): a = i*2.4; r = R*math.sqrt(((i*7) % 26)/26); o.ball((xc+math.cos(a)*r, y, zc+math.sin(a)*r*.45), .11+.16*((i*5) % 7)/7, '#ffffff', 6, 3, y0=-.2)
PIEZAS.append(o)
# termas
TX, TY, TZ = 110.7, 9.6, 25.0
for i in range(17): a = i/17*TAU; q = rnd.uniform(.3, .44); f.ball((TX+math.cos(a)*1.72, TY+.05, TZ+math.sin(a)*1.25), (q, q*.75, q), rnd.choice(['#a7adb2', '#8f98a1', '#b9bcb9', '#7a8593']), 7, 4, rnd.uniform(.92, 1.1))
A, B = V(108.6, TY+.2, 27.9), V(110.5, TY+.2, 28.5); f.tube([A, B], .2, '#8a5f40', 7)
for t, cc in ((.3, '#e8655a'), (.68, '#fff3df')): p = A*(1-t)+B*t; f.box(p+V(0, .215, 0), (.42, .05, .44), cc, (0, -.3, 0), 1, .01); f.box(p+V(.04, .05, .22), (.42, .34, .05), cc, (0, -.3, 0), .92, .01)
farol(f, 109.4, TY, 22.4); P = np.array([(TX, TY+.12, TZ)]+[(TX+math.cos(a)*1.65, TY+.12, TZ+math.sin(a)*1.2) for a in np.linspace(0, TAU, 25)]); malla('poza', P, np.array([(0, i+1, i) for i in range(1, 25)]), np.array([L3('#7fd0c8')]+[L3('#c4f0e8')]*25))
# balcón: barandilla, banco y, aparte, el trineo (en el origen, mirando a +z) y sus tablas sueltas
BY = 16.0; B = [(107.5+math.cos(a)*2.55, 4.9+math.sin(a)*2.55) for a in np.linspace(2.75, .75, 9)]
for x, z in B: h = hat(x, z); f.tube([(x, min(h, BY)-.4, z), (x, BY+.95, z)], .08, '#7a4f33', 6); f.ball((x, BY+1.0, z), .11, '#e8655a', 6, 4)
for a, b in zip(B, B[1:]): [f.tube([(a[0], BY+q, a[1]), (b[0], BY+q, b[1])], .05, '#b57f4b', 5) for q in (.42, .8)]
f.at((0, .25, 0), (106.6, BY, 3.9)); [f.box((0, .5, zz), (1.9, .07, .17), '#c58f58', wob=.01) for zz in (-.17, .02, .21)]; [f.box((0, q, -.33), (1.9, .16, .07), '#b57f4b', (-.12, 0, 0), wob=.01) for q in (.75, .98)]; [f.box((sx, .25, 0), (.12, .5, .5), '#7a4f33') for sx in (-.75, .75)]; f.at(); farol(f, 104.6, hat(104.6, 3.4), 3.4)
o = Obra('trineo', 4); R_ = lambda *p: tuple(q*1.3 for q in p)
for sx in (-.36, .36):
    o.tube([R_(sx, .06, -.85), R_(sx, .05, .65), R_(sx, .14, .9), R_(sx, .36, 1.0), R_(sx, .48, .88)], .058, '#c58f58', 5)
    for zz in (-.6, 0, .5): o.box(R_(sx, .18, zz), R_(.07, .28, .07), '#7a4f33')
for i in range(4): o.box(R_(-.33+i*.22, .35, -.12), R_(.2, .07, 1.6), '#e8655a', tone=[1, .92][i % 2], wob=.01)
o.tube([R_(-.36, .48, .88), R_(.36, .48, .88)], .05, '#7a4f33', 5); PIEZAS.append(o)
o = Obra('tablas_trineo', 4)
for i in range(6): o.box((rnd.uniform(-.12, .12), .08+.1*(i//2), (-.22 if i % 2 else .22)), (1.7, .08, .24), ['#e8655a', '#c58f58', '#b57f4b'][i % 3], (0, rnd.uniform(-.12, .12), 0), 1, .02)
for sg in (-.5, .5): o.tube([(-.9, .1, sg), (.6, .1, sg), (.85, .25, sg), (.9, .5, sg)], .05, '#c58f58', 5)
PIEZAS.append(o)
# estacas con cordel en las rampas y banderines en la pista
pr = None
for q in lado(dens(CU['SUB']), 1.45, 2.0, lambda x, z: z < 14.6 and x < 105.6 and abs(x-97) > .9 and d1('SUB', x, z) > 1.25):
    if q is None: pr = None; continue
    h = hat(*q); t = V(q[0], h+.85, q[1]); f.tube([(q[0], h-.3, q[1]), t], .055, '#7a4f33', 5)
    if pr is not None and np.linalg.norm(t-pr) < 3: f.tube([pr-V(0, .1, 0), (t+pr)/2-V(0, .24, 0), t-V(0, .1, 0)], .03, '#e2c992', 4)
    pr = t
i = 0
for off in (1.75, -1.75):
    for q in lado(dens(CU['TRIN']), off, 7.5, lambda x, z: z > 9 and x > 66.5):
        if q is None or abs(q[0]-CX) < 3: continue
        h = hat(*q); f.tube([(q[0], h-.2, q[1]), (q[0], h+1.15, q[1])], .045, '#7a4f33', 5); T3 = [(q[0], h+1.12, q[1]), (q[0], h+.72, q[1]), (q[0]+.5, h+.92, q[1]+.12)]; i += 1; [f.tri(T3, ['#e8655a', '#ffd98a'][i % 2], 1, (.3*sg, .5, .8*sg), 0) for sg in (1, -1)]
# puente de tablas de la pista sobre la cascada
TR = np.array(CU['TRIN'])[::-1]; pista = lambda x: (float(np.interp(x, TR[:, 0], TR[:, 1])), float(np.interp(x, TR[:, 0], TR[:, 2])))
o = Obra('tablas', 3)
for i in range(11): x = CX-2.0+i*.4; pz, yy = pista(x); o.box((x, yy, pz), (.36, .12, 2.9), MAD[i % 3], (0, 0, .15), 1, .02)
PIEZAS.append(o)
# escala tercera: estacas (siempre), recogida y echada
e, st, ro = Obra('escala2', 6), Obra('estaca2', 7), Obra('escala2r', 6)
for x, z0, z1 in LAD:
    y0, y1 = hat(x, z0), hat(x, z1); zt = z0+.35; ym = max(hat(x, z0+(z1-z0)*k/12) for k in range(13))+.12
    for sx in (-.35, .35): e.tube([(x+sx, y0, zt), (x+sx, ym, z1+.9), (x+sx, y1+.12, z1)], .05, '#e2c992', 5); st.tube([(x+sx, y1-.3, z1-.1), (x+sx*1.1, y1+.55, z1-.2)], .08, '#7a4f33', 6)
    for i in range(int((ym-y0)/.36)): t = (.25+i*.36)/(ym-y0); q = V(x, y0+(ym-y0)*t, zt+(z1+.9-zt)*t); e.tube([q-V(.38, 0, 0), q+V(.38, 0, 0)], .055, '#b57f4b', 5)
    for i in range(5): a = i/5*TAU; ro.tube([(x-.36, y1+.24+math.sin(a)*.14, z1+.12+math.cos(a)*.14), (x+.36, y1+.24+math.sin(a)*.14, z1+.12+math.cos(a)*.14)], .055, '#b57f4b', 5)
    for sx in (-.2, .2): ro.tube([(x+sx, y1+.24+math.sin(a)*.22, z1+.12+math.cos(a)*.22) for a in np.linspace(0, TAU, 10)], .045, '#e2c992', 4)
PIEZAS += [e, st, ro]

# ---------------------------------------------------------------- lo que se pisa
N2 = 2; gx, gz = np.meshgrid(np.arange(X0*N2, X1*N2+1)/N2, np.arange(D*N2+1)/N2, indexing='ij'); HH = terr(gx, gz)
HA = np.frombuffer(base64.b64decode(D1['h']), '<u2').reshape(D*N2+1, W*N2+1).T/500-30; print('>> costura: diferencia máxima', round(float(abs(HH[0]-HA[-1]).max()), 4)); HH[0] = HA[-1]
dcal = dist('CALZ', gx, gz); HH = np.where((dcal < 1.0) & (HH < 8.9) & (gz > 17.5) & (gz < 39.5) & (np.hypot(gx-ISLA[0], gz-ISLA[1]) > 1.6), np.maximum(HH, 8.0)+.13, HH)   # losas
HH = np.where((abs(gx-CX) <= 1.5) & (gz >= 38.5) & (gz <= 41), 9.12, HH); HH = np.where((abs(gx-CX) <= 2) & (abs(gz-np.interp(gx, TR[:, 0], TR[:, 1])) < 1.4), np.interp(gx, TR[:, 0], TR[:, 2])+.06, HH)
FU = np.concatenate([HA, HH[1:]], 0)
def hh(x, z): x, z = x*N2, z*N2; a, b = min(int(x), X1*N2-1), min(int(z), D*N2-1); u, v = x-a, z-b; return float((FU[a, b]*(1-u)+FU[a+1, b]*u)*(1-v)+(FU[a, b+1]*(1-u)+FU[a+1, b+1]*u)*v)
SPOT = dict(tunW=(61, 27.6), tunE=(71, 22.4), sluice=(93.4, 40.4), hito=(92.5, 28.6), bath=(108.5, 25.4), top=(106.4, 5.6), sled=(108.6, 5.6), goal=(61.5, 50.5))
def curva_libre(x, z): a, b = np.array([x]), np.array([z]); return min(dist(n, a, b)[0] for n in ('CIMA', 'ENTR', 'SUB', 'TRIN')), dlago(a, b)[0], darr(a, b)[0]
TREES, OUTT, PUESTOS = [], [], [(t[1], t[3]) for t in D1['trees'] if t[1] > 60]
def cerca(x, z, d): return any((x-u)**2+(z-v)**2 < d*d for u, v in PUESTOS)
def libre(x, z, d=1.5, m=2.3):
    c, l, a = curva_libre(x, z)
    if x < 66.6 or x > 117.4 or z < .6 or z > 59.4 or c < m or l < 1.28 or z > 35 and a < 2.4 or z > 46 and x < 78 and abs(z-50) < 3.4: return False
    if any(math.hypot(x-u, z-v) < r for u, v, r in ((71, 22.5, 3.6), (109.8, 25.5, 4), (107.5, 4.8, 3.6), (97, 14, 2.6), (97, 9, 2))) or cerca(x, z, d): return False
    return max(hat(x+a, z+c) for a, c in ((-.5, 0), (.5, 0), (0, -.5), (0, .5)))-min(hat(x+a, z+c) for a, c in ((-.5, 0), (.5, 0), (0, -.5), (0, .5))) < .95
def pon(L, k, x, z, s, tono, y=None): PUESTOS.append((x, z)); L.append((k, x, (hat(x, z)-.06 if y is None else y), z, s, rnd.random()*TAU, tono))
PINOS = ('pino1', 'pino2', 'pino3')
def grupo(cx, cz, R, n, mez, d=1.5, smin=1.35, smax=2.0):
    """Corrillo de alerces (dorados, tono 'a') y pinos; `mez` = parte de alerces."""
    k = 0
    for _ in range(n*12):
        a = rnd.random()*TAU; r = R*math.sqrt(rnd.random()); x, z = cx+math.cos(a)*r, cz+math.sin(a)*r
        if k >= n: break
        if libre(x, z, d): k += 1; pon(TREES, rnd.choice(PINOS[:2]), x, z, rnd.uniform(smin, smax), 'a' if rnd.random() < mez else 'p')
pon(TREES, 'pino1', 91.2, 27.9, 1.9, 'a')   # el alerce de la isla
for g in ((76.5, 30.5, 3, 5, .75), (72, 32, 4.5, 7, .55), (73, 38.5, 4, 6, .65), (82, 40.8, 3.5, 4, .7), (79, 20.5, 4, 3, .8), (88.5, 15.2, 2, 1, 1), (113, 17.5, 2.2, 2, .6), (111.3, 31.8, 2.4, 3, .7), (107.6, 39.8, 3, 4, .7), (111, 35, 2, 2, .6), (100.5, 41.6, 2.4, 3, .8), (102.5, 15.7, 1.6, 1, 1), (85, 55, 7, 10, .12, 2.2), (107, 53, 9, 15, .2, 2.0), (72, 56, 5, 5, .1, 2), (70, 44, 4, 5, .4, 1.8)): grupo(*g)
for _ in range(60): x, z = rnd.uniform(68, 90), rnd.uniform(52.5, 59); len([1 for t in TREES if t[0] in ('roble', 'olmo')]) < 5 and libre(x, z, 2.3) and pon(TREES, rnd.choice(('olmo', 'roble')), x, z, rnd.uniform(1.3, 1.7), 'v')
for i in range(900):
    x, z = rnd.uniform(67, 117), rnd.uniform(14, 58); k = rnd.choice(('roca1', 'roca2', 'mata1', 'mata1')); n = sum(t[0] == k for t in TREES)
    if n < (12 if k[0] == 'r' else 26) and libre(x, z, 1.5, 1.9) and (k[0] == 'r' or hat(x, z) < 9.8): pon(TREES, k, x, z, rnd.uniform(.75, 1.25), 'r' if k[0] == 'r' else 'm')
for x, z, s in ((80.6, 32.4, 1.0), (86.5, 35.9, .8), (104.6, 27.2, 1.1), (101.8, 21.9, .8), (87.6, 21.6, .85), (98.6, 34.9, .9)): pon(TREES, 'roca1', x, z, s, 'r', max(hat(x, z), 7.5)-.05)
for _ in range(6000):
    if len(OUTT) >= 200: break
    x, z = (rnd.uniform(59.5, 143), rnd.uniform(-9, 86)) if rnd.random() < .7 else (rnd.uniform(59.5, 112), rnd.uniform(61, 82))
    if -.5 < z < 60.5 and x < 118.6 or z < 6 and x < 119 or z > 35 and darr(np.array([x]), np.array([z]))[0] < 3 or cerca(x, z, 2.1): continue
    h = hat(x, z)
    if h > 15 or max(abs(hat(x+a, z+c)-h) for a, c in ((.7, 0), (0, .7))) > .75: continue
    pon(OUTT, rnd.choice(PINOS[:2]), x, z, rnd.uniform(1.3, 2.1), 'a' if rnd.random() < (.3 if z < 42 else .1) else 'p' if x > 84 or z < 30 else 'v')
for i, z in enumerate(np.arange(23.8, 43.4, 1.25)):   # filo del escalón entre los dos tramos: peñascos que dicen «por aquí no»
    x = 68.7+.5*math.sin(i*2.1)
    if not cerca(x, z, .9): pon(TREES, 'roca1' if i % 2 else 'roca2', x, z, 1.25+.35*math.sin(i*1.3), 'r')
# hierbas doradas de la orilla y agujas al pie del alerce (una sola malla)
o = Obra('hierbas', 7)
for i in range(620):
    x, z = rnd.uniform(74, 112), rnd.uniform(16, 42); a, b = np.array([x]), np.array([z])
    if min(dist(q, a, b)[0] for q in ('CIMA', 'SUB', 'TRIN', 'CALZ')) < 1.5 or not 1.02 < dlago(a, b)[0] < 1.6 or darr(a, b)[0] < 1.4 or math.hypot(x-TX, z-TZ) < 2.4: continue
    h = hat(x, z)
    if 8.75 < h < 9.8: o.tuft((x, h-.02, z), 5, .36, rnd.choice(('#a3b066', '#8fa65a', '#c9a94e')), .2)
for i in range(16):
    a = i*2.4; r = 1.2+.95*((i*7) % 10)/10; x, z = ISLA[0]+math.cos(a)*r*1.2, ISLA[1]+math.sin(a)*r*1.2
    if hat(x, z) > 8.8 and math.hypot(x-HX, z-HZ) > .95 and abs(x-92.5) > .5: o.tuft((x, hat(x, z)-.02, z), 6, .26, '#93a85a') if i % 3 else o.flower((x, hat(x, z)-.02, z), ['#fff3df', '#c9a6ff'][i % 2], .2, .07)
for i in range(46):
    a = i*2.4; r = .3+1.3*math.sqrt(i/46); x, z = 91.3+math.cos(a)*r, 28+math.sin(a)*r; h = hat(x, z)+.04; w = rnd.random()*3; p, q = V(math.cos(w), 0, math.sin(w))*.09, V(-math.sin(w), 0, math.cos(w))*.05
    if h > 8.7: o.tri([V(x, h, z)-p, V(x, h, z)-q, V(x, h, z)+p, V(x, h, z)+q], ['#e0a63a', '#c98a2e'][i % 2], 1, (0, 1, 0), 0)
def parte(o, cortes):
    """Reparte una pieza en varias por x, para que la cámara descarte lo que no ve: nombre0, nombre1…"""
    v = np.array(o.v); g = [int(np.searchsorted(cortes, v[list(q), 0].mean())) for q in o.f]
    for i in range(len(cortes)+1):
        p = Obra(f'{o.name}{i}'); m = {}; p.f = [tuple(m.setdefault(k, len(m)) for k in q) for q, h in zip(o.f, g) if h == i]; p.v, p.n, p.c = ([L[k] for k in m] for L in (o.v, o.n, o.c)); PIEZAS.append(p)
parte(f, [78, 102]); PIEZAS += [o, VID]

# casillas: 8 cerrada, 0 suelta, 6 camino, 7 piedra o tabla, 3 laguna, 4 arroyo, 5 pista
T = np.full((X1, D), 8); T[:X0] = np.array([int(c) for c in D1['t']]).reshape(D, W).T; T1 = T.copy(); CAL = []
hueco = [i for i, t in enumerate(D1['trees'][:D1['inner']]) if math.hypot(t[1]-61, t[3]-27.8) < 3.4 or t[1] > 57.5 and d1('TRIN', t[1], t[3]) < 2.2]   # árboles del primer tramo que dejan de dibujarse
flat = lambda i, j: (lambda q: max(q)-min(q))([hh(i+a, j+b) for a in (.05, .5, .95) for b in (.05, .5, .95)])
for i in hueco:
    k, x, _, z = D1['trees'][i][:4]
    if T[int(x), int(z)] == 8 and flat(int(x), int(z)) < .95 and (not k.startswith('mata')) and z > 27: T[int(x), int(z)] = 0
for i in range(X0-1, X1-1):
    for j in range(1, D-1):
        cx, cz = i+.5, j+.5; c = {n: d1(n, cx, cz) for n in CU}; q = [hh(i+a, j+b) for a in (.05, .5, .95) for b in (.05, .5, .95)]; l = float(dlago(cx, cz))
        if i == X0-1 and (cz < 44 or T[i-1, j] not in (0, 6) or max(q) > 1.5): continue   # la última columna del primer tramo solo se abre en el prado
        if abs(cx-CX) < 1.5 and 38 < cz < 41: T[i, j] = 7; continue
        if c['TRIN'] < 1.1 and cx > 72 and not (cz < 7.2 and cx < 110): T[i, j] = 5; continue
        if cz > 34.5 and float(darr(np.array([cx]), np.array([cz]))[0]) < (1.1 if cz < 43 else 1.7): T[i, j] = 3 if cz < 42 else 4; continue
        if c['CALZ'] < .8 and hh(cx, cz) < 8.75 and l < 1.1: T[i, j] = 7; CAL.append((i, j)); continue
        if l < 1.05 and min(q) < 8.55: T[i, j] = 3; continue
        if max(q)-min(q) > .95: continue
        T[i, j] = 6 if min(c['CIMA'], c['ENTR'], c['SUB']) < 1.15 else 0
def stop(x0, z0, x1, z1): T[int(x0):int(math.ceil(x1)), int(z0):int(math.ceil(z1))] = 8
stop(HX-.6, HZ-.6, HX+.5, HZ+.5); stop(109.2, 23.9, 112.6, 26.2); stop(108.6, 27.6, 110.6, 28.6); stop(105.7, 3.4, 107.6, 4.3); stop(68.3, 17, 73.7, 21); stop(94, 41.2, 96, 43); stop(109, 4, 111, 7); T[91, 27] = 8; T[91, 30] = 8
for k, x, y, z, *_ in TREES:
    if k[:4] in ('pino', 'roca', 'olmo', 'robl') and T[int(x), int(z)] not in (3, 7): T[int(x), int(z)] = 8
CERR = {8, 3, 4, 5}
for i in range(X0-1, X1):
    for j in range(D):
        for a, b in ((1, 0), (0, 1), (1, 1), (1, -1)):
            if not (i+a < X1 and 0 <= j+b < D) or CERR & {int(T[i, j]), int(T[i+a, j+b])}: continue
            if abs(hh(i+.5, j+.5)-hh(i+a+.5, j+b+.5)) > 1.15: T[(i, j) if T[i, j] == 0 else (i+a, j+b)] = 8
tl = lambda p: (int(p[0]), int(p[1]))
def flood(p, T=T):
    seen = {tl(p)}; q = [tl(p)]
    while q:
        i, j = q.pop()
        for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            k = (i+a, j+b)
            if k not in seen and 0 <= k[0] < X1 and 0 <= k[1] < D and T[k] not in CERR: seen.add(k); q.append(k)
    return seen
seco = T.copy(); seco[tuple(np.array(CAL).T)] = 3; orilla = flood(SPOT['tunE'], seco); arriba = flood(SPOT['tunE']); abajo = flood((29.6, 55.5)); ISLE = sorted(arriba-orilla-set(CAL))
assert not arriba & abajo, 'el circo y el prado se comunican a pie'
print('>> circo', len(arriba), 'isla', len(ISLE), 'calzada', len(CAL), 'prado nuevo', len([t for t in abajo if t[0] >= X0]))
LT = [tl((x, z)) for l in LAD for x, z in ((l[0], l[1]), (l[0], l[2]))]
for n, p in list(SPOT.items())+[(f'escala {t}', t) for t in LT]: print('>>  ', n, tl(p), 'circo' if tl(p) in arriba else 'prado' if tl(p) in abajo else 'NO SE LLEGA')
for i in range(X0-1, X1):
    for j in range(D):
        if (i, j) not in arriba | abajo and T[i, j] in (0, 6, 7): T[i, j] = 8
OPEN = [(i, j, int(T[i, j])) for i in range(X0) for j in range(D) if T[i, j] != T1[i, j] and T[i, j] in (0, 6, 7)]
clear = [tl(p) for p in SPOT.values()]+LT; free = sorted(t for t in arriba | {t for t in abajo if t[0] >= X0} if T[t] == 0 and curva_libre(t[0]+.5, t[1]+.5)[0] > 1.9 and all(math.hypot(t[0]-c[0], t[1]-c[1]) > 2 for c in clear) and t not in ISLE and not (t[0] < 78 and 47 < t[1] < 53)); rnd.shuffle(free); NODES = []
for kind, n in (('crystal', 6), ('rock', 8), ('flower', 8)):
    for t in list(free):
        if not n: break
        if kind != 'flower': U = T.copy(); U[t] = 8; U[tuple(np.array([q[1:] for q in NODES if q[0] != 'flower'], int).reshape(-1, 2).T)] = 8; solo = len(flood(SPOT['tunE'], U))+len(flood((29.6, 55.5), U)) < len(arriba)+len(abajo)-1-sum(q[0] != 'flower' for q in NODES)   # una roca o un cristal no pueden dejar casillas sueltas
        if n and all(math.hypot(t[0]-q[1], t[1]-q[2]) > 2.5 for q in NODES) and (kind != 'crystal' or hh(*t) > 4) and (kind == 'flower' or not solo): NODES.append((kind, *t)); free.remove(t); n -= 1
R3 = lambda v: round(float(v), 2)
# pista: un punto cada media casilla, desde el trineo parado hasta el prado
Q = dens([np.array([109.3, 5.1, 16.0])]+[q for q in CU['TRIN'] if q[0] > 109.6 or q[1] > 8], .05); L = np.r_[0, np.cumsum([math.hypot(b[0]-a[0], b[1]-a[1]) for a, b in zip(Q, Q[1:])])]; Q = np.array(Q)
TRK = [[R3(x), R3(max(hh(x, z), 0)+.03), R3(z)] for x, z in ((np.interp(l, L, Q[:, 0]), np.interp(l, L, Q[:, 1])) for l in np.linspace(0, L[-1], round(L[-1]/.5)+1))]
data = dict(x0=X0, w=X1-X0, d=D, h=base64.b64encode(np.round((HH.T.ravel()+30)*500).astype('<u2').tobytes()).decode(), t=''.join(str(T[i, j]) for j in range(D) for i in range(X0, X1)), open=OPEN, hide=hueco, causeway=CAL, isle=ISLE,
    trees=[[k, R3(x), R3(y), R3(z), R3(sc), R3(a), c] for k, x, y, z, sc, a, c in TREES+OUTT], inner=len(TREES), lamps=[[R3(q) for q in l] for l in LAMPS], nodes=NODES, ladder=LAD, spots=SPOT, chunks=TROZOS,
    lake=dict(hi=ALTA, lo=BAJA), wheel=RUE, gateUp=1.15, hito=[HX, R3(HY+.16), HZ], pool=[TX, TY+.12, TZ], sled=[109.3, 16.03, 5.1, 1.25], track=TRK)
class E(json.JSONEncoder):
    def default(self, o): return o.item()
if '--datos' in sys.argv: data['chunks'] = json.loads((lambda s: s[s.index('export default ')+15:].rstrip().rstrip(';'))(open(os.path.join(ROOT, 'src/game/sierra2Data.js')).read()))['chunks']
open(os.path.join(ROOT, 'src/game/sierra2Data.js'), 'w').write('// Generado por tools/blender/sierra2.py: no editar a mano. Coordenadas locales de la Sierra (casilla − 40, − 180).\nexport default ' + json.dumps(data, separators=(',', ':'), cls=E) + ';\n')
if '--datos' not in sys.argv: bpy.ops.wm.read_factory_settings(use_empty=True); FA.save(PIEZAS, 'sierra2', sys.argv)
if '--mapa' in sys.argv: S_ = {tl(p) for p in SPOT.values()}; print('\n'.join('>>m %2d ' % j + ''.join('S' if (i, j) in S_ else 'L' if (i, j) in LT else 'n' if any((i, j) == t[1:] for t in NODES) else {8: '.', 6: '=', 0: 'o' if (i, j) in arriba else 'p', 7: '#', 3: '~', 4: ',', 5: 't'}[int(T[i, j])] for i in range(52, X1)) for j in range(D)))
print('>> árboles', len(TREES), len(OUTT), 'ocultos', len(hueco), 'nodos', len(NODES), 'pista', len(TRK), 'pares de casillas abiertas', len(OPEN))
