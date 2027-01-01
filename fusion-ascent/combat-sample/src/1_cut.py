import cv2,numpy as np
import os; M=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','media','')
# ---- moth: average both copies, flood background up to black outline
I=cv2.imread(M+'02_tactical_combat.jpg').astype(np.float32)
x0,y0,x1,y1=950,265,1260,585
a=I[y0:y1,x0:x1]; best=None
for dx in range(345,356):
  for dy in(-2,-1,0,1,2):
    b=I[y0+dy:y1+dy,x0+dx:x1+dx]; e=np.abs(a-b)[150:230,40:200].mean()
    if best is None or e<best[0]: best=(e,dx,dy)
print(best); e,dx,dy=best; b=I[y0+dy:y1+dy,x0+dx:x1+dx]
m=(a+b)/2 if e<9 else a
Z=3
big=cv2.resize(m,None,fx=Z,fy=Z,interpolation=cv2.INTER_LANCZOS4).clip(0,255)
L=big.max(2); bg=(L>52).astype(np.uint8)
n,lab=cv2.connectedComponents(bg,connectivity=4)
out=np.zeros(bg.shape,np.uint8); H,W=out.shape
sizes=np.bincount(lab.ravel())
for l in set(np.r_[lab[0],lab[-1],lab[:,0],lab[:,-1]]): 
  if l: out[lab==l]=1
for (cx,cy) in [(1020,515),(1019,520),(1017,508),(1022,512)]:
  l=lab[(cy-y0)*Z,(cx-x0)*Z]; print('comp',l,sizes[l] if l else 0)
  if l and sizes[l]<20000: out[lab==l]=1
mask=1-out
mask=cv2.morphologyEx(mask.astype(np.uint8),cv2.MORPH_OPEN,np.ones((7,7)))
n,lab,st,_=cv2.connectedComponentsWithStats(mask); k=1+np.argmax(st[1:,4]); mask=(lab==k).astype(np.float32)
al=cv2.GaussianBlur(mask,(0,0),1.6); al=np.clip((al-.45)*3,0,1)
cv2.imwrite('moth.png',np.dstack([big,al*255]).astype(np.uint8))
# ---- fern
F=cv2.imread(M+'06_choose_hero.jpg'); X,Y=180,235; f=F[Y:840,X:460]
P=lambda s:np.array([[float(v) for v in p.split(',')] for p in s.split()])
outer=P("""188,300 208,258 232,248 262,248 268,275 268,300 258,324 244,322 250,330 244,345 246,385 240,398 262,352 275,347 281,330 276,300 290,290 300,277 322,272 352,275 374,295 378,320 372,345 384,358 392,378 400,400 411,438 412,475 424,520 430,545 435,566 424,585 418,586 424,620 438,665 447,690 440,702 420,708 412,722 388,726 388,765 404,782 424,796 426,812 400,818 348,815 344,790 350,765 340,728 290,732 286,770 282,800 284,820 262,830 236,824 228,824 212,822 212,780 210,735 212,702 205,695 194,680 203,655 206,640 214,615 214,606 202,600 203,566 216,570 214,530 206,522 214,495 206,472 192,448 205,442 208,425 202,395 212,375 210,362 200,345 216,336 205,318 188,306""")
hole=P("238,470 240,500 250,530 262,546 259,562 240,600 237,590 241,560 240,545 250,548 240,530 238,500")
inner=P("""240,400 246,395 268,358 285,350 288,335 298,320 300,300 312,284 340,282 362,296 366,318 358,338 368,352 380,372 392,405 404,438 404,480 416,520 424,560 412,570 400,520 385,485 400,580 412,640 428,682 410,695 406,712 372,716 375,765 395,790 418,800 400,808 355,808 356,770 348,722 288,722 278,770 274,815 248,818 244,790 254,755 250,715 246,705 262,700 242,690 220,690 240,640 264,590 280,530 262,520 248,490 244,462 234,450 214,420 210,395""")
staff=P("222,300 226,320 232,345 226,370 222,410 222,440 226,480 228,520 228,560 228,600 228,640 226,690 224,730 222,780 224,812")
S=3; fb=cv2.resize(f,None,fx=S,fy=S,interpolation=cv2.INTER_CUBIC)
T=lambda p:((p-[X,Y])*S).astype(np.int32)
g=np.full(fb.shape[:2],cv2.GC_BGD,np.uint8)
cv2.fillPoly(g,[T(outer)],cv2.GC_PR_BGD)
band=np.zeros_like(g); cv2.fillPoly(band,[T(inner)],1); cv2.polylines(band,[T(staff)],False,1,16*S//2)
g[cv2.dilate(band,np.ones((9,9)))>0]=cv2.GC_PR_FGD; g[cv2.erode(band,np.ones((7,7)))>0]=cv2.GC_FGD
for st,w in [("222,300 223,284 230,272 238,262 250,257 257,261",5),("229,318 236,306 244,301 255,296 259,292",5),("250,301 254,307 252,314",3)]: cv2.polylines(g,[T(P(st))],False,cv2.GC_FGD,w*S)
for lx,ly,rx,ry,an in [(224,270,3,6,-25),(240,277,6,3,5),(260,287,3,7,25),(206,291,3,6,-10),(200,302,6,3,5),(212,351,7,3,5),(206,452,6,3,20),(210,466,4,6,20),(214,522,4,5,20),(211,574,4,6,-20),(212,594,5,4,0),(242,484,4,5,0),(241,551,5,3,0),(243,650,5,4,0)]:
  cv2.ellipse(g,tuple(int(v) for v in T(np.array([lx,ly]))),(rx*S,ry*S),an,0,360,cv2.GC_FGD,-1)
for bgp in ["361,344 367,341 386,372 377,366 367,353","240,290 246,325 242,355 246,378 262,350 274,346 270,300","232,290 240,284 246,292 238,298 231,308 228,305","240,358 267,351 261,375 256,392 244,412 236,404 240,385","237,790 240,798 238,815 231,815 231,795","288,725 340,725 340,815 288,815 280,770"]: cv2.fillPoly(g,[T(P(bgp))],cv2.GC_BGD)
h=np.zeros_like(g); cv2.fillPoly(h,[T(hole)],1); g[h>0]=cv2.GC_PR_BGD
g[cv2.erode(h,np.ones((11,11)))>0]=cv2.GC_BGD
bm,fm=np.zeros((1,65)),np.zeros((1,65)); cv2.grabCut(fb,g,None,bm,fm,6,cv2.GC_INIT_WITH_MASK)
mk=((g==1)|(g==3)).astype(np.uint8)
mk=cv2.morphologyEx(mk,cv2.MORPH_OPEN,np.ones((3,3))); n,lab,st,_=cv2.connectedComponentsWithStats(mk); mk=np.isin(lab,[i for i in range(1,n) if st[i,4]>260]).astype(np.float32)
al=np.clip((cv2.GaussianBlur(mk,(0,0),1.8)-.4)*3,0,1)
cv2.imwrite('fern.png',np.dstack([fb,al*255]).astype(np.uint8))
def prev(n,col):
  i=cv2.imread(n,-1).astype(np.float32); a=i[...,3:]/255; return i[...,:3]*a+np.array(col)*(1-a)
p1=prev('fern.png',(150,60,200)); p2=prev('moth.png',(150,60,200)); p1=cv2.resize(p1,None,fx=.66,fy=.66); H=max(p1.shape[0],p2.shape[0]); c=np.zeros((H,p1.shape[1]+p2.shape[1],3)); c[:p1.shape[0],:p1.shape[1]]=p1; c[:p2.shape[0],p1.shape[1]:]=p2; cv2.imwrite('prev.png',c)
