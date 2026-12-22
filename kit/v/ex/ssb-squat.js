import {start,V,lerp,ss,sq,ssb} from './_wC.js';
const bar=ssb();
start({primary:'quads',secondary:['glutes'],first:'lower',cam:[31,5,13],cam2:[-22,7,29],setup:{cam:[-22,7,29]},fault:{red:['upper_back','lower_back'],cam:[25,8,-24]},update(r,m){const b=m.bad;
 sq(r,m,{x:1.75,yaw:15,kp:.34,sh:[1,35],th:[4,98],p:[2,14],dip:.55,dp:17*b,spine:20*b,dth:-3*b,dz:-.35*b,nk:-10*b,clav:{e:-1,p:4+4*b},arm:bar.arm});bar.put()}});
