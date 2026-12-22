import {start,pose,V,X,rot,lerp,bench,headF,thumb,plateDisc} from './_f_glutes_core_neck.js';
const bn=bench({y:4.4,z0:1.6,z1:-5.95}),pl=plateDisc(1.0,.24);
start({primary:'neck',secondary:[],cam:[20,14,13],rects:bn.rects,update(r){let h;const n=lerp(-7,24,r);
 pose({pelvis:V(0,5.53,0),pitch:-90,neck:n,head:n,arm:(S,s)=>{h=headF(n,n);const f=h.d(-s*.3,.55,.8).normalize(),pm=h.d(-s,0,-.3);pm.addScaledVector(f,-pm.dot(f)).normalize();return {G:h.p(.84*s,8.62,1.72),f,k:thumb(f,pm,s),pole:V(s*.8,.1,.9),curl:.7}},
  leg:(H,s)=>({A:V(1.9*s,.71,3.2),pole:V(.2*s,1,.6)})});
 pl.position.copy(h.p(0,8.72,1.72));pl.quaternion.setFromUnitVectors(V(0,0,1),h.d(0,.2,1).normalize())}});
