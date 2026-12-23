import {start,V,shr,hangArm,fk,dir,dumbbell,along,out} from './_wN.js';
const db=dumbbell({r:.72,w:.85});
start({primary:'traps',cam:[19,9,-28],cam2:[-17,8,-30],setup:{cam:[29,6,19]},fault:{red:['lower_back','abs'],cam:[5,7,-35]},update(r,m){
 shr(r,(S,s)=>s>0?hangArm(S,s,2.95,.3,{k:V(0,0,1)}):fk(S,s,{u:dir(s,-3,.16+.10*m.bad),fa:dir(s,12,.12+.12*m.bad),g:85,curl:.4}),m,{x:1.25,one:1,lean:25*m.bad,thumb:{R:0}});along(db,out.L.G,out.L.k)}});
