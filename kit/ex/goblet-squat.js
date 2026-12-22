import {start,pose,V,lerp,rot,dumbbell,along,hip,at,dirOf} from './_c_squat_hinge.js';
const db=dumbbell({r:.82,w:.85,h:1.35}),C=V(0,4.45,2.14);
start({primary:'quads',secondary:['glutes'],first:'lower',cam:[24,5,28],update(r){
 const H=hip(lerp(1,36,r),lerp(4,98,r));
 pose({pelvis:H,pitch:lerp(2,17,r),neck:lerp(0,-8,r),clav:{e:0,p:10},
  arm:(S,s)=>({G:at(V(.62*s,C.y+.62,C.z+.1)),f:dirOf(V(-.05*s,.55,.83)),k:dirOf(V(.75*s,.5,-.35)),pole:V(.28*s,-1,-.1),curl:.45}),
  leg:(h,s)=>({A:V(1.95*s,.71,0),pole:V(.45*s,.1,1),foot:rot(V(0,1,0),20*s)})});
 along(db,at(C),dirOf(V(0,1,0)))}});
