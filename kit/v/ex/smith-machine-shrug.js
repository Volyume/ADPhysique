import {start,V,shr,hangArm,lerp,ss,out,LEN,drop} from './_wN.js';
import {smith} from './_i_legs.js';
// rails in front of the lifter, frame beyond them. setup: bar stands on its hooks, knees slightly bent, then stands up with it
const Z=1.36,R=smith(Z,1,{plates:[[2.0,.42]]}),bar=R.bar;
start({primary:'traps',cam:[18,10,-29],cam2:[-20,9,-28],setup:{cam:[25,8,-24]},fault:{red:['elbows','biceps'],cam:[24,8,-26]},rects:R.rects,update(r,m){const q=1-m.set;
 shr(r,(S,s)=>hangArm(S,s,2.45,Z,{w:m.bad,up:1.7,out_:1.5}),m,{dip:.45*(1-ss(0,.75,m.set)),slk:.5});bar.position.set(0,out.L.G.y,Z)}});
