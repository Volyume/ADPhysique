import {start,pose,V,lerp,reach,link,dark,steel,box,add,out,dhandle,tower,pulley,rot,snap} from './_wA.js';
import {handOnHip} from './_f_glutes_core_neck.js';
const X=1.2,ZT=12.6,PY=2.2,PZ=11.2,tw=tower({x:X,z:ZT,h:16,travel:4.6});pulley(V(X,PY,PZ));for(const s of [1,-1])add(box(.12,1.0,1.3),steel,V(X+.28*s,PY,PZ+.45));add(box(1.1,.9,.5),steel,V(X,PY,ZT-.6));add(box(4.4,.5,3.0),steel,V(X,.26,ZT-.6));
const h=dhandle(),c=link(.06,dark),P=V(X,PY+.42,PZ-.1);let O0;
start({primary:'back',secondary:['biceps'],cam:[24,12,-25],cam2:[33,6,3],setup:{cam:[33,6,3]},fault:{red:['lower_back'],cam:[15,15,-30]},rects:[[X,ZT-.6,5.3,3]],update(r,m){const b=m.bad,q=1-m.set,H=V(.1,7.75+.35*q,-.55+.3*q),p=24-15*q-6*b;
 pose({pelvis:H,pitch:p,twist:42*b,neck:-10+6*q,head:-6,clav:{L:{e:lerp(1,-3,r),p:lerp(11,-13,r)},R:{e:-1,p:0}},
  arm:(S,s)=>s>0?reach({G:V(lerp(1.75,2.6,r),lerp(9.3,8.9,r)+.3*b,lerp(S.z+5.05,.75,r)-1.4*b),k:V(0,1,lerp(.25,.35,r)),pole:V(lerp(.35,.25,r),-1,lerp(-.4,-1,r))},q,{G:V(2.3,10.0,4.0),k:V(0,1,.3),curl:1}):handOnHip(H,s,p),
  leg:(h,s)=>s<0?{A:V(-1.35,.71,1.9),pole:V(-.12,0,1),foot:rot(V(0,1,0),-6)}:{A:V(1.5,.71,-2.3),pole:V(.3,0,1),foot:rot(V(0,1,0),20)}});
 const o=out.L;c.set(h.put(o.G,o.k,P.clone().sub(o.G)),P);tw.set(Math.max(0,r+.1*b-.0*q))}});
