import {redSide,start,V,lerp,lungeW,sandbag,hugArm,at,B,bi} from './_wC.js';
const bag=sandbag(),C=V(0,4.55,2.32);
start({primary:'quads',secondary:['glutes','abs'],first:'lower',cam:[28,5,19],cam2:[-24,5,26],setup:{cam:[28,5,19]},fault:{red:['lower_back','hips'],cam:[34,5,3]},update(r,m){const b=m.bad,q=1-m.set;C.set(0,4.55-.1*b-.4*q,2.32);
 lungeW(r,'fwd',{pitch:[0,5],m,flt:'lean',slo:.5,clav:{p:15},arm:hugArm(C)});bag.position.copy(at(C));bag.quaternion.copy(B[bi.spine01].R)}});
