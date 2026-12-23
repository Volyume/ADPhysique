import {start,V,lerp,sq,barbell,zerArm,zerBar} from './_wI.js';
const bar=barbell({plates:[[2.0,.42],[2.0,.42]],half:9.4,grip:6.2});
start({primary:'quads',secondary:['glutes','back'],first:'lower',cam:[24,6,27],cam2:[-29,6,16],setup:{cam:[24,6,27]},fault:{red:['wrists','elbows'],cam:[21,8,29]},update(r,m){const b=m.bad;
 sq(r,m,{x:2.1,yaw:22,kp:.52,sh:[1,33],th:[3,95],p:[0,14],dip:.5,dp:7*b,spine:8*b,nk:-3*b,clav:{e:0,p:6},arm:zerArm(b)});zerBar(bar,b)}});
