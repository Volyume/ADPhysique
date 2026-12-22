import {start,pose,V,X,rot,D,lerp,tower,pulley,link,box,add,steel,dark,headF,thumb,B,bi,THREE,scene,win} from './_f_glutes_core_neck.js';
const ZT=8.2,TOP=17.6,tw=tower({z:ZT,h:TOP+.6,travel:4.2}),PZ=3.9;add(box(.7,.6,ZT-PZ+.6),steel,V(0,TOP+.55,(ZT+PZ)/2));const pc=V(0,TOP-.1,PZ);pulley(pc);pulley(V(0,TOP-.1,ZT));
const cb=link(.06,dark),rp=[1,-1].map(()=>link(.12,dark)),tail=[1,-1].map(()=>link(.12,dark)),stop=[1,-1].map(()=>add(new THREE.SphereGeometry(.24,20,14),dark)),kn=add(new THREE.SphereGeometry(.2,18,12),steel);
start({primary:'abs',secondary:[],cam:[31,2.5,11],cam2:[-29,4,17],setup:{cam:[31,2.5,11]},fault:{red:['hips','lower_back']},rects:[...tw.rects,[0,-2.2,3.6,5.6]],update(r,m){
 const b=m.bad,q=1-m.set,dn=1-win(q,.1,1),UP=1.2*dn,p=lerp(6,12,r)+62*b*r,sp=lerp(-4,80,r)-84*b*r,neck=lerp(4,16,r)-18*b-8*q,head=lerp(2,10,r)-12*b-8*q,H=V(0,4.02,lerp(0,-.35,r)-.9*b*r),Gs={};let knot;
 pose({pelvis:H,pitch:p,spine:sp,neck,head,clav:{e:4,p:8},arm:(S,s)=>{const h=headF(neck,head),m=h.p(0,8.0,lerp(1.15,.75,r)),up=pc.clone().sub(m).normalize();knot=m.clone().addScaledVector(up,4.0+UP);
   const G=h.p((1.24-.3*dn)*s,7.95,lerp(1.15,.75,r)+.5*dn).addScaledVector(up,UP),k=knot.clone().sub(G).normalize(),f=(q=>h.d(-s*lerp(.8,.12,q),lerp(.65,1,q),lerp(.45,-.1,q)))(Math.min(1,r*1.4));f.normalize().addScaledVector(k,-f.dot(k)*lerp(.4,1,Math.min(1,r*1.6))).normalize();Gs[s]={G,k};return {G,f,k,pole:h.d(lerp(1.1,.15,Math.min(1,r*1.3))*s,lerp(-.3,-.7,r),lerp(.55,1,r)),curl:1}},
  leg:(h,s)=>({A:V(1.35*s,.52,-4.35),pole:V(0,-1,.4),foot:rot(X,90+72)})});
 cb.set(knot,V(0,TOP-.1,PZ-.42));kn.position.copy(knot);[1,-1].forEach((s,i)=>{const {G,k}=Gs[s],e=G.clone().addScaledVector(k,-.75);rp[i].set(G,knot);tail[i].set(e,G);stop[i].position.copy(e)});tw.set(r-.0)}});
