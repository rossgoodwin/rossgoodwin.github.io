# Behind you nothing is new. These are the painting's own layers, come back as other things.
import numpy as np, math, json, re
from PIL import Image
from scipy import ndimage as ndi
import true as T
src=open('layers.py').read();src=src[:src.index("import json,sys")]
def r(a,b,n=1):
    global src
    assert src.count(a)==n,(src.count(a),a[:60]);src=src.replace(a,b)
r("z.append(B(560,660,420,60,'#0a0706',30,.7,-8)+B(250,880,260,50,'#0a0706',30,.8,28)+f'<g mask=","z.append(f'<g mask=")
r("z.append(rk([","0 and z.append(rk([",3);r("z.append(SHA);","")
r("y.append(B(215,620,230,180,'#0d0706',20,.85,-24)+B(420,440,50,26,'#150b07',12,.8,20))","y=[]")
G={};exec(src,G)
from playwright.sync_api import sync_playwright
def shot(body,box,name,k=2):
    x,y,w,h=box
    with sync_playwright() as p:
        b=p.chromium.launch();g=b.new_page(viewport={'width':w,'height':h},device_scale_factor=k)
        g.set_content(f'<body style="margin:0;background:transparent"><svg xmlns="http://www.w3.org/2000/svg" viewBox="{x} {y} {w} {h}" width="{w}" height="{h}" style="display:block"><defs>{"".join(G["defs"])}</defs>{body}</svg>')
        g.screenshot(path=name,omit_background=True,timeout=170000);b.close()
    return np.asarray(Image.open(name).convert('RGBA'),float)/255
tr=lambda t,x:f'<g transform="{t}">{x}</g>'
def fb(shape,s,seed,an=(1,1),oct=4):
    r_=np.random.default_rng(seed);H,W=shape;o=np.zeros(shape);a=1;t=0
    for i in range(oct):
        g=r_.random((max(2,int(H/(s*an[1]))+2),max(2,int(W/(s*an[0]))+2)));o+=a*np.asarray(Image.fromarray((g*255).astype('uint8')).resize((W,H),Image.BICUBIC),float)/255;t+=a;a*=.5;s=max(1,s/2)
    return o/t
# the sleeper, as the rock it was taken from: turned round, and lit from behind
im=shot(tr(G['T2'],G['SLEEP']),(395,380,665,410),'c_sleeper.png')[:,::-1];a=im[...,3];lum=(im[...,:3]*[.3,.59,.11]).sum(2)
c=T.ramp(lum*1.05,['#120d0d','#2c2123','#503e39','#75604e','#9c7f5c'])
yy,xx=np.mgrid[0:a.shape[0],0:a.shape[1]];st=np.sin((yy+fb(a.shape,160,5,(4,1))*90+lum*60)*.22)
c=c*(1+.09*st)[...,None]*(.84+.32*fb(a.shape,7,7,(5,1)))[...,None]
pit=np.clip(fb(a.shape,5,9)*3-1.9,0,1);c=c*(1-.5*pit)[...,None]
gy,gx=np.gradient(ndi.gaussian_filter(a,3));up=np.clip(-gy*14,0,1)*a;sunside=np.clip(1.25-xx/a.shape[1]*1.1,.35,1)
c=c+T.col('#f2a648')*(up*sunside)[...,None]*1.1+T.col('#fff0b0')*(np.clip(-np.gradient(ndi.gaussian_filter(a,1.2))[0]*9,0,1)*a*sunside)[...,None]*.6
c=c+T.col('#b8642a')*(np.exp(-((xx-140)/330)**2)*np.clip(1-yy/520,0,1))[...,None]*.35
Image.fromarray((np.dstack([np.clip(c,0,1),a])*255).astype('uint8'),'RGBA').save('L_rock.png')
# the closed watch, as the sun
im=shot(tr(G['T1'],G['ORANGE']),(-30,530,260,250),'c_orange.png');a=im[...,3];c=im[...,:3]
yy,xx=np.mgrid[0:a.shape[0],0:a.shape[1]];rr_=np.hypot((xx-256)/170,(yy-248)/130)
c=c*1.18+(T.col('#ffe48a')-c)*np.clip(.62*(1-rr_),0,1)[...,None];c=c+T.col('#fff6c0')*np.clip(.3-rr_,0,1)[...,None]*1.2
halo=np.clip(ndi.gaussian_filter(a,26)*1.2,0,1)*(1-a)*.55;A=a+halo;C=(c*a[...,None]+T.col('#ffb84a')*halo[...,None])/np.maximum(A,1e-4)[...,None]
Image.fromarray((np.dstack([np.clip(C,0,1),np.clip(A,0,1)])*255).astype('uint8'),'RGBA').save('L_sun.png')
T.crutch()
for n in ('rock','sun','crutch'):Image.open(f'L_{n}.png').save(f'L_{n}.webp',quality=88,method=6,alpha_quality=92)
json.dump({'rock':[3780,-77,532,328],'sun':[3658,-96,390,375],'crutch':[5860,60,220,290]},open('true2.json','w'))
sh=Image.new('RGB',(1340,560),(150,170,150))
for n,xy,s in (('sun',(0,40),1),('rock',(150,0),.8),('crutch',(1100,100),1)):
    q=Image.open(f'L_{n}.png');q=q.resize((int(q.width*s/2*1.5) if n=='sun' else int(q.width*s/2),int(q.height*s/2*1.5) if n=='sun' else int(q.height*s/2)),Image.LANCZOS);sh.paste(q,xy,q)
sh.save('true2.png')
