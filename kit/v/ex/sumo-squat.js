import {start,V,sq,barbell,rackArm,barOnBack,upFault} from './_wI.js';
const bar=barbell({plates:[[2.25,.42],[2.25,.42]],half:9.6,grip:6.5});
start({primary:'quads',secondary:['glutes','hamstrings'],first:'lower',cam:[20,5,31],cam2:[-29,6,15],setup:{cam:[20,5,31]},fault:{red:['knees'],cam:[10,5,34],phase:upFault()},update(r,m){const b=m.bad;
 sq(r,m,{x:3.05,yaw:38,kp:.86,cave:.98*b,sh:[0,17],th:[0,92],dy:-.28*(1-r),dip:.45,barZ:[-.3,.25],clav:{e:4,p:-10},arm:rackArm(3.8)});barOnBack(bar)}});
