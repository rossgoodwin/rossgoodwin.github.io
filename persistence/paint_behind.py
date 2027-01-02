# Behind the viewer at Port Lligat: the hill that throws the painting's shadow, painted by the painting's own rules.
# Nature stays hard and bare (the hill, pruned olive stumps). What people made goes soft (the hut, the boat). Terraces become slabs.
import math,random,json
from playwright.sync_api import sync_playwright
from PIL import Image
random.seed(1931);W,Hh,HZ=2600,430,284
def ridge(x):
    t=min(x,W-x)/420.;t=max(0,min(1,t));t=t*t*(3-2*t)
    h=224*math.exp(-((x-1250)/520.)**2)+150*math.exp(-((x-2030)/330.)**2)+72*math.exp(-((x-600)/380.)**2)+5*math.sin(x/47.)+3*math.sin(x/19.+1)
    return HZ+6-(h+6)*t
pts=[(x,ridge(x)) for x in range(0,W+1,10)]
d='M0,%d '%(HZ+8)+' '.join('L%d,%.1f'%p for p in pts)+' L%d,%d Z'%(W,HZ+8)
o=['<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d"><defs>'%(W,Hh,W,Hh),
 '<linearGradient id="hg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b1d22"/><stop offset=".6" stop-color="#3a2618"/><stop offset="1" stop-color="#4a3018"/></linearGradient>',
 '<linearGradient id="wl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d6d0c2"/><stop offset=".55" stop-color="#a9aab0"/><stop offset="1" stop-color="#5d6470"/></linearGradient>',
 '<linearGradient id="rf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b0623a"/><stop offset="1" stop-color="#5a2c1c"/></linearGradient>',
 '<linearGradient id="tr" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#a3a8a4"/><stop offset=".5" stop-color="#7f8582"/><stop offset="1" stop-color="#3f403f"/></linearGradient>',
 '<linearGradient id="hu" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4f7d6a"/><stop offset="1" stop-color="#1d3330"/></linearGradient>',
 '<linearGradient id="sl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2dac2"/><stop offset="1" stop-color="#8d8a80"/></linearGradient>',
 '<filter id="b1"><feGaussianBlur stdDeviation="1.2"/></filter><filter id="b4"><feGaussianBlur stdDeviation="4"/></filter><filter id="b9"><feGaussianBlur stdDeviation="9"/></filter>',
 '<clipPath id="hc"><path d="%s"/></clipPath><linearGradient id="fd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".655" stop-color="#fff"/><stop offset=".68" stop-color="#000"/></linearGradient><mask id="hm"><rect width="%d" height="%d" fill="url(#fd)"/></mask></defs>'%(d,W,Hh)]
def slab(x0,x1,y,tt,h,top,front):
    o.append('<ellipse cx="%d" cy="%d" rx="%d" ry="%d" fill="#0c0606" opacity=".55" filter="url(#b4)"/>'%((x0+x1)/2,y+tt+h+3,(x1-x0)/2+10,5))
    o.append('<polygon points="%d,%d %d,%d %d,%d %d,%d" fill="%s"/>'%(x0+tt*2.2,y,x1-tt*2.2,y,x1,y+tt,x0,y+tt,top))
    o.append('<rect x="%d" y="%d" width="%d" height="%d" fill="%s"/><rect x="%d" y="%d" width="%d" height="1.2" fill="#ffe0a8" opacity=".35"/>'%(x0,y+tt,x1-x0,h,front,x0,y+tt,x1-x0))
def stump(x,y,s,f):
    p=lambda a,b:'%.1f,%.1f'%(x+f*a*s,y-b*s)
    o.append('<ellipse cx="%d" cy="%d" rx="%d" ry="%d" fill="#0c0606" opacity=".5" filter="url(#b1)"/>'%(x+f*6*s,y+1,22*s,3*s))
    o.append('<polygon points="%s %s %s %s" fill="#6e7471"/>'%(p(2,56),p(108,84),p(110,80),p(5,70)))
    o.append('<polygon points="%s %s %s" fill="#6e7471"/>'%(p(60,70),p(84,96),p(64,74)))
    o.append('<path d="M%s C%s %s %s L%s C%s %s %s C%s %s %s Z" fill="url(#tr)"/>'%(p(-13,0),p(-5,8),p(-8,40),p(-6,62),p(-4,98),p(0,101),p(5,101),p(8,97),p(5,60),p(6,10),p(14,0)))
    o.append('<ellipse cx="%.1f" cy="%.1f" rx="%.1f" ry="%.1f" fill="#3a2a22"/>'%(x+f*2*s,y-99*s,6.2*s,2.6*s))
slab(300,1010,292,5,9,'#2f6a92','#16283a');slab(1400,2330,312,12,24,'#8a5f2c','#3a2412');stump(540,296,.42,1);stump(2170,321,.7,-1)
slab(640,1330,338,18,36,'#94662e','#3f2713')
o.append('<g transform="translate(1010,352) scale(1.7) translate(-1010,-333)">')
o.append('<path d="M1058,262 C1040,270 1034,298 1044,314 C1052,322 1062,308 1064,286 Z" fill="#14231f"/>')
stump(1010,333,1.1,1)
o.append('<path d="M1096,250 C1140,238 1168,275 1162,345" fill="none" stroke="#7d6038" stroke-width="3" stroke-linecap="round"/>')
o.append('<path d="M1118,247 C1150,252 1164,292 1162,340 C1150,330 1138,306 1132,284 C1128,266 1124,256 1118,247 Z" fill="url(#sl)"/>')
o.append('<path d="M1056,258 C1066,240 1106,238 1116,254 C1126,280 1128,312 1110,334 C1104,342 1098,346 1096,352 C1094,342 1090,330 1088,316 C1084,292 1080,272 1056,258 Z" fill="url(#hu)"/>')
o.append('<path d="M1058,258 C1068,243 1104,241 1113,256 C1122,280 1124,310 1108,331" fill="none" stroke="#e0d8c2" stroke-width="2.6" stroke-linecap="round"/>')
o.append('<path d="M1066,259 C1076,250 1098,249 1106,259 C1112,280 1112,300 1104,318 C1096,300 1090,276 1066,259 Z" fill="#9a6c28"/>')
for k in range(4):o.append('<path d="M%d,%d q9,-5 %d,1" fill="none" stroke="#d9c9a0" stroke-width="3"/>'%(1076+k*6,262+k*12,28-k*5))
o.append('<path d="M1096,352 C1092,356 1086,356 1084,350" fill="none" stroke="#1d3330" stroke-width="3" stroke-linecap="round"/>')
o.append('<path d="M1070,252 C1050,262 1046,300 1052,338" fill="none" stroke="#8a6a40" stroke-width="2" stroke-linecap="round"/><path d="M1049,322 C1046,332 1050,344 1054,346 C1056,338 1055,328 1052,322 Z" fill="#8a6a40"/>')
o.append('</g><g transform="translate(1763,325) scale(1.8) translate(-1763,-309)">')
o.append('<ellipse cx="1800" cy="352" rx="40" ry="5" fill="#0c0606" opacity=".6" filter="url(#b4)"/>')
o.append('<path d="M1700,308 L1700,270 C1700,263 1712,259 1732,259 C1762,259 1792,263 1802,277 C1814,294 1810,320 1804,338 C1800,352 1780,356 1772,344 C1766,332 1770,318 1763,309 Z" fill="url(#wl)"/>')
o.append('<path d="M1692,270 C1714,249 1772,249 1805,274 C1814,284 1817,298 1812,310 C1804,292 1792,281 1771,273 C1746,265 1716,265 1694,275 Z" fill="url(#rf)" opacity="0"/>')
o.append('<path d="M1698,270 C1700,262 1712,258 1732,258 C1762,258 1793,262 1803,277 C1812,290 1812,304 1809,316" fill="none" stroke="#9c5232" stroke-width="3.2" stroke-linecap="round"/>')
o.append('<path d="M1700,308 L1700,270 L1708,266 L1708,303 Z" fill="#5d6470" opacity=".55"/>')
o.append('<path d="M1790,278 C1806,296 1802,322 1796,340 C1792,348 1782,350 1776,344 C1790,330 1794,300 1780,276 Z" fill="#3c4250" opacity=".45" filter="url(#b1)"/>')
o.append('<path d="M1712,264 C1740,261 1776,264 1794,276" fill="none" stroke="#fff6e0" stroke-width="1.6" opacity=".6" filter="url(#b1)"/>')
pass
o.append('<path d="M1712,308 L1712,286 C1712,280 1726,280 1726,286 L1727,308 Z" fill="#1a1210"/>')
o.append('<path d="M1776,290 C1785,289 1790,300 1788,320 C1784,326 1777,320 1777,306 Z" fill="#1c1a20"/>')
o.append('<path d="M1740,284 h9 v10 h-9 Z" fill="#1c1a20"/></g>')
o.append('</svg>');svg=''.join(o);open('pani.svg','w').write(svg)
with sync_playwright() as p:
    b=p.chromium.launch();g=b.new_page(viewport={'width':W,'height':Hh},device_scale_factor=1.5);g.set_content('<body style="margin:0;background:transparent">'+svg);g.screenshot(path='L_pani.png',omit_background=True);b.close()
import numpy as np
from PIL import ImageFilter
c=Image.open('L_cliffs.png').convert('RGBA');c=c.crop((0,0,c.width,int(c.height*.6))).transpose(Image.FLIP_LEFT_RIGHT).resize((3900,int(3900*c.height*.6/c.width*1.25)),Image.LANCZOS)
a=np.asarray(c).astype(float)/255;l=(a[...,:3]*[.3,.59,.11]).sum(2,keepdims=True);rgb=(l*.75+a[...,:3]*.25);rgb=rgb*np.array([.62,.44,.36])*.95+np.array([.05,.03,.035])
al=a[...,3];up=np.roll(al,5,0);up[:5]=0;rimm=np.clip(al-up,0,1)[...,None];rgb=rgb*(1-rimm*.8)+np.array([1,.78,.45])*rimm*.8
hh=al.shape[0];fade=np.clip((hh-np.arange(hh))/18.,0,1)[:,None];al=al*fade
hill=Image.fromarray((np.dstack([np.clip(rgb,0,1),al])*255).astype('uint8'),'RGBA')
fg=Image.open('L_pani.png').convert('RGBA');base=Image.new('RGBA',fg.size,(0,0,0,0));base.paste(hill,(0,int(296*1.5)-hill.height));base.alpha_composite(fg);base.save('L_pani.png');base.save('L_pani.webp',quality=90,method=6);print(hill.size)
a=json.load(open('scene.json'));a['boxes']['pani']=[2500,-90,W,Hh];json.dump(a,open('scene6.json','w'))
