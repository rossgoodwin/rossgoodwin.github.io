/* Persistence. After Salvador Dalí, The Persistence of Memory, 1931.
   Nothing here loops. Every gust, wave, ant and hair is worked out as it happens, from a new random seed on each visit.
   Units: painting pixels. The window spans 1165 of them, 60 degrees of view, so a full turn is 6990.
   400 pixels make one meter at the distance of the watches. */
(function(){
'use strict';
var S=SCENE,VW=1165,VH=843,WW=6990,F=WW/(2*Math.PI),HZ=194,PPM=400,TAU=Math.PI*2;
var q=new URLSearchParams(location.search),cv=document.getElementById('v'),frame=document.getElementById('frame');
var gl=cv.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'});
if(!gl){document.body.classList.add('still');return}
var R=Math.random;function rr(a,b){return a+(b-a)*R()}
function gauss(){return Math.sqrt(-2*Math.log(1-R()))*Math.cos(TAU*R())}
function clamp(x,a,b){return x<a?a:x>b?b:x}
function ss(a,b,x){x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)}

/* ---------- WIND ----------
   Mean flow plus turbulence with a von Karman energy spectrum, carried past at the mean speed
   (Taylor's frozen turbulence), sheared by a logarithmic profile near the ground. Meters per second. */
var wind={U:2.4,dir:rr(-.5,.5),t:rr(0,500),ax:0,az:0,cloud:0,g:.1,gt:.1,left:rr(2,4),rate:.8,modes:[]};
(function(){
  var sigma=.62,L=9,N=22;
  for(var i=0;i<N;i++){
    var k0=.08*Math.pow(36,i/N),k1=.08*Math.pow(36,(i+1)/N),k=rr(k0,k1),
        E=sigma*sigma*L*.47*Math.pow(1+1.8*Math.pow(k*L,2),-5/6)*3,a=Math.sqrt(2*E*(k1-k0)),th=rr(0,TAU),e=rr(0,TAU);
    wind.modes.push({kx:k*Math.cos(th),ky:k*Math.sin(th)*.6,kz:k*Math.sin(th)*.8,w:k*rr(.1,.25),p:rr(0,TAU),ax:a*Math.cos(e)*.8,ay:a*Math.sin(e*2+1)*.35,az:a*Math.sin(e)});
  }
})();
var calm=matchMedia('(prefers-reduced-motion: reduce)').matches?.25:1;
function windStep(dt){ // slow wander of the mean wind, an Ornstein-Uhlenbeck process
  wind.t+=dt;
  wind.U+=(2.4-wind.U)*dt/16+.45*Math.sqrt(2*dt/16)*gauss();wind.U=clamp(wind.U,1,4);
  wind.dir+=(0-wind.dir)*dt/40+.6*Math.sqrt(2*dt/40)*gauss();
  // the weather: small gusts, each with its own strength and length, and stillness between them
  wind.left-=dt;if(wind.left<=0){
    if(wind.gt>.12){wind.gt=rr(.02,.09);wind.rate=rr(.35,.6);wind.left=rr(5,13)}
    else{wind.gt=rr(.45,1)*(R()<.15?1.2:1);wind.rate=rr(.5,1.1);wind.left=rr(2.5,6)}}
  wind.g1=(wind.g1||.1)+(wind.gt-(wind.g1||.1))*(1-Math.exp(-dt*wind.rate*2));wind.g+=(wind.g1-wind.g)*(1-Math.exp(-dt*wind.rate*2));
  wind.ax+=wind.U*Math.sin(wind.dir)*dt;wind.az+=wind.U*Math.cos(wind.dir)*dt;wind.cloud+=wind.U*Math.sin(wind.dir)*dt;
}
var _w=[0,0,0];
function windAt(x,y,z){ // x right, y down, z toward you, in painting pixels
  var h=Math.max(.05,(900-y)/PPM),prof=Math.log(1+h/.03)/Math.log(1+1.6/.03),X=x/PPM,Y=y/PPM,Z=z/PPM,
      ux=wind.U*Math.sin(wind.dir)*prof,uz=wind.U*Math.cos(wind.dir)*prof*.8,gx=0,gy=0,gz=0,m=wind.modes,t=wind.t;
  X-=wind.ax;Z-=wind.az;
  for(var i=0;i<m.length;i++){var o=m[i],c=Math.cos(o.kx*X+o.ky*Y+o.kz*Z+o.w*t+o.p);gx+=o.ax*c;gy+=o.ay*c;gz+=o.az*c}
  var e=wind.g*calm;_w[0]=(ux+gx)*e;_w[1]=gy*e;_w[2]=(uz+gz)*e;return _w;
}

/* ---------- SLEEPER ---------- breath: about 13 a minute, each one a little different */
var breath={p:0,T:4.6,a:1,v:0};
function breathStep(dt){breath.p+=dt/breath.T;if(breath.p>=1){breath.p-=1;breath.T=clamp(4.6+.55*gauss(),3.4,6.5);breath.a=clamp(1+.18*gauss(),.6,1.5)}
  var p=breath.p;breath.v=breath.a*(p<.4?.5-.5*Math.cos(Math.PI*p/.4):p<.85?.5+.5*Math.cos(Math.PI*(p-.4)/.45):0)}
function bodyMove(x,y,o){ // the back rises, the cheek spreads slightly
  var b=breath.v*(calm<1?.5:1),g=Math.exp(-((x-708)*(x-708)/16000+(y-455)*(y-455)/7000)),c=Math.exp(-((x-540)*(x-540)/9000+(y-600)*(y-600)/12000));
  o[0]=x+b*(1.3*g*(x-708)/60-1.1*c);o[1]=y-b*(4.6*g+.9*c);
}

/* ---------- SOFT WATCHES ----------
   Each is a sheet of point masses held by extended position-based dynamics: stretch, shear and bending
   constraints with real compliances, gravity, and the aerodynamic load of the relative wind on every triangle. */
function inPoly(p,x,y){var c=false;for(var i=0,j=p.length-1;i<p.length;j=i++)if((p[i][1]>y)!=(p[j][1]>y)&&x<(p[j][0]-p[i][0])*(y-p[i][1])/(p[j][1]-p[i][1])+p[i][0])c=!c;return c}
function segDist(p,x,y,open){var d=1e9;for(var i=0;i<p.length-(open?1:0);i++){var a=p[i],b=p[(i+1)%p.length],dx=b[0]-a[0],dy=b[1]-a[1],t=clamp(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1),0,1);d=Math.min(d,Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy))}return d}
function tf(p,t){return p.map(function(a){return [a[0]*t[2]+t[0],a[1]*t[2]+t[1]]})}
var T1=[-2,421,.3647],T2=[423,381,.36304],T3=[33,51,.416];
function Cloth(o){
  var b=o.box,h=o.h,nx=Math.ceil(b[2]/h),ny=Math.ceil(b[3]/h),hx=b[2]/nx,hy=b[3]/ny,C=this,i,j,k;
  C.o=o;C.nx=nx;C.ny=ny;C.hx=hx;C.hy=hy;C.b=b;C.cx=b[0]+b[2]/2;
  C.cell=new Uint8Array(nx*ny);C.id=new Int32Array((nx+1)*(ny+1)).fill(-1);
  for(j=0;j<ny;j++)for(i=0;i<nx;i++){var on=0;for(k=0;k<25&&!on;k++){var x=b[0]+(i+(k%5)/4)*hx,y=b[1]+(j+Math.floor(k/5)/4)*hy;if(o.inside(x,y))on=1}C.cell[j*nx+i]=on}
  var P=[];function pt(i,j){var n=j*(nx+1)+i;if(C.id[n]<0){C.id[n]=P.length;P.push([b[0]+i*hx,b[1]+j*hy])}return C.id[n]}
  C.idx=[];C.tri=[];
  for(j=0;j<ny;j++)for(i=0;i<nx;i++)if(C.cell[j*nx+i]){var a=pt(i,j),c=pt(i+1,j),d=pt(i,j+1),e=pt(i+1,j+1);((i+j)&1)?C.tri.push(a,c,d,c,e,d):C.tri.push(a,c,e,a,e,d)}
  var n=C.n=P.length;C.hx0=new Float32Array(n);C.hy0=new Float32Array(n);
  C.x=new Float32Array(n*3);C.v=new Float32Array(n*3);C.p=new Float32Array(n*3);C.f=new Float32Array(n*3);C.w=new Float32Array(n);C.att=new Float32Array(n);C.sh=new Float32Array(n).fill(1);C.nr=new Float32Array(n*3);C.s=new Float32Array(n*2);
  var m=o.rho*(hx*hy)/(PPM*PPM);C.m=m;
  for(k=0;k<n;k++){var X=P[k][0],Y=P[k][1];C.hx0[k]=X;C.hy0[k]=Y;C.x[k*3]=X;C.x[k*3+1]=Y;var A=o.attach(X,Y);C.att[k]=A;C.w[k]=A===0?0:1/(m*(o.heavy?o.heavy(X,Y):1))}
  C.con=[];function con(a,b,al){if(a<0||b<0)return;if(!C.w[a]&&!C.w[b])return;C.con.push([a,b,Math.hypot(P[a][0]-P[b][0],P[a][1]-P[b][1]),al])}
  function ID(i,j){return i<0||j<0||i>nx||j>ny?-1:C.id[j*(nx+1)+i]}
  function cl(i,j){return i>=0&&j>=0&&i<nx&&j<ny&&C.cell[j*nx+i]}
  for(j=0;j<=ny;j++)for(i=0;i<=nx;i++){
    if(cl(i,j)||cl(i,j-1))con(ID(i,j),ID(i+1,j),1/900);
    if(cl(i,j)||cl(i-1,j))con(ID(i,j),ID(i,j+1),1/900);
    if(cl(i,j)){con(ID(i,j),ID(i+1,j+1),1/260);con(ID(i+1,j),ID(i,j+1),1/260)}
    if((cl(i,j)||cl(i,j-1))&&(cl(i+1,j)||cl(i+1,j-1)))con(ID(i,j),ID(i+2,j),1/o.bend);
    if((cl(i,j)||cl(i-1,j))&&(cl(i,j+1)||cl(i-1,j+1)))con(ID(i,j),ID(i,j+2),1/o.bend);
  }
  // rest lengths allow a faint natural curl, or a flat sheet has no first direction to buckle in
}
Cloth.prototype.step=function(dt){
  var C=this,x=C.x,v=C.v,p=C.p,f=C.f,w=C.w,n=C.n,T=C.tri,i,k,o=C.o;f.fill(0);
  // ½ρC|u|²: pressure along each triangle's normal, skin friction along its surface
  var PP=PPM*PPM,wx=0,wy=0,wz=0;
  for(i=0;i<T.length;i+=3){
    var a=T[i]*3,b=T[i+1]*3,c=T[i+2]*3;
    if(i%12===0){var W=windAt((x[a]+x[b]+x[c])/3,(x[a+1]+x[b+1]+x[c+1])/3,(x[a+2]+x[b+2]+x[c+2])/3);wx=W[0];wy=W[1];wz=W[2]}
    var ux=wx-(v[a]+v[b]+v[c])/3/PPM,uy=wy-(v[a+1]+v[b+1]+v[c+1])/3/PPM,uz=wz-(v[a+2]+v[b+2]+v[c+2])/3/PPM,
        e1=x[b]-x[a],e2=x[b+1]-x[a+1],e3=x[b+2]-x[a+2],g1=x[c]-x[a],g2=x[c+1]-x[a+1],g3=x[c+2]-x[a+2],
        nx=e2*g3-e3*g2,ny=e3*g1-e1*g3,nz=e1*g2-e2*g1,L=Math.sqrt(nx*nx+ny*ny+nz*nz)||1,A=.5*L/PP;nx/=L;ny/=L;nz/=L;
    var un=ux*nx+uy*ny+uz*nz,U=Math.sqrt(ux*ux+uy*uy+uz*uz),q=.5*1.22*A*U/3,Cn=1.5,Ct=.06,
        fx=q*(Cn*un*nx+Ct*(ux-un*nx)),fy=q*(Cn*un*ny+Ct*(uy-un*ny)),fz=q*(Cn*un*nz+Ct*(uz-un*nz));
    f[a]+=fx;f[b]+=fx;f[c]+=fx;f[a+1]+=fy;f[b+1]+=fy;f[c+1]+=fy;f[a+2]+=fz;f[b+2]+=fz;f[c+2]+=fz;
  }
  var damp=Math.exp(-dt*o.damp),t3=[0,0];
  for(i=0;i<n;i++){k=i*3;p[k]=x[k];p[k+1]=x[k+1];p[k+2]=x[k+2];
    if(!w[i]){if(o.move){o.move(C.hx0[i],C.hy0[i],t3);x[k]=t3[0];x[k+1]=t3[1]}continue}
    v[k]=(v[k]+f[k]*w[i]*PPM*dt)*damp;v[k+1]=(v[k+1]+(f[k+1]*w[i]+9.81)*PPM*dt)*damp;v[k+2]=(v[k+2]+f[k+2]*w[i]*PPM*dt)*damp;
    x[k]+=v[k]*dt;x[k+1]+=v[k+1]*dt;x[k+2]+=v[k+2]*dt}
  var idt=1/(dt*dt),c=C.con,d0,wa,wb,dx,dy,dz,d,s;
  for(i=0;i<c.length;i++){var q_=c[i];a=q_[0]*3;b=q_[1]*3;wa=w[q_[0]];wb=w[q_[1]];dx=x[a]-x[b];dy=x[a+1]-x[b+1];dz=x[a+2]-x[b+2];d=Math.sqrt(dx*dx+dy*dy+dz*dz)||1e-6;
    s=(d-q_[2])/(wa+wb+q_[3]*idt)/d;dx*=s;dy*=s;dz*=s;x[a]-=dx*wa;x[a+1]-=dy*wa;x[a+2]-=dz*wa;x[b]+=dx*wb;x[b+1]+=dy*wb;x[b+2]+=dz*wb}
  for(i=0;i<n;i++){k=i*3;if(!w[i])continue;
    var at=C.att[i];if(at>0){var hx=C.hx0[i],hy=C.hy0[i];if(o.move){o.move(hx,hy,t3);hx=t3[0];hy=t3[1]}s=w[i]/(w[i]+at*idt);x[k]-=(x[k]-hx)*s;x[k+1]-=(x[k+1]-hy)*s;x[k+2]-=x[k+2]*w[i]/(w[i]+at*(o.zs||1)*idt)}
    if(o.zmin!==undefined&&x[k+2]<o.zmin){x[k+2]=o.zmin;p[k]+=(x[k]-p[k])*.35;p[k+1]+=(x[k+1]-p[k+1])*.35} // resting on a surface, with friction
    if(o.zmax!==undefined&&x[k+2]>o.zmax)x[k+2]=o.zmax;
    v[k]=(x[k]-p[k])/dt;v[k+1]=(x[k+1]-p[k+1])/dt;v[k+2]=(x[k+2]-p[k+2])/dt}
};
Cloth.prototype.finish=function(){ // normals for the light, then perspective onto the window
  var C=this,x=C.x,N=C.nr,T=C.tri,i,k;N.fill(0);
  for(i=0;i<T.length;i+=3){var a=T[i]*3,b=T[i+1]*3,c=T[i+2]*3,e1=x[b]-x[a],e2=x[b+1]-x[a+1],e3=x[b+2]-x[a+2],g1=x[c]-x[a],g2=x[c+1]-x[a+1],g3=x[c+2]-x[a+2],nx=e2*g3-e3*g2,ny=e3*g1-e1*g3,nz=e1*g2-e2*g1;
    for(k=0;k<3;k++){var m=T[i+k]*3;N[m]+=nx;N[m+1]+=ny;N[m+2]+=nz}}
  for(i=0;i<C.n;i++){k=i*3;var L=Math.hypot(N[k],N[k+1],N[k+2])||1;if(N[k+2]<0)L=-L;var l=(-.42*N[k]-.58*N[k+1]+.7*N[k+2])/L;
    C.sh[i]=clamp(1+(l-.7)*1.25,.45,1.5);var s=F/(F-x[k+2]);C.s[i*2]=C.cx+(x[k]-C.cx)*s;C.s[i*2+1]=HZ+(x[k+1]-HZ)*s}
};
Cloth.prototype.at=function(X,Y,o){ // where a point of the painted watch is now
  var C=this,u=(X-C.b[0])/C.hx,v=(Y-C.b[1])/C.hy,i=clamp(Math.floor(u),0,C.nx-1),j=clamp(Math.floor(v),0,C.ny-1);
  if(!C.cell[j*C.nx+i]){var best=1e9,bi=i,bj=j;for(var a=-3;a<=3;a++)for(var b=-3;b<=3;b++){var I=i+a,J=j+b;if(I>=0&&J>=0&&I<C.nx&&J<C.ny&&C.cell[J*C.nx+I]&&a*a+b*b<best){best=a*a+b*b;bi=I;bj=J}}i=bi;j=bj}
  u-=i;v-=j;var r=C.nx+1,A=C.id[j*r+i],B=C.id[j*r+i+1],D=C.id[j*r+r+i],E=C.id[j*r+r+i+1];if(A<0||B<0||D<0||E<0){o[0]=X;o[1]=Y;return}
  var s=C.s,a1=(1-u)*(1-v),b1=u*(1-v),d1=(1-u)*v,e1=u*v;o[0]=s[A*2]*a1+s[B*2]*b1+s[D*2]*d1+s[E*2]*e1;o[1]=s[A*2+1]*a1+s[B*2+1]*b1+s[D*2+1]*d1+s[E*2+1]*e1;
};
var m1=tf(S.m1,T1),m2=tf(S.m2,T3),m3=tf(S.m3,T2),bk=tf(S.bk,T3);
var crown1=[136,478],crown3=[654,561],m3c=m3.concat([[595,473]]);
var c1=new Cloth({box:S.boxes.w1,h:12,rho:1.15,bend:12,damp:1.3,zmin:0,inside:function(x,y){return inPoly(m1,x,y)||segDist(m1,x,y)<9||Math.hypot((x-crown1[0])/15,(y-crown1[1])/24)<1},
  attach:function(x,y){var d=(x-357.2)+(y-393.6)*.55;return d<-26?0:d<-4?.004*Math.pow((d+26)/22,2):-1}}); // the table's edge: behind it the watch lies still, past it the watch hangs
var c2=new Cloth({box:S.boxes.w2f,h:10.5,rho:1.05,bend:9,damp:1.3,zmin:-3,inside:function(x,y){return inPoly(m2,x,y)||segDist(m2,x,y,true)<7},attach:function(x,y){return y<177?0:-1}});
var c2b=new Cloth({box:S.boxes.w2b,h:12,rho:1.5,bend:12,damp:1.4,zmax:14,inside:function(x,y){return inPoly(bk,x,y)||segDist(bk,x,y)<2||Math.hypot((x-364)/18,(y-314)/16)<1},attach:function(x,y){return y<186?0:-1},heavy:function(x,y){return y>300?2.2:1}});
var c3=new Cloth({box:S.boxes.w3,h:10.5,rho:1,bend:9,damp:1.5,zmin:0,zs:16,move:bodyMove,inside:function(x,y){return inPoly(m3c,x,y)||segDist(m3,x,y,true)<8||Math.hypot((x-crown3[0])/18,(y-crown3[1])/24)<1},
  attach:function(x,y){var d=Math.abs((x-610)*.55+(y-505)*.84-2);return d<9&&x<668?0:d<24?.2*(d-8)/16:.22}});
var cloths=[c2b,c1,c2,c3];
var c5=new Cloth({box:S.boxes.sail,h:13,rho:.55,bend:3,damp:.9,inside:function(){return true},attach:function(x,y){return y<S.boxes.sail[1]+4?0:-1}}); // the sail, hung from its yard

/* ---------- EYELASHES ---------- damped cantilevers, each with its own pitch */
var lash=S.lash.map(function(l){var a=tf([[l[0],l[1]],[l[2],l[3]],[l[4],l[5]]],T2),L=Math.hypot(a[2][0]-a[0][0],a[2][1]-a[0][1]);
  return {a:a[0],c:a[1],b:a[2],L:L,w:TAU*clamp(150/L,2.2,6)*rr(.85,1.15),phi:0,om:0,col:hex(l[6])}});
function lashStep(dt){lash.forEach(function(l){var W=windAt(l.b[0],l.b[1],0),dx=(l.b[0]-l.a[0])/l.L,dy=(l.b[1]-l.a[1])/l.L,n=-W[0]*dy+W[1]*dx-W[2]*.35;
  l.om+=(-l.w*l.w*l.phi-2*.22*l.w*l.om+n*Math.abs(n)*1.5*l.w*.25)*dt;l.phi=clamp(l.phi+l.om*dt,-.5,.5)})}

/* ---------- ANTS ----------
   A swarm that never leaves the watch. Each ant is a correlated random walker that stops and starts, smells the
   pheromone under its two antennae and turns toward the stronger side (by Weber's law), and avoids its neighbors.
   Legs run the alternating tripod gait, stride rate climbing with speed. Lengths are in units of the watch: radius 200. */
var AM=(function(){var c=Math.cos(-24*Math.PI/180),s=Math.sin(-24*Math.PI/180),k=.3647/200,a=226*k,b=166*k;return [c*a,s*a,-s*b,c*b,274*.3647-2,638*.3647+421]})();
var AR=193,PG=40,ph=new Float32Array(PG*PG),ph2=new Float32Array(PG*PG),ants=[];
function pget(x,y){var i=Math.floor((x+200)/400*PG),j=Math.floor((y+200)/400*PG);return i<0||j<0||i>=PG||j>=PG?0:ph[j*PG+i]}
(function(){for(var i=0;i<96;i++){var r=Math.sqrt(R())*175,t=rr(0,TAU);
  ants.push({x:r*Math.cos(t),y:r*Math.sin(t),h:rr(0,TAU),v:0,vt:0,sp:rr(15,36),L:i<9?rr(19,24):rr(9,17),g:R(),go:R()<.6,tm:rr(.2,3),turn:0,an:rr(0,9),busy:0})}})();
function antStep(dt){
  var i,j,a,b;
  for(i=0;i<ants.length;i++){a=ants[i];a.tm-=dt;
    if(a.tm<=0){a.go=!a.go;a.tm=a.go?-Math.log(1-R())*3.4+.5:-Math.log(1-R())*2+.3;a.vt=a.go?a.sp*rr(.6,1.5):0;if(!a.go&&R()<.35)a.turn+=rr(-1.6,1.6)}
    a.v+=(a.vt-a.v)*Math.min(1,dt*5);
    var s=a.L*1.2,l=pget(a.x+Math.cos(a.h-.6)*s,a.y+Math.sin(a.h-.6)*s),r=pget(a.x+Math.cos(a.h+.6)*s,a.y+Math.sin(a.h+.6)*s);
    a.turn+=(-a.turn*3.2)*dt+1.5*Math.sqrt(dt)*gauss();
    var om=a.turn+2.3*(r-l)/(r+l+.5),d=Math.hypot(a.x,a.y),near=0;
    for(j=0;j<ants.length;j++)if(j!==i){b=ants[j];var dx=b.x-a.x,dy=b.y-a.y,D=Math.hypot(dx,dy),m=(a.L+b.L)*.72;if(D<m*1.25&&D>.01){var fr=Math.cos(a.h)*dx+Math.sin(a.h)*dy,sd=-Math.sin(a.h)*dx+Math.cos(a.h)*dy;
      if(fr>0){om-=(sd>0?1:-1)*4*(1-D/(m*1.25));near=Math.max(near,1-D/(m*1.25))}if(D<m*.62){var pu=(m*.62-D)*.5*Math.min(1,dt*9)/D;a.x-=dx*pu;a.y-=dy*pu}}}
    if(d>AR-22){var out=Math.cos(a.h)*a.x/d+Math.sin(a.h)*a.y/d,side=Math.cos(a.h)*a.y-Math.sin(a.h)*a.x;if(out>-.15)om-=(side>0?1:-1)*(3+11*(d-AR+22)/22)*(.5+out)}
    if(d>70)om-=.9*(d-70)/120*(Math.cos(a.h)*a.y-Math.sin(a.h)*a.x)/d; // a light pull back toward the swarm
    om=clamp(om,-4.5,4.5);a.om=(a.om||0)+(om-(a.om||0))*Math.min(1,dt*7);om=a.om;a.h+=om*dt*(a.v>3?1:.35);
    var V=a.v*(1-.65*near);a.x+=Math.cos(a.h)*V*dt;a.y+=Math.sin(a.h)*V*dt;d=Math.hypot(a.x,a.y);if(d>AR){a.x*=AR/d;a.y*=AR/d}
    a.V=V;a.g+=dt*(V/(a.L*.95))+Math.abs(om)*dt*.06;a.an+=dt*rr(1.5,4.5);
    var I=Math.floor((a.x+200)/400*PG),J=Math.floor((a.y+200)/400*PG);if(I>=0&&J>=0&&I<PG&&J<PG)ph[J*PG+I]+=dt*.9*V/40;
  }
  var ev=Math.exp(-dt/22),di=.9*dt;for(j=1;j<PG-1;j++)for(i=1;i<PG-1;i++){var k=j*PG+i;ph2[k]=Math.min(4,(ph[k]+di*(ph[k-1]+ph[k+1]+ph[k-PG]+ph[k+PG]-4*ph[k]))*ev)}var t=ph;ph=ph2;ph2=t;
}

/* ---------- FLY ----------
   On the watch it grooms, creeps and waits. In the air it flies straight runs joined by body saccades,
   the quick turns real flies make about twice a second, and it drifts with the wind. */
var fly={m:'sit',hx:603*.3647-2,hy:190*.3647+421,h:2.7,t:rr(18,40),act:'rest',at:1,g:0,x:0,y:0,z:0,vx:0,vy:0,vz:0,hd:0,sac:0,age:0,wing:0,gr:0};
function flyStep(dt){
  var f=fly,o=[0,0];f.t-=dt;f.gr+=dt;
  if(f.m==='sit'){
    f.at-=dt;if(f.at<=0){f.act=R()<.45?'groom':R()<.5?'walk':'rest';f.at=f.act==='walk'?rr(.15,.7):rr(.6,3.5);if(f.act==='walk')f.h+=rr(-1.4,1.4)}
    if(f.act==='walk'){var nx=f.hx+Math.cos(f.h)*13*dt,ny=f.hy+Math.sin(f.h)*13*dt;if(inPoly(m1,nx,ny)&&segDist(m1,nx,ny)>14){f.hx=nx;f.hy=ny;f.g+=dt*4}else f.h+=2.5*dt*(1+R())}
    c1.at(f.hx,f.hy,o);f.x=o[0];f.y=o[1];f.z=0;
    var W=windAt(f.x,f.y,0),sp=Math.hypot(W[0],W[1],W[2]);if(f.t<0&&sp<6||sp>9){f.m='air';f.hd=rr(0,TAU);f.vy=-180;f.vz=rr(60,200);f.vx=0;f.age=0;f.sac=.25;f.stay=rr(4,8)}
  }else{
    f.age+=dt;f.sac-=dt;if(f.sac<=0){f.sac=-Math.log(1-R())*.7+.3;f.hd+=(R()<.5?-1:1)*rr(.9,2.1);f.cl=rr(-90,80)}
    var sp2=165,tx=Math.cos(f.hd)*sp2,tz=Math.sin(f.hd)*sp2*.7,ty=f.cl||0,home=[0,0];c1.at(215,490,home);
    var dx=home[0]-f.x,dy=home[1]-f.y,dz=-f.z,D=Math.hypot(dx,dy,dz);
    if(f.age>f.stay||D>620){var k=Math.min(1,(f.age-f.stay)/2+.4),s=Math.min(230,D*2.2+25);tx=tx*(1-k)+dx/D*s*k;ty=ty*(1-k)+dy/D*s*k;tz=tz*(1-k)+dz/D*s*k}
    if(f.y<120)ty+=140;if(f.y>640)ty-=160;if(f.z<8&&f.age<f.stay)tz+=120;if(f.z>420)tz-=200;
    W=windAt(f.x,f.y,f.z);tx+=W[0]*12;tz+=W[2]*8;
    var q=1-Math.exp(-dt*6);f.vx+=(tx-f.vx)*q;f.vy+=(ty-f.vy)*q;f.vz+=(tz-f.vz)*q;f.x+=f.vx*dt;f.y+=f.vy*dt;f.z=Math.max(0,f.z+f.vz*dt);
    if(f.age>f.stay&&D<16){f.m='sit';f.hx=215;f.hy=490;f.h=Math.atan2(f.vy,f.vx);f.t=rr(30,80);f.act='rest';f.at=.6}
  }
}

/* ---------- CLOCK HANDS ---------- local time, bent over the moving dials */
var W_=[
{c:c1,T:T1,p:[803,242],b:0,m:.84,h:.5,t:9,cap:1,n:[[470,172],[568,112],[694,104],[866,138],[893,312],[905,500],[840,728],[784,560],[768,440],[750,366],[625,322],[505,282]],poly:m1},
{c:c2,T:T3,p:[905,290],b:.03,m:.82,h:.52,t:7,n:[[905,120],[970,160],[1010,225],[988,322],[992,412],[972,515],[926,672],[858,578],[846,478],[838,372],[820,235],[850,165]],poly:m2.concat([[440,167]])},
{c:c3,T:T2,p:[484,270],b:-.13,m:.84,h:.56,t:8,cap:2,n:[[612,412],[522,404],[462,342],[402,296],[290,316],[330,205],[410,165],[480,160],[525,190],[562,232],[610,262],[652,318]],poly:m3}];
function rim(n,a){var i=Math.floor(a),u=a-i,g=function(j){return n[(j+24)%12]},A=g(i-1),B=g(i),C=g(i+1),D=g(i+2);
  return [0,1].map(function(k){return .5*(2*B[k]+(C[k]-A[k])*u+(2*A[k]-5*B[k]+4*C[k]-D[k])*u*u+(3*B[k]-A[k]-3*C[k]+D[k])*u*u*u)})}
var hold=/^(\d+):(\d+)$/.exec(q.get('t')||'');
function hand(w,a,len,fat){
  var r=rim(w.n,a%12),p=w.p,dist=Math.hypot(r[0]-p[0],r[1]-p[1]);len=Math.max(len,Math.min(.8,95/dist));
  var dx=(r[0]-p[0])*len,dy=(r[1]-p[1])*len,L=Math.hypot(dx,dy)||1,cx=p[0]+dx/2-dy*w.b*2,cy=p[1]+dy/2+dx*w.b*2,t=w.t*fat*Math.min(1,.45+L/220),s0=Math.max(.5,1-62*fat/L),pts=[],wd=[],o=[0,0],k=w.T[2];
  for(var i=0;i<=30;i++){var u=i/30,v=1-u,x=(v*v*p[0]+2*v*u*cx+u*u*(p[0]+dx))*k+w.T[0],y=(v*v*p[1]+2*v*u*cy+u*u*(p[1]+dy))*k+w.T[1];
    if(i>1&&!inPoly(w.poly,x,y))break;w.c.at(x,y,o);pts.push(o[0],o[1]);var e=(u-s0)/(1-s0);wd.push(k*(u<s0?t*.3:t*(.3*(1-e)+1.05*Math.pow(Math.sin(Math.PI*Math.pow(e,.62)),1.5))))}
  if(wd.length>4){ribbon(pts.map(function(z,i){return z+(i&1?3.6:-3)}),wd.map(function(z){return z+.6}),[.07,.22,.27,.32]);ribbon(pts,wd,[.125,.1,.1,1])}
}
function drawHands(which){
  var d=new Date();if(hold)d.setHours(+hold[1],+hold[2],0,0);var m=d.getMinutes()+d.getSeconds()/60+d.getMilliseconds()/6e4,h=d.getHours()%12+m/60,w=W_[which],o=[0,0],k=w.T[2];
  hand(w,h,w.h,1.25);hand(w,m/5,w.m,1);
  w.c.at(w.p[0]*k+w.T[0],w.p[1]*k+w.T[1],o);
  if(w.cap===1){disc(o[0],o[1],6.9,6.9,0,[.29,.27,.26,1]);disc(o[0],o[1],4.7,4.7,0,[.56,.53,.5,1]);disc(o[0]-1,o[1]-1.2,3.6,3.3,0,[.72,.69,.65,.6]);disc(o[0],o[1],2.5,2.5,0,[.11,.09,.09,1])}
  if(w.cap===2){disc(o[0],o[1],4.7,3.3,0,[.1,.1,.09,1]);disc(o[0]-1,o[1]-1,1.8,1.1,0,[.49,.48,.49,1])}
}

/* ---------- GL ---------- */
function hex(h){return [parseInt(h.slice(1,3),16)/255,parseInt(h.slice(3,5),16)/255,parseInt(h.slice(5,7),16)/255,1]}
function prog(v,f){var p=gl.createProgram();[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]].forEach(function(s){var h=gl.createShader(s[0]);gl.shaderSource(h,'#version 300 es\nprecision highp float;\n'+s[1]);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(h));gl.attachShader(p,h)});
  ['aP','aU','aC'].forEach(function(n,i){gl.bindAttribLocation(p,i,n)});gl.linkProgram(p);var u={};for(var i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<n;i++){var nm=gl.getActiveUniform(p,i).name;u[nm.replace('[0]','')]=gl.getUniformLocation(p,nm)}return {p:p,u:u}}
var NOISE='uniform float uSeed;float sq(float x){return x*x;}float h2(vec2 p){p=fract(p*vec2(.1031,.1030)+uSeed*.137);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*1.37+p.y*7.1);}'+
'float vn(vec2 p,float per){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=mod(i.x,per),b=mod(i.x+1.,per);return mix(mix(h2(vec2(a,i.y)),h2(vec2(b,i.y)),f.x),mix(h2(vec2(a,i.y+1.)),h2(vec2(b,i.y+1.)),f.x),f.y);}'+
// noise over the full turn: n cells around the circle, seamless behind you
'float pn(float x,float y,float n){return vn(vec2(x/6990.*n,y),n);}'+
'float fb(float x,float y,float n){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*pn(x,y,n);n*=2.;y=y*2.+3.7;a*=.5;}return s/.9375;}';
var QV='in vec2 aP;out vec2 w;uniform vec4 uV;void main(){w=uV.xy+vec2(aP.x*.5+.5,.5-aP.y*.5)*uV.zw;gl_Position=vec4(aP,0.,1.);}';
var bg=prog(QV,NOISE+`
in vec2 w;out vec4 o;uniform float T;uniform vec4 uW;uniform float uPx;
const float WW=6990.,F=1112.5;
vec3 H(int c){return vec3(float((c>>16)&255),float((c>>8)&255),float(c&255))/255.;}
vec3 sky(float x,float y){
  float back=smoothstep(1500.,3300.,abs(mod(x-582.+3495.,WW)-3495.)),t=clamp(y/196.,0.,1.);
  vec3 c=H(0x07688c);c=mix(c,H(0x1380a2),smoothstep(0.,.13,t));c=mix(c,H(0x419fb0),smoothstep(.13,.28,t));c=mix(c,H(0x86b9a6),smoothstep(.28,.42,t));c=mix(c,H(0xbfc893),smoothstep(.42,.56,t));c=mix(c,H(0xdccb88),smoothstep(.56,.72,t));c=mix(c,H(0xe6c68a),smoothstep(.72,.88,t));c=mix(c,H(0xe0cb9b),smoothstep(.88,1.,t));
  if(y<0.)c=mix(c,H(0x043a55),1.-exp(y/420.));
  // behind you: the sun, low behind the mountain whose shadow lies over everything
  float sx=(mod(x-4020.+3495.,WW)-3495.)/F,sy=(y-150.)/F,r=length(vec2(sx,sy*1.15));
  c=mix(c,mix(H(0xf3c46e),H(0xe08f45),smoothstep(.1,.9,r)),back*.95*exp(-r*r*2.6));c+=vec3(.5,.33,.1)*back*exp(-r*r*26.);
  return c;}
vec3 clouds(float x,float y,vec3 c){ // brushed cirrus, sheared and drifting downwind
  float d=uW.x*1.6+T*1.2,a=fb(x-d,y*.045-T*.003,60.),b=fb(x-d*1.5+300.*a,y*.22+T*.004,150.),f=fb(x-d*.7,y*.5,340.);
  c*=1.+(f-.5)*.1*(1.-smoothstep(.7,1.7,uPx));c=mix(c,c*vec3(1.13,1.08,.98)+.02,smoothstep(.5,.78,a*.6+b*.5)*.55);c=mix(c,c*vec3(.88,.95,1.),(1.-smoothstep(.25,.55,b))*.35);return c;}
float sd(float x,float c){return mod(x-c+3495.,WW)-3495.;}
float shore(float x){float a=sd(x,582.)+582.;
  float y=262.;y=mix(242.,261.,smoothstep(290.,560.,a));y=mix(262.,y,smoothstep(200.,290.,a));
  y=mix(y,196.,smoothstep(1720.,1990.,a));y=mix(y,196.,(1.-smoothstep(-1750.,-760.,a)));return y;}
vec3 sea(float x,float y,out float gl){
  float v=max(y-193.,.6),d=2.3*F/v,th=x/F,foot=d*uPx/F*1.2+d*uPx/v*.35;vec2 P=d*vec2(sin(th),cos(th));
  float s=0.,c0=uW.w;
  // wind sea and swell: 18 waves, JONSWAP heights, each running at the speed deep water allows, w*w = g*k
  for(int i=0;i<18;i++){float f=float(i),L=.9*pow(1.32,f),k=6.2832/L,an=(h2(vec2(f,3.))-.5)*2.4+c0,om=sqrt(9.81*k),op=.87*9.81/(max(uW.z,2.5)+3.),S_=exp(-1.25*pow(op/om,4.))*pow(op/om,1.1);
    vec2 D=vec2(sin(an),-cos(an));float at=exp(-sq(k*foot*.42));s+=at*S_*.5*cos(k*dot(D,P)-om*T*.999+6.28*h2(vec2(f,9.)));}
  s*=.34;gl=s;
  float t=clamp((y-194.)/75.,0.,1.);vec3 c=mix(H(0x79bcc2),H(0xa3cdcb),smoothstep(0.,.25,t));c=mix(c,H(0xc5d8d0),smoothstep(.25,.6,t));c=mix(c,H(0xa5c9c9),smoothstep(.6,.85,t));c=mix(c,H(0x86b4b8),smoothstep(.85,1.,t));
  float a=sd(x,582.)+582.;c=mix(c,H(0xe4ece4),.6*exp(-sq((a-430.)/260.))*exp(-sq((y-232.)/17.)));
  float br=fb(x+s*30.,y*.55-T*.05,420.);c*=1.+(br-.5)*.16;
  c+=s*vec3(.34,.33,.3);c+=vec3(.5,.47,.38)*smoothstep(.55,1.2,s+.5*pn(x*1.+T*9.,y*.9+T*.6,2300.))*.5;return c;}
float ridge(float x,float n,float s){return fb(x,s,n)*.6+.4*(1.-abs(2.*pn(x,s+9.,n*2.3)-1.));}
void main(){
  float x=w.x,y=w.y,a=sd(x,582.)+582.;vec3 c;float aa=uPx;
  vec3 sk=sky(x,y);c=clouds(x,y,sk);
  if(y>HZ0){float g;c=sea(x,y,g);}
  // far hills, near hills, and the mountain behind you
  float m=sd(x,4020.);
  float e1=smoothstep(1420.,2300.,a)+(1.-smoothstep(-2000.,-900.,a)),e2=smoothstep(1650.,2700.,a)+(1.-smoothstep(-2350.,-1250.,a));
  float y1=196.-e1*(5.+26.*smoothstep(.25,.8,pn(x,2.,13.))+9.*pn(x,7.,31.)),y2=197.-e2*(2.+17.*pn(x,5.,19.)*pn(x,11.,7.)*2.);
  float rim=exp(-sq(m/900.)),tx=fb(x+y*1.3,y*.12,600.),tz=fb(x-y*.7,y*.35,1300.);
  float sh=shore(x),up=1.-smoothstep(195.5,196.5,y)*step(199.,sh);
  float f1=smoothstep(-aa,aa,y-y1)*step(.001,e1)*up;c=mix(c,mix(H(0x8d8a70),H(0xb59a63),rim)*(.78+.4*tx)*mix(1.,.72,smoothstep(y1,198.,y)),f1);
  c+=f1*rim*vec3(.5,.34,.12)*exp(-max(0.,y-y1)/3.5)*.8;
  float f2=smoothstep(-aa,aa,y-y2)*step(.001,e2)*up;vec3 hc=mix(H(0x6a5730),H(0x2c2014),smoothstep(0.,46.,y-y2))*(.6+.8*tx)*(.85+.3*tz);
  c=mix(c,hc,f2);c+=f2*vec3(.4,.26,.09)*exp(-max(0.,y-y2)/2.5)*(.25+.75*rim)*.7;
  // the beach, with the swash running up it and draining away
  float sw=1.7*sin(T*.71+2.*pn(x,T*.11,90.)*6.)+1.1*sin(T*.43+x*.011+1.)+1.5*(pn(x,T*.35,240.)-.5);sw*=step(sh,255.)+step(255.,sh);float ed=sh+sw*smoothstep(197.,240.,sh);
  float wet=(1.-smoothstep(ed,ed+5.,y))*smoothstep(ed-1.,ed,y);
  float g=smoothstep(-aa,aa,y-ed);
  float u=clamp((y-max(sh-3.,196.))/560.,0.,1.);
  vec3 L=mix(H(0xb06c14),H(0x8a5813),smoothstep(0.,.03,u));L=mix(L,H(0x664612),smoothstep(.03,.09,u));L=mix(L,H(0x533b12),smoothstep(.09,.2,u));L=mix(L,H(0x33240f),smoothstep(.2,.3,u));L=mix(L,H(0x1d150e),smoothstep(.3,.42,u));L=mix(L,H(0x150f0d),smoothstep(.42,.7,u));L=mix(L,H(0x0f0b0b),smoothstep(.7,1.,u));
  L=mix(L,L*vec3(1.15,1.12,1.),.5*exp(-sq((a-690.)/520.)-sq((y-330.)/40.)));L=mix(L,H(0x1b120c),.7*exp(-sq((a-560.)/110.)-sq((y-420.)/95.)));L=mix(L,H(0x130e0c),.8*exp(-sq((a-1120.)/180.)-sq((y-430.)/75.)));
  float away=smoothstep(1500.,2800.,abs(a-582.));L=mix(L,L*vec3(.62,.58,.62),away*exp(-max(0.,y-196.)/170.));
  L=mix(L,max(L,vec3(.155,.105,.062)*(1.1-.55*u)),away*.85);L+=vec3(.62,.34,.1)*away*exp(-sq(m/(150.+(y-196.)*1.5)))*exp(-max(0.,y-196.)/120.)*.55;
  float q=max(y-190.,2.),st=fb(x,y*.35+40./q*9.,700.),s2=fb(x,pow(q,.62)*3.1,260.),s3=pn(x,y*1.1,2600.);L*=.8+.24*st+.17*s2;L+=vec3(.16,.08,.03)*smoothstep(.72,.98,s3)*smoothstep(.45,.75,s2)*.5;
  L=mix(L,L*.62,wet*.8);c=mix(c,L,g);c+=vec3(.5,.52,.48)*(1.-g)*smoothstep(ed-2.4,ed-.4,y)*smoothstep(200.,240.,sh)*(.25+.5*pn(x,T*.5,900.));
  o=vec4(clamp(c,0.,1.),1.);}
`.replace('HZ0','194.'));
var SV='in vec2 aP;in vec2 aU;in float aC;out vec2 u;out float s;out vec2 w;uniform vec4 uV;uniform float uO;void main(){u=aU;s=aC;w=aP;vec2 c=(aP+vec2(uO,0.)-uV.xy)/uV.zw;gl_Position=vec4(c.x*2.-1.,1.-c.y*2.,0.,1.);}';
var sp=prog(SV,NOISE+`in vec2 u;in float s;in vec2 w;out vec4 o;uniform sampler2D tx;uniform float uR,T;uniform vec4 uB;
void main(){vec2 p=u;if(uR>0.){float wl=w.x<900.?221.+(w.x-692.)*.075:238.;wl=min(wl,238.5);float d=w.y-wl;if(d>0.){ // what the water reflects, broken by its slope
  float n=(pn(w.x,w.y*.5-T*.9,1500.)-.5)+.6*(pn(w.x+T*14.,w.y*1.1+T*.5,3000.)-.5);p.x+=n*min(d,14.)*.55/uB.z;p.y+=(pn(w.x,w.y*.3+T*.6,500.)-.5)*min(d,12.)*.16/uB.w;}}
 vec4 c=texture(tx,p);float l=s;c.rgb*=min(l,1.);if(l>1.)c.rgb+=c.rgb*(l-1.);o=c;}`);
var cp=prog('in vec2 aP;in vec4 aC;out vec4 c;uniform vec4 uV;uniform float uO;void main(){c=aC;vec2 q=(aP+vec2(uO,0.)-uV.xy)/uV.zw;gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0.,1.);}','in vec4 c;out vec4 o;void main(){o=vec4(c.rgb*c.a,c.a);}');
// through the door: the same plain, twelve hours away, under the moon as it is tonight
var nt=prog('in vec2 aP;out vec2 w;uniform vec4 uV,uK;void main(){w=uK.xy+(aP*.5+.5)*uK.zw;vec2 c=(w-uV.xy)/uV.zw;gl_Position=vec4(c.x*2.-1.,1.-c.y*2.,0.,1.);}',NOISE+`in vec2 w;out vec4 o;uniform vec4 uK;uniform float T,uM;
void main(){vec2 p=w-uK.xy;float y=p.y+uK.y;vec3 c=mix(vec3(.012,.03,.085),vec3(.10,.19,.30),smoothstep(130.,194.,y));
 if(y<194.){vec2 g=floor(w/5.),f=fract(w/5.)-.5;float h=h2(g+3.);if(h>.72){vec2 q=f-(vec2(h2(g+9.),h2(g+17.))-.5)*.6;c+=vec3(.9,.95,1.)*exp(-dot(q,q)*110.)*(.35+.65*h2(g+23.))*(.7+.3*sin(T*(1.+3.*h)+h*90.));}
  c+=vec3(.10,.12,.17)*smoothstep(.45,.8,fb(w.x*3.+w.y*5.,w.y*.05,900.))*.6;
  vec2 d=(p-vec2(92.,26.))/8.5;float r=length(d);if(r<1.){float z=sqrt(1.-r*r);vec3 n=vec3(d.x,-d.y,z);float l=dot(n,vec3(sin(uM),0.,-cos(uM)));c=mix(c,vec3(.96,.95,.86)*(.82+.18*vn(d*4.,99.)),smoothstep(-.05,.12,l)*(1.-smoothstep(.9,1.,r)));c+=.03*(1.-smoothstep(.9,1.,r));}
  c+=vec3(.25,.3,.36)*exp(-max(0.,r-1.)*.9)*(.5-.5*cos(uM))*.5;}
 else{float t=(y-194.)/236.;c=mix(vec3(.13,.20,.28),vec3(.025,.045,.075),smoothstep(0.,.7,t));c*=.8+.5*fb(w.x*2.,y*.3,700.);
  c+=vec3(.20,.25,.30)*(.5-.5*cos(uM))*exp(-sq((p.x-92.)/(8.+t*40.)))*exp(-t*2.)*.6;}
 // someone out there carries a lamp, and it never comes any closer
 vec2 l=p-vec2(38.+7.*sin(T*.05),70.);c+=vec3(1.,.66,.26)*(exp(-dot(l,l)/2.2)+.28*exp(-dot(l,l)/90.))*(.86+.14*sin(T*7.+sin(T*3.)));if(abs(l.x+2.6)<1.&&l.y>-5.&&l.y<4.)c*=.25;
 float e=min(p.x,uK.z-p.x);c*=mix(.45,1.,smoothstep(0.,12.,e));o=vec4(c,1.);}`);
var fin=prog(QV,NOISE+`in vec2 w;out vec4 o;void main(){ // canvas weave and grain, which stay with the frame
 vec2 p=w;float px=fwidth(p.x),wv=(1.-smoothstep(.6,1.1,px));float weave=wv*(step(.5,fract(p.x/2.4))-.5)*.022-wv*(step(.5,fract(p.y/2.4))-.5)*.026;float g=(h2(floor(p/max(px,.6))+.5)-.5)*.05+(vn(p*.9,9999.)-.5)*.05;
 vec2 e=min(p,vec2(1165.,843.)-p);float v=1.-.28*exp(-min(e.x,e.y)/9.);o=vec4(vec3(.5*v*(1.+weave*2.+g*2.)),1.);}`);
var quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
var vq=gl.createVertexArray();gl.bindVertexArray(vq);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
function Mesh(n,idx){var m=this;m.n=n;m.d=new Float32Array(n*5);m.vao=gl.createVertexArray();gl.bindVertexArray(m.vao);m.b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,m.b);gl.bufferData(gl.ARRAY_BUFFER,m.d.byteLength,gl.DYNAMIC_DRAW);
  [[0,2,0],[1,2,8],[2,1,16]].forEach(function(a){gl.enableVertexAttribArray(a[0]);gl.vertexAttribPointer(a[0],a[1],gl.FLOAT,false,20,a[2])});
  m.i=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.i);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(idx),gl.STATIC_DRAW);m.c=idx.length;gl.bindVertexArray(null)}
Mesh.prototype.up=function(){gl.bindBuffer(gl.ARRAY_BUFFER,this.b);gl.bufferSubData(gl.ARRAY_BUFFER,0,this.d)};
function gridMesh(b,nx,ny){var id=[],j,i;for(j=0;j<ny;j++)for(i=0;i<nx;i++){var a=j*(nx+1)+i;id.push(a,a+1,a+nx+2,a,a+nx+2,a+nx+1)}var m=new Mesh((nx+1)*(ny+1),id);
  for(j=0;j<=ny;j++)for(i=0;i<=nx;i++){var k=(j*(nx+1)+i)*5;m.d[k]=b[0]+b[2]*i/nx;m.d[k+1]=b[1]+b[3]*j/ny;m.d[k+2]=i/nx;m.d[k+3]=j/ny;m.d[k+4]=1}m.home=m.d.slice();m.up();return m}
var B=S.boxes,mesh={cliffs:gridMesh(B.cliffs,1,1),table:gridMesh(B.table,1,1),tree:gridMesh(B.tree,1,1),sleeper:gridMesh(B.sleeper,30,20),giant:gridMesh(B.giant,50,1),door:gridMesh(B.door,1,1),chest:gridMesh(B.chest,1,1),cypress:gridMesh(B.cypress,2,14),stones:gridMesh(B.stones,1,1),bob:gridMesh(B.bob,1,1),glass0:gridMesh(B.glass0,1,1),glass1:gridMesh(B.glass1,1,1),boat:gridMesh(B.boat,1,1)},tex={},left=0;
[['w1',c1],['w2f',c2],['w2b',c2b],['w3',c3],['sail',c5]].forEach(function(a){var c=a[1],m=new Mesh(c.n,c.tri);for(var i=0;i<c.n;i++){m.d[i*5+2]=(c.hx0[i]-c.b[0])/c.b[2];m.d[i*5+3]=(c.hy0[i]-c.b[1])/c.b[3]}mesh[a[0]]=m;c.mesh=m});
gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
Object.keys(B).forEach(function(n){left++;var im=new Image();im.onload=function(){var t=tex[n]=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  var an=gl.getExtension('EXT_texture_filter_anisotropic');if(an)gl.texParameterf(gl.TEXTURE_2D,an.TEXTURE_MAX_ANISOTROPY_EXT,4);if(!--left)start()};im.src='layers/'+n+'.webp?v=1'});
// flat-colored shapes, batched
var bv=new Float32Array(6*90000),bn=0,bvao=gl.createVertexArray(),bb=gl.createBuffer();gl.bindVertexArray(bvao);gl.bindBuffer(gl.ARRAY_BUFFER,bb);gl.bufferData(gl.ARRAY_BUFFER,bv.byteLength,gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,24,0);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,4,gl.FLOAT,false,24,8);gl.bindVertexArray(null);
function vx(x,y,c,a){var k=bn*6;if(k+6>bv.length)return;bv[k]=x;bv[k+1]=y;bv[k+2]=c[0];bv[k+3]=c[1];bv[k+4]=c[2];bv[k+5]=a===undefined?c[3]:a;bn++}
function ribbon(p,w,c){var n=p.length/2,lx,ly,rx,ry;for(var i=0;i<n;i++){var a=Math.max(0,i-1)*2,b=Math.min(n-1,i+1)*2,tx=p[b]-p[a],ty=p[b+1]-p[a+1],L=Math.hypot(tx,ty)||1,h=w[i],X=p[i*2],Y=p[i*2+1],x1=X-ty/L*h,y1=Y+tx/L*h,x2=X+ty/L*h,y2=Y-tx/L*h;
  if(i){vx(lx,ly,c);vx(rx,ry,c);vx(x1,y1,c);vx(rx,ry,c);vx(x2,y2,c);vx(x1,y1,c)}lx=x1;ly=y1;rx=x2;ry=y2}}
var CS=[];for(var i_=0;i_<=14;i_++)CS.push([Math.cos(i_/14*TAU),Math.sin(i_/14*TAU)]);
function disc(x,y,a,b,r,c,soft){var k=Math.cos(r),s=Math.sin(r);for(var i=0;i<14;i++){var p=CS[i],q=CS[i+1];vx(x,y,c);vx(x+p[0]*a*k-p[1]*b*s,y+p[0]*a*s+p[1]*b*k,c,soft?0:undefined);vx(x+q[0]*a*k-q[1]*b*s,y+q[0]*a*s+q[1]*b*k,c,soft?0:undefined)}}
function ell(x,y,a,b,c,ce){for(var i=0;i<44;i++){var p=i/44*TAU,q=(i+1)/44*TAU;vx(x,y,ce||c);vx(x+Math.cos(p)*a,y+Math.sin(p)*b,c);vx(x+Math.cos(q)*a,y+Math.sin(q)*b,c)}}
function flush(c){if(!bn)return;gl.useProgram(cp.p);gl.uniform4f(cp.u.uV,view.x,view.y,VW,VH);gl.uniform1f(cp.u.uO,off(c===undefined?320:c));gl.bindVertexArray(bvao);gl.bindBuffer(gl.ARRAY_BUFFER,bb);gl.bufferSubData(gl.ARRAY_BUFFER,0,bv,0,bn*6);gl.drawArrays(gl.TRIANGLES,0,bn);bn=0}

function drawAnts(){
  var M=AM,X=function(x,y){return x*M[0]+y*M[2]+M[4]},Y=function(x,y){return x*M[1]+y*M[3]+M[5]},blk=[.045,.03,.028,1],leg=[.08,.04,.025,.95],sh=[.22,.07,.01,.4];
  function el(a,f,s,l,w,c,soft){ // an ellipse in the ant's own frame, laid on the watch's tilted face
    var ch=Math.cos(a.h),sn=Math.sin(a.h),x0=a.x+ch*f-sn*s,y0=a.y+sn*f+ch*s;for(var i=0;i<14;i++){var p=CS[i],q=CS[i+1],ax=p[0]*l,ay=p[1]*w,bx=q[0]*l,by=q[1]*w;
      var x1=x0+ch*ax-sn*ay,y1=y0+sn*ax+ch*ay,x2=x0+ch*bx-sn*by,y2=y0+sn*bx+ch*by;vx(X(x0,y0),Y(x0,y0),c);vx(X(x1,y1),Y(x1,y1),c,soft?0:undefined);vx(X(x2,y2),Y(x2,y2),c,soft?0:undefined)}}
  function ln(a,p,w,c){var ch=Math.cos(a.h),sn=Math.sin(a.h),o=[],W=[];for(var i=0;i<p.length;i+=2){var x=a.x+ch*p[i]-sn*p[i+1],y=a.y+sn*p[i]+ch*p[i+1];o.push(X(x,y),Y(x,y));W.push(w*(1-.5*i/p.length))}ribbon(o,W,c)}
  ants.forEach(function(a){var L=a.L;el(a,-L*.1+3,4,L*1.05,L*.6,sh,1)});
  ants.forEach(function(a){var L=a.L,st=L*.62*Math.min(1,.25+(a.V||0)/30);
    for(var i=0;i<6;i++){var side=i<3?-1:1,k=i%3,g=(a.g+(((k+(i<3?0:1))&1)?.5:0))%1,sw=g<.5?1-4*g:-1+4*(g-.5),lift=g<.5?0:Math.sin((g-.5)*TAU),fx=[.78,.02,-.72][k]*L+sw*st*.5,fy=side*L*([.72,.95,.9][k]-.12*lift),hx=[.2,.02,-.14][k]*L,kx=(hx+fx)/2+[.12,.02,-.12][k]*L,ky=side*L*([.5,.56,.52][k]+.1*lift);
      ln(a,[hx,side*L*.08,kx,ky,fx,fy],.62,leg)}
    var t=a.an;ln(a,[L*.52,-L*.07,L*.78,-L*(.3+.1*Math.sin(t)),L*(1.12+.06*Math.sin(t*.7)),-L*(.26+.2*Math.sin(t*1.3))],.5,leg);ln(a,[L*.52,L*.07,L*.78,L*(.3+.1*Math.cos(t*1.1)),L*(1.12+.06*Math.cos(t*.8)),L*(.26+.2*Math.cos(t*.9))],.5,leg);
    el(a,-L*.42,0,L*.43,L*.285,blk);el(a,L*.07,0,L*.2,L*.125,blk);el(a,L*.42,0,L*.2,L*.175,blk);
    // highlights stay on the lit side whichever way the ant faces
    var c=Math.cos(a.h),s=Math.sin(a.h),u=-.1*L,v=-.13*L;el(a,-L*.42+u*c+v*s,-u*s+v*c,L*.085,L*.055,[.87,.89,.9,.92]);el(a,L*.42+(u*c+v*s)*.5,(-u*s+v*c)*.5,L*.045,L*.035,[.8,.82,.84,.8])});
}
function drawFly(){var f=fly,s=F/(F-f.z)*1.12,x=f.x,y=HZ+(f.y-HZ)*s/1.12,h=f.m==='sit'?f.h:Math.atan2(f.vy*.4,f.vx||1),c=Math.cos(h),n=Math.sin(h);
  function P(a,b){return [x+(c*a-n*b)*s,y+(n*a+c*b)*s]}function l(p,w,col){var o=[],W=[];for(var i=0;i<p.length;i+=2){var z=P(p[i],p[i+1]);o.push(z[0],z[1]);W.push(w*s)}ribbon(o,W,col)}function e(a,b,l_,w_,r,col,so){var z=P(a,b);disc(z[0],z[1],l_*s,w_*s,h+r,col,so)}
  if(f.m==='sit'){var z=[x-15,y+6];disc(z[0],z[1],17,7,-.15,[.05,.3,.38,.55],1);
    for(var i=0;i<6;i++){var sd=i<3?-1:1,k=i%3,ph_=f.act==='walk'?Math.sin((f.g+((i+(i>2?1:0))&1)*.5)*TAU)*1.6:0,fx=[7,0,-7][k]+ph_,fy=sd*[6.5,9,8][k];
      if(f.act==='groom'&&k===0){fx=9.5+.9*Math.sin(f.gr*34);fy=sd*(1.1+.9*Math.sin(f.gr*34+sd))}l([[2.4,0,-2][k],sd*1.6,([2.4,0,-2][k]+fx)/2+.6,sd*Math.abs(fy)*.75+sd*.6,fx,fy],.36,[.07,.08,.09,1])}
    e(-3.2,0,4.6,2.7,0,[.13,.16,.18,1]);e(2,0,2.9,2.6,0,[.1,.12,.13,1]);e(5.6,0,2.2,2.5,0,[.07,.08,.09,1]);e(6,-1.5,1,.9,0,[.36,.12,.08,1]);e(6,1.5,1,.9,0,[.36,.12,.08,1]);e(1.5,-.9,1,.6,0,[.68,.72,.73,.8]);
    e(-5,-3.1,7,2.3,.32,[.42,.52,.56,.62]);e(-5,3.1,7,2.3,-.32,[.5,.53,.42,.55]);
  }else{e(-3,0,4.2,2.3,.1,[.13,.16,.18,1]);e(2,0,2.9,2.6,0,[.1,.12,.13,1]);e(5.4,0,2,2.3,0,[.07,.08,.09,1]);
    for(i=0;i<5;i++){var b=rr(-1,1);e(-.5,-4.6+b*.8,2.6,7.2,b*.75,[.6,.68,.7,.15]);e(-.5,4.6+b*.8,2.6,7.2,b*.75,[.6,.68,.7,.15])}}
}
function drawLashes(){var o=[0,0];lash.forEach(function(l){var s=Math.sin(l.phi),c=Math.cos(l.phi),s2=Math.sin(l.phi*.4),c2=Math.cos(l.phi*.4);bodyMove(l.a[0],l.a[1],o);var ax=o[0],ay=o[1],cx=l.c[0]-l.a[0],cy=l.c[1]-l.a[1],bx=l.b[0]-l.a[0],by=l.b[1]-l.a[1],
  px=ax+cx*c2-cy*s2,py=ay+cx*s2+cy*c2,qx=ax+bx*c-by*s,qy=ay+bx*s+by*c,p=[],w=[];for(var i=0;i<=14;i++){var u=i/14,v=1-u;p.push(v*v*ax+2*v*u*px+u*u*qx,v*v*ay+2*v*u*py+u*u*qy);w.push(.72*(1-.72*u))}ribbon(p,w,l.col)})}

/* ---------- LOOKING ---------- drag the frame, turn the phone, or use the arrow keys. Nothing else responds. */
var view={x:0,y:0},vel=[0,0],target=null,drag=null,lean=[0,0],keys={};
if(q.get('x'))view.x=+q.get('x');if(q.get('y'))view.y=+q.get('y');
function off(c){return Math.round((view.x+VW/2-c)/WW)*WW}
var YU=-430,YD=130;
addEventListener('pointerdown',function(e){if(e.button)return;drag={x:e.clientX,y:e.clientY,id:e.pointerId};vel=[0,0];document.body.classList.add('dragging');ask()});
addEventListener('pointermove',function(e){if(!drag||e.pointerId!==drag.id)return;var k=VW/cv.clientWidth*1.35,dx=(e.clientX-drag.x)*k,dy=(e.clientY-drag.y)*k;drag.x=e.clientX;drag.y=e.clientY;view.x+=dx;view.y+=dy;if(gyro.on)gyro.ox+=dx,gyro.oy+=dy;vel[0]=vel[0]*.6+dx*.4*60;vel[1]=vel[1]*.6+dy*.4*60;drag.t=performance.now();seen()});
function up(e){if(drag&&(!e||e.pointerId===drag.id)){if(performance.now()-(drag.t||0)>90)vel=[0,0];drag=null;document.body.classList.remove('dragging')}}
addEventListener('pointerup',up);addEventListener('pointercancel',up);
addEventListener('keydown',function(e){if(/^Arrow/.test(e.key)){keys[e.key]=1;e.preventDefault();seen()}});addEventListener('keyup',function(e){delete keys[e.key]});addEventListener('blur',function(){keys={};up()});
// Phone as window: the direction the back of the phone points is the direction you look
var gyro={on:false,ox:0,oy:0,yaw:null,pit:0,acc:0,tx:0,ty:0},touch=matchMedia('(pointer: coarse)').matches,hint=document.getElementById('hint'),asked=false;
function orient(e){if(e.alpha===null||e.beta===null)return;var r=Math.PI/180,a=e.alpha*r,b=e.beta*r,g=e.gamma*r,
    x=-(Math.cos(a)*Math.sin(g)+Math.sin(a)*Math.sin(b)*Math.cos(g)),y=-(Math.sin(a)*Math.sin(g)-Math.cos(a)*Math.sin(b)*Math.cos(g)),z=-Math.cos(b)*Math.cos(g),hor=Math.hypot(x,y),yaw=Math.atan2(x,y),pit=Math.asin(clamp(z,-1,1));
  if(gyro.yaw===null){gyro.yaw=yaw;gyro.pit=pit;gyro.acc=0;gyro.ox=view.x;gyro.oy=view.y;gyro.on=true}
  if(hor>.12){var d=yaw-gyro.yaw;d-=Math.round(d/TAU)*TAU;gyro.acc+=d;gyro.yaw=yaw}
  gyro.tx=gyro.acc*F;gyro.ty=-(pit-gyro.pit)*F;if(Math.abs(gyro.tx)>220)seen()}
function listen(){addEventListener('deviceorientation',orient)}
function ask(){if(asked||!window.DeviceOrientationEvent||!touch)return;if(typeof DeviceOrientationEvent.requestPermission!=='function'){asked=true;return}}
if(touch&&window.DeviceOrientationEvent){if(typeof DeviceOrientationEvent.requestPermission==='function'){addEventListener('click',function c(){removeEventListener('click',c);asked=true;DeviceOrientationEvent.requestPermission().then(function(s){if(s==='granted'){listen();hint.textContent='Turn to look around'}else hint.textContent='Drag the frame to look around'}).catch(function(){hint.textContent='Drag the frame to look around'})});hint.textContent='Tap once, then turn to look around'}else{listen();hint.textContent='Turn, or drag the frame, to look around'}}
var moved=0;function seen(){if(++moved===40)hint.classList.add('gone')}
function look(dt){
  var kx=(keys.ArrowRight?1:0)-(keys.ArrowLeft?1:0),ky=(keys.ArrowDown?1:0)-(keys.ArrowUp?1:0),px=view.x;
  if(kx||ky){vel[0]+=(kx*900-vel[0])*Math.min(1,dt*5);vel[1]+=(ky*500-vel[1])*Math.min(1,dt*5)}
  if(!drag){var fr=Math.exp(-dt*2.6),mx=vel[0]*dt,my=vel[1]*dt;vel[0]*=fr;vel[1]*=fr;if(gyro.on){gyro.ox+=mx;gyro.oy+=my}else{view.x+=mx;view.y+=my}}
  if(gyro.on){var s=1-Math.exp(-dt*16);view.x+=(gyro.ox+gyro.tx-view.x)*s;view.y+=(gyro.oy+gyro.ty-view.y)*s;if(view.y<YU){gyro.oy+=YU-view.y;}if(view.y>YD){gyro.oy+=YD-view.y}}
  if(view.y<YU){view.y+=(YU-view.y)*Math.min(1,dt*10);}if(view.y>YD)view.y+=(YD-view.y)*Math.min(1,dt*10);view.y=clamp(view.y,YU-60,YD+40);
  var l=gyro.on&&!drag?0:1;lean[0]+=(clamp((drag?vel[0]:vel[0]*.6)*.011,-16,16)*l-lean[0])*Math.min(1,dt*7);lean[1]+=(clamp(vel[1]*.011,-10,10)*l-lean[1])*Math.min(1,dt*7);
  frame.style.transform='translate('+lean[0].toFixed(2)+'px,'+lean[1].toFixed(2)+'px) rotate('+(lean[0]*.022).toFixed(3)+'deg)';
}

/* ---------- BEHIND YOU ----------
   The mountain that shades the painting is someone asleep. In front of them: a door with the other half of the day behind it,
   a chest that keeps a sea, a cypress that tells the hour, an egg swinging on a cord, a glass that runs the real hour,
   and a boat whose sail half remembers the picture you came from. */
var HR=function(){var d=new Date();if(hold)d.setHours(+hold[1],+hold[2],0,0);return d.getHours()+d.getMinutes()/60+(hold?0:(d.getSeconds()+d.getMilliseconds()/1e3)/3600)};
function seen_(x0,x1){var o=off((x0+x1)/2);return x1+o>view.x-40&&x0+o<view.x+VW+40}
function mix3(a,b,t){return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t,(a[3]===undefined?1:a[3])*(1-t)+(b[3]===undefined?1:b[3])*t]}
function quad4(x0,ya0,yb0,x1,ya1,yb1,ca,cb){vx(x0,ya0,ca);vx(x1,ya1,ca);vx(x0,yb0,cb);vx(x1,ya1,ca);vx(x1,yb1,cb);vx(x0,yb0,cb)}
// the far sleeper breathes about five times a minute; the breath is mist, lit by the sun behind the mouth
var far={p:0,T:12,v:0,puff:[]};
function farStep(dt){far.p+=dt/far.T;if(far.p>=1){far.p-=1;far.T=clamp(12+1.5*gauss(),9,16)}var p=far.p;far.v=p<.42?.5-.5*Math.cos(Math.PI*p/.42):p<.9?.5+.5*Math.cos(Math.PI*(p-.42)/.48):0;
  if(p>.44&&p<.8&&R()<dt*9)far.puff.push({x:4028+rr(-3,3),y:89,vx:rr(-3,3),vy:rr(-13,-7),a:0,L:rr(7,12),r:rr(3,5)});
  for(var i=far.puff.length;i--;){var q=far.puff[i];q.a+=dt;if(q.a>q.L){far.puff.splice(i,1);continue}var W=windAt(q.x,q.y,0);q.vx+=(W[0]*9+4-q.vx)*dt*.35;q.vy+=(-3.5-q.vy)*dt*.3;q.x+=q.vx*dt;q.y+=q.vy*dt;q.r+=dt*3.1}}
function drawGiant(){var m=mesh.giant,h=m.home,d=m.d;for(var i=0;i<m.n;i++){var k=i*5,x=h[k]-3270;d[k+1]=h[k+1]-(h[k+3]<.5?far.v*(4.2*Math.exp(-sqr((x-340)/190))+1.1*Math.exp(-sqr((x-850)/260))):0)}m.up();sprite('giant');
  far.puff.forEach(function(q){var t=q.a/q.L;disc(q.x,q.y,q.r*1.5,q.r,0,[1,.86,.6,.2*Math.min(1,t*7)*(1-t)],1)});flush(4020)}
function sqr(x){return x*x}
// the cypress: a damped mast in the wind. Its shadow is the hour hand, and twelve stones are the dial
var cyp={x:0,v:0};
function cypStep(dt){var W=windAt(3130,200,0);cyp.v+=(-9.5*cyp.x-1.5*cyp.v+(W[0]+W[2]*.35)*Math.hypot(W[0],W[2])*26)*dt;cyp.x=clamp(cyp.x+cyp.v*dt,-40,40)}
function drawDial(){var i,D=S.dial,a=HR()%12/12*TAU,sa=Math.sin(a),ca=-Math.cos(a);sprite('stones');
  [[1.3,.3],[1,.42],[.7,.5]].forEach(function(q){var p=[],w=[];for(var i=0;i<=24;i++){var t=i/24;p.push([D[0]+sa*t*D[2]*.97+(cyp.x*.5)*t*t,D[1]-4+ca*t*D[3]*.97]);w.push((2.2+(t>.08?15*Math.pow(Math.sin(Math.PI*Math.min(1,(t-.08)/.92*.9+.1)),.7)*(1-.5*t):0))*q[0])}
    var c=[.03,.018,.02,q[1]];for(i=0;i<24;i++){var ux=Math.cos(a),uy=Math.sin(a)*D[3]/D[2],A=p[i],B_=p[i+1],e=w[i],f=w[i+1];
      vx(A[0]-ux*e,A[1]-uy*e-Math.abs(sa)*e*.1,c);vx(A[0]+ux*e,A[1]+uy*e+Math.abs(sa)*e*.1,c);vx(B_[0]-ux*f,B_[1]-uy*f-Math.abs(sa)*f*.1,c);vx(A[0]+ux*e,A[1]+uy*e+Math.abs(sa)*e*.1,c);vx(B_[0]+ux*f,B_[1]+uy*f+Math.abs(sa)*f*.1,c);vx(B_[0]-ux*f,B_[1]-uy*f-Math.abs(sa)*f*.1,c)}});flush(3130);
  var m=mesh.cypress,h=m.home,d=m.d;for(i=0;i<m.n;i++){var k=i*5,t=1-h[k+3];d[k]=h[k]+cyp.x*t*t+1.3*t*Math.sin(T*1.9+t*5)*Math.min(1,Math.abs(cyp.v)*.05+.25)}m.up();sprite('cypress')}
// the pendulum: sixteen meters of cord, so eight seconds a swing. Its plane turns 10.1 degrees an hour, as Foucault's would at Cadaqués, and the sand keeps the day's lines
var pen={th:.072,w:0};
function penStep(dt){var n=4;dt/=n;while(n--){pen.w-=9.81/16.1*Math.sin(pen.th)*dt;pen.th+=pen.w*dt}var E=.5*pen.w*pen.w+9.81/16.1*(1-Math.cos(pen.th)),E0=9.81/16.1*(1-Math.cos(.072));pen.w*=1+(E0-E)/E0*.0005}
function drawPen(){var cx=3640,cy=474,H=HR(),ps=H*10.1*Math.PI/180,i;
  for(i=0;i<=Math.min(48,Math.floor(H*3));i++){var a=(H-i/3)*10.1*Math.PI/180,al=.5*(1-i/50),c=Math.cos(a)*142,s=Math.sin(a)*30;ribbon([cx-c,cy-s,cx,cy,cx+c,cy+s],[.2,1.5,.2],[.05,.03,.025,al]);ribbon([cx-c,cy-s-1.6,cx,cy-1.8,cx+c,cy+s-1.6],[.1,.6,.1],[.75,.48,.22,al*.5])}
  var X=1930*Math.sin(pen.th),x=cx+X*Math.cos(ps),z=X*Math.sin(ps),y=cy-9-1930*(1-Math.cos(pen.th))+z*.21,k=1+z/900;
  disc(x-16,cy+z*.21+4,40*k,8*k,0,[.03,.018,.02,.75],1);flush(3640);
  var an=Math.atan2(x-cx,1930),sn=Math.sin(an),cs=Math.cos(an),m=mesh.bob,d=m.d,hm=m.home,o=[0,0];
  for(i=0;i<4;i++){var u=(hm[i*5+2]*100-54)*k,v=(hm[i*5+3]*140-132)*k;d[i*5]=x+u*cs+v*sn*-1;d[i*5+1]=y+v*cs+u*sn*-1}m.up();
  var tx=x-4*k+124*k*sn*1,ty=y-123*k;ribbon([cx,-1500,(cx+tx)/2,(ty-1500)/2,tx,ty],[.7,.75,.8],[.16,.1,.07,.95]);ribbon([cx+.8,-1500,(cx+tx)/2+.8,(ty-1500)/2,tx+.8,ty],[.25,.25,.28],[1,.78,.45,.8]);flush(3640);
  B.bob[0]=3590;B.bob[1]=0;sprite('bob')}
// the glass: what is left above is what is left of this hour. When the hour ends the sand climbs back, in eight seconds
var GL=S.glass,GX=4180,GY=160,gq=-1,gu=0,gd=0,grains=[];
function sideY(a,x,up){for(var i=0;i<a.length-1;i++){var p=a[i],q=a[i+1];if((p[0]-x)*(q[0]-x)<=0&&p[0]!==q[0])return p[1]+(q[1]-p[1])*(x-p[0])/(q[0]-p[0])}return null}
var UC=[],LC=[];(function(){for(var x=86;x<=213;x+=3){var y=x<150?sideY(GL[0].slice(1),x):sideY(GL[1].slice(2),x);if(y===null)y=84;if(x>143&&x<157)y=206;UC.push([x,Math.min(y-3,204)])}
  for(x=44;x<=260;x+=3){y=x<150?sideY(GL[2],x):sideY(GL[3].slice(0,8),x);if(y===null)y=212;LC.push([x,Math.max(y+4,212)])}})();
function upArea(l){var a=0;UC.forEach(function(c){var s=l+Math.max(0,16-Math.abs(c[0]-150)*.5);a+=Math.max(0,c[1]-s)*(30+Math.abs(c[1]-206)*.5)});return a}
function dnArea(l){var a=0;LC.forEach(function(c){var s=Math.max(c[1],l+Math.abs(c[0]-150)*.62);a+=Math.max(0,397-s)*100});return a}
function solve(f,t,lo,hi){for(var i=0;i<18;i++){var m=(lo+hi)/2;if(f(m)>t)lo=m;else hi=m}return lo}
function drawGlass(dt){var h=HR()%1,s=h*3600,q=s<8&&!hold?1-ss(0,8,s):h;if(Math.abs(q-gq)>2e-5){gq=q;gu=solve(upArea,upArea(74)*(1-q),60,206);gd=solve(dnArea,dnArea(286)*q,230,398)}
  sprite('glass0');var lit=[.93,.68,.36,1],mid=[.72,.47,.22,1],dk=[.3,.17,.09,1],i;
  for(i=0;i<UC.length-1;i++){var A=UC[i],C=UC[i+1],a=gu+Math.max(0,16-Math.abs(A[0]-150)*.5),b=gu+Math.max(0,16-Math.abs(C[0]-150)*.5);if(a<A[1]||b<C[1]){var t=(A[0]-86)/127;quad4(GX+A[0],GY+Math.min(a,A[1]),GY+A[1],GX+C[0],GY+Math.min(b,C[1]),GY+C[1],mix3(mid,lit,t),mix3(dk,mid,t))}}
  for(i=0;i<LC.length-1;i++){A=LC[i];C=LC[i+1];a=Math.max(A[1],gd+Math.abs(A[0]-150)*.62);b=Math.max(C[1],gd+Math.abs(C[0]-150)*.62);if(a<397||b<397){t=A[0]<150?.12:.95;quad4(GX+A[0],GY+Math.min(a,397),GY+397,GX+C[0],GY+Math.min(b,397),GY+397,mix3(mid,lit,t),mix3(dk,mid,t*.7))}}
  if(1-q>.0005){var py=Math.min(gd,396);ribbon([GX+150,GY+200,GX+150+.3*Math.sin(T*31),GY+(200+py)/2,GX+150,GY+py],[1.7,1,1.2],[.95,.72,.4,.95]);
    if(grains.length<26)grains.push({x:150,y:py-1,vx:rr(-26,26),vy:rr(-46,-12),L:rr(.25,.6)})}
  for(i=grains.length;i--;){var g=grains[i];g.L-=dt;g.vy+=260*dt;g.x+=g.vx*dt;g.y=Math.min(g.y+g.vy*dt,gd+Math.abs(g.x-150)*.62);if(g.L<0){grains.splice(i,1);continue}disc(GX+g.x,GY+g.y,.9,.9,0,[1,.8,.48,.95])}
  flush(4330);sprite('glass1')}
// the chest: a small sea in the top drawer, running over the front and into the sand
var CR=-6*Math.PI/180;function cpt(x,y){var u=x-175,v=y-400,c=Math.cos(CR),s=Math.sin(CR);return [2440+175+u*c-v*s,290+400+u*s+v*c]}
var rings=[],ringT=0;
function drawChest(dt){sprite('chest');var D=S.drawer,NX=26,NY=8,i,j,g=[];
  for(j=0;j<=NY;j++){g[j]=[];for(i=0;i<=NX;i++){var v=j/NY,u=i/NX,xl=77+(D[0]+7-77)*v,xr=273+(D[0]+D[2]-7-273)*v,d=1/(1.25-v),h=Math.sin(u*9*d-T*1.5+v*7)*.5+Math.sin(u*17-v*11*d+T*2.1)*.3+Math.sin(u*31+v*23*d-T*3.1)*.2,P=cpt(xl+(xr-xl)*u,90+(D[1]-86)*v*v*.45+(D[1]-86)*v*.55-h*2.6*v);
    var c=mix3([.72,.84,.82,1],[.07,.38,.47,1],Math.min(1,.15+v*1.1));c=mix3(c,h>0?[.95,.97,.9,1]:[.02,.2,.28,1],Math.abs(h)*.55);g[j][i]=[P[0],P[1],c]}}
  for(j=0;j<NY;j++)for(i=0;i<NX;i++){var a=g[j][i],b=g[j][i+1],e=g[j+1][i],f=g[j+1][i+1];[a,b,e,b,f,e].forEach(function(q){vx(q[0],q[1],q[2])})}
  // the fall: speed from the height fallen, width from what is conserved
  var lip=D[1]+1,n=16;for(i=-1;i<26;i++){var x0=i<0?118:88+i*2.35,p=[],w=[];for(j=0;j<=n;j++){var t=j/n,y=lip+t*t*292+t*6,sp=Math.sqrt(1+t*t*9),x=118+(x0-118)/Math.pow(sp,.62)-t*9+(i<0?0:1.1*Math.sin(T*5.5+i*2.1-t*8)*t+.5*Math.sin(T*9+i*4.7-t*19)*t);P=cpt(x,y);p.push(P[0],P[1]);w.push((i<0?30:1.5)/Math.pow(sp,i<0?.62:.45))}
    var k=i<0?.35:.5+.5*Math.sin(T*(2.6+i*.23%1.7)+i*2.4);ribbon(p,w,i<0?[.2,.5,.56,.55]:mix3([.1,.42,.5,.38],[.93,.98,.95,.62],k))}
  for(i=0;i<22;i++){t=(T*(.62+.02*(i%5))+i*.618)%1;y=lip+t*t*292;P=cpt(104+(i*37%29)-t*9,y);ribbon([P[0],P[1],P[0]-.5,P[1]+4+t*15],[.7,.2],[.95,.99,.97,.75*(1-t*.3)])}
  P=cpt(108,426);ringT-=dt;if(ringT<0){ringT=rr(.25,.7);rings.push({a:0,x:rr(-16,16)})}
  ell(P[0]-12,P[1]+16,128,21,[.02,.05,.06,0],[.03,.09,.11,1]);ell(P[0]-12,P[1]+15,110,15.5,[.05,.2,.25,.95],[.2,.5,.55,.95]);ell(P[0]-34,P[1]+12,62,7,[.85,.72,.42,0],[.9,.78,.5,.4]);
  for(i=rings.length;i--;){var q=rings[i];q.a+=dt*.55;if(q.a>1){rings.splice(i,1);continue}p=[];w=[];for(j=0;j<=28;j++){a=j/28*TAU;p.push(P[0]+q.x+Math.cos(a)*(6+q.a*84)*.98-q.a*12,P[1]+13+Math.sin(a)*(1+q.a*11));w.push(.7)}ribbon(p,w,[.85,.95,.92,.55*(1-q.a)])}
  for(i=0;i<12;i++){t=(T*1.7+i*.37)%1;disc(P[0]+(i*53%40-20)*(.4+t),P[1]+10-34*t*(1-t)*(.4+(i%4)*.3),1.1,1.1,0,[.92,.98,.96,.8*(1-t)])}
  flush(2640)}
// two people, far off. They never move while you watch. Look away, and they are somewhere else
var SP=[[2350,312],[2905,286],[3330,338],[3480,262],[3880,300],[4090,352],[4150,262],[4640,318],[4730,276]],folk={i:Math.floor(R()*9),was:false,out:0,flip:1};
function folkStep(dt){var s=SP[folk.i],v=seen_(s[0]-90,s[0]+90);if(v){folk.was=true;folk.out=0}else{folk.out+=dt;if(folk.was&&folk.out>1.2){var n;do n=Math.floor(R()*SP.length);while(n===folk.i);folk.i=n;folk.flip=R()<.5?-1:1;folk.was=false}}}
function drawFolk(){var s=SP[folk.i],x=s[0],y=s[1];if(!seen_(x-90,x+90))return;var h=(y-HZ)*.74,sl=clamp((x-4020)/900,-1.2,1.2),f=folk.flip,side=x<4020?1:-1,ink=[.07,.045,.045,1],rim_=[1,.72,.36,.95];
  function man(x,h,kid){ribbon([x,y,x+sl*h*1.1,y+h*.75,x+sl*h*2.1,y+h*1.5],[h*.1,h*.09,h*.05],[.03,.018,.02,.6]);
    ribbon([x-h*.035,y,x-h*.03,y-h*.28],[h*.028,h*.04],ink);ribbon([x+h*.045,y,x+h*.03,y-h*.28],[h*.028,h*.04],ink);
    ribbon([x,y-h*.2,x,y-h*.5,x,y-h*.74,x,y-h*.84],[h*.115,h*.08,h*.095,h*.035],ink);disc(x,y-h*.915,h*.056,h*.072,0,ink);
    if(!kid){disc(x,y-h*.965,h*.115,h*.017,0,ink);ribbon([x,y-h*.965,x,y-h*1.045],[h*.062,h*.055],ink)}
    ribbon([x+side*h*.1,y-h*.22,x+side*h*.075,y-h*.5,x+side*h*.088,y-h*.74],[h*.012,h*.012,h*.012],rim_);ribbon([x+side*h*.052,y-h*.88,x+side*h*.052,y-h*.95],[h*.01,h*.01],rim_)}
  man(x,h,0);var k=x+f*h*.36,kh=h*.58;man(k,kh,1);ribbon([x+f*h*.08,y-h*.7,x+f*h*.19,y-h*.46,k-f*kh*.08,y-kh*.72],[h*.022,h*.018,h*.014],ink);
  // the child has a hoop
  var hx=k+f*kh*.44,hr=kh*.27,p=[],w=[];for(var i=0;i<=24;i++){var a=i/24*TAU;p.push(hx+Math.cos(a)*hr,y-hr+Math.sin(a)*hr);w.push(kh*.016)}ribbon(p,w,[.62,.36,.14,1]);ribbon([k+f*kh*.07,y-kh*.7,hx,y-hr*2],[kh*.022,kh*.016],ink);flush(x)}
function drawDoor(){var K=[2020+off(2085),138,130,292];common(nt);gl.uniform4f(nt.u.uK,K[0],K[1],K[2],K[3]);gl.uniform1f(nt.u.uM,((Date.now()/864e5-10962.76)/29.530588%1)*TAU);gl.bindVertexArray(vq);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);sprite('door')}
var bdt=.016;
function backStep(dt){bdt=dt;farStep(dt);cypStep(dt);penStep(dt);folkStep(dt)}
function drawBack(){
  if(seen_(3270,4770))drawGiant();drawFolk();
  if(seen_(2920,3340))drawDial();
  if(seen_(4710,5230)){sprite('boat');clothUp(c5);sprite('sail')}
  if(seen_(1660,2270))drawDoor();
  if(seen_(3470,3810))drawPen();
  if(seen_(4010,4500))drawGlass(bdt);
  if(seen_(2320,2860))drawChest(bdt)}

/* ---------- FRAME LOOP ---------- */
var last=0,acc=0,T=0,seed=R()*50,H=1/480;
function sim(dt){windStep(dt);breathStep(dt);lashStep(dt);antStep(dt);flyStep(dt);acc+=dt;var n=Math.min(10,Math.floor(acc/H));acc-=n*H;if(acc>H*4)acc=0;backStep(dt);var hm=seen_(-100,1265),sl=seen_(4710,5230);for(var s=0;s<n;s++){if(hm||T<1)for(var i=0;i<cloths.length;i++)cloths[i].step(H);if(sl||T<1)c5.step(H)}wind0=windAt(300,300,0).slice()}
var wind0=[0,0,0],cw=0,ch=0;
function size(){var d=Math.min(devicePixelRatio||1,2),w=Math.round(cv.clientWidth*d),h=Math.round(cv.clientHeight*d);if(w!==cw||h!==ch){cv.width=cw=w;cv.height=ch=h;gl.viewport(0,0,w,h)}}
function common(p){gl.useProgram(p.p);if(p.u.uV)gl.uniform4f(p.u.uV,view.x,view.y,VW,VH);if(p.u.uSeed)gl.uniform1f(p.u.uSeed,Math.floor(seed));if(p.u.T)gl.uniform1f(p.u.T,T)}
function sprite(n){var b=B[n],o=off(b[0]+b[2]/2);if(b[0]+o>view.x+VW+60||b[0]+b[2]+o<view.x-60)return;common(sp);gl.uniform1f(sp.u.uO,o);gl.uniform1f(sp.u.uR,n==='cliffs'?1:0);gl.uniform4f(sp.u.uB,b[0],b[1],b[2],b[3]);gl.bindTexture(gl.TEXTURE_2D,tex[n]);gl.bindVertexArray(mesh[n].vao);gl.drawElements(gl.TRIANGLES,mesh[n].c,gl.UNSIGNED_SHORT,0)}
function clothUp(c){c.finish();var d=c.mesh.d;for(var i=0;i<c.n;i++){var k=i*5;d[k]=c.s[i*2];d[k+1]=c.s[i*2+1];d[k+4]=c.sh[i]}c.mesh.up()}
function draw(){
  size();gl.disable(gl.BLEND);common(bg);gl.uniform4f(bg.u.uW,wind.cloud,0,3.6,.2);gl.uniform1f(bg.u.uPx,VW/cw);gl.bindVertexArray(vq);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  sprite('cliffs');
  drawBack();
  var home=Math.abs(off(400)+400-view.x-VW/2)<1300;
  if(home){
    cloths.forEach(clothUp);
    var m=mesh.sleeper,d=m.d,h=m.home,o=[0,0];for(var i=0;i<m.n;i++){bodyMove(h[i*5],h[i*5+1],o);d[i*5]=o[0];d[i*5+1]=o[1]}m.up();
  }
  sprite('table');if(!home){fin_();return}
  sprite('w2b');sprite('tree');sprite('w2f');drawHands(1);flush();
  sprite('sleeper');drawLashes();flush();sprite('w3');drawHands(2);
  drawAnts();flush();sprite('w1');drawHands(0);drawFly();flush();fin_();
}
function fin_(){gl.blendFunc(gl.DST_COLOR,gl.SRC_COLOR);common(fin);gl.uniform4f(fin.u.uV,0,0,VW,VH);gl.bindVertexArray(vq);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
function loop(t){requestAnimationFrame(loop);var dt=Math.min(.04,(t-last)/1000||.016);last=t;T+=dt;look(dt);sim(dt);draw()}
function start(){gl.activeTexture(gl.TEXTURE0);for(var i=0;i<60;i++)sim(1/60);document.body.classList.add('live');requestAnimationFrame(loop)}
if(q.has('debug'))window.PERSIST={cloths:cloths,wind:wind,ants:ants,fly:fly,pen:pen,folk:folk,c5:c5,far:far,backStep:backStep,view:view,gyro:gyro,sim:sim,draw:draw,orient:orient};
})();
