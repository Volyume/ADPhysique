import {start,pose,V,lerp,rot,barbell,hip,at,dirOf,Y} from './_i_legs.js';
// cross-arm grip: bar on the front delts, a hand on top of it at the opposite shoulder, elbows high. The left forearm lies over the right
const bar=barbell({plates:[[2.25,.42],[2.25,.42]],half:9.6,grip:6.5}),C=V(0,6.62,1.22);
start({primary:'quads',secondary:['glutes'],first:'lower',cam:[24,6,28],update(r){
 const H=hip(lerp(1,38,r),lerp(3,97,r)),p=lerp(0,16,r);
 pose({pelvis:H,pitch:p,neck:-p*.5,head:-p*.2,clav:{e:3,p:10},
  arm:(S,s)=>{const f=s>0?V(-.86,-.10,-.5):V(.8,.30,-.52);f.normalize();const pm=s>0?V(-.1,-1,.1):V(0,-.55,-.85);pm.addScaledVector(f,-pm.dot(f)).normalize();const k=pm.clone().cross(f).multiplyScalar(s);
   return {G:at(V(-1.35*s,C.y+(s>0?.05:0),C.z)),f:dirOf(f),k:dirOf(k),pole:dirOf(s>0?V(.35,-.05,1):V(-.35,-.3,1)),curl:.75}},
  leg:(h,s)=>({A:V(1.8*s,.71,0),pole:V(.38*s,.1,1),foot:rot(Y,18*s)})});bar.position.copy(at(C))}});
