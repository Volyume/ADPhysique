import {start,V,shr,heaveFault,hangArm,out} from './_wN.js';
import {hexbar,HX} from './_wG.js';
const bar=hexbar({plates:[[2.25,.42],[2.25,.42]]});
start({primary:'traps',cam:[19,11,-28],cam2:[-22,10,-26],setup:{cam:[30,9,17]},fault:{red:['knees','hips'],cam:[17,9,32],phase:heaveFault},samples:[0,.5,1],update(r,m){
 shr(r,(S,s)=>hangArm(S,s,HX,.35,{k:V(0,0,1)}),m,{x:1.3,dip:m.f*m.bad});bar.position.set(0,out.L.G.y,.35)}});
