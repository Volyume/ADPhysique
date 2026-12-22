import {start,pose,V,lerp,reach,link,dark,out,dhandle,frontTower,halfKneel,handOnHip} from './_wG.js';
// kneeling on the side that rows, the other foot in front
const X=1.4,F=frontTower({PY:2.4,PX:X}),h=dhandle(),c=link(.06,dark),leg=halfKneel(1);
start({primary:'back',secondary:['biceps'],cam:[25,11,-24],cam2:[33,7,5],setup:{cam:[33,7,5]},fault:{red:['lower_back'],cam:[16,14,-30]},rects:F.rects,update(r,m){const b=m.bad,q=1-m.set,H=V(0,3.9,0),p=lerp(9,3,r)-4*q-4*b;
 pose({pelvis:H,pitch:p,twist:44*b,neck:-4,head:-3,clav:{L:{e:lerp(1,-3,r),p:lerp(11,-13,r)},R:{e:-1,p:0}},
  arm:(S,s)=>s>0?reach({G:V(lerp(1.6,2.55,r),lerp(S.y-2.4,6.55,r)+.3*b,lerp(S.z+5.2,.85,r)-1.3*b),k:V(0,1,lerp(.35,.3,r)),pole:V(lerp(.35,.22,r),-1,lerp(-.4,-1,r))},q,{G:V(2.1,S.y-3.2,S.z+3.4),k:V(0,1,.3),curl:1}):handOnHip(H,s,p),leg});
 const o=out.L;c.set(h.put(o.G,o.k,F.P.clone().sub(o.G)),F.P);F.tw.set(r)}});
