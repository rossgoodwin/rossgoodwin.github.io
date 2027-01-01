# The half of the world behind you. Every object is painted in code, with the same brushes as the painting (paint.py).
import math,random,json,re
src=open('paint.py').read()
exec(src[:src.index("# ---- sky, sea, land")])
exec(re.search(r"def crown.*?return s\+clip\(e,inn\).*?\n",src,re.S).group(0))
random.seed(1904)
R_=random.uniform
def grain(x0,y0,x1,y1,n,cols,ang,l=(20,90),w=(.6,1.8),o=(.08,.3),b=1):
    s=""
    for _ in range(n):
        x,y=R_(x0,x1),R_(y0,y1);a=ang(x,y) if callable(ang) else ang;a+=R_(-.07,.07);L=R_(*l)
        s+=S(f'M{x:.0f} {y:.0f}l{L*math.cos(a):.1f} {L*math.sin(a):.1f}',random.choice(cols),round(R_(*w),1),b,round(R_(*o),2))
    return s
OUT={};MARG={'door':(190,40),'chest':(120,30),'glass0':(170,30),'boat':(90,30)}
# ---- THE GIANT: the mountain is someone lying down asleep, and the lashes of the closed eye are cypresses
top=[(0,216),(110,206),(230,186),(340,166),(430,164),(500,180),(556,196),(598,184),(628,154),(648,124),(668,113),(688,114),(702,125),(714,122),(726,108),(740,105),(751,111),(757,112),(764,102),(778,94),(793,98),(806,100),(816,84),(828,54),(844,30),(860,24),(876,36),(896,62),(916,80),(934,86),(952,82),(970,79),(988,82),(1004,76),(1030,60),(1075,47),(1130,45),(1190,56),(1250,82),(1310,116),(1370,152),(1430,184),(1500,216)]
g=sm(top+[(1500,260),(0,260)],True,7)
defs+=[grad('gi',[(0,'#5a463e'),(.35,'#43332f'),(.75,'#2c211f'),(1,'#241a17')],0,24,0,216,True)]
i=B(860,120,60,70,'#7a5c48',30,.7)+B(690,160,50,40,'#6b5044',20,.7)+B(1100,110,120,50,'#6e5446',30,.75)+B(960,140,70,40,'#1f1617',20,.8)+B(590,205,60,26,'#120d0d',12,.9)+B(780,150,60,24,'#2a1d1c',12,.8)+B(330,200,160,26,'#604a3c',20,.7)
i+=B(1135,160,30,42,'#15100f',8,.9,12)+S('M1112 128C1100 150 1106 190 1130 204C1150 196 1158 160 1146 134C1136 120 1120 118 1112 128','#6b5244',4,3,.5)+S('M1124 144C1118 160 1124 182 1136 186','#8a6c56',3,2,.5) # the ear is a cave
i+=B(822,92,14,8,'#0c0808',3,.95,-50)+S('M757 112C775 118 800 124 822 120','#0d0909',4,2,.9)+S('M934 88C950 98 985 97 1002 82','#0f0a0a',4,1,.95)+S('M930 84C950 74 985 72 1006 76','#8a6a52',3,2,.6)+S('M1004 74C1030 78 1060 74 1090 64','#1a1212',6,3,.6)
for k in range(150): # the strata run along the features
    u=R_(0,1);d=R_(6,110);pts=[]
    a=int(u*(len(top)-8))+1
    for j in range(5):
        x,y=top[a+j];pts.append((x+R_(-3,3),min(y+d+R_(-3,3),232)))
    i+=S(sm(pts,False),random.choice(['#8a6b52','#1c1413','#6d5143','#a07a55','#2a1f1d']),round(R_(.8,2.6),1),1,round(R_(.15,.45),2))
for k in range(70):
    x=R_(1130,1260);i+=S(f'M{x:.0f} {56+(x-1130)*.32+R_(4,70):.0f}C{x+60:.0f} {90+(x-1130)*.4+R_(0,50):.0f} {x+120:.0f} {150+R_(0,30):.0f} {x+R_(160,300):.0f} {R_(190,226):.0f}',random.choice(['#8b6a4e','#140e0e','#5f483c','#a98258']),round(R_(1,3.2),1),1,round(R_(.25,.6),2))
i+=B(750,232,800,16,'#3a2a1e',8,.8)
body=P(g,'url(#gi)')+clip(g,i+S(sm(top,False),'#f0a850',5,3,.75)+S(sm(top,False),'#ffdf9a',1.8,1,.9))
for k,(x,h) in enumerate([(938,13),(946,18),(954,22),(962,25),(970,26),(978,24),(986,20),(994,15)]):
    y=86-4*math.sin((x-934)/70*math.pi);lean=(x-966)*.16
    body+=P(sm([(x-2.2,y+2),(x-3+lean*.4,y-h*.45),(x+lean,y-h),(x+3+lean*.4,y-h*.45),(x+2.2,y+2)],True,6),'#1a1612')+S(f'M{x+1.6} {y}Q{x+2.6+lean*.4} {y-h*.5} {x+lean} {y-h}','#e39a48',.8,0,.8)
OUT['giant']=(body,1500,215,(3270,-20),1.9)
# ---- THE DOOR: it stands alone, and it is the other half of the day on the other side
wood=['#b0a089','#4f4438','#8d7d66','#39312b','#c4b394']
d=''
sh=poly([(150,352),(318,352),(390,384),(190,528),(-120,528)]);d+=P(sh,'#0b0708',filter='url(#b5)',opacity=.72)
d+=P(poly([(176,354),(292,354),(146,528),(-60,528)]),'#5f86a8',filter='url(#b8)',opacity=.5) # night, spilled on the sand
d+=B(235,356,110,9,'#0a0707',5,.9)
defs.append(grad('dr',[(0,'#a3937b'),(.5,'#8c7c67'),(1,'#5f5346')]))
fr=poly([(146,352),(146,36),(324,36),(324,352),(300,352),(300,60),(170,60),(170,352)])
d+=P(fr,'url(#dr)',fill_rule='evenodd')+clip(fr,grain(146,40,172,352,60,wood,1.57)+grain(298,40,324,352,60,wood,1.57)+grain(150,36,324,60,40,wood,0)+S('M148 352V38','#3a3029',4,2,.8)+S('M322 352V38','#f0b76a',3,1,.95)+S('M172 352V62H300','#241c18',4,2,.85))
d+=P(poly([(134,36),(336,36),(344,22),(126,22)]),'#9a8a73')+P(poly([(126,22),(344,22),(334,12),(136,12)]),'#b9a88c')+S('M134 36H336','#2a211c',3,1,.9)+S('M126 22H344','#e9c891',1.6,1,.8)
leaf=poly([(300,60),(386,34),(386,398),(300,352)])
defs.append(grad('lf',[(0,'#6f8a8a'),(.5,'#5a7477'),(1,'#3e5255')],0,0,1,0))
pan=lambda a,b:poly([(312,a+2),(374,a-14),(374,b+14),(312,b-2)])
d+=P(leaf,'url(#lf)')+clip(leaf,grain(300,40,386,400,170,['#8ba6a4','#2f4144','#a7bdb4','#4d6669','#9a7a52'],1.57,(20,80))+S('M384 34V398','#f3bd70',5,2,.9)+S('M302 60V352','#151a1b',8,3,.8)+"".join(P(pan(a,b),'#4a6366',opacity=.75)+S(pan(a,b),'#20292b',2.4,1,.9)+S(f'M314 {b-4}L372 {b+10}V{a-8}','#a9c0b8',1.6,1,.7) for a,b in((78,160),(176,236),(254,338))))
d+='<circle cx="377" cy="226" r="6.5" fill="#6b4a14"/><circle cx="375" cy="224" r="4.4" fill="#d79a35"/><circle cx="374" cy="222" r="1.6" fill="#fff0c0"/>'+S('M377 238v8','#0c0a08',3,0,1)
for k in range(13): # footprints come out of it, toward you, and stop
    t=k/12;y=366+t*t*150+t*6;x=228-t*58+(-1 if k%2 else 1)*(5+8*t);s=1+1.9*t
    d+=f'<g transform="translate({x:.0f},{y:.0f}) rotate({14}) scale({s:.2f},{s*.55:.2f})"><ellipse rx="3" ry="6.4" cy="-3" fill="#0a0606" opacity=".8"/><ellipse rx="2.3" ry="3" cy="8" fill="#0a0606" opacity=".8"/><path d="M-3 -2A3 6.4 0 0 1 0 -9.4" stroke="#a8743a" stroke-width=".9" fill="none" opacity=".7"/></g>'
OUT['door']=(d,420,540,(1850,78),2)
# ---- THE CHEST: what it keeps is places. The top drawer holds the sea
c=B(150,420,210,24,'#070505',12,.85)+P(poly([(40,400),(300,410),(150,470),(-60,470)]),'#080506',filter='url(#b8)',opacity=.75)
defs+=[grad('ch',[(0,'#8d5a30'),(.5,'#744524'),(1,'#3d2413')]),grad('cs',[(0,'#4c2e18'),(1,'#22140b')])]
red=['#c08447','#4a2812','#9a6030','#2e180b','#d79c58']
fx=poly([(60,70),(290,70),(290,440),(60,440)]);sx=poly([(290,70),(338,52),(338,440),(290,440)]);tx=poly([(60,70),(290,70),(338,52),(112,52)])
b=P(sx,'url(#cs)')+clip(sx,grain(290,52,338,440,60,red,1.57)+S('M337 52V440','#f2b262',4,2,.9))+P(tx,'#a56c3a')+clip(tx,grain(60,50,338,72,50,red,0)+S('M112 52H338','#f8c67c',3,1,.9))+P(fx,'url(#ch)')+clip(fx,grain(60,70,290,440,200,red,0,(30,120))+S('M60 70V440','#1a0d06',10,5,.7))
def drawer(y,h,out,inside=''):
    # out: how far it has slid toward you
    k=1+out*.0016;w=206*k;x=175-w/2-out*.16;yy=y+out*.34;hh=h*k
    s=P(poly([(72,y),(278,y),(278,y+h),(72,y+h)]),'#0b0605')
    if out>4:
        s+=P(poly([(74,y+3),(276,y+3),(x+w-5,yy+3),(x+5,yy+3)]),'#150c08')+inside+P(poly([(74,y+2),(x+4,yy),(x+12,yy),(82,y+2)]),'#9a6231')+P(poly([(276,y+2),(x+w-4,yy),(x+w-12,yy),(268,y+2)]),'#c98a48')
        s+=B(x+w/2,yy+hh+8,w*.48,10,'#060303',5,.75)
    f=poly([(x,yy),(x+w,yy),(x+w,yy+hh),(x,yy+hh)])
    s+=P(f,'#8e5a2e')+clip(f,grain(x,yy,x+w,yy+hh,70,red,0,(30,110))+S(f,'#1f1008',5,2,.8)+S(f'M{x+2:.0f} {yy+2:.0f}H{x+w-2:.0f}V{yy+hh:.0f}','#efb268',2.4,1,.85)+S(poly([(x+12,yy+10),(x+w-12,yy+10),(x+w-12,yy+hh-10),(x+12,yy+hh-10)]),'#3a1f0e',2,1,.9))
    for q in(.27,.73):
        X=x+w*q;Y=yy+hh*.52;s+=f'<circle cx="{X:.0f}" cy="{Y+2:.0f}" r="7" fill="#120906" opacity=".7"/><circle cx="{X:.0f}" cy="{Y:.0f}" r="6" fill="#7a5418"/><circle cx="{X+1:.0f}" cy="{Y-1.5:.0f}" r="3.8" fill="#d8a244"/><circle cx="{X+2:.0f}" cy="{Y-3:.0f}" r="1.3" fill="#fff3c8"/>'
    return s,(x,yy,w,hh)
s5,_=drawer(366,56,0)
stairs="".join(P(poly([(110+j*9,294+j*0+6*(6-j)),(240-j*9,294+6*(6-j)),(240-j*9,300+6*(6-j)),(110+j*9,300+6*(6-j))]),['#d9b98c','#b3946b','#8d7250','#68533b','#463728','#2a211a','#15100d'][j]) for j in range(7))
s4,_=drawer(294,58,86,stairs) # a staircase goes down inside this one
s3,_=drawer(222,58,0)
s2,_=drawer(150,58,34,B(175,158,70,6,'#e8cf9a',5,.55)) # only light in this one
s1,T=drawer(82,54,120)
b+=s5+s4+s3+s2+s1
c+=f'<g transform="rotate(-6 175 400)">{b}</g>'+B(190,420,205,22,'#1d140e',8,1)+B(190,436,190,16,'#1a120d',12,.9)+B(200,408,170,10,'#4a3218',8,.7)+grain(20,396,370,440,70,['#6b4a22','#0f0a08','#8a5e2a'],0,(10,50))
OUT['chest']=(c,420,480,(2440,290),2);TOPD=T
# ---- THE CYPRESS and its twelve stones: a sundial that ignores the sun
def cyp(w,h):
    pts=[];n=12
    for j in range(n+1):
        t=j/n;r=w*(math.sin(math.pi*min(1,t*.92+.1))**.75)*(1-.55*t)+R_(-3,3);pts.append((75-r,h+10-t*h))
    right=[(150-x+R_(-3,3),y) for x,y in reversed(pts)]
    return pts+right
ct=cyp(40,290);cd=sm(ct,True,7)
t_=P('M69 292L70 322L58 328H94L82 322L82 292Z','#3a2b20')+P(cd,'#1d2a1c')
ii=B(52,180,22,110,'#0c130e',12,.9)+B(98,170,20,110,'#4d5a2c',12,.7)
for _ in range(900):
    y=R_(10,305);x=R_(34,116);h=R_(12,46);cx=(75-x)*.22
    lit=(x-34)/82
    ii+=S(f'M{x:.0f} {y:.0f}q{R_(-4,4):.0f} {-h*.5:.0f} {cx:.0f} {-h:.0f}',random.choice(['#6f7a38','#8c8f42','#b0a04e'] if R_(0,1)<lit*.6 else ['#142016','#22331f','#2f4226','#0b120d']),round(R_(1,3),1),0,round(R_(.35,.85),2))
t_+=clip(cd,ii+S('M104 300C124 220 112 90 80 14','#f0b35c',3,2,.8))
OUT['cypress']=(t_,150,335,(3055,98),2)
DC=(3130,424,186,40)
u=B(210,66,200,44,'#5f4320',12,.75)+B(210,64,170,34,'#a87c40',12,.8)+grain(50,40,370,92,170,['#d0a260','#6b4a22','#b88a4c'],0,(10,46),(.6,1.5),(.1,.35))+f'<ellipse cx="210" cy="66" rx="186" ry="40" fill="none" stroke="#6e4d24" stroke-width="2" opacity=".5" filter="url(#b1)"/>'
for k in sorted(range(12),key=lambda k:-math.cos(k*math.pi/6)):
    a=k*math.pi/6;x=210+186*math.sin(a);y=66-40*math.cos(a);z=1+.35*(y-66)/40;w,h=(11*z,(44 if k==0 else 30 if k%3==0 else 19)*z)
    u+=P(poly([(x-w*.7,y),(x+w*.7,y),(x+w*.7-h*.5,y+h*.5),(x-w*.7-h*.5,y+h*.5)]),'#070505',filter='url(#b2)',opacity=.7)
    m=sm([(x-w/2,y+2),(x-w*.56,y-h*.6),(x-w*.2,y-h),(x+w*.35,y-h*.94),(x+w*.55,y-h*.5),(x+w*.5,y+2)],True,8)
    u+=P(m,'#6f6355')+clip(m,B(x-w*.5,y-h*.4,w*.45,h*.7,'#2a231f',3,.9)+S(f'M{x+w*.45:.1f} {y}V{y-h*.9:.1f}','#f2bd74',2.4,1,.9)+grain(x-w/2,y-h,x+w/2,y,16,['#a59680','#3b322b'],1.5,(4,12)))
OUT['stones']=(u,420,130,(2920,358),2)
# ---- THE PENDULUM's bob: an egg, gone soft at the lower end
e=sm([(50,18),(74,38),(84,70),(76,98),(60,112),(54,130),(48,112),(26,100),(16,70),(26,38)],True,6)
defs.append('<radialGradient id="eg" cx=".62" cy=".3" r=".8"><stop offset="0" stop-color="#fdf3dc"/><stop offset=".35" stop-color="#dcc8a4"/><stop offset=".7" stop-color="#93795c"/><stop offset="1" stop-color="#3c2c22"/></radialGradient>')
OUT['bob']=(P('M44 8h12l3 12h-18z','#7a5a20')+S('M44 9h12','#e8bd62',2,0,1)+P(e,'url(#eg)')+clip(e,B(24,80,16,40,'#2b1e18',8,.7)+S('M80 52C84 76 78 96 62 110','#f6b45e',4,2,.8)+S('M30 52l8 7l-3 8l9 6l-2 9l8 4','#33241c',1.3,0,.85)+B(62,40,9,13,'#fffdf0',5,.9,20)),100,140,(0,0),2)
# ---- THE HOURGLASS, slumped; it runs the real hour
UL=[(92,48),(86,80),(88,120),(104,160),(130,190),(144,206)];UR=[(208,48),(214,80),(212,120),(196,160),(170,190),(156,206)]
LL_=[(144,206),(128,222),(102,250),(84,290),(70,330),(50,360),(34,384),(40,398)];LR=[(156,206),(174,224),(200,252),(218,290),(230,330),(248,360),(282,378),(306,398),(312,430),(304,456),(292,462),(284,444),(280,414),(262,400)]
gl_=sm(UL+LL_,False)+"L"+sm(list(reversed(UR+LR)),False)[1:]+"Z"
bkg=P(poly([(40,398),(270,398),(120,470),(-120,470)]),'#080506',filter='url(#b8)',opacity=.7)+P(gl_,'#8fb3b4',opacity=.2)+clip(gl_,B(110,120,30,70,'#12191b',12,.35)+B(80,330,40,60,'#101617',12,.4))
OUT['glass0']=(bkg,300,480,(4180,160),2)
fg=clip(gl_,S(gl_,'#0d1415',12,5,.6)+S('M204 60C212 100 204 150 176 184','#fff4d8',6,2,.75)+S('M98 64C92 96 98 130 110 152','#cfe6e4',4,2,.5)+S('M210 262C228 300 232 340 250 374','#ffe2a8',7,2,.75)+S('M100 264C86 300 78 336 58 364','#b9d6d6',4,2,.45)+B(190,86,10,22,'#ffffff',5,.55,10))+S(gl_,'#c9dedc',1.8,0,.75)
fg+=S('M30 392C60 404 90 398 120 404C160 410 200 400 264 392','#cfe3e0',3,1,.5)
def post(x,lean):
    s=f'M{x} 40C{x+lean*.2} 140 {x+lean} 250 {x+lean*.9} 392'
    return S(s,'#1d1009',13,0,1)+S(s,'#6b4220',10,1,1)+S(s,'#c9884a',3.4,1,.9,transform='translate(2,0)')+"".join(f'<ellipse cx="{x+lean*q}" cy="{y}" rx="9" ry="5" fill="#8a5628" stroke="#1d1009"/>' for y,q in((70,.06),(200,.55),(370,.92)))
fg+=post(70,-26)+post(232,34)
plate=lambda pts,c1,c2:P(sm(pts,True,8),c1)+clip(sm(pts,True,8),grain(0,0,300,420,90,red,.02,(20,90))+S(sm(pts,True,8),'#1a0d06',7,3,.8)+S(sm(pts[:len(pts)//2],False),c2,3,1,.9))
fg+=plate([(52,30),(150,24),(250,28),(262,38),(250,48),(150,50),(50,48),(40,38)],'#8a5628','#f6c079')+plate([(18,396),(150,404),(280,394),(298,408),(310,436),(296,430),(276,418),(150,424),(24,418),(4,408)],'#7a4a22','#eab06a')
OUT['glass1']=(fg,320,480,(4180,160),2)
# ---- THE BOAT, whose sail remembers the picture you came from
bo=P(poly([(30,196),(400,190),(330,250),(-60,250)]),'#070505',filter='url(#b8)',opacity=.75)
hull=sm([(18,120),(70,142),(150,154),(250,152),(330,138),(396,104),(388,140),(360,178),(300,204),(190,212),(100,206),(48,182)],True,7)
defs.append(grad('hu',[(0,'#4f7f8c'),(.45,'#3c626c'),(1,'#1c2a2d')]))
bo+=P(sm([(18,120),(110,112),(230,110),(396,104),(330,140),(250,154),(150,156),(70,144)],True,7),'#15100d')
bo+="".join(S(f'M{70+k*44} {146+6*math.sin(k*.6):.0f}Q{66+k*44} 128 {78+k*43} 112','#8a6a44',5,1,.9) for k in range(7))
bo+=S('M206 196L213 -122','#150c07',11,0,1)+S('M206 196L213 -122','#7a5430',8,1,1)+S('M209 196L215.6 -122','#e9ab62',2.2,1,.9)
bo+=P(hull,'url(#hu)')+clip(hull,"".join(S(f'M10 {126+k*15}Q200 {170+k*15} 400 {108+k*16}',c_,w_,1,o_) for k in range(6) for c_,w_,o_ in(('#0e1517',3,.8),('#8fb0b2',1.4,.5)))+grain(20,110,396,212,220,['#a8c0ba','#223437','#8a6a42','#c9a46a','#16201f'],.02,(10,60))+B(200,216,190,16,'#0a0a0a',12,.8)+S('M396 104C392 150 350 190 290 206','#f0b162',5,2,.7))
bo+=S('M18 120C90 150 250 166 396 104','#c9a06a',5,1,1)+S('M18 118C90 148 250 164 396 102','#ffdc9c',1.5,0,.8)
bo+=B(206,214,200,14,'#21160e',8,1)+B(200,226,190,10,'#1b120c',12,.8)+B(200,206,200,8,'#5a3c1c',5,.7)
bo+=S('M84 -100L342 -100','#150c07',8,0,1)+S('M84 -100L342 -100','#8a6238',5.4,1,1)+S('M84 -101.4L342 -101.4','#f5c27c',1.4,0,.9)+S('M213 -122L84 -100M213 -122L342 -100M213 -122L20 118M213 -122L394 102','#2a1c12',1.6,0,.9)
OUT['boat']=(bo,430,260,(4800,244),2)
if __name__=='__main__':
    from playwright.sync_api import sync_playwright
    from PIL import Image,ImageFilter,ImageEnhance,ImageDraw
    import numpy as np
    D="".join(defs);boxes={}
    with sync_playwright() as p:
        b_=p.chromium.launch()
        for n,(s,w,h,(x,y),k) in OUT.items():
            ml,mb=MARG.get(n,(0,0));mt=130 if n=='boat' else 0;w+=ml;h+=mb+mt;x-=ml;y-=mt
            pg=b_.new_page(viewport={'width':w,'height':h},device_scale_factor=k)
            pg.set_content(f'<body style="margin:0;background:transparent"><svg xmlns="http://www.w3.org/2000/svg" viewBox="{-ml} {-mt} {w} {h}" width="{w}" height="{h}" style="display:block"><defs>{D}</defs>{s}</svg>')
            pg.screenshot(path=f'L_{n}.png',omit_background=True,timeout=170000);pg.close()
            Image.open(f'L_{n}.png').save(f'L_{n}.webp',quality=86,method=6,alpha_quality=90);boxes[n]=[x,y,w,h]
        b_.close()
    # the sail: the painting itself, bleached by sun and salt, with its edges gone
    im=Image.open('painting.webp').convert('RGB').resize((640,463));im=ImageEnhance.Color(im).enhance(.45);a=np.asarray(im).astype(float)/255
    lin=np.array([.86,.79,.65]);H,W=a.shape[:2];yy,xx=np.mgrid[0:H,0:W]
    rng=np.random.default_rng(3);nz=np.asarray(Image.fromarray((rng.random((12,16))*255).astype('uint8')).resize((W,H),3)).astype(float)/255
    f=np.clip(.62+.55*(nz-.45)-.9*np.clip((abs(xx/W-.5)-.36)*5,0,1)-.9*np.clip((abs(yy/H-.5)-.36)*5,0,1),0,.8)[...,None]
    th=1+.05*((xx%4<2)*1.-(yy%4<2)*1.)[...,None];o_=(lin*(1-f)+(a*.95+.12)*f)*th*(.9+.14*nz[...,None])
    al=np.ones((H,W));ed=np.asarray(Image.fromarray((rng.random((1,40))*255).astype('uint8')).resize((W,1),3))[0]/255*26;al[yy>H-4-ed[None,:]]=0
    sv=Image.fromarray((np.dstack([np.clip(o_,0,1),al])*255).astype('uint8'),'RGBA');sv.save('L_sail.png');sv.save('L_sail.webp',quality=84,method=6)
    boxes['sail']=[4893,145,240,182]
    json.dump({'boxes':boxes,'drawer':TOPD,'glass':[UL,UR,LL_,LR],'dial':DC},open('back.json','w'))
    sheet=Image.new('RGB',(2000,1500),(84,70,58));X=Y=0;rowh=0
    for n in boxes:
        q=Image.open(f'L_{n}.png').convert('RGBA');w,h=boxes[n][2:];q=q.resize((w,h))
        if X+w>2000:X=0;Y+=rowh+6;rowh=0
        sheet.paste(q,(X,Y),q);X+=w+10;rowh=max(rowh,h)
    sheet.save('back.png')
