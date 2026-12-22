import {start,pose,V,X,rot,D,lerp,ss,tower,pulley,link,box,add,steel,dark,headF,THREE,win} from './_f_glutes_core_neck.js';
// standing under a high pulley, rope beside the head, hips stay put while the ribs curl down. mistake: folds at the hips with a flat back
const ZT=8.6,TOP=22.2,tw=tower({z:ZT,h:TOP+.6,travel:4.2}),PZ=4.3;add(box(.7,.6,ZT-PZ+.6),steel,V(0,TOP+.55,(ZT+PZ)/2));const pc=V(0,TOP-.1,PZ);pulley(pc);pulley(V(0,TOP-.1,ZT));
const cb=link(.06,dark),rp=[1,-1].map(()=>link(.12,dark)),tail=[1,-1].map(()=>link(.12,dark)),stop=[1,-1].map(()=>add(new THREE.SphereGeometry(.24,20,14),dark)),kn=add(new THREE.SphereGeometry(.2,18,12),steel);
start({primary:'abs',secondary:[],follow:0,cam:[31,4,12],cam2:[-28,6,17],setup:{cam:[31,4,12]},fault:{red:['hips','lower_back'],cam:[34,4,2]},rects:tw.rects,update(r,m){
 const b=m.bad,q=1-m.set,dn=1-win(q,.1,1),UP=1.1*dn,p=lerp(9,14,r)+52*b*r,sp=lerp(-3,78,r)-80*b*r,neck=lerp(4,16,r)-18*b-8*q,head=lerp(2,10,r)-12*b-8*q,H=V(0,lerp(8.35,8.05,r)-.1*b*r,lerp(-.35,-.75,r)-1.35*b*r),Gs={};let knot;
 pose({pelvis:H,pitch:p,spine:sp,neck,head,clav:{e:4,p:8},arm:(S,s)=>{const h=headF(neck,head),m_=h.p(0,8.0,lerp(1.15,.75,r)),up=pc.clone().sub(m_).normalize();knot=m_.clone().addScaledVector(up,3.4+UP);
   const G=h.p((1.24-.3*dn)*s,7.95,lerp(1.15,.75,r)+.5*dn).addScaledVector(up,UP),k=knot.clone().sub(G).normalize(),f=(w=>h.d(-s*lerp(.8,.12,w),lerp(.65,1,w),lerp(.45,-.1,w)))(Math.min(1,r*1.4));f.normalize().addScaledVector(k,-f.dot(k)*lerp(.4,1,Math.min(1,r*1.6))).normalize();Gs[s]={G,k};return {G,f,k,pole:h.d(lerp(1.1,.15,Math.min(1,r*1.3))*s,lerp(-.3,-.7,r),lerp(.55,1,r)),curl:1}},
  leg:(h,s)=>({A:V(1.7*s,.71,0),pole:V(.2*s,0,1),foot:rot(V(0,1,0),9*s)})});
 cb.set(knot,V(0,TOP-.1,PZ-.42));kn.position.copy(knot);[1,-1].forEach((s,i)=>{const {G,k}=Gs[s],e=G.clone().addScaledVector(k,-.75);rp[i].set(G,knot);tail[i].set(e,G);stop[i].position.copy(e)});tw.set(r)}});
