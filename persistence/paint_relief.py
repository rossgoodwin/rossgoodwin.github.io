# Behind you: the true forms of the painting, painted as lit relief in numpy. Design coordinates are world (painting) pixels.
import numpy as np, math, json, os
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as ndi
K=2;rng=np.random.default_rng(1931)
def col(h):h=h.lstrip('#');return np.array([int(h[i:i+2],16) for i in(0,2,4)],float)/255
def cr(pts,closed=True,n=8):
    P=np.array(pts,float);N=len(P);o=[]
    for i in range(N if closed else N-1):
        g=(lambda j:P[j%N]) if closed else (lambda j:P[max(0,min(N-1,j))])
        a,b,c,d=g(i-1),g(i),g(i+1),g(i+2)
        for t in np.linspace(0,1,n,endpoint=False):o.append(tuple(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3)))
    if not closed:o.append(tuple(P[-1]))
    return o
def stroke(pts,w0,w1=None):
    w1=w0 if w1 is None else w1;P=np.array(pts,float);n=len(P);A=[];B=[]
    for i in range(n):
        t=P[min(n-1,i+1)]-P[max(0,i-1)];t=t/(np.linalg.norm(t)+1e-9);nm=np.array([-t[1],t[0]]);w=(w0+(w1-w0)*i/max(1,n-1))/2
        A.append(tuple(P[i]+nm*w));B.append(tuple(P[i]-nm*w))
    return A+B[::-1]
class Canvas:
    def __init__(s,w,h,ox=0,oy=0):
        global CV;CV=s;s.w,s.h,s.ox,s.oy=w,h,ox,oy;s.W,s.H=w*K,h*K;s.pm=np.zeros((s.H,s.W,3));s.a=np.zeros((s.H,s.W))
        yy,xx=np.mgrid[0:s.H,0:s.W];s.xx=xx/K-ox;s.yy=yy/K-oy
    def put(s,m,c,o=1):
        m=np.clip(m*o,0,1);c=np.clip(c,0,1)
        s.pm=s.pm*(1-m[...,None])+c*m[...,None];s.a=s.a*(1-m)+m
    def save(s,n):
        a=np.clip(s.a,0,1);rgb=np.clip(s.pm/np.maximum(a,1e-4)[...,None],0,1)
        im=Image.fromarray((np.dstack([rgb,a])*255).astype('uint8'),'RGBA');im.save(f'L_{n}.png');im.save(f'L_{n}.webp',quality=88,method=6,alpha_quality=92)
        BOX[n]=[-s.ox,-s.oy,s.w,s.h]
BOX={}
def M(pts,blur=0):
    s=CV;im=Image.new('L',(s.W*2,s.H*2),0);ImageDraw.Draw(im).polygon([((x+s.ox)*K*2,(y+s.oy)*K*2) for x,y in pts],fill=255)
    a=np.asarray(im.resize((s.W,s.H),Image.LANCZOS),float)/255
    return ndi.gaussian_filter(a,blur*K) if blur else a
def E(cx,cy,rx,ry,rot=0,blur=0):
    c,s=math.cos(rot),math.sin(rot);return M([(cx+rx*math.cos(t)*c-ry*math.sin(t)*s,cy+rx*math.cos(t)*s+ry*math.sin(t)*c) for t in np.linspace(0,2*math.pi,64,endpoint=False)],blur)
def fbm(s_,seed=0,oct=4,an=(1,1)):
    r=np.random.default_rng(seed);H,W=CV.H,CV.W;o=np.zeros((H,W));a=1;t=0;s_=s_*K
    for i in range(oct):
        g=r.random((max(2,int(H/(s_*an[1]))+2),max(2,int(W/(s_*an[0]))+2)))
        o+=a*np.asarray(Image.fromarray((g*255).astype('uint8')).resize((W,H),Image.BICUBIC),float)/255;t+=a;a*=.5;s_=max(1,s_/2)
    return o/t
def brush(seed,an=(5,1),amt=.36):return (1-amt/2+amt*fbm(3,seed,3,an))[...,None]
def pillow(m,R):d=np.clip(ndi.distance_transform_edt(m>.5)/(R*K),0,1);return R*K*np.sqrt(1-(1-d)**2)
def lit(H,L,amb=.35):
    gy,gx=np.gradient(H);n=np.dstack([-gx,-gy,np.ones_like(H)]);n/=np.linalg.norm(n,axis=2,keepdims=True);L=np.array(L,float);L/=np.linalg.norm(L)
    return amb+(1-amb)*np.clip((n*L).sum(2),0,1),n
def ramp(s,cs):
    C=np.array([col(c) for c in cs]);s=np.clip(s,0,1)*(len(C)-1);i=np.clip(s.astype(int),0,len(C)-2);f=(s-i)[...,None];return C[i]*(1-f)+C[i+1]*f
def edt(m):return ndi.distance_transform_edt(m>.5)/K

def rock():
    # the sleeper's own outline (from paint.py), at half its painted size: the rock on the Cap de Creus that the face was taken from
    cv=Canvas(1200,285,-3720,80);xx,yy=cv.xx,cv.yy;f=lambda p:(3740+.5*p[0],-114+.5*p[1])
    top=[(40,640),(54,605),(65,530),(92,465),(132,430),(200,400),(270,362),(340,300),(450,270),(560,240),(620,208),(680,172),(740,137),(790,122),(850,137),(950,180),(1060,213),(1212,228),(1400,215),(1660,196),(1850,230),(2050,330),(2200,470),(2300,600),(2340,640)]
    pts=cr([f(p) for p in top],False,8)+[(4920,215),(3750,215)]
    m=M(pts);H=ndi.gaussian_filter(pillow(m,70),3*K)+fbm(60,3)*12*K*m
    s,n=lit(H,(-.45,-.55,.7),.42);c=ramp(s*.92,['#1d1514','#33262a','#584540','#735b4c'])
    strata=np.sin((yy+H/K*1.1+fbm(90,5,3,(4,1))*46)*.55);c=c*(1+.1*strata)[...,None]*brush(7,(6,1),.3)
    d=edt(m);up=np.clip(-n[...,1]*3+.25,0,1)
    c=c+col('#f2a648')*(np.exp(-d/2.6)*up)[...,None]*.95+col('#fff0b0')*(np.exp(-d/.9)*up)[...,None]*.5
    c=c+col('#c8742a')*np.exp(-(np.hypot(xx-4020,yy+8)/95)**2)[...,None]*.4
    c=c*(1-.4*np.clip((yy-70)/130,0,1))[...,None];cv.put(m,c)
    lid=cr([f(p) for p in [(272,385),(287,440),(276,530),(300,590),(340,640)]],False,8)
    cv.put(M(stroke(lid,5,3),1.2),col('#100b0b'),.8);cv.put(M(stroke([(x-5,y) for x,y in lid],3),1.6),col('#8a6c58'),.35)
    # the watch that lay across its back: the sun, gone soft, hanging over the ridge
    arc=[(4020+36*math.cos(t),-8+36*math.sin(t)) for t in np.linspace(math.radians(160),math.radians(380),9)]
    sun=cr(arc+[(4052,24),(4046,52),(4044,80),(4040,100),(4030,117),(4017,112),(4013,90),(4008,62),(3998,34),(3988,16)],True,6)
    sm=M(sun);cv.put(np.clip(ndi.gaussian_filter(sm,22*K)*1.5,0,1),col('#ffc060'),.55)
    ss,_=lit(pillow(sm,16),(-.2,-.6,.75),.5);g=np.clip((yy+40)/160,0,1)
    cv.put(M(sun,.6),ramp(g,['#fffbe0','#ffe58a','#ffb94a','#f08a2c','#d96a22'])*(.8+.3*ss)[...,None])
    cv.put(E(4010,-20,12,7,-.5,2),col('#ffffff'),.8)
    for a,b in (((4033,152),(4028,124)),((4028,124),(4020,116)),((4028,124),(4036,116))):cv.put(M(stroke([a,b],2.4),.4),col('#24160f'));cv.put(M(stroke([(a[0]+.9,a[1]),(b[0]+.9,b[1])],.8),.3),col('#e89a4a'),.8)
    cv.a*=1-np.clip((yy-198)/14,0,1);cv.pm*=(1-np.clip((yy-198)/14,0,1))[...,None];cv.save('rock')

def bread():
    # the golden cliffs run on out of the picture, and turn out to be a loaf
    cv=Canvas(800,150,-1880,-90);xx,yy=cv.xx,cv.yy;X=lambda p:(p[0]+1880,p[1]+90);XS=lambda ps:[X(p) for p in ps]
    cv.put(E(*X((250,128)),290,7,0,3),col('#0d0807'),.7)
    m=M(cr(XS([(0,113),(30,86),(90,58),(180,42),(300,35),(420,35),(500,41),(530,54),(541,84),(535,118),(500,126),(300,125),(100,119),(0,115)]),True,8))
    n1=fbm(8,11);s,n=lit(pillow(m,46)+n1*5*K,(.7,-.45,.55),.3)
    c=ramp(s,['#3d2009','#7a4412','#b87420','#dc9c3e','#f3cd84'])*brush(12,(1,3),.3)
    fl=(.3*np.clip(-n[...,1],0,1)*n1)[...,None];c=c*(1-fl)+col('#f2e2c0')*fl;cv.put(m,c)
    for x in (34,70,112,160,208,258,300):
        t=np.argmax(m[:,int(x*K)]>.5)/K+90;L=rng.uniform(28,62);cv.put(M([(1880+x-3,t+3),(1880+x+3,t+3),(1880+x-6,t+L)],.5),col('#1c140d'),.85);cv.put(M([(1880+x+3,t+5),(1880+x+6,t+5),(1880+x,t+L*.8)],.8),col('#f3d9a0'),.45)
    for i in range(6):
        cx,cy=X((150+62*i,50-9*math.sin(i/5*math.pi)));cv.put(E(cx,cy+2,22,7,-1,.6),col('#5a2f0c'),.9);cv.put(E(cx+1,cy,19,4.6,-1,.8),col('#efcf8e'),.95)
    def face(cx,cy,rot,thick=True):
        cx,cy=X((cx,cy));cv.put(E(cx-62,222,76,5,0,3),col('#0d0807'),.5)
        if thick:cv.put(E(cx-9,cy+1,15,41,rot,.4),col('#6a3a0f'));cv.put(E(cx-4,cy+1,15,41,rot,.4),col('#8f5418'))
        cv.put(E(cx,cy,15,41,rot,.4),col('#a5661f'));e=E(cx,cy,12,37.5,rot,.4);cv.put(e,ramp(.5+.5*fbm(4,int(cx)),['#c9a968','#ecd9a6','#fbf0cc']))
        for _ in range(24):cv.put(E(cx+rng.uniform(-9,9),cy+rng.uniform(-32,32),rng.uniform(.8,2.4),rng.uniform(1,3.4),rng.uniform(0,3),.3)*e,col('#a98550'),.8)
    face(538,84,-.04,False);face(576,86,.16);face(616,89,.3);face(660,93,.52)
    cx,cy=X((740,130));cv.put(E(cx-40,cy+4,70,6,0,3),col('#0d0807'),.5);cv.put(E(cx,cy+2,54,12,0,.4),col('#6a3a0f'));cv.put(E(cx,cy-1,52,10.5,0,.4),col('#a5661f'));e=E(cx,cy-1.5,47,8.4,0,.4);cv.put(e,ramp(.5+.5*fbm(4,77),['#c9a968','#ecd9a6','#fbf0cc']))
    for _ in range(30):cv.put(E(cx+rng.uniform(-40,40),cy-1.5+rng.uniform(-6,6),rng.uniform(1,3.4),rng.uniform(.6,1.6),0,.3)*e,col('#a98550'),.8)
    for _ in range(14):cv.put(E(1880+rng.uniform(560,790),90+rng.uniform(128,142),rng.uniform(.8,2),rng.uniform(.5,1.1)),col('#d9b36a'),.9)
    cv.save('bread')

EGG=[(150,176),(176,160),(214,156),(256,160),(286,172),(292,188),(288,204),(280,236),(284,262),(270,300),(262,330),(250,346),(236,338),(230,310),(216,322),(204,352),(190,360),(180,344),(182,310),(170,280),(160,250),(156,226),(150,206),(140,192)]
BX=lambda p:(p[0]+4760,p[1]+330);BXS=lambda ps:[BX(p) for p in ps]
def block():
    # the table again, from its other side. On it, the closed watch, opened: a Camembert
    cv=Canvas(740,560,-4640,-330);xx,yy=cv.xx-4760,cv.yy-330
    cv.put(M(BXS([(150,215),(60,118),(-220,300),(-140,560),(150,560)]),16),col('#050303'),.75)
    g=np.clip((yy-180)/380,0,1)[...,None];tg=np.clip((xx-60)/500,0,1)[...,None]
    cv.put(M(BXS([(60,110),(150,210),(150,560),(60,560)])),(col('#2a1c10')*(1-g)+col('#0c0807')*g)*brush(21,(1,6)))
    cv.put(M(BXS([(150,210),(560,180),(560,560),(150,560)])),(col('#5a4018')*(1-g)+col('#120c09')*g)*brush(22,(1,6)))
    cv.put(M(BXS([(60,110),(430,96),(560,180),(150,210)])),(col('#8a6526')*(1-tg)+col('#c79a4a')*tg)*brush(23,(6,1)))
    cv.put(M(stroke(BXS([(150,210),(560,180)]),2.4),.5),col('#e2bd72'),.7);cv.put(M(stroke(BXS([(150,210),(150,560)]),3),1),col('#0a0605'),.6);cv.put(M(stroke(BXS([(560,180),(560,560)]),2),.8),col('#a8803c'),.45)
    cx,cy,rx,ry,th=330,142,86,30,20;W=lambda x,y:BX((x,y))
    cv.put(E(*W(cx-8,cy+th+5),rx+6,ry+3,0,5),col('#1a0f07'),.6)
    side=np.maximum(E(*W(cx,cy+th),rx,ry),M(BXS([(cx-rx,cy),(cx+rx,cy),(cx+rx,cy+th),(cx-rx,cy+th)])))
    cv.put(side,ramp(np.clip((xx-(cx-rx))/(2*rx),0,1),['#6f5c3a','#a8946a','#dccfa8','#efe6cc'])*brush(31,(1,4),.25))
    topm=E(*W(cx,cy),rx,ry);s,n=lit(pillow(topm,10)+fbm(5,32,3)*2*K,(.6,-.5,.62),.55)
    mo=(.38*np.clip(fbm(7,33)*2-1,0,1))[...,None];cv.put(topm,ramp(s,['#b8a57c','#e6dcc0','#fbf6e6'])*(1-mo)+col('#d7a35e')*mo)
    F=ImageFont.truetype(os.path.expanduser('~/.fonts/pf.ttf'),26*K)
    for t,a in (('12',-90),('11',-120),('10',-150),('9',180),('8',150),('7',118),('6',90),('1',-60),('2',-30)):
        x,y=W(cx+rx*.72*math.cos(math.radians(a)),cy+ry*.72*math.sin(math.radians(a)))
        tmp=Image.new('L',(80*K,50*K),0);ImageDraw.Draw(tmp).text((40*K,25*K),t,font=F,fill=255,anchor='mm');tmp=tmp.resize((80*K,int(50*K*.42)));im=Image.new('L',(cv.W,cv.H),0);im.paste(tmp,(int((x+cv.ox-40)*K),int((y+cv.oy)*K-tmp.size[1]/2)))
        cv.put(np.asarray(im,float)/255*topm,col('#7d6a48'),.6)
    A=[(cx+rx*1.02*math.cos(a),cy+ry*1.02*math.sin(a)) for a in np.linspace(math.radians(-12),math.radians(64),12)]
    gap=M(BXS([(cx,cy)]+A+[(x,y+th+2) for x,y in A[::-1]]+[(cx,cy+th*.6)]),.5);cv.put(gap,col('#c9a452'))
    cv.put(M(BXS([(cx,cy),A[0],(A[0][0],A[0][1]+th),(cx,cy+th*.6)]),.5),col('#a8823c'),.7)
    pm=np.maximum(gap*.999,M(cr(BXS([(cx+6,cy+4),(A[2][0]-4,A[2][1]+2),(448,150),(470,176),(452,188),(446,236),(440,286),(438,332),(447,356),(437,374),(424,362),(426,330),(424,282),(414,238),(404,196),(372,178),(340,166)]),True,6),.5))
    s,n=lit(pillow(pm,9),(.55,-.55,.62),.4);cv.put(pm,ramp(s,['#a8741c','#dcae4a','#f6de92','#fff6d0'])+np.clip(s-.86,0,1)[...,None]*2.5)
    cv.put(M(BXS([(378,167),(404,168.5),(429,180),(404,175)]),.4),col('#1d1716'),.9);cv.put(M(BXS([(430,214),(433.5,250),(431,288),(427.5,250)]),.4),col('#1d1716'),.9)
    cv.put(M(BXS([(240,150),(249,146),(251,160),(243,164)])),col('#6e5416'));kn=E(*W(232,159),9,13,-.5);s,_=lit(pillow(kn,8),(.5,-.5,.7),.35);cv.put(kn,ramp(s,['#3a2c08','#8a6a1e','#d9c06a','#fff0b0']))
    for k in range(-3,4):cv.put(M(stroke([W(232+k*2.6-5,159-11),W(232+k*2.6+5,159+11)],.9),.3)*kn,col('#2a1f06'),.7)
    fd=np.clip((cv.yy-330-480)/75,0,1);cv.a*=1-fd;cv.pm*=(1-fd)[...,None];cv.save('block')

def egg():
    # the watch that hung off the table's edge: an egg, fried, without the plate
    cv=Canvas(168,216,-4892,-480);m=M(cr(BXS(EGG),True,6),.4);d=edt(m)
    H=ndi.gaussian_filter(pillow(m,10),1.5*K)+fbm(6,41,3)*1.5*K;s,n=lit(H,(.55,-.5,.65),.5)
    cv.put(m*np.clip(.74+d/9,0,1),ramp(s,['#8d949c','#d9dad6','#f7f3e8','#ffffff']));cv.put(m*np.exp(-d/1.3)*fbm(3,42,2),col('#b9853a'),.75)
    for pts,hl in ((None,(208,170,5,2)),([(230,238),(242,248),(245,266),(238,282),(230,288),(222,282),(216,266),(219,248)],(225,251,3,5))):
        ym=E(*BX((214,174)),20,9) if pts is None else M(cr(BXS(pts),True,6))
        cv.put(ndi.gaussian_filter(np.roll(ym,(3*K,2*K),(0,1)),2*K),col('#6e6a60'),.35)
        s,_=lit(pillow(ym,9 if pts is None else 11),(.5,-.55,.68),.35);cv.put(ym,ramp(s,['#b85c06','#f09a12','#ffc833','#ffe98a']));cv.put(E(*BX(hl[:2]),hl[2],hl[3],-.3,.8),col('#ffffff'),.85)
    cv.save('egg')

def crutch():
    # the dead tree that held a watch: a crutch
    cv=Canvas(220,290,-5860,-60);X=lambda ps:[(x+5860,y+60) for x,y in ps]
    cv.put(M(stroke(X([(172,284),(90,294),(10,302)]),5,11),3),col('#070505'),.55)
    def wood(pts,w0,w1):
        m=M(stroke(X(pts),w0,w1));s,_=lit(pillow(m,max(w0,w1)/2),(.7,-.3,.6),.3);cv.put(m,ramp(s,['#2c2b2a','#5f6462','#8d8a6c','#c9c5a6'])*brush(51,(1,5),.3))
    wood([(172,284),(168,200),(162,112)],9,7);wood([(162,116),(150,84),(140,52)],6.5,5);wood([(162,116),(174,84),(184,50)],6.5,5)
    for y in (108,114,120):cv.put(M(stroke(X([(156,y+2),(168,y-2)]),2.6),.4),col('#b0a486'))
    pad=M(stroke(X(cr([(126,38),(144,48),(161,52),(178,48),(196,36)],False,6)),11));s,_=lit(pillow(pad,5.5),(.6,-.5,.6),.35);cv.put(pad,ramp(s,['#5e5748','#a89f88','#e6dfca']))
    for x in range(130,196,7):cv.put(M(stroke(X([(x,30),(x+3,60)]),.9),.3)*pad,col('#4a4438'),.6)
    cv.save('crutch')

def skin():
    # what it holds up: the near corner of the sea
    cv=Canvas(330,180,-5700,-70);xx,yy=cv.xx,cv.yy;m=M([(5708,242),(6020,104),(6030,106),(6030,242)])
    v=np.clip((yy-106)/134,0,1);c=ramp(v,['#79bcc2','#a9d0cc','#c9dcd2','#a5c9c9','#86b4b8'])*brush(61,(8,1),.22)
    c=c+(np.clip(fbm(5,62,3,(9,1))-.62,0,1)*1.6)[...,None]*col('#ffffff')*.5
    un=np.clip((xx-6012)/10,0,1)[...,None];c=c*(1-un)+col('#2f5f6a')*un;cv.put(m,c)
    cv.put(M(stroke([(5708,241),(6020,104)],4),.6)*m,col('#2f6f7c'),.75);cv.put(M(stroke([(5708,243.5),(6020,106.5)],1.2),.5)*m,col('#e6f2ec'),.7)
    cv.save('skin')

if __name__=='__main__':
    for f in (rock,bread,block,egg,crutch,skin):f()
    json.dump({'boxes':BOX,'egg':[[x+4760,y+330] for x,y in cr(EGG,True,3)]},open('true.json','w'))
    sh=Image.new('RGB',(1560,1150),(92,70,50));X=Y=0;rh=0
    for n,b in BOX.items():
        q=Image.open(f'L_{n}.png');w,h=b[2:];q=q.resize((w,h),Image.LANCZOS)
        if X+w>1560:X=0;Y+=rh+8;rh=0
        sh.paste(q,(X,Y),q);X+=w+10;rh=max(rh,h)
    sh.save('true.png')
