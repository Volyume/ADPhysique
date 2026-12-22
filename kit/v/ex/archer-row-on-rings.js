import {start,pose,V,D,lerp,ss,rot,strapFrame,ring,meet,uT,nT,out,bothSides,sideFault} from './_wG.js';
import {redArm} from './_vf.js';redArm(-1);
// two rings on straps; the body turns about the heels. One arm rows, the other stays straight and swings out to the side
const yb=20.6,z=2.6,AX=2.3,rects=strapFrame({y:yb-.2,z,x:7.6,x1:3}),R=[ring(),ring()],L=13.33,AZ=1.4,an=s=>V(AX*s,yb,z);
const ft=t=>(90-t/D)*.8,ank=t=>{const f=ft(t)*D;return V(0,.71*Math.cos(f)+.62*Math.sin(f)-.02,AZ)};
const t0=47*D,S0=ank(t0).addScaledVector(uT(t0),L).setX(2.17),G0=S0.clone().addScaledVector(an(1).sub(S0).normalize(),5.6),SL=G0.distanceTo(an(1)),hand=t=>ank(t).addScaledVector(uT(t),11.8).addScaledVector(nT(t),.9).setX(2.5);
let t1=t0;for(let i=0;i<4000&&hand(t1).distanceTo(an(1))>SL;i++)t1+=.0004;const d0=G0.clone().sub(an(1)).normalize(),d1=hand(t1).sub(an(1)).normalize();
start({primary:'back',secondary:['biceps'],cam:[17,7,-31],cam2:[24,8,27],setup:{cam:[34,5,2]},samples:[-1,-.5,0,.5,1],views:[0,1,-1],phase:bothSides,follow:0,fault:{red:['elbows','biceps'],cam:[8,8,-34],phase:sideFault},rects,update(r0,m){const r=Math.abs(r0),d=r0<0?-1:1,b=m.bad,q=1-m.set,t=lerp(t0,t1,r)+.28*q,A=ank(t),H=A.clone().addScaledVector(uT(t),7.94),w=ss(.05,1,r);
 pose({pelvis:H,pitch:-(90-t/D),neck:7,head:3,clav:{L:{e:0,p:lerp(8,d>0?-13:-3,r)},R:{e:0,p:lerp(8,d<0?-13:-3,r)}},
  arm:(S,s)=>{const row=d0.clone().lerp(d1,r).normalize().multiplyScalar(SL);row.x*=s;row.add(an(s));let G=row,k=V(-s,.1,0).lerp(V(-.75*s,.45,-.5),ss(0,.9,r)),pole=V(lerp(.7,.5,r)*s,-1,lerp(-.1,-.6,r));
   if(q)return {G:meet(S,lerp(5.75,4.6,q),an(s),SL,V(0,-1,.3)),k,pole};
   if(s!==d&&r>0){const pref=V(0,-1,.5).lerp(V(1.0*s,-.12,.1),w);G=meet(S,lerp(5.68,6.0,Math.min(1,r*4)),an(s),SL,pref);k=V(-s,.1,0).lerp(V(-.1*s,.1,1),w);pole=V(.1*s,-1,-.5);if(b)G=an(s).add(G.clone().lerp(row,.72*b).sub(an(s)).normalize().multiplyScalar(SL))}
   return {G,k,pole}},leg:(h,s)=>({A:V(.95*s,A.y,A.z),pole:V(.05*s,1,.4),foot:rot(V(1,0,0),-ft(t))})});
 [1,-1].forEach((s,i)=>{const o=out[i?'R':'L'];R[i].put(o.G,o.k,an(s))})}});
