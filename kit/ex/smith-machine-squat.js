import {start,pose,V,lerp,rot,smith,rackArm,barOnBack,at,backBar,D,Y} from './_i_legs.js';
const {bar,rects}=smith(0,-1,{plates:[[2.25,.42],[2.25,.42]]}),AZ=2.0;
// hip z that keeps a bar on the upper back on the rails at z 0
const hz=p=>-(backBar.y-.46)*Math.sin(p*D)-(backBar.z-.26)*Math.cos(p*D);
start({primary:'quads',secondary:['glutes'],first:'lower',cam:[27,5,25],rects,update(r){const p=lerp(5,15,r);
 pose({pelvis:V(0,lerp(8.42,4.6,r),hz(p)),pitch:p,neck:-p*.5,head:-p*.2,clav:{e:4,p:-10},arm:rackArm(3.8),leg:(h,s)=>({A:V(1.7*s,.71,AZ),pole:V(.3*s,.1,1),foot:rot(Y,14*s)})});barOnBack(bar)}});
