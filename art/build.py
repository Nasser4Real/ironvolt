from PIL import Image, ImageDraw
import numpy as np, json
from scipy import ndimage as N
from pathlib import Path
# Cuts the drawings of art/source into the pictures of img/boss. Run: python3 art/build.py
# It prints the place of each cut-out: copy it into ROOM in js/bossfight.js.
H=Path(__file__).resolve().parent; D=str(H/'source')+'/'; O=str(H.parent/'img'/'boss')+'/'
# Sprites: back to their true size, one colour per 4x4 block (median of the solid pixels).
for i,n in (('squatzilla','squatzilla'),('squatzilla-roar','squatzilla-roar')):
    a=np.asarray(Image.open(D+f'{i}.webp').convert('RGBA'))
    b=a.reshape(256,4,256,4,4).transpose(0,2,1,3,4)[:,:,1:3,1:3].reshape(256,256,4,4)
    o=np.median(b,axis=2).astype(np.uint8); o[...,3]=np.where(o[...,3]>127,255,0); o[o[...,3]==0]=0
    lab,k=N.label(o[...,3]>0,np.ones((3,3)))
    if n=='squatzilla':                          # the calm pose has no loose pixels
        s=N.sum(o[...,3]>0,lab,range(1,k+1)); o[lab!=1+int(np.argmax(s))]=0
    else:                                        # crumbs at the edge of the picture
        o[:25]=0; o[232:]=0
    Image.fromarray(o).save(O+n+'.webp',lossless=True,exact=False)
    ys,xs=np.where(o[...,3]>0); print(n,'box',xs.min(),ys.min(),xs.max(),ys.max())
# Quagmire has one drawing. His war cry is made from it: the arm, the mouth and the eyes swell, and the skin turns red.
def swell():
    a=np.asarray(Image.open(D+'quagmire.webp').convert('RGBA')); Y,X=np.mgrid[0:2000,0:2000].astype(float)
    for x,y,r,k in ((930,470,120,.3),(1040,470,120,.3),(1010,655,190,.34),(460,890,330,.3),(690,860,330,.36)): # centre, radius, strength
        d=np.clip(np.hypot(X-x,Y-y)/r,0,1); f=1-k*(1-d*d)**2; X,Y=x+(X-x)*f,y+(Y-y)*f
    b=a[np.clip(np.rint(Y),0,1999).astype(int),np.clip(np.rint(X),0,1999).astype(int)].copy(); c=b.astype(float); y,x=np.mgrid[0:2000,0:2000]
    skin=(c[...,0]>c[...,2]+45)&(c[...,0]>110)&(c[...,0]>=c[...,1]); heat=np.maximum(np.clip(1.35-np.hypot((x-980)/260,(y-560)/330),0,1),np.clip((880-x)/160,0,1)*((y>640)&(y<1120)))*skin
    for i,m in enumerate((1.05,.7,.62)): c[...,i]*=1+(m-1)*heat
    b[...,:3]=np.clip(c[...,:3],0,255); Image.fromarray(b).save(D+'quagmire-roar.webp',lossless=True)
swell()
# Chun-Legs: in the drawing of the kick she had lost her knee pads, and her cuffs, belt and bag had other colours. Here she gets the equipment of the calm pose back.
# The drawing is made of 250 x 250 squares of 8 pixels. Only the squares that change are painted.
def gear():
    a=np.asarray(Image.open(D+'chunlegs-kick.webp').convert('RGBA')).copy(); c=np.median(a.reshape(250,8,250,8,4).transpose(0,2,1,3,4)[:,:,2:6,2:6].reshape(250,250,16,4),axis=2); done=np.zeros((250,250),bool)
    r,g,b=c[...,0],c[...,1],c[...,2]; l=r*.3+g*.59+b*.11; sat=c[...,:3].max(2)-c[...,:3].min(2); solid=c[...,3]>200; N4=np.array([[0,1,0],[1,1,1],[0,1,0]],bool)
    def area(*p): m=Image.new('L',(2000,2000)); ImageDraw.Draw(m).polygon(p,fill=255); return np.asarray(m)[4::8,4::8]>0
    def paint(m,red,green,blue):
        for i,v in enumerate((red,green,blue)): c[...,i]=np.where(m,np.clip(v,0,255),c[...,i])
        c[...,3]=np.where(m,255,c[...,3]); done[m]=True
    brown=solid&(r>b+30)&(r>g+14)&(l<165); dark=solid&(l<62)
    def pad(zone,leg,tone,edge,seam,outline=True):           # grey fabric with the light of the leg under it, a dark edge and a lighter seam, like in the calm pose
        m=zone&leg; out=leg&~zone; rim=m&N.binary_dilation(out,N4); line=m&~rim&N.binary_dilation(rim,N4); t=tone(l); paint(m,t,t,t+3); paint(zone&dark&~leg&outline,17,17,21); paint(rim,edge,edge,edge+3); paint(line,seam,seam,seam+3)
    strong=lambda l:26+np.clip(l-60,0,90)*.5; faded=lambda l:np.clip(l*.78,84,128)
    pad(area((728,785),(760,832),(800,838),(965,842),(866,1050),(685,952)),brown,strong,22,98)
    pad(area((1562,1335),(1625,1335),(1625,1585),(1432,1585),(1438,1500),(1462,1424)),brown,strong,22,98)
    ghost=solid&(r>b+25)&(l>95)&(l<190)&(sat<95)
    pad(area((655,970),(800,970),(800,1100),(640,1100)),ghost,faded,92,158,False); pad(area((684,1130),(757,1130),(757,1290),(712,1290)),ghost,faded,92,158,False)
    for zone in (area((842,700),(948,700),(948,828),(842,828)),area((1742,598),(1868,598),(1868,708),(1742,708))):     # cuffs
        m=zone&solid&(sat<48)&(l>70); t=18+np.clip(l-95,0,150)*.62; paint(m,t,t,t+3)
    belt=area((1228,880),(1262,836),(1482,965),(1464,1015),(1440,1050),(1400,1050),(1238,900)); gold=belt&(r>150)&(sat>85); paint(belt&brown&~gold,r*.5,g*.62,b*.78); paint(gold,158,158,164)
    beige=solid&(sat<62)&(l>78)&(r>=b)
    old=area((1070,786),(1242,786),(1242,880),(1070,880))&~belt; c[old]=0; done[old]=True                       # the second bag
    paint(area((1070,880),(1232,880),(1232,900),(1070,900))&beige,28,16,22)
    m=area((1420,1005),(1508,1005),(1508,1172),(1420,1172))&beige|area((1426,1030),(1508,1030),(1508,1162),(1472,1172),(1440,1142),(1426,1080))&solid&(r>=b)&(sat<95)&(l>36); t=20+np.clip(l-80,0,150)*.5; paint(m,t,t,t+4)                              # the bag, with its ring and the chalk in it
    for y,row in enumerate(('.ddddddd.','dsSSSSSsd','sdwWWwdds','dsSsssSsd','.ddddddd.')):
        for x,k in enumerate(row):
            if k!='.': c[129+y,180+x]=[*{'d':(27,27,32),'s':(104,104,112),'S':(150,150,158),'w':(190,192,200),'W':(240,241,246)}[k],255]; done[129+y,180+x]=True
    tips=area((1196,340),(1240,340),(1240,374),(1196,374))|area((1130,430),(1170,430),(1170,470),(1130,470))|area((1826,366),(1866,366),(1866,400),(1826,400))|area((1816,480),(1856,480),(1856,510),(1816,510)); paint(tips&solid&(r>b+40),222,226,236)
    o=a.copy(); k=N.binary_dilation(np.repeat(np.repeat(done,8,0),8,1),np.ones((5,5)));        # two pixels more: the old colours had bled over the edge
    o[k]=np.repeat(np.repeat(np.clip(c,0,255).astype(np.uint8),8,0),8,1)[k]; Image.fromarray(o).save(D+'chunlegs-roar.webp',lossless=True)
gear()
# Mewtwo-Plate has one drawing. The barbell is cut out, so that it can fly on its own. In the war cry his eyes burn and violet light runs along his body.
def mind():
    a=np.asarray(Image.open(D+'mewtwo-full.webp').convert('RGBA')).copy(); Y,X=np.mgrid[0:2000,0:2000]*.966
    cut=np.interp(X[0],[0,1124,1125,1145,1167,1185,1440,1555,1590,1605,1630,1650,1700,1932],[0,0,335,362,402,425,440,448,462,478,495,520,550,560]); up=Y<cut[None,:]
    bar=a.copy(); bar[~up]=0; a[up]=0; a[(X>1100)&(Y<570)&(a[...,3]<200)]=0
    lab,k=N.label(a[...,3]>5,np.ones((3,3))); z=np.bincount(lab.ravel()); dark=N.mean(a[...,:3].sum(2),lab,np.arange(k+1)); big=z[1:].argmax()+1
    for i in range(1,k+1):
        if i!=big and (dark[i]<200 or z[i]<150): a[lab==i]=0     # loose black marks and crumbs
    a[(lab!=big)&(X>1100)&(Y<330)]=0
    Image.fromarray(a).save(D+'mewtwo.webp',lossless=True)
    Image.fromarray(bar).resize((1000,1000),Image.BOX).crop((570,46,977,290)).save(O+'mewtwo-bar.webp',quality=90,alpha_quality=95,method=6)
    body=lab==big; c=a.astype(float); rim=np.clip(1-N.distance_transform_edt(body)/70,0,1)**1.5*body; light=c[...,:3].sum(2)>330 # the dark outline stays dark
    for i,v in enumerate((214,120,255)): c[...,i]+=(v-c[...,i])*rim*.75*light
    for x0,x1,y0,y1 in ((690,742,462,520),(835,940,415,505)):
        m=(X>x0)&(X<x1)&(Y>y0)&(Y<y1)&body&(a[...,0].astype(int)>a[...,1].astype(int)+28)&(a[...,2]>110); c[m,:3]=(240,255,255)
    c[...,3]=a[...,3]; Image.fromarray(np.clip(c,0,255).astype(np.uint8)).save(D+'mewtwo-roar.webp',lossless=True)
mind()
# Drawings with pixels of several sizes: kept large (1000 x 1000). The shade file is the body without its glow.
# The number: how far the war cry moves up (down when it is negative), so that both poses stand on the same ground. Last: the calm pose has glowing parts.
for n,up,glow in (('rustking',0,True),('benchkong',12,False),('sergeant',0,False),('reaper',0,False),('nukem',0,False),('barserker',0,False),('regieleki',0,False),('quagmire',0,False),('bravo',0,False),('strongbob',-70,False),('chunlegs',-31,False),('stretch',62,False),('mewtwo',0,False)):
    for f in (n,n+'-roar'):
        im=Image.open(D+f+'.webp').convert('RGBA').resize((1000,1000),Image.BOX); a=np.asarray(im).copy(); a[a[...,3]<6]=0
        if f!=n and up: a=np.roll(a,-up,0)
        Image.fromarray(a).save(O+f+'.webp',quality=90,alpha_quality=95,method=6)
        ys,xs=np.where(a[...,3]>200); print(f,'box',xs.min(),ys.min(),xs.max(),ys.max())
        if f!=n: continue
        c=a.astype(int); m=(c[...,3]>235)&~(glow&(c[...,0]>225)&(c[...,1]>150)&(c[...,2]<190)&(np.arange(1000)[:,None]>450))
        lab,k=N.label(m,np.ones((3,3))); z=np.bincount(lab.ravel()); m&=z[lab]>1500; m=N.binary_closing(m,np.ones((3,3)))
        o=np.zeros((1000,1000,4),np.uint8); o[m]=(255,255,255,255); Image.fromarray(o).save(O+n+'-shade.webp',lossless=True)
L=lambda i:np.asarray(Image.open(D+f'{i}.webp').convert('RGBA'))[500:1500].copy()
F=L('scene-5'); F[:490]=0; F[988:]=0
G=F.copy()                                       # the floor goes on past its slanted edges
for y in range(502,988):
    xs=np.where(F[y,:,3]>240)[0]
    if len(xs)<50: continue
    l,r=xs[0]+6,xs[-1]-6
    cl=F[y,l:l+60,:3].mean(0)*.8; cr=F[y,r-60:r,:3].mean(0)*.8
    G[y,:l]=[*cl,255]; G[y,r:]=[*cr,255]
G[:502]=0
Image.fromarray(G).save(O+'floor.webp',quality=82,alpha_quality=90,method=6)
f=F.astype(np.int16); meta={}
def layer(i):
    a=L(i); a[988:]=0; p=a.astype(np.int16); d=np.full(a.shape[:2],999)
    for dy in range(-4,5,2):
        for dx in range(-4,5,2):
            g=np.roll(f,(dy,dx),(0,1)); d=np.minimum(d,np.abs(p[...,:3]-g[...,:3]).sum(2)+np.where(g[...,3]<200,999,0))
    fl=f[...,3]>200; m=(a[...,3]>25)&(~fl|(d>34))
    solid=m&fl; keep=N.binary_opening(solid,np.ones((3,3)))
    m=(m&~fl)|keep
    z=m[494:514]; m[494:514]=N.binary_opening(z,np.ones((4,3))); m[978:]=False
    m=N.binary_closing(m,np.ones((7,7)))&(a[...,3]>25)|m
    holes,k=N.label(~m); s=np.bincount(holes.ravel()); m|=(s[holes]<500)&(holes>0)&(a[...,3]>25)
    parts,k=N.label(m,np.ones((3,3))); s=np.bincount(parts.ravel()); m&=(s[parts]>60)
    a[~m]=0; return a
for i,n in (('scene-1','room0'),('scene-2','room1'),('scene-3','room2'),('scene-4','room3')):
    a=layer(i)
    for side,x0,x1 in (('l',0,1000),('r',1000,2000)):
        c=a[:,x0:x1]; ys,xs=np.where(c[...,3]>0); bx=[int(xs.min()),int(ys.min()),int(xs.max())+1,int(ys.max())+1]
        Image.fromarray(c[bx[1]:bx[3],bx[0]:bx[2]]).save(O+f'{n}{side}.webp',quality=80,alpha_quality=85,method=6)
        meta[n+side]=[bx[0]+x0,bx[1]]
print(json.dumps(meta))
