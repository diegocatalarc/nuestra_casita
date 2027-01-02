"""Iconos y maderas del menú (src/assets/menu/*.webp): objetos del Valle modelados con las mismas herramientas que la mesa de trabajo y fotografiados con fondo transparente.

    python tools/blender/menu.py              # todo (~3 min)
    python tools/blender/menu.py mapa farol   # solo esos

Cada icono es una función de ICONS; los marcos de PANELS se usan en CSS como `border-image` (src/ui/menu.css), así que solo importan sus bordes.
"""
import math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np
from mathutils import Vector
from lugares import GOLD, IRON, PI, TAU, V
from mesa import CREAM, Mesa, fish, lin, pose

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'assets')
OUT, ANIMALS = os.path.join(ROOT, 'menu'), os.path.join(ROOT, 'animals')
SIZE, EDGE, INK = 176, 4, '#4a2f26'  # lado del icono, contorno (px) y su color
WD='#8a5a35'; WM='#a8734a'; WL='#c99a63'; DK='#5f3c24'; RED='#b8434c'; GL='#e3ac6c'; GD='#c98a4c'; LEAF='#7cb850'; LF2='#5f9c3f'


def mano(p):
    p.puff((0,.0,0),(.46,.44,.2),GL,6,12,8)
    for x,h,a in ((-.17,.3,.13),(-.058,.39,.04),(.058,.37,-.05),(.17,.27,-.16)): p.tube([(x,.14,0),(x-math.sin(a)*h*.55,.14+h*.55,.02),(x-math.sin(a)*h,.14+h,.01)],[.068,.066,.058],GL,10); p.ball((x-math.sin(a)*h,.14+h,.01),(.058,.06,.058),GL,10,7)
    p.tube([(.17,-.1,.02),(.3,.02,.05),(.35,.15,.06)],[.08,.072,.06],GL,10); p.ball((.35,.15,.06),(.06,.065,.06),GL,10,7)
    p.puff((0,-.27,0),(.44,.17,.24),RED,6,12,6); p.puff((0,-.37,0),(.5,.07,.28),CREAM,6,12,6)
    for x in(-.1,0,.1): p.tube([(x,.0,.105),(x,.11,.1)],.011,GD,5)
def brote(p):
    p.puff((0,-.3,0),(.86,.26,.56),'#6a4630',5,14,7,wob=.05); p.puff((-.12,-.17,.05),(.5,.16,.4),'#7d5539',5,12,6,wob=.05); p.puff((.2,-.2,.12),(.24,.13,.2),'#5b3b28',5,9,5,wob=.05)
    p.tube([(0,-.12,.04),(.015,.1,.05),(0,.24,.04)],[.04,.034,.028],LF2,8)
    for s,l,u,c in((1,.42,.26,LEAF),(-1,.38,.2,'#8fc95f')):
        N=8; A=V(0,.22,.04)
        pt=lambda t,w:A+V(s*l*t,u*math.sin(t*2.1),.02+w*.19*math.sin(PI*min(1,t**.75)))
        for i in range(N):
            a,b=i/N,(i+1)/N
            for k in(-1,1):
                m=lambda t:A+V(s*l*t,u*math.sin(t*2.1)-.035,.02)
                p.quad([m(a),m(b),pt(b,k),pt(a,k)],c,1.0 if k>0 else .84,(-s*.3,1,k*.5))
def martillo(p):
    p.at((0,0,PI*.28),(-.24,-.3,0)); p.tube([(-.1,0,0),(.3,0,0),(.66,0,0)],[.05,.042,.045],'#d3a066',10); p.tube([(-.1,0,0),(.12,0,0)],.056,'#5f93bd',10)
    p.puff((.66,0,0),(.19,.28,.19),'#8a96a4',6,12,6); p.tube([(.66,-.12,0),(.66,-.27,0)],[.1,.115],'#b4c0ce',14); p.puff((.66,.19,0),(.14,.16,.1),'#98a3ae',5,10,5); p.at()
def mochila(p):
    c='#b9683f';d='#96502f'
    p.puff((0,-.03,0),(.68,.72,.38),c,5,14,9); p.puff((0,.2,.05),(.72,.3,.42),d,5,14,7); p.puff((0,-.17,.2),(.44,.3,.16),'#cf7f50',5,12,7); p.puff((0,-.07,.225),(.46,.1,.16),d,5,12,5)
    for x in(-.18,.18): p.box((x,.06,.27),(.07,.26,.03),'#f0d6a0'); p.box((x,-.03,.29),(.1,.08,.03),GOLD)
    p.tube([(-.38,.42,0),(.38,.42,0)],.125,'#6f9fbf',14); 
    for x in(-.382,.382): p.disc((x,.42,0),.01,CREAM)
    for x in(-.22,.22): p.tube([(x+math.cos(0)*0,.42+math.cos(a)*.135,math.sin(a)*.135) for a in np.linspace(0,TAU,13)],.022,'#f0d6a0',5)
    p.ball((0,-.18,.285),.035,GOLD,8,6)
def diario(p):
    p.at((0,-.35,-.1))
    p.puff((0,0,-.1),(.66,.84,.05),RED,9,8,4); p.puff((0,0,.1),(.66,.84,.05),RED,9,8,4); p.puff((-.31,0,0),(.07,.84,.24),'#94323c',6,8,4); p.box((.0,0,0),(.58,.77,.16),'#f4e6c6')
    for y in(-.2,0,.2): p.box((.287,y,0),(.01,.77/8,.14),'#e2d2b2')
    p.box((.0,.0,.128),(.44,.58,.012),'#c9565f'); p.ball((0,.03,.13),(.13,.13,.03),GOLD,14,6); 
    for k in range(4): a=k*PI/2+PI/4; p.ball((math.cos(a)*.085,.03+math.sin(a)*.085,.15),(.05,.05,.02),'#fff1cf',8,4)
    for x,y in((.27,.36),(.27,-.36)): p.puff((x,y,.13),(.13,.13,.04),GOLD,6,7,4)
    p.quad([(.1,-.38,.02),(.2,-.38,.02),(.2,-.55,.05),(.1,-.55,.05)],'#4f8fb0',1,(0,0,1)); p.at()
def brujula(p):
    p.at((PI/2-.1,0,0)); p.lathe([(0,-.1),(.4,-.1),(.45,-.04),(.45,.05),(.4,.09),(.35,.06),(.34,.02),(0,.02)],26,GOLD); p.lathe([(.345,.024),(0,.026)],26,'#fdf2d8')
    for k in range(8): a=k*TAU/8; r=.29; p.box((math.cos(a)*r,.035,math.sin(a)*r),(.05 if k%2==0 else .028,.01,.05 if k%2==0 else .028),WD)
    d=V(math.cos(-.9),0,math.sin(-.9)); n=V(-d[2],0,d[0]); y=V(0,.07,0)
    for s,c,c2 in((1,'#d8484a','#b8333c'),(-1,'#4f7fa8','#3d6689')): p.tri([y+n*.065,y+d*s*.28,y+V(0,.02,0)],c,1,(0,1,0),0); p.tri([y-n*.065,y+d*s*.28,y+V(0,.02,0)],c2,1,(0,1,0),0)
    p.ball((0,.085,0),.035,GOLD,8,5); p.at(); p.tube([(math.cos(a)*.1,.55+math.sin(a)*.1,0) for a in np.linspace(0,TAU,15)],.028,GOLD,7)
def mapa(p):
    p.at((.0,0,.04)); H=.34; X=[-.5,-.25,0,.25,.5]; Z=[0,.1,0,.1,0]
    for i in range(4):
        q=lambda u,y,o=0:V(X[i]+(X[i+1]-X[i])*u,y,Z[i]+(Z[i+1]-Z[i])*u+o); s=1 if i%2==0 else -1; n=(-.35*s,0,1)
        p.quad([q(0,-H),q(1,-H),q(1,H),q(0,H)],('#f6e7c4','#e9d5a8')[i%2],1,n); p.quad([q(0,-H,-.03),q(1,-H,-.03),q(1,H,-.03),q(0,H,-.03)],'#cdb583',1,n)
        y=[.02,.12,.0,-.1,-.04]; p.quad([q(0,y[i]-.05,.006),q(1,y[i+1]-.05,.006),q(1,y[i+1]+.05,.006),q(0,y[i]+.05,.006)],'#6db4cf',1,n)
    for x,y,c in((-.36,.2,LEAF),(-.28,.24,LF2),(.34,-.24,LEAF),(-.1,-.2,LF2)): p.ball((x,y,.1),(.05,.06,.02),c,8,5)
    for a in(.8,-.8): p.at((0,0,.04)); p.beam((.2-.08,.2-.08*np.sign(a),.13),(.2+.08,.2+.08*np.sign(a),.13),.035,.02,'#d8484a')
    p.at()
def puesto(p):
    for x in(-.4,.4): p.box((x,-.02,.2),(.07,.8,.07),WD); p.box((x,.05,-.2),(.07,.9,.07),WD)
    p.box((0,-.23,.05),(.92,.36,.5),WM); p.box((0,-.04,.08),(1,.06,.62),WL)
    for i,(x,c) in enumerate(((-.3,'#d8484a'),(-.14,'#e98f3c'),(.02,'#d8484a'),(.18,LEAF),(.32,'#e98f3c'))): p.ball((x,.04,.22),.085,c,9,6)
    for i in range(6):
        x=-.52+i*.1735; c=(RED,'#fff4de')[i%2]; p.quad([(x,.28,.42),(x+.1735,.28,.42),(x+.1735,.56,-.25),(x,.56,-.25)],c,1,(0,.9,.4)); p.quad([(x,.16,.43),(x+.1735,.16,.43),(x+.1735,.28,.42),(x,.28,.42)],c,.93,(0,0,1))
def pesca(p):
    p.at((PI/2,0,.5)); fish(p,.95,.16,(.3,.75,.98,1,.92,.74,.5,.28),('#fff1da','#f6c9b4','#f0798a','#8a9a55','#57703a'),'#6f8446','#8a9a55',[(i,a,.02) for i,a in((3,.72),(4,.8),(5,.74),(6,.8))]); p.at()
def fiesta(p):
    for x,y,c,c2,s in((-.24,.0,'#d8484a','#f2c14e',1),(.22,-.13,'#4f8fb0','#fff1cf',.84)):
        for k in range(10): a=k*TAU/10; p.lathe([(.06*s,y-.27*s),(.2*s,y-.17*s),(.25*s,y),(.2*s,y+.17*s),(.06*s,y+.27*s)],4,(c,c2)[k%2],c=(x,0,0),arc=(a,a+TAU/10))
        for q in(-1,1): p.lathe([(0,y+q*.3*s),(.09*s,y+q*.3*s),(.09*s,y+q*.25*s),(0,y+q*.25*s)][::-q],10,GOLD,c=(x,0,0))
        p.tube([(x,y+.3*s,0),(x,.52,0)],.014,DK,5)
    p.tube([(-.5,.47,0),(-.2,.53,0),(.2,.53,0),(.5,.47,0)],.022,WD,6)
def sobre(p):
    p.at((0,0,.06)); p.puff((0,0,0),(.9,.6,.08),'#fbefd4',10,8,4)
    p.tri([(-.44,.29,.05),(0,-.05,.085),(.44,.29,.05)],'#eddcb2',1,(0,.3,1),0)
    for s in(-1,1): p.tube([(s*.44,.28,.05),(0,-.05,.08)],.014,'#cfb782',4)
    p.ball((0,-.04,.09),(.1,.1,.035),RED,12,5); p.at()
def moneda(p): p.at((PI/2,0,0)); p.lathe([(0,-.05),(.42,-.05),(.46,0),(.42,.05),(.36,.05),(.34,.03),(0,.03)],22,'#f2bf3f'); p.lathe([(0,.09),(.13,.08),(.17,.03)][::-1],5,'#ffe08a'); p.at()
def rayo(p):
    P=[(.12,.5),(-.26,-.04),(-.02,-.04),(-.12,-.5),(.28,.1),(.04,.1)]
    for a,b,c in((0,1,5),(1,2,5),(5,2,4),(2,3,4)):
        for z in(.07,): p.tri([(*P[a],z),(*P[b],z),(*P[c],z)],'#ffd23f',1,(0,.2,1),0)
def pan(p):
    p.puff((0,0,0),(.9,.5,.5),'#d9924a',3.4,14,8)
    for x in(-.22,0,.22): p.tube([(x-.06,.2,.12),(x+.02,.19,.2),(x+.07,.1,.25)],.035,'#f6d79a',6)
def flor(p):
    for k in range(5): a=k*TAU/5+PI/2; p.ball((math.cos(a)*.27,math.sin(a)*.27,0),(.22,.22,.07),'#f39ab4',10,6)
    p.ball((0,0,.07),(.14,.14,.08),'#ffd45e',10,6)
def catalejo(p):
    p.at((0,0,.5)); 
    for x0,x1,r,c in((-.55,-.15,.1,'#a8434d'),(-.18,.2,.135,'#b9683f'),(.17,.55,.175,'#a8434d')): p.tube([(x0,0,0),(x1,0,0)],r,c,12); p.tube([(x1-.05,0,0),(x1+.02,0,0)],r+.03,GOLD,12)
    p.at()
def farol(p):
    p.lathe([(0,-.42),(.27,-.42),(.27,-.34),(.2,-.32)],8,IRON); p.lathe([(.19,-.32),(.22,0),(.17,.2)],8,'#ffdf7a'); p.lathe([(.28,.18),(.2,.3),(.07,.38),(0,.38)],8,RED)
    for k in range(4): a=k*PI/2+PI/4; p.tube([(math.cos(a)*.24,-.34,math.sin(a)*.24),(math.cos(a)*.22,.2,math.sin(a)*.22)],.025,IRON,5)
    p.tube([(math.cos(a)*.11,.43+math.sin(a)*.1,0) for a in np.linspace(0,TAU,13)],.025,IRON,5)
def casa(p):
    p.box((0,-.2,0),(.72,.5,.56),'#f3e3c3'); p.box((0,-.43,0),(.8,.08,.64),'#a59a8c')
    for x in(-.35,.35): p.box((x,-.2,.285),(.06,.5,.03),WD)
    for s in(-1,1): p.beam((0,.42,0),(s*.5,-.0,0),.8,.07,'#c9533a')
    for z in(-.285,.285): p.tri([(-.38,.05,z),(.38,.05,z),(0,.38,z)],'#f3e3c3',1,(0,0,1 if z>0 else -1),0)
    p.box((.02,-.25,.29),(.2,.36,.03),WD); p.ball((.08,-.25,.31),.02,GOLD,6,4); p.box((.24,-.16,.29),(.14,.14,.03),'#8fc6e0'); p.box((-.22,-.16,.29),(.14,.14,.03),'#8fc6e0'); p.box((.24,.34,-.1),(.12,.3,.12),'#b9a898')
def sillon(p):
    c='#d9697f'; p.puff((0,-.1,0),(.9,.26,.56),c,5,14,7); p.puff((0,.16,-.2),(.84,.5,.2),'#c9566c',5,14,8)
    for s in(-1,1): p.puff((s*.42,.03,.02),(.18,.36,.58),'#c9566c',5,12,7); p.puff((s*.19,.05,.05),(.36,.14,.44),'#f08da0',4,12,6)
    for x in(-.36,.36): p.box((x,-.28,.18),(.07,.14,.07),WD)
    p.puff((.2,.19,.02),(.24,.24,.1),'#ffd98a',4,10,6,(-.3,0,.2))
def parcela(p):
    p.puff((0,-.26,0),(1,.16,.7),LEAF,6,14,6); p.puff((0,-.34,0),(.98,.16,.68),'#7d5539',6,14,6)
    for x,z in((-.4,.24),(.4,.24),(-.4,-.24),(.4,-.24)): p.box((x,.02,z),(.08,.5,.08),WD); p.ball((x,.29,z),.055,RED,8,5)
    for a,b in(((-.4,.14,.24),(.4,.14,.24)),((-.4,.14,-.24),(.4,.14,-.24)),((-.4,.14,.24),(-.4,.14,-.24)),((.4,.14,.24),(.4,.14,-.24))): p.tube([a,tuple((u+v)/2-(.05 if i==1 else 0) for i,(u,v) in enumerate(zip(a,b))),b],.022,'#f0d6a0',5)
def cuenco(p):
    p.lathe([(0,-.3),(.2,-.3),(.22,-.24),(.42,-.02),(.46,.1),(.4,.1),(.38,.04),(0,.04)],20,'#c8674a'); p.lathe([(.39,.05),(0,.06)],20,'#f0a040')
    for x,z,c in((-.14,.08,LEAF),(.06,.17,'#ffd98a'),(.16,-.06,'#d8484a'),(-.05,-.12,'#ffd98a')): p.puff((x,.08,z),(.13,.08,.12),c,4,8,5)
    p.tube([(.1,.1,-.05),(.34,.42,-.12)],[.03,.035],'#d3a670',7)
def cama(p):
    p.box((0,-.22,0),(.96,.14,.62),WM); p.box((-.47,.02,0),(.08,.56,.66),WD); p.box((.47,-.1,0),(.07,.34,.66),WD)
    p.puff((0,-.09,0),(.86,.18,.58),'#fbf3e2',6,12,6); p.puff((.14,-.03,0),(.62,.16,.62),'#5f93bd',6,12,6); p.puff((-.12,.035,0),(.12,.08,.6),'#dff0f8',5,10,5); p.puff((-.3,.06,0),(.24,.14,.44),'#ffffff',4,12,6)
def camisa(p):
    c='#5f93bd'; p.puff((0,-.08,0),(.56,.72,.26),c,5,14,8)
    for s in(-1,1): p.tube([(s*.2,.2,0),(s*.45,.02,0)],[.13,.12],c,10); p.tube([(s*.42,.04,0),(s*.49,-.01,0)],.13,CREAM,10)
    p.tube([(-.1,.3,.06),(0,.2,.14),(.1,.3,.06)],.035,CREAM,6); p.puff((0,-.42,0),(.58,.06,.28),CREAM,5,12,5)
    for y in(.08,-.08,-.24): p.ball((0,y,.135),.03,GOLD,8,5)
def hoy(p):
    p.box((0,-.04,0),(.8,.78,.1),'#fbefd4'); p.box((0,.27,.01),(.84,.2,.13),RED)
    for x in(-.24,.24): p.tube([(x,.28,.08),(x,.42,.09),(x,.44,0)],.03,IRON,6)
    p.ball((0,-.12,.06),(.15,.15,.04),'#ffc63a',14,6)
    for k in range(8): a=k*TAU/8; p.beam((math.cos(a)*.19,-.12+math.sin(a)*.19,.06),(math.cos(a)*.27,-.12+math.sin(a)*.27,.06),.045,.02,'#f0a030')
def librito(p):
    p.at((.55,0,0)); p.puff((0,0,-.02),(1,.72,.05),'#3f7f78',8,8,4)
    for s in(-1,1): p.puff((s*.235,0,.04),(.46,.64,.09),'#fbefd4',5,10,5)
    for s in(-1,1):
        for k in range(4): p.box((s*.24,.18-k*.1,.088),(.28 if k<3 else .18,.022,.004),'#8a6a50')
    p.quad([(.06,.36,.09),(.13,.36,.09),(.13,-.1,.1),(.06,-.1,.1)],RED,1,(0,0,1)); p.at()
def pergamino(p):
    p.puff((0,0,0),(.62,.66,.04),'#fbefd4',9,8,4)
    for y in(.34,-.34): p.tube([(-.36,y,.03),(.36,y,.03)],.075,'#ecd7a8',12); [p.disc((s*.362,y,.03),.01,WD) for s in(-1,1)]
    for k in range(3): p.box((-.05,.16-k*.1,.024),(.36 if k<2 else .24,.024,.004),'#8a6a50')
    p.ball((.17,-.17,.04),(.09,.09,.03),RED,12,5)
def diana(p):
    p.at((PI/2,0,0)); y=-.05
    for r,c in((.46,RED),(.35,'#fff4de'),(.24,RED),(.12,'#ffd45e')): p.lathe([(0,-.1),(r,-.1),(r,y),(0,y)],24,c); y+=.02
    p.at(); p.tube([(0,0,.06),(.3,.26,.34)],.022,'#d3a066',6)
    for s in(-1,1): p.quad([(.24,.2,.28),(.3,.26,.34),(.36,.3+s*.08,.36),(.3,.24+s*.08,.3)],'#5f93bd',1,(0,.3,1))
def estrella(p):
    P=[(math.cos(PI/2+k*PI/5)*(.48 if k%2==0 else .22),math.sin(PI/2+k*PI/5)*(.48 if k%2==0 else .22)) for k in range(10)]
    for k in range(10): a,b=P[k],P[(k+1)%10]; p.tri([(0,0,.16),(*a,0),(*b,0)],('#ffcf3f','#f2b42c')[k%2],1,(a[0]+b[0],a[1]+b[1],.6),0); p.quad([(*a,0),(*b,0),(*b,-.08),(*a,-.08)],'#c98a1f',1,(a[0]+b[0],a[1]+b[1],0))
def cuadro(p):
    for c,s in(((0,.33,0),(.96,.1,.1)),((0,-.33,0),(.96,.1,.1)),((.43,0,0),(.1,.56,.1)),((-.43,0,0),(.1,.56,.1))): p.box(c,s,GOLD)
    p.box((0,0,-.02),(.8,.6,.04),'#a9d8ea'); p.ball((.2,.14,.01),(.08,.08,.02),'#ffe08a',10,5); p.ball((-.16,-.2,.0),(.34,.18,.03),LEAF,12,6,y0=-.3); p.ball((.22,-.24,.01),(.26,.14,.03),LF2,12,6,y0=-.3); p.tube([(0,.38,0),(0,.48,0)],.03,IRON,6)
def fotos(p):
    for a,c,z in((.28,'#f2dcae',-.05),(-.1,'#fffaf0',.02)): p.at((0,0,a),(.04,0,z)); p.box((0,0,0),(.68,.78,.03),c)
    p.box((0,.07,.02),(.54,.5,.01),'#a9d8ea'); p.ball((.0,-.05,.025),(.22,.14,.02),LEAF,12,6,y0=-.3); p.puff((-.02,.04,.04),(.24,.2,.02),'#f3e3c3',8,8,4); p.tri([(-.18,.13,.052),(.14,.13,.052),(-.02,.27,.052)],'#c9533a',1,(0,0,1),0); p.at()
def patito(p):
    c='#ffd04a'; p.ball((0,-.1,0),(.4,.27,.28),c,16,9); p.ball((.2,.25,0),.2,c,14,9); p.tube([(-.3,-.02,0),(-.46,.14,0)],[.13,.04],c,8); p.puff((.43,.22,0),(.18,.08,.16),'#ef8426',4,8,5); p.puff((-.04,-.06,.25),(.34,.2,.1),'#f2b42c',3,10,6)
    for z in(.14,): p.ball((.28,.31,z),.035,'#2a1f24',8,6)
def camara(p):
    p.puff((0,-.03,0),(.92,.6,.3),'#6a4630',7,12,7); p.box((0,.18,0),(.9,.14,.31),'#d9c7a0'); p.puff((-.02,.3,0),(.3,.14,.22),'#d9c7a0',6,8,5); p.puff((.32,.29,0),(.14,.07,.14),RED,5,8,5)
    p.at((PI/2,0,0),(0,-.06,.15)); p.lathe([(.24,0),(.24,.14),(.19,.16),(.17,.1),(0,.1)],20,GOLD); p.lathe([(.17,.105),(0,.12)],20,'#3d6689'); p.at(); p.ball((-.06,.02,.28),(.045,.04,.01),'#ffffff',8,5)
def regalo(p):
    p.puff((0,-.12,0),(.72,.56,.6),'#5f93bd',9,12,7); p.puff((0,.17,0),(.8,.16,.68),'#77aad2',8,12,6); p.box((0,-.1,.0),(.13,.58,.625),'#ffe08a'); p.box((0,.17,0),(.13,.17,.7),'#ffe08a')
    for s in(-1,1): p.tube([(0,.26,0),(s*.16,.42,0),(s*.28,.36,0),(s*.16,.27,0),(0,.26,0)],.045,'#ffd45e',6)
    p.ball((0,.28,0),.07,'#ffd45e',8,6)
def carita(p):
    p.ball((0,0,0),(.45,.45,.3),'#ffcf3f',22,12)
    for s in(-1,1): p.ball((s*.15,.09,.27),(.045,.075,.03),'#4a2f26',8,6); p.ball((s*.27,-.05,.22),(.07,.05,.03),'#f6935a',8,5)
    p.tube([(math.cos(a)*.17,-.04+math.sin(a)*.17,.285) for a in np.linspace(PI*1.12,PI*1.88,8)],.022,'#4a2f26',6)
def charla(p):
    p.puff((-.08,.08,0),(.78,.56,.14),'#fffaf0',5,16,8); p.tri([(-.34,-.1,.0),(-.1,-.16,.0),(-.38,-.4,.0)],'#fffaf0',1,(0,0,1),0)
    for x in(-.28,-.08,.12): p.ball((x,.08,.07),(.05,.05,.02),RED,10,6)
    p.puff((.2,-.2,.1),(.5,.34,.12),'#a9d8ea',5,14,7); p.tri([(.2,-.3,.1),(.38,-.3,.1),(.42,-.47,.1)],'#a9d8ea',1,(0,0,1),0)
def rueda(p):
    p.at((PI/2,0,0)); p.lathe([(.14,-.08),(.36,-.08),(.36,.08),(.14,.08),(.14,-.08)],24,'#a7b2bf')
    for k in range(8): a=k*TAU/8; p.at((PI/2,0,0)); p.beam((math.cos(a)*.3,0,math.sin(a)*.3),(math.cos(a)*.47,0,math.sin(a)*.47),.15,.15,'#8a96a4')
    p.lathe([(.2,.085),(.24,.1),(.28,.085)][::-1],20,GOLD); p.at()
def girasol(p):
    for k in range(12): a=k*TAU/12; p.at((0,0,a)); p.ball((.33,0,0),(.15,.075,.03),('#ffc63a','#f5a623')[k%2],8,5)
    p.at(); p.ball((0,0,.03),(.22,.22,.09),'#7a4d2c',16,8); [p.ball((math.cos(k*2.4)*.045*math.sqrt(k),math.sin(k*2.4)*.045*math.sqrt(k),.115),.018,'#b8845a',5,3) for k in range(1,14)]
def hoja(p):
    p.at((0,0,-.5))
    P=[(0,.46),(.12,.24),(.36,.26),(.26,.04),(.42,-.12),(.16,-.14),(0,-.28),(-.16,-.14),(-.42,-.12),(-.26,.04),(-.36,.26),(-.12,.24)]
    for k in range(12): a,b=P[k],P[(k+1)%12]; p.tri([(0,0,.07),(*a,0),(*b,0)],('#e98f3c','#d9702e')[k%2],1,(0,0,1),0)
    p.tube([(0,.3,.05),(0,-.1,.08),(.03,-.5,.02)],.02,'#9a4a1e',5); p.at()
def copo(p):
    for k in range(6):
        a=k*TAU/6; d=V(math.cos(a),math.sin(a),0); n=V(-d[1],d[0],0); p.tube([V(0,0,0),d*.46],.04,'#dff4ff',6)
        for s in(-1,1): p.tube([d*.26,d*.4+n*s*.13],.03,'#a9dcf2',5)
    p.ball((0,0,.02),.09,'#ffffff',8,6)
def sol(p):
    p.ball((0,0,0),(.27,.27,.2),'#ffcf3f',18,10)
    for k in range(10): a=k*TAU/10; n=V(-math.sin(a),math.cos(a),0)*.07; d=V(math.cos(a),math.sin(a),0); p.tri([d*.32-n,d*.47,d*.32+n],'#f5a623',1,(0,0,1),0)
def nube(p,y=0,c='#ffffff',c2='#dbe7f0'):
    for x,h,r in((-.24,-.04,.2),(.0,.08,.27),(.26,-.03,.19)): p.ball((x,h+y,0),(r,r,r*.8),c,14,9)
    p.puff((0,-.14+y,0),(.9,.2,.34),c2,4,14,6)
def lluvia(p):
    nube(p,.14,'#c3d0dc','#a3b4c4')
    for x,y in((-.26,-.22),(-.02,-.34),(.22,-.22)): p.tube([(x+.03,y+.12,.05),(x,y,.05)],[.012,.05],'#4f9fd0',8)
def nieve(p):
    nube(p,.14,'#ffffff','#cfdfec')
    for x,y in((-.26,-.2),(-.02,-.33),(.22,-.2)): p.ball((x,y,.05),.065,'#ffffff',8,6)


def tira(p,w,h,rows,c=('#8b5d37','#956640','#845632'),marco=True,clav=True):  # tablero de frente (plano xz, visto desde arriba)
    d=h/rows; r=p.rnd; p.quad([(-w/2+.02,-.05,-h/2+.02),(w/2-.02,-.05,-h/2+.02),(w/2-.02,-.05,h/2-.02),(-w/2+.02,-.05,h/2-.02)],'#4a2f1e')
    for j in range(rows):
        k=-h/2+d*j; cut=[-w/2]+([] if w<h*3 or not marco else [(-.2+.4*((j*.37)%1))*w])+[w/2]
        for a,b in zip(cut,cut[1:]): p.plank(a+.006,b-.006,k+.006,k+d-.006,0,.06,c[(j+int(a>-w/2+.01))%len(c)],max(3,int((b-a)*3)),.02)
        if clav:
            for x in(-w/2+.1,w/2-.1): p.ball((x,.003,k+d/2),(.026,.014,.026),'#5f5a5c',8,4,y0=0.0)
    if marco:
        for s in(-1,1): p.plank(-w/2-.05,w/2+.05,s*(h/2+.02)-.04,s*(h/2+.02)+.04,.045,.1,WD,max(4,int(w*2)),.02); 
        for s in(-1,1): p.plank(s*(w/2+.02)-.05,s*(w/2+.02)+.05,-h/2-.07,h/2+.07,.07,.13,'#7a4d2c',3,.022)
        for s in(-1,1):
            for z in(-h/2-.01,h/2+.01): p.ball((s*(w/2+.02),.07,z),(.032,.02,.032),GOLD,9,4,y0=0.0)
def papel(p,w,h,seed=1,pin=True,c='#f8eaca'):
    r=random.Random(seed); 
    def e(a,b,m): return [(a[0]+(b[0]-a[0])*i/m+r.uniform(-.012,.012),a[1]+(b[1]-a[1])*i/m+r.uniform(-.012,.012)) for i in range(m)]
    a,b=w/2,h/2; m=max(4,int(w*5)); q=max(3,int(h*5)); P=e((-a,-b),(a,-b),m)+e((a,-b),(a,b),q)+e((a,b),(-a,b),m)+e((-a,b),(-a,-b),q)
    N=len(P); I=[(x*(1-.05/w),z*(1-.05/h)) for x,z in P]
    for i in range(N):
        j=(i+1)%N; p.quad([(P[i][0],0,P[i][1]),(P[j][0],0,P[j][1]),(I[j][0],.012,I[j][1]),(I[i][0],.012,I[i][1])],'#dcc18c',r.uniform(.94,1.05),(0,1,0)); p.tri([(0,.014,0),(I[i][0],.012,I[i][1]),(I[j][0],.012,I[j][1])],c,1,(0,1,0),0)
    if pin: p.ball((0,.04,-b+.06),(.04,.04,.04),RED,10,6)

def marco(p, w, h): tira(p, w, h, 2, clav=False)
def tablon(p, w, h): tira(p, w, h, 4, ('#8f6238', '#9a6b40', '#86592f'), True, False)
def letrero(p, w, h): tira(p, w, h, 1, marco=False, clav=False)
def placa(p, w, h): tira(p, w, h, 1, ('#c99a63',), False, False)
def nota(p, w, h): papel(p, w, h, 3, False)
def medalla(p, w, h): r = w / 2; p.lathe([(r * .8, 0), (r, .03), (r, .07), (r * .86, .09), (r * .78, .06), (0, .06)], 32, WM); p.lathe([(r * .78, .064), (0, .066)], 32, WL)


ICONS = dict(mano=mano, plantar=brote, construir=martillo, mochila=mochila, diario=diario, valle=brujula, mapa=mapa, mercado=puesto, pesca=pesca, eventos=fiesta, cartas=sobre, edificios=casa, decorar=sillon, terreno=parcela, comer=cuenco, dormir=cama,
             vestidor=camisa, hoy=hoy, historia=librito, pedidos=pergamino, metas=diana, renombre=estrella, recuerdos=cuadro, album=fotos, familia=patito, camara=camara, regalo=regalo, gestos=carita, charla=charla, ajustes=rueda, pista=farol, centrar=catalejo,
             moneda=moneda, energia=rayo, hambre=pan, primavera=flor, verano=girasol, otono=hoja, invierno=copo, sol=sol, nubes=nube, lluvia=lluvia, nieve=nieve)
BEASTS = dict(animales='chicken', minijuegos='donkey')
PANELS = {'f-barra': (300, 84, marco), 'f-tablon': (300, 220, tablon), 'f-letrero': (180, 42, letrero), 'f-placa': (120, 32, placa), 'f-nota': (200, 90, nota), 'f-medalla': (64, 64, medalla)}  # ancho y alto en puntos de pantalla
U = 1 / 110  # unidades de Blender por punto


def scene(obs):
    sc = bpy.context.scene; m = bpy.data.materials.new('c'); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; n.clear()
    o, d, a = n.new('ShaderNodeOutputMaterial'), n.new('ShaderNodeBsdfDiffuse'), n.new('ShaderNodeVertexColor'); l.new(a.outputs[0], d.inputs[0]); l.new(d.outputs[0], o.inputs[0])
    for ob in obs: ob.data.materials.clear(); ob.data.materials.append(m)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (1, .95, .88, 1); bg.inputs[1].default_value = .75
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.data.type = 'ORTHO'; sc.collection.objects.link(cam); sc.camera = cam
    sun = bpy.data.objects.new('sol', bpy.data.lights.new('sol', 'SUN')); sun.data.energy, sun.data.angle, sun.data.color = 3, .12, (1, .94, .83); sc.collection.objects.link(sun)
    sc.render.engine = 'CYCLES'; sc.cycles.use_denoising = False; sc.render.film_transparent = True; sc.view_settings.view_transform = 'Standard'; sc.render.image_settings.file_format = 'PNG'
    return sc, cam, sun


def render(sc, w, h, samples):
    sc.render.resolution_x, sc.render.resolution_y, sc.cycles.samples = w, h, samples; sc.render.filepath = os.path.join(bpy.app.tempdir, f'm{os.getpid()}.png'); bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(sc.render.filepath, check_existing=False); a = np.array(im.pixels[:], np.float32).reshape(h, w, 4); bpy.data.images.remove(im); return a


def write(a, name):
    h, w = a.shape[:2]; im = bpy.data.images.new(name, w, h, alpha=True); im.pixels = np.clip(a, 0, 1).ravel().tolist(); os.makedirs(OUT, exist_ok=True)
    sc = bpy.context.scene; s = sc.render.image_settings; s.file_format, s.color_mode, s.quality = 'WEBP', 'RGBA', 90; im.save_render(os.path.join(OUT, name + '.webp'), scene=sc); print('>>', name, w, h)


def model(fn):
    p = Mesa('x', 7); fn(p); p.object(); return [o for o in bpy.data.objects if o.type == 'MESH']


def icon(name, fn=None, glb=None):
    """Foto de tres cuartos, encuadrada por lo que se ve (una primera foto pequeña da la medida), con el contorno de la casa."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if glb: bpy.ops.import_scene.gltf(filepath=os.path.join(ANIMALS, glb + '.glb'))
    sc, cam, sun = scene([o for o in bpy.context.scene.objects if o.type == 'MESH'] if glb else model(fn)); sun.rotation_euler = (.75, -.45, -.1)
    d = Vector((-.34, -1, .42)).normalized(); cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); R = cam.rotation_euler.to_matrix(); c, s = Vector((0, 0, .6 if glb else 0)), 3.0
    for _ in range(2):
        cam.location = c + d * 9; cam.data.ortho_scale = s; a = render(sc, 128, 128, 4)[..., 3] > .2; y, x = np.nonzero(a); k = s / 128
        c = c + R.col[0] * ((x.min() + x.max() + 1) / 2 - 64) * k + R.col[1] * ((y.min() + y.max() + 1) / 2 - 64) * k; s = max(np.ptp(x), np.ptp(y)) * k * 1.06
    cam.location = c + d * 9; cam.data.ortho_scale = s * SIZE / (SIZE - 2 * EDGE - 4); a = render(sc, SIZE, SIZE, 48); q = np.pad(a[..., 3], EDGE); e = np.zeros((SIZE, SIZE), np.float32)
    for i in range(-EDGE, EDGE + 1):
        for j in range(-EDGE, EDGE + 1):
            f = EDGE + .5 - math.hypot(i, j)
            if f > 0: e = np.maximum(e, q[EDGE + i:EDGE + i + SIZE, EDGE + j:EDGE + j + SIZE] * min(1, f))
    al = a[..., 3:]; ink = np.array([int(INK[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32); o = np.dstack([a[..., :3] * al + ink * (1 - al), np.maximum(e, al[..., 0])]); write(o, name)


def panel(name, w, h, fn):
    bpy.ops.wm.read_factory_settings(use_empty=True); obs = model(lambda p: fn(p, w * U, h * U)); sc, cam, sun = scene(obs); sun.rotation_euler = (.55, -.5, 0)
    P = [v.co for o in obs for v in o.data.vertices]; x, y = max(abs(v.x) for v in P), max(abs(v.y) for v in P); W, H = round(2 * x / U * 2), round(2 * y / U * 2)
    cam.location = (0, 0, 9); cam.data.ortho_scale = 2 * max(x, y); write(render(sc, W, H, 48), name)


if __name__ == '__main__':
    want = [a for a in sys.argv[1:] if not a.startswith('-')]
    for k, f in ICONS.items(): (not want or k in want) and icon(k, f)
    for k, g in BEASTS.items(): (not want or k in want) and icon(k, glb=g)
    for k, v in PANELS.items(): (not want or k in want) and panel(k, *v)
