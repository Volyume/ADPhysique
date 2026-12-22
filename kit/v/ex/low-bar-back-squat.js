import {start,V,lerp,sq,barbell,backArm,at} from './_wC.js';
const LB={y:5.72,z:-1.12},bar=barbell({plates:[[2.25,.42],[2.25,.42]],half:9.6,grip:6.5});
start({primary:'quads',secondary:['glutes','hamstrings'],first:'lower',cam:[27,5,25],cam2:[29,7,-20],setup:{cam:[29,7,-20]},fault:{red:['knees','lower_back'],cam:[28,8,-19]},update(r,m){const b=m.bad;
 sq(r,m,{x:2.0,yaw:21,kp:.42,sh:[1,26],th:[4,96],dip:.6,barZ:[.05,.45],backB:LB,dp:-27*b,dsh:4*b,neck:lerp(-4,-20,r)*(1-.7*b),head:-6*r,clav:{e:2,p:-14},arm:backArm(4.35,LB)});bar.position.copy(at(V(0,LB.y,LB.z)))}});
