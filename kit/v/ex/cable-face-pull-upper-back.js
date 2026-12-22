import {start,pose,V,lerp,tower,pulley,box,add,steel,out,rope} from './_wA.js';
const ZT=11.4,PY=15.6,PZ=10.2,tw=tower({z:ZT,h:18.5,travel:4.6});pulley(V(0,PY,PZ));add(box(1.2,1.3,.5),steel,V(0,PY,ZT-.65));for(const s of [1,-1])add(box(.12,.8,1.2),steel,V(.28*s,PY,PZ+.3));add(box(4.4,.5,3.0),steel,V(0,.26,ZT-.6));
const rp=rope(),P=V(0,PY,PZ-.3);
start({primary:'back',secondary:['rear_delts','traps'],cam:[-23,12,-27],cam2:[26,8,-23],setup:{cam:[-33,6,-8]},fault:{red:['shoulders','elbows']},rects:[[0,ZT-.6,5.3,3]],update(r,m){const b=m.bad,q=1-m.set;
 pose({pelvis:V(0,8.5-.05*q,.5*q),pitch:-3+5*q,neck:2,clav:{e:lerp(1,-3,r)+17*b,p:lerp(9,-13,r)},
  arm:(S,s)=>{const x=lerp(.62,2.45,r**.9);return {G:V(x*s,lerp(15.0,15.35,r)+.35*b-1.7*q,lerp(5.75,1.45,r)-1.9*q),k:V(lerp(.05,.35,r)*s,lerp(1,.8,r),lerp(-.25,-.5,r)),pole:V(s*(1+.4*b),lerp(-.9,-1.0,r)+1.9*b,lerp(-.2,-.75,r)+.35*b)}},
  leg:(H,s)=>({A:V(1.35*s,.71,s>0?1.1:-1.0),pole:V(.12*s,0,1)})});rp.set(out,P);tw.set(r)}});
