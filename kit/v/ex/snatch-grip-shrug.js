import {start,V,shr,hangArm,barbell,out} from './_wN.js';
// very wide hands. mistake: the elbows bend to help the bar up
const bar=barbell({plates:[[2.25,.42],[1.75,.3]],half:10,grip:6.6}),Z=1.42;
start({primary:'traps',cam:[18,9,-29],cam2:[-21,9,-27],setup:{cam:[25,6,24]},fault:{red:['elbows','biceps'],cam:[20,8,-28]},update(r,m){
 shr(r,(S,s)=>hangArm(S,s,4.75,Z,{w:m.bad,up:1.7,out_:.6,pole:[.5,.2,-1]}),m);bar.position.set(0,out.L.G.y,Z)}});
