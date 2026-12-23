import {start,V,sq,barbell,rackArm,barOnBack,seq,pausePh} from './_wI.js';
const bar=barbell({plates:[[2.25,.42],[2.25,.42]],half:9.6,grip:6.5});
start({primary:'quads',secondary:['glutes'],first:'lower',phase:pausePh(1.6,1.35,1.0),reps:1.1,cam:[25,5,27],cam2:[-29,6,16],setup:{cam:[25,5,27]},fault:{red:['lower_back','upper_back'],cam:[25,8,-24],phase:seq([[0,1,1.2],[1,1,.55,0,1],[1,1,1.0,1,1],[1,1,.7,1,0],[1,1,.6],[1,0,1.0],[0,0,.15]])},update(r,m){const b=m.bad;
 sq(r,m,{x:1.85,yaw:18,sh:[1,33],th:[4,95],dip:.6,barZ:[-.15,.5],dy:-.45*b,dz:-.35*b,dp:-2*b,spine:27*b,nk:9*b,clav:{e:4,p:-10},arm:rackArm(3.8)});barOnBack(bar)}});
