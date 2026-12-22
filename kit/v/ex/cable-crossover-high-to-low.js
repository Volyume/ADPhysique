import {start,pose,V,D,lerp,box,add,steel,dark,tower,pulley,out,rot,link} from './_a_press.js';
import * as VA from './_va.js';
const X=8.5,Z=-1.2,H=19,P=s=>V(s*(X-1.15),17.9,Z);
const tw=[1,-1].map(s=>{const t=tower({x:X*s,z:Z,h:H,w:3.4,travel:4.6});t.rotation.y=Math.PI/2;pulley(P(s),V(0,0,1),.45);add(box(1.1,.4,.5),steel,V(s*(X-.6),18.35,Z));return t});
add(box(2*X,.5,.6),steel,V(0,H+.1,Z));
const h=[1,-1].map(()=>({g:link(.17,dark),a:link(.06,steel),b:link(.06,steel),c:link(.075,steel)}));
const A=V(.8,.22,.55).normalize(),B=V(-.24,-.82,.5).normalize(),w=A.angleTo(B),L=5.85;
const dir=t=>A.clone().multiplyScalar(Math.sin((1-t)*w)/Math.sin(w)).addScaledVector(B,Math.sin(t*w)/Math.sin(w));
start({primary:'chest',secondary:[],first:'lift',cam:[9,3,37],cam2:[-26,6,26],setup:{cam:[-26,6,26]},fault:{red:['elbows','biceps']},follow:0,rects:[[X,Z,1.2,4.8],[-X,Z,1.2,4.8]],update(r,M){const x=M.bad,j=1-M.set;
 pose({pelvis:V(0,8.28,-.3-.45*j),pitch:lerp(12,16,r)-10*j,spine:lerp(0,6,r),neck:lerp(-6,-4,r),clav:{e:lerp(3,-3,r),p:lerp(-6,6,r)},
  arm:(S,s)=>{const d=dir(r),m=dir(r+.01).sub(dir(r-.01)).normalize();d.x*=s;m.x*=s;const G=S.clone().addScaledVector(d,L*(1-.24*j-.34*x));return {G,k:m.clone().cross(d).multiplyScalar(s),pole:m.clone().negate().add(V(0,0,-.25))}},
  leg:(q,s)=>s>0?{A:V(1.3,.71,1.7),pole:V(.12,0,1)}:{A:V(-1.35,.98,-2.5),foot:rot(V(0,1,0),-12).multiply(rot(V(1,0,0),10)),pole:V(-.15,0,1)}});
 [1,-1].forEach((s,i)=>{const o=out[s>0?'L':'R'],q=h[i],a=o.G.clone().addScaledVector(o.k,.62),b=o.G.clone().addScaledVector(o.k,-.62),pm=o.f.clone().cross(o.k).multiplyScalar(s),T=P(s).add(V(-s*.3,-.35,0)),t=T.clone().sub(o.G).normalize(),R=o.G.clone().addScaledVector(t,1.25).addScaledVector(pm,-.3);
  q.g.set(a,b);q.a.set(a,R);q.b.set(b,R);q.c.set(R,T);tw[i].set(r)})}});
