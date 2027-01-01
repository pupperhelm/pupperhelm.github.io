import cv2,numpy as np,math
rng=np.random.default_rng(7)
W,H=2160,1215; OX,OY=120,67
MOON=(1085,395)  # layer px
def fbm(w,h,base,oct=5,seed=0,sx=1,sy=1):
    r=np.random.default_rng(seed); o=np.zeros((h,w),np.float32); a=.5; n=0
    for k in range(oct):
        f=base*2**k; g=r.random((max(2,int(f*h/w*sy))+3,max(2,int(f*sx))+3)).astype(np.float32)
        o+=a*cv2.resize(g,(w,h),interpolation=cv2.INTER_CUBIC); n+=a; a*=.52
    return np.clip(o/n,0,1)
def hx(c): c=c.lstrip('#'); return np.array([int(c[i:i+2],16) for i in(4,2,0)],np.float32)  # BGR
def mix(a,b,t): return a+(b-a)*t
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
class Layer:
    def __init__(s): s.c=np.zeros((H,W,3),np.uint8); s.a=np.zeros((H,W),np.uint8)
    def poly(s,p,col,alpha=255):
        q=(np.asarray(p,np.float32)*16).astype(np.int32)
        cv2.fillPoly(s.c,[q],tuple(float(v) for v in col),cv2.LINE_AA,4); cv2.fillPoly(s.a,[q],255,cv2.LINE_AA,4)
    def line(s,p,col,w=1,own=False):
        q=(np.asarray(p,np.float32)*16).astype(np.int32)
        cv2.polylines(s.c,[q],False,tuple(float(v) for v in col),max(1,int(round(w))),cv2.LINE_AA,4)
        if own: cv2.polylines(s.a,[q],False,255,max(1,int(round(w))),cv2.LINE_AA,4)
    def fill_bleed(s):  # bleed colour outward so edges don't go black
        m=(s.a<250).astype(np.uint8); blur=cv2.GaussianBlur(s.c.astype(np.float32)*(1-m)[...,None],(0,0),4); w=cv2.GaussianBlur((1-m).astype(np.float32),(0,0),4)[...,None]+1e-4
        s.c=np.where(m[...,None]>0,blur/w,s.c).clip(0,255).astype(np.uint8)
def smooth(pts,n=40):
    pts=np.array(pts,np.float32); m=len(pts); P=np.vstack([2*pts[0]-pts[1],pts,2*pts[-1]-pts[-2]]); o=[]
    for u in np.linspace(0,m-1-1e-4,n):
        i=int(u); t=u-i; a,b,c,d=P[i:i+4]
        o.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return np.array(o)
def limb(L,pts,w0,w1,base,light,dark,ink,flare=0,seed=0,outline=2.5,lightpos=MOON,strokes=1.0,n=60):
    """tapered bark limb: ink outline, base, then grain strokes lit from lightpos"""
    r=np.random.default_rng(seed); c=smooth(pts,n); t=np.linspace(0,1,n)[:,None]
    d=np.gradient(c,axis=0); d/=np.linalg.norm(d,axis=1,keepdims=True)+1e-6; nn=np.stack([-d[:,1],d[:,0]],1)
    w=(w0+(w1-w0)*t[:,0]**.8)+flare*np.exp(-t[:,0]*9)
    if w1<=10: w=w*(1-.9*ss(.8,1,t[:,0]))+.5
    else: w=w*np.sqrt(np.clip(1-(ss(.93,1.0,t[:,0]))**2*.85,0,1))*np.sqrt(np.clip(.25+ss(0,.05,t[:,0]),0,1))
    k=np.cumsum(r.normal(0,1,n)); k=cv2.GaussianBlur(k.reshape(-1,1).astype(np.float32),(0,0),2).ravel(); k-=k.mean()
    wl=w*(1+.10*np.sin(k*1.7)); wr=w*(1+.10*np.cos(k*1.3))
    def band(o): return np.vstack([c+nn*(wl+o)[:,None],(c-nn*(wr+o)[:,None])[::-1]])
    if outline: L.poly(band(outline),ink)
    L.poly(band(0),base)
    lp=np.array(lightpos,np.float32); side=np.sign(((lp-c)*nn).sum(1)); side=np.where(side==0,1,side)
    sgn=side[:,None]; L.poly(np.vstack([c-nn*sgn*(w*.98)[:,None],(c-nn*sgn*(w*(.18+.12*np.sin(k*2)))[:,None])[::-1]]),mix(base,dark,.62)); L.poly(np.vstack([c+nn*sgn*(w*.95)[:,None],(c+nn*sgn*(w*(.55+.14*np.sin(k*2.6)))[:,None])[::-1]]),mix(base,light,.42))
    m=int(max(6,w0*.9)*strokes)
    for j in range(m):
        q=r.uniform(-.96,.96); i0=int(r.uniform(0,.8)*n); ln=int(r.uniform(.12,.5)*n); i1=min(n,i0+ln)
        if i1-i0<4: continue
        s=q*(side[i0]); sh=ss(.1,.95,s)
        col=mix(base,light,sh*r.uniform(.5,1)) if s>.05 else mix(base,dark,ss(0,.8,-s)*r.uniform(.5,1))
        ww=np.where(q>0,wl,wr)[i0:i1]; wob=np.sin(np.arange(i0,i1)*r.uniform(.15,.5)+r.uniform(0,6))*w0*.035
        L.line(c[i0:i1]+nn[i0:i1]*(q*ww+wob)[:,None],col,max(1,w0*r.uniform(.03,.13)))
    for j in range(int(m*.45)):
        q=r.uniform(-.85,.85); i0=int(r.uniform(0,.85)*n); i1=min(n,i0+int(r.uniform(.05,.28)*n))
        if i1-i0<3: continue
        ww=np.where(q>0,wl,wr)[i0:i1]; L.line(c[i0:i1]+nn[i0:i1]*(q*ww)[:,None],ink,max(1,w0*r.uniform(.012,.03)))
    # crisp light edge
    e=np.where(side[:,None]>0,c+nn*(wl-w0*.06)[:,None],c-nn*(wr-w0*.06)[:,None]); L.line(e[2:int(n*.96)],light*1.0+np.array([10,14,10]),max(1,w0*.05))
    return c
def leaf(L,x,y,s,a,col,own=True):
    ca,sa=math.cos(a),math.sin(a); p=np.array([[-1,0],[-.35,-.42],[.35,-.36],[1,0],[.35,.36],[-.35,.42]])*s
    p=np.stack([x+p[:,0]*ca-p[:,1]*sa,y+p[:,0]*sa+p[:,1]*ca],1); L.poly(p,col)
def clump(L,cx,cy,rx,ry,n,dark,mid,light,s=13,seed=0,hang=.2):
    r=np.random.default_rng(seed); lx,ly=MOON[0]-cx,MOON[1]-cy; ll=math.hypot(lx,ly)+1; lx/=ll; ly/=ll
    P=[]
    for i in range(n):
        a=r.uniform(0,2*math.pi); q=r.uniform(0,1)**.5; P.append((math.cos(a)*q,math.sin(a)*q,r.uniform(.6,1.25)))
    for i in range(n//2): # shadow mass
        x,y,z=P[i]; leaf(L,cx+x*rx*1.03,cy+y*ry*1.06,s*z*1.45,r.uniform(0,6.3),dark*.72)
    P.sort(key=lambda p:p[0]*lx+p[1]*ly)
    for x,y,z in P:
        d=x*lx+y*ly+r.normal(0,.22); col=mix(dark,mid,ss(-.7,.15,d)); col=mix(col,light,ss(.35,1.05,d)*.95)
        leaf(L,cx+x*rx,cy+y*ry,s*z,r.uniform(-.9,.9)+math.pi/2*hang+math.atan2(y,x)*.5,col)
def save(L,n,bleed=True):
    if bleed: L.fill_bleed()
    cv2.imwrite(n,np.dstack([L.c,L.a]))
yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
# ================= SKY
md=np.hypot(xx-MOON[0],yy-MOON[1])
t=(yy/H)[...,None]
sky=mix(hx('#071a2c'),hx('#14505f'),ss(0,.55,t)); g=np.exp(-md/430)[...,None]
sky=mix(sky,hx('#6fae9f'),g*.75); sky=mix(sky,hx('#f3dfa0'),np.exp(-md/170)[...,None]*.72)
cl=fbm(W,H,5,6,3,1,2.6); cl2=fbm(W,H,9,5,9,1,3)
c=ss(.5,.72,cl*.72+cl2*.28)
edge=np.clip(np.gradient(cl,axis=0)*-120,-1,1)*.5+.5
cc=mix(hx('#0c2b3c'),hx('#8fc0ab'),(np.exp(-md/420)*(.35+.65*edge))[...,None]); cc=mix(cc,hx('#ffe9b0'),(np.exp(-md/240)*edge*.9)[...,None])
sky=mix(sky,cc,(c*ss(900,250,yy)*.85)[...,None])
L=Layer(); L.c=sky.clip(0,255).astype(np.uint8); L.a[:]=255
for i in range(420):
    x,y=rng.uniform(0,W),rng.uniform(0,620)*rng.uniform(.2,1); b=rng.uniform(.2,1)*min(1,math.hypot(x-MOON[0],y-MOON[1])/620)**2
    o=L.c[int(y),int(x)].astype(float); cv2.circle(L.c,(int(x*16),int(y*16)),int(rng.uniform(8,24)),tuple(mix(o,np.array([225,245,255.]),b)),-1,cv2.LINE_AA,4)
# moon
R=205; u,v=(xx-MOON[0])/R,(yy-MOON[1])/R; rr=np.hypot(u,v); mm=ss(1.006,.99,rr)
tex=fbm(W,H,16,5,21); mar=ss(.5,.66,fbm(W,H,7,4,33)); moon=mix(hx('#fff6d2'),hx('#e3c98d'),(mar*.62)[...,None]); moon=mix(moon,hx('#fffdf0'),(ss(.5,.72,tex)*.5)[...,None]); moon=mix(moon,hx('#d9b878'),(ss(.72,1.0,rr)*.42)[...,None])
im=L.c.astype(np.float32); im=mix(im,moon,mm[...,None])
band=ss(.56,.7,fbm(W,H,6,5,77,1,5))*mm*ss(-.1,.9,v); im=mix(im,hx('#8fb8a2'),(band*.55)[...,None]); L.c=im.clip(0,255).astype(np.uint8)
cr=np.random.default_rng(4); im=L.c.astype(np.float32)
for i in range(34):
    a=cr.uniform(0,6.3); q=cr.uniform(0,.86)**.6; x,y=MOON[0]+math.cos(a)*q*R,MOON[1]+math.sin(a)*q*R; s=cr.uniform(5,24); d=np.hypot((xx-x),(yy-y)*(1+.25*q))/s
    im=mix(im,hx('#c9a566'),((ss(1.1,.3,d))*.20)[...,None]); im=mix(im,hx('#fffdf2'),(np.exp(-((d-1.08)/.12)**2)*.28*mm*(ss(0,-.6,(yy-y)/s)*.5+.5))[...,None])
c3=fbm(W,H,4,6,140,1,5.5); bandy=np.exp(-((yy-MOON[1]-95-(c3-.5)*60)/34)**2)+.8*np.exp(-((yy-MOON[1]+70)/16)**2)*ss(MOON[0]-40,MOON[0]+260,xx)+.8*np.exp(-((yy-MOON[1]-20)/13)**2)*ss(MOON[0]+60,MOON[0]-250,xx)
w3=ss(.40,.58,c3)*bandy*np.exp(-np.abs(xx-MOON[0])/640); top3=np.clip(np.gradient(c3*bandy,axis=0)*55,0,1)
im=mix(im,mix(hx('#3d7278'),hx('#ffeec0'),top3[...,None]),np.clip(w3*1.1,0,.92)[...,None]); L.c=im.clip(0,255).astype(np.uint8)
# distant ridges
def ridge(y0,amp,seed,col,col2):
    n=fbm(W,8,4,5,seed)[3]; y=y0-(n-.5)*amp*2; L.poly(np.vstack([np.stack([np.arange(W),y],1),[[W,H],[0,H]]]),col); 
    for i in range(700):
        x=rng.integers(0,W); h=rng.uniform(14,46)*(1+.6*math.sin(x*.01+seed)); yb=y[x]+6; 
        L.poly([[x-h*.2,yb],[x,yb-h],[x+h*.2,yb]],mix(col,col2,math.exp(-abs(x-MOON[0])/360)*.5))
ridge(560,70,5,hx('#3c7f80'),hx('#9cc7ab')); ridge(610,50,8,hx('#2a6168'),hx('#7cb09c')); ridge(655,40,12,hx('#1c4a54'),hx('#4f8f88'))
im=L.c.astype(np.float32); mist=fbm(W,H,6,5,55,1,3)*ss(430,640,yy)*.75*np.exp(-np.abs(xx-MOON[0])/900); im=mix(im,hx('#8ccbb6'),mist[...,None]*.8); L.c=im.clip(0,255).astype(np.uint8)
save(L,'L0.png',False)
# ================= MID : two great trees arching over the moon
L=Layer()
B=[hx('#1d4650'),hx('#9fd0ac'),hx('#0f2c38'),hx('#0a1f2b')]
def tree(x,y,h,w,lean,seed,b,s=1):
    limb(L,[(x,y),(x+lean*.1+10,y-h*.35),(x+lean*.35,y-h*.7),(x+lean,y-h)],w,w*.35,*b,flare=w*.9,seed=seed)
for i,(x,w,h) in enumerate([(210,24,640),(330,17,600),(470,13,560),(640,9,430),(1480,10,450),(1620,14,560),(1770,18,610),(1900,26,640),(560,8,420),(1400,7,380)]):
    f=min(1,w/26); b=[mix(hx('#3f8383'),q,f) for q in B]; tree(x,760,h,w,rng.uniform(-40,40),100+i,b)
arch=[mix(hx('#235059'),q,.75) for q in B]
def big(pts,w0,w1,seed,fl=40): return limb(L,pts,w0,w1,*arch,flare=fl,seed=seed,outline=3.5,n=110,strokes=1.3)
big([(455,790),(505,640),(470,470),(540,290),(720,150),(930,95),(1090,110)],62,9,1)
big([(1735,800),(1690,640),(1735,470),(1660,290),(1480,160),(1260,88),(1100,120)],66,9,2)
for sd,p,w in [(3,[(500,560),(478,500),(390,380),(360,240),(250,140)],28),(4,[(560,280),(560,170),(500,60),(520,-30)],24),(5,[(1700,545),(1725,480),(1830,370),(1870,230),(1990,140)],30),(6,[(1640,270),(1660,150),(1740,50),(1730,-30)],24),(7,[(740,142),(800,190),(860,200),(900,235)],9),(8,[(1440,145),(1380,190),(1330,190),(1290,228)],9),(9,[(620,210),(690,240),(720,300)],9),(10,[(1560,205),(1500,240),(1480,310)],9)]:
    limb(L,p,w,3,*arch,seed=sd,outline=3)
for sd,(x,y,dx) in enumerate([(430,785,-190),(500,785,170),(1700,795,-180),(1770,795,190),(460,788,-90),(1740,798,80)]): limb(L,[(x,y-60),(x+dx*.35,y-18),(x+dx,y+12)],24,3,*arch,seed=60+sd,outline=3)
for i,(x,y,rx,ry) in enumerate([(200,100,330,170),(560,40,330,120),(1000,10,330,70),(1480,40,330,110),(1900,90,330,180)]): clump(L,x,y,rx,ry,int(rx*ry/70),hx('#071c26'),hx('#0f343d'),hx('#2c6a66'),22,500+i)
D,M_,Li=hx('#0b2a33'),hx('#1f5a59'),hx('#b9dca0')
for i,(x,y,rx,ry) in enumerate([(300,120,230,120),(520,40,230,110),(150,260,190,120),(760,55,210,75),(960,30,180,60),(1230,26,210,62),(1450,50,230,85),(1690,40,240,115),(1900,120,230,120),(2040,270,180,120),(380,230,110,60),(1830,240,110,60),(690,120,90,42),(1510,125,90,42)]):
    clump(L,x,y,rx,ry,int(rx*ry/42),D,M_,Li,13,200+i)
# hanging vines
for i in range(46):
    x=rng.choice([rng.uniform(150,800),rng.uniform(1380,2040)]); y=rng.uniform(90,190); ln=rng.uniform(60,230); p=smooth([(x,y),(x+rng.uniform(-8,8),y+ln*.5),(x+rng.uniform(-14,14),y+ln)],14); L.line(p,hx('#12383d'),2,True)
    for q in p[2:]: leaf(L,q[0]+rng.uniform(-5,5),q[1],rng.uniform(4,8),rng.uniform(.6,2.4),mix(hx('#1a4b4b'),hx('#8cc294'),rng.random()**2*math.exp(-abs(x-MOON[0])/700)))
save(L,'L1.png')
# ================= GROUND
L=Layer(); hz=fbm(W,8,5,4,91)[3]; top=742-(hz-.5)*46
L.poly(np.vstack([np.stack([np.arange(W),top],1),[[W,H],[0,H]]]),hx('#17403f'))
n1=fbm(W,H,8,6,13,1,3); n2=fbm(W,H,26,5,14,1,3.2); lit=np.exp(-((xx-MOON[0])/620)**2)*np.exp(-np.abs(yy-800)/190)
gnd=mix(hx('#0e2c33'),hx('#2c5f4e'),(n1)[...,None]); gnd=mix(gnd,hx('#8fae78'),(lit*ss(.35,.65,n2)*.75)[...,None]); gnd=mix(gnd,hx('#071820'),(ss(860,1180,yy)*.75)[...,None])
# moonlit earth clearing
q=1-np.hypot((xx-1080)/1020,(yy-815)/95); p=ss(.0,.42,q+(n1-.5)*.7); earth=mix(hx('#31473f'),hx('#8d8a66'),(ss(.35,.7,n2)*.6+lit*.5)[...,None]); gnd=mix(gnd,earth,(p*.82)[...,None])
L.c=np.where(L.a[...,None]>0,gnd,0).clip(0,255).astype(np.uint8)
# flat stones with ink edges
for i in range(64):
    x=rng.normal(1080,520); y=rng.uniform(775,880); s=(y-700)/110*rng.uniform(14,38); a=np.linspace(0,2*math.pi,10)[:-1]; r=s*rng.uniform(.75,1.15,9); P=np.stack([x+np.cos(a)*r*1.5,y+np.sin(a)*r*.34],1)
    l=math.exp(-abs(x-MOON[0])/600); L.poly(P+[0,s*.14],hx('#071a20')); L.poly(P,mix(hx('#2b4d4e'),hx('#a9b78e'),l*rng.uniform(.3,.8)))
    L.line(P[4:8]+[0,1.5],mix(hx('#5b8279'),hx('#f2e7b4'),l),2)
# grass
def grass(n,ya,yb,h0,h1,seed,dk,lt,cx=None,spread=None):
    r=np.random.default_rng(seed); ys=np.sort(r.uniform(ya,yb,n))
    for y in ys:
        x=r.uniform(0,W) if cx is None else r.normal(cx,spread)
        if abs(y-815)<62 and abs(x-1080)<880*math.sqrt(max(0,1-((y-815)/75)**2)) and r.random()<.93: continue
        h=r.uniform(h0,h1)*(.6+.9*(y-ya)/(yb-ya+1)); l=math.exp(-abs(x-MOON[0])/560)*ss(1150,760,np.float32(y)); col=mix(dk,lt,float(np.clip(l*r.uniform(.2,1.25),0,1)))
        for k in range(3):
            b=r.normal(0,.32); p=smooth([(x+k*3,y),(x+k*3+b*h*.35,y-h*.55),(x+k*3+b*h,y-h)],6); w=max(1.4,h*.07); nv=np.linspace(w,.3,6)[:,None]*[1,0]; L.poly(np.vstack([p-nv,(p+nv)[::-1]]),col*r.uniform(.8,1.1))
grass(2600,735,800,14,30,1,hx('#153d3e'),hx('#a8cc8c'))
# roots, rocks, shrubs framing
for i,(x,y,s) in enumerate([(120,800,80),(250,850,60),(2030,810,90),(1930,860,62),(40,900,110),(2110,920,120),(1290,765,26),(860,768,24)]):
    a=np.linspace(0,2*math.pi,14)[:-1]; r=rng.uniform(.82,1.12,13); P=np.stack([x+np.cos(a)*s*1.25*r,y+np.sin(a)*s*.72*r],1); sg=np.sign(MOON[0]-x)
    L.poly(P+(P-[x,y])*.05,hx('#05141b')); L.poly(P,hx('#17363d')); 
    for k in range(5): f=1-k*.15; L.poly(np.stack([x+sg*s*.13*k+(P[:,0]-x)*f*.94,y-s*.07*k+(P[:,1]-y)*f*.9],1),mix(hx('#1c4248'),hx('#9fb794'),(k/5)**1.6*.8))
    for k in range(4): x0=x+rng.uniform(-.7,.7)*s; L.line(smooth([(x0,y-s*.5),(x0+rng.uniform(-.2,.2)*s,y-s*.1),(x0+rng.uniform(-.4,.4)*s,y+s*.35)],8),hx('#081c24'),2)
grass(2600,850,1215,26,64,2,hx('#0a242b'),hx('#76a877'))
for i,(x,y,rx,ry) in enumerate([(70,760,120,70),(2090,770,120,76),(300,800,70,38),(1870,806,74,40)]): clump(L,x,y,rx,ry,int(rx*ry/34),hx('#08222a'),hx('#1b5450'),hx('#a5d09a'),12,300+i,0)
# glowing mothlight mushrooms & flowers (emissive cores saved bright)
def shroom(x,y,s,c1=hx('#ffdf8a'),c2=hx('#e08a3a')):
    L.poly([[x-s*.16,y],[x-s*.1,y-s*.8],[x+s*.1,y-s*.8],[x+s*.18,y]],hx('#f6e9c0')); a=np.linspace(math.pi,2*math.pi,14); P=np.stack([x+np.cos(a)*s*.62,y-s*.72+np.sin(a)*s*.56],1); L.poly(P+(P-[x,y-s*.8])*.09,hx('#3a1c14')); L.poly(P,c2); L.poly(np.stack([x+np.cos(a)*s*.5,y-s*.74+np.sin(a)*s*.42],1),c1)
    for k in range(3): cv2.circle(L.c,(int(x+(k-1)*s*.24),int(y-s*(.92+.06*(k==1)))),max(1,int(s*.07)),(235,252,255),-1,cv2.LINE_AA)
glows=[]
for cx,cy,n in [(215,842,6),(1985,846,6),(640,772,4),(1560,774,4),(960,905,3),(1400,930,4),(430,915,5),(1790,918,5)]:
    for k in range(n): x=cx+rng.normal(0,46); y=cy+rng.normal(0,9); s=rng.uniform(16,38); shroom(x,y,s); glows.append((x,y-s*.7,s))
for i in range(170):
    x=rng.uniform(0,W); y=rng.choice([rng.uniform(752,785),rng.uniform(880,1010)]); s=rng.uniform(3,6.5)*(y/850)
    for k in range(5): a=k*1.257+rng.random(); leaf(L,x+math.cos(a)*s,y+math.sin(a)*s*.7,s*.8,a,hx('#cdb9ff') if i%3 else hx('#fff3c4'))
im=L.c.astype(np.float32); gl=np.zeros((H,W),np.float32)
for x,y,s in glows: cv2.circle(gl,(int(x),int(y)),int(s*.9),1,-1)
gl=cv2.GaussianBlur(gl,(0,0),16)*.55+cv2.GaussianBlur(gl,(0,0),55)*1.2; im+=gl[...,None]*np.array([50,125,190.]); L.c=im.clip(0,255).astype(np.uint8)
save(L,'L2.png')
# ================= FOREGROUND frame, soft
L=Layer()
for i,(x,y,rx,ry) in enumerate([(-10,1130,300,170),(2170,1130,300,170),(-30,60,210,170),(2190,40,220,170),(300,1215,260,80),(1860,1215,260,80)]): clump(L,x,y,rx,ry,int(rx*ry/110),hx('#020b10'),hx('#051a20'),hx('#1f5350'),30,400+i)
for s,(x,d) in enumerate([(30,1),(120,1),(2130,-1),(2040,-1)]):
    for k in range(9): a=-math.pi/2+d*(k-3)*.2; l=rng.uniform(150,300); p=smooth([(x,1215),(x+math.cos(a)*l*.5,1215+math.sin(a)*l*.6),(x+math.cos(a)*l*1.1,1215+math.sin(a)*l*.8)],12); nv=np.linspace(11,1,12)[:,None]*[1,0]; L.poly(np.vstack([p-nv,(p+nv)[::-1]]),hx('#04161c'))
L.fill_bleed(); k=(0,0); a=L.a.astype(np.float32)/255; pm=cv2.GaussianBlur(L.c*a[...,None],k,5); a=cv2.GaussianBlur(a,k,5); L.c=(pm/(a[...,None]+1e-3)).clip(0,255).astype(np.uint8); L.a=(a*255).astype(np.uint8)
save(L,'L3.png',False)
# ================= BALLISTA parts (600x520 canvas, pivot marked in JS)
def part(fn,w,h,name):
    global W,H; W0,H0=W,H; W,H=w,h; L=Layer(); fn(L); save(L,name); W,H=W0,H0
bk=[hx('#5d4130'),hx('#e2b778'),hx('#2c1d1a'),hx('#130c0e')]; vn=[hx('#3f7a34'),hx('#c8f08a'),hx('#173d22'),hx('#0a1a10')]; LP=(900,-300)
def lm(L,p,a,b,c=bk,s=0,f=0,o=4,n=70): return limb(L,p,a,b,*c,seed=s,flare=f,outline=o,lightpos=LP,n=n,strokes=1.5)
def thorn(L,x,y,a,s,c=hx('#7a5a3c')):
    ca,sa=math.cos(a),math.sin(a); p=np.array([[0,-.28],[1,.05],[0,.28]])*s; p=np.stack([x+p[:,0]*ca-p[:,1]*sa,y+p[:,0]*sa+p[:,1]*ca],1); m=p.mean(0); L.poly(m+(p-m)*1.35,bk[3]); L.poly(p,c); L.line([p[0],p[1]],hx('#f4d79a'),2)
def base(L):
    lm(L,[(330,250),(400,340),(430,430),(520,500)],26,7,s=1); lm(L,[(270,250),(215,340),(190,430),(95,500)],30,7,s=2); lm(L,[(300,260),(290,350),(325,430),(300,508)],34,12,s=3,f=-4)
    lm(L,[(210,425),(150,440),(60,505)],12,3,s=5); lm(L,[(420,420),(470,450),(575,506)],12,3,s=6); lm(L,[(300,440),(250,470),(215,508)],12,3,s=7)
    c=lm(L,[(40,262),(180,240),(330,232),(480,222),(560,214)],25,17,s=4,o=5,n=90)
    for s,p in enumerate([[(250,300),(330,290),(345,250),(290,205),(250,215),(262,262)],[(200,360),(240,345),(262,380),(330,372),(345,410)],[(120,265),(150,225),(185,228),(178,268)],[(470,245),(500,205),(530,200),(528,238)]]): lm(L,p,7,2.5,vn,10+s,0,3)
    for x,y,a,s in [(100,232,-1.9,34),(160,222,-1.5,30),(250,435,2.9,26),(415,385,-.3,30),(215,330,3.3,30),(455,440,-.5,24)]: thorn(L,x,y,a,s)
    for i in range(34): x,y=[(262,212),(345,300),(185,228),(520,202),(330,392),(215,352)][i%6]; leaf(L,x+rng.normal(0,13),y+rng.normal(0,11),rng.uniform(9,16),rng.uniform(0,6.3),mix(hx('#2c6b34'),hx('#c6ee8a'),rng.random()))
part(base,620,530,'bal.png')
def arm(L):
    c=lm(L,[(40,300),(62,210),(40,110),(70,28)],23,6,s=21,o=5,n=80)
    lm(L,[(30,290),(70,240),(36,190),(66,140),(40,90),(64,50)],6,2,vn,22,0,3)
    for x,y,a,s in [(64,205,-.2,30),(28,150,3.3,26),(58,90,-.3,24)]: thorn(L,x,y,a,s)
    for i in range(16): x,y=[(60,55),(40,120),(60,240)][i%3]; leaf(L,x+rng.normal(0,10),y+rng.normal(0,10),rng.uniform(7,13),rng.uniform(0,6.3),mix(hx('#2c6b34'),hx('#c6ee8a'),rng.random()))
part(arm,120,330,'arm.png')
def bolt(L):
    lm(L,[(20,60),(150,56),(300,62),(420,60)],9,12,s=31,o=4); lm(L,[(40,52),(110,70),(180,50),(250,70),(320,50),(390,66)],5,4,vn,32,0,3)
    P=np.array([[400,34],[470,44],[590,60],[470,78],[400,88],[425,60]]); m=P.mean(0); L.poly(m+(P-m)*1.12,bk[3]); L.poly(P,hx('#8fdc6a')); L.poly([[425,58],[470,48],[588,60],[440,62]],hx('#f2ffd0'))
    for x,y,a,s in [(150,50,-2.5,30),(150,70,2.5,30),(230,50,-2.5,28),(230,70,2.5,28),(310,50,-2.5,28),(310,70,2.5,28),(70,52,-2.4,34),(70,68,2.4,34)]: thorn(L,x,y,a,s,hx('#9b7a4c'))
part(bolt,610,120,'bolt.png')
# preview
def over(b,n,dx=0,dy=0):
    i=cv2.imread(n,-1).astype(np.float32); a=i[...,3:]/255; h,w=i.shape[:2]; r=b[dy:dy+h,dx:dx+w]; r[:]=r*(1-a)+i[...,:3]*a
b=cv2.imread('L0.png').astype(np.float32); [over(b,n) for n in('L1.png','L2.png')]; over(b,'bal.png',500,300); over(b,'L3.png'); cv2.imwrite('bgprev.jpg',b[OY:OY+1080,OX:OX+1920])
