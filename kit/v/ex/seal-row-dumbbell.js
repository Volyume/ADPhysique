import {rot,start,pose,V,D,lerp,dumbbell,along,out,jerk,early} from './_wA.js';
import {highbench} from './_b_pull.js';
const TOP=7.6,b=highbench({top:TOP}),PY=TOP+1.17,db=[dumbbell(),dumbbell()];
start({primary:'back',secondary:['biceps'],cam:[21,16,-27],cam2:[-27,9,-20],setup:{cam:[33,9,8]},fault:{red:['lower_back','hips'],cam:[34,8,-6],phase:early},rects:b.rects,update(r,m){const b=m.bad,q=1-m.set;
 pose({pelvis:V(0,PY,0),pitch:90,spine:-26*q-30*b,neck:-7-4*q-6*b,head:-5,clav:{e:lerp(1,-2,r),p:lerp(8,-13,r)},
  arm:(S,s)=>({G:V(lerp(2.3,2.65,r)*s,lerp(S.y-5.9,TOP-.45+1.0*b,r),lerp(S.z,2.75,r)+.5*r*(1-r)),k:V(-.1*s,0,1),pole:V(.28*s,lerp(.1,.7,r),-1)}),
  leg:(h,s)=>({A:V(1.0*s,PY-.25+2.2*b,-7.8+.8*b),pole:V(0,-1,-.6*b),foot:rot(V(1,0,0),158+22*b)})});
 along(db[0],out.L.G,out.L.k);along(db[1],out.R.G,out.R.k)}});
