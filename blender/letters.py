# plate-cut letters: every curve becomes a few straight cuts, every outer corner is taken off at one angle
import sys,math
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
SL=float(sys.argv[8])
src,out,chars,name,C,TOL,SX=sys.argv[1],sys.argv[2],open(sys.argv[3],encoding='utf8').read(),sys.argv[4],float(sys.argv[5]),float(sys.argv[6]),float(sys.argv[7])
from fontTools import subset
o=subset.Options();o.layout_features=[];o.hinting=False;o.name_IDs=['*'];o.notdef_outline=True
f=TTFont(src);s=subset.Subsetter(o);s.populate(text=chars);s.subset(f)
SRCCJ=len(chars)>200
U=f['head'].unitsPerEm;C*=U/1000;TOL*=U/1000
def rdp(P,e):
    if len(P)<3:return P
    a,b=P[0],P[-1];dx,dy=b[0]-a[0],b[1]-a[1];L=math.hypot(dx,dy) or 1e-9;m=0;k=0
    for i in range(1,len(P)-1):
        d=abs(dy*(P[i][0]-a[0])-dx*(P[i][1]-a[1]))/L if L>1e-6 else math.dist(P[i],a)
        if d>m:m,k=d,i
    return rdp(P[:k+1],e)[:-1]+rdp(P[k:],e) if m>e else [a,b]
def flat(rec):
    R=[];P=[]
    for op,a in rec:
        if op=='moveTo':P=[a[0]]
        elif op=='lineTo':P.append(a[0])
        elif op=='qCurveTo':
            pts=list(a);p0=P[-1]
            if pts[-1] is None:
                pts=pts[:-1];st=((pts[-1][0]+pts[0][0])/2,(pts[-1][1]+pts[0][1])/2);P=[st];p0=st;pts.append(st)
            for i in range(len(pts)-1):
                c=pts[i];e=pts[i+1] if i==len(pts)-2 else ((pts[i][0]+pts[i+1][0])/2,(pts[i][1]+pts[i+1][1])/2)
                for t in(.25,.5,.75,1):P.append(((1-t)**2*p0[0]+2*t*(1-t)*c[0]+t*t*e[0],(1-t)**2*p0[1]+2*t*(1-t)*c[1]+t*t*e[1]))
                p0=e
        elif op=='curveTo':
            p0=P[-1];a1,a2,e=a
            for i in range(1,7):
                t=i/6;P.append(tuple((1-t)**3*p0[j]+3*t*(1-t)**2*a1[j]+3*t*t*(1-t)*a2[j]+t**3*e[j] for j in(0,1)))
        elif op in('closePath','endPath'):
            if len(P)>2:R.append(P)
            P=[]
    return R
def work(P):
    if max(max(p[0] for p in P)-min(p[0] for p in P),max(p[1] for p in P)-min(p[1] for p in P))<U*.2 and not SRCCJ:return P
    Q=[P[0]]
    for p in P[1:]:
        if math.dist(p,Q[-1])>.5:Q.append(p)
    if math.dist(Q[0],Q[-1])<.5:Q.pop()
    n=len(Q)
    if n<3:return P
    i0=max(range(n),key=lambda i:abs(ang(Q,i)));Q=Q[i0:]+Q[:i0]
    j=max(range(n),key=lambda i:math.dist(Q[i],Q[0]));Q=rdp(Q[:j+1],TOL)[:-1]+rdp(Q[j:]+[Q[0]],TOL)[:-1]
    n=len(Q)
    if n<3:return P
    A=sum(Q[i][0]*Q[(i+1)%n][1]-Q[(i+1)%n][0]*Q[i][1] for i in range(n));R=[]
    for i in range(n):
        a,b,c=Q[i-1],Q[i],Q[(i+1)%n];t=ang(Q,i);la,lc=math.dist(a,b),math.dist(b,c)
        convex=t<0 # outer contours run clockwise in truetype
        ux=(b[0]-a[0])/(la or 1)+(b[0]-c[0])/(lc or 1);uy=(b[1]-a[1])/(la or 1)+(b[1]-c[1])/(lc or 1)
        if convex and 55<abs(t)<130 and ux*uy<0 and min(abs(ux),abs(uy))>.25:
            k=min(C,la*.94,lc*.94);R+=[(b[0]+(a[0]-b[0])*k/la,b[1]+(a[1]-b[1])*k/la),(b[0]+(c[0]-b[0])*k/lc,b[1]+(c[1]-b[1])*k/lc)]
        else:R.append(b)
    return R
def ang(Q,i):
    a,b,c=Q[i-1],Q[i],Q[(i+1)%len(Q)];x=math.atan2(c[1]-b[1],c[0]-b[0])-math.atan2(b[1]-a[1],b[0]-a[0])
    return math.degrees((x+math.pi)%(2*math.pi)-math.pi)
gs=f.getGlyphSet();G={}
for g in f.getGlyphOrder():
    r=DecomposingRecordingPen(gs);gs[g].draw(r);pen=TTGlyphPen(None)
    for P in flat(r.value):
        Q=[(round(x*SX+(y-U*.36)*SL),round(y)) for x,y in work(P)]
        if len(Q)<3:continue
        pen.moveTo(Q[0]);[pen.lineTo(q) for q in Q[1:]];pen.closePath()
    G[g]=pen.glyph()
for g,v in G.items():
    f['glyf'][g]=v;w,_=f['hmtx'][g];v.recalcBounds(f['glyf']);f['hmtx'][g]=(round(w*SX),getattr(v,'xMin',0) or 0)
f['maxp'].recalc(f)
for n in list(f['name'].names):
    if n.nameID in(1,3,4,6,16):f['name'].setName(name.replace(' ','') if n.nameID==6 else name,n.nameID,n.platformID,n.platEncID,n.langID)
f.save(out)
if out.endswith('ttf'):
    f.flavor='woff2';f.save(out[:-3]+'woff2')
