import {start,pose,V,lerp,rot,barbell,hip,pitchFor,rackArm,barOnBack} from './_c_squat_hinge.js';
const bar=barbell({plates:[[2.25,.42],[2.25,.42]],half:9.6,grip:6.5});
start({primary:'quads',secondary:['glutes','hamstrings'],first:'lower',cam:[27,5,25],update(r){
 const H=hip(lerp(1,33,r),lerp(4,95,r)),p=pitchFor(H.z,lerp(-.2,.5,r));
 pose({pelvis:H,pitch:p,neck:-p*.45,head:-p*.2,clav:{e:4,p:-10},arm:rackArm(3.8),
  leg:(h,s)=>({A:V(1.85*s,.71,0),pole:V(.36*s,.1,1),foot:rot(V(0,1,0),18*s)})});
 barOnBack(bar)}});
