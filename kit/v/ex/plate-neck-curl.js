import {start,pose,V,X,rot,lerp,bench,headF,thumb,plateDisc,win,plant,swingP,chestF} from './_f_glutes_core_neck.js';
const bn=bench({y:4.4,z0:1.6,z1:-5.95}),pl=plateDisc(1.0,.24);
start({primary:'neck',secondary:[],cam:[20,14,13],cam2:[-28,14,11],setup:{cam:[20,14,13]},fault:{red:['neck'],phase:swingP(3)},rects:bn.rects,update(r,m){const b=m.bad,q=1-m.set,w=win(q,.2,1),nq=20*(1-win(q,0,.5));let h,O,Rq;const n=lerp(-7,24,r)+6*b*r-4*b*(1-r);
 pose({pelvis:V(0,5.53,0),pitch:-90,spine:8*b*r,neck:n+nq,head:n+nq,arm:(S,s)=>{h=headF(n,n);if(q>0){const c=chestF(),hh=h,q1=rot(X,0).setFromUnitVectors(V(0,0,1),h.d(0,0,1)),qc=rot(X,0).setFromUnitVectors(V(0,0,1),c.d(0,0,1)),Q0=qc.slerp(q1,w),o=c.p(0,4.9,1.75).lerp(h.p(0,8.72,1.72),w).add(V(0,1.0*Math.sin(Math.PI*w),0)),up=h.d(0,1,0);
   const d=(x,y,z)=>hh.d(x,y,z).applyQuaternion(q1.clone().invert()).applyQuaternion(Q0);h={d,p:(x,y,z)=>o.clone().add(d(x,y-8.72,z-1.72))}}const f=h.d(-s*.3,.55,.8).normalize(),pm=h.d(-s,0,-.3);pm.addScaledVector(f,-pm.dot(f)).normalize();return {G:h.p(.84*s,8.62,1.72),f,k:thumb(f,pm,s),pole:V(s*.8,.1,.9),curl:.7}},
  leg:(H,s)=>plant(q,s,{A:V(1.9*s,.71,3.2),pole:V(.2*s,1,.6)},1.6,.5,[0,.35],[.2,.55])});
 pl.position.copy(h.p(0,8.72,1.72));pl.quaternion.setFromUnitVectors(V(0,0,1),h.d(0,.2,1).normalize())}});
