import {start,V,shr,heaveFault,hangArm,out} from './_wN.js';
import {hexbar,HX} from './_wG.js';
const bar=hexbar({plates:[[2.25,.42],[1.75,.36]]});
start({primary:'traps',cam:[-20,10,-28],cam2:[23,10,-25],setup:{cam:[-29,9,18]},fault:{red:['knees','hips'],cam:[-18,9,31],phase:heaveFault},samples:[0,.5,1],update(r,m){
 shr(r,(S,s)=>hangArm(S,s,HX,.35,{k:V(0,0,1)}),m,{x:1.45,yaw:10,dip:m.f*m.bad});bar.position.set(0,out.L.G.y,.35)}});
