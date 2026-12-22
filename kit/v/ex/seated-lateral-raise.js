import {start,pose,V,lerp,rot,dumbbell,along,out,side,bench} from './_c_squat_hinge.js';
const db=[dumbbell(),dumbbell()],bn=bench({y:4.45,z0:1.35,z1:-6.4});
start({primary:'side_delts',secondary:[],cam:[16,6,36],rects:bn.rects,update(r){
 pose({pelvis:V(0,5.3,0),pitch:2,clav:{e:lerp(-1,4,r)},arm:(S,s)=>side(S,s,lerp(10,88,r),{soft:.34}),
  leg:(h,s)=>({A:V(1.75*s,.71,3.1),pole:V(.2*s,1,.8),foot:rot(V(0,1,0),10*s)})});
 ['L','R'].forEach((k,i)=>along(db[i],out[k].G,out[k].k))}});
