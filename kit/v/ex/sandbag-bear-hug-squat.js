import {start,V,lerp,sq,sandbag,hugArm,at,B,bi} from './_wC.js';
const bag=sandbag(),C=V(0,4.45,2.32);
start({primary:'quads',secondary:['glutes','back'],first:'lower',cam:[25,5,27],cam2:[-31,6,10],setup:{cam:[25,5,27]},fault:{red:['upper_back','lower_back'],cam:[33,6,3]},update(r,m){const b=m.bad,q=1-m.set;C.set(0,4.45-1.0*b-.5*q,2.32+.25*b);
 sq(r,m,{x:2.05,yaw:20,kp:.52,sh:[1,34],th:[4,94],p:[1,13],dp:15*b,spine:24*b+10*q,nk:-10*b+4*q,clav:{e:0,p:15},arm:hugArm(C)});bag.position.copy(at(C));bag.quaternion.copy(B[bi.spine01].R)}});
