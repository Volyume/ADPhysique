import {start,V,lerp,sq,landmine,onArc,at,dirOf,fkArm,liveFeet} from './_wC.js';
const lm=landmine(17.6,19,{over:.75}),C=V(0,4.42,1.75);
start({primary:'quads',secondary:['glutes','back'],first:'lower',cam:[29,6,13],cam2:[-22,7,22],setup:{cam:[29,6,13]},fault:{red:['elbows','upper_back'],cam:[31,6,8]},rects:lm.rects,update(r,m){const b=m.bad,q=1-m.set,w=Math.max(b,.35*q);C.set(0,4.42-1.0*w,1.75+.85*w);
 onArc(lm,C,dz=>sq(r,m,{x:1.85,yaw:17,kp:.42,sh:[2,30],th:[5,96],p:[3,13],dy:-.08*(1-r),dz,slo:.5,dp:6*b,spine:16*b,nk:-6*b,clav:{e:0,p:12},arm:(S,s)=>{const u=dirOf(V(-.46*s,-.70+(-.22)*w,.60-.12*w)),f=dirOf(V(-.18*s,.95-.97*w,.22+.73*w));return {...fkArm(S,s,u,f,dirOf(V(-.35*s,.35,-1))),curl:.9}}}))}});
