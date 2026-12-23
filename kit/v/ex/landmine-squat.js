import {start,V,lerp,sq,landmine,onArc,cupArm,at,liveFeet} from './_wI.js';
const lm=landmine(17.9,19),C=V(0,5.45,1.95),cup=cupArm(lm);
start({primary:'quads',secondary:['glutes'],first:'lower',cam:[30,6,11],cam2:[-24,7,20],setup:{cam:[30,6,11]},fault:{red:['lower_back','upper_back'],cam:[32,6,5]},rects:lm.rects,update(r,m){const b=m.bad,q=1-m.set,w=Math.max(b,.3*q);C.set(0,5.45-.45*w,1.95+.7*w);
 onArc(lm,C,dz=>sq(r,m,{x:1.85,yaw:17,kp:.42,sh:[2,31],th:[5,96],p:[4,15],dy:-.2*(1-r),dz,slo:.6,dth:-6*b,dp:9*b,spine:22*b,nk:-6*b,clav:{e:0,p:8+4*b},arm:(S,s)=>{lm.aim(at(C));return cup(S,s)}}));liveFeet(lm.rects)}});
