import {start,V,lerp,ss,sq,ssb} from './_wC.js';
const bar=ssb();
start({primary:'quads',secondary:['glutes','hamstrings'],first:'lower',cam:[27,6,24],cam2:[-31,6,8],setup:{cam:[27,6,24]},fault:{red:['upper_back','lower_back'],cam:[25,8,-24]},update(r,m){const b=m.bad;
 sq(r,m,{x:1.85,yaw:17,sh:[1,34],th:[4,97],p:[2,15],dip:.55,dp:17*b,spine:20*b,dth:-3*b,dz:-.35*b,nk:-10*b,clav:{e:-1,p:4+4*b},arm:bar.arm});bar.put()}});
