import {start,V,shr,hangArm,dumbbell,dbPut,bench,rollFault} from './_wN.js';
const b=bench({y:4.47,z0:1.1,z1:-3.6,w:2.5}),db=[dumbbell({r:.7,w:.82}),dumbbell({r:.7,w:.82})];
start({primary:'traps',cam:[20,9,-27],cam2:[-20,8,-28],setup:{cam:[29,7,17]},fault:{red:['shoulders','neck'],cam:[33,9,-12],phase:rollFault},rects:b.rects,update(r,m){
 shr(r,(S,s)=>hangArm(S,s,3.05,.1,{k:V(0,0,1)}),m,{pel:V(0,5.32,0),pitch:1,roll:m.bad*(m.f||0),leg:(H,s)=>({A:V(1.5*s,.71,3.3),pole:V(.05*s,1,.8)})});dbPut(db)}});
