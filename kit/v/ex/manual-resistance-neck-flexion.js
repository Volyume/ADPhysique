import {lerp,V} from './_wM.js';
import {swingP} from './_f_glutes_core_neck.js';
import {start,poseN,headN,flat,seatN,tall,toHead} from './_wMneck.js';
const b0=seatN();
start({cam:[29,5,19],cam2:[-33,5,9],setup:{cam:[29,5,19]},fault:{red:['neck'],phase:swingP(3),cam:[33,5,8]},rects:b0.rects,update(r,m){const b=m.bad,q=1-m.set,N={nod:lerp(-16,32,r)+10*b*r+8*q};
 const P={...tall(q),arm:toHead(q,(S,s)=>{const h=headN(N);return flat(h.p(.55*s,8.68+.22*s,1.56+.10*s),h.d(-1*s,.16,.12),h.d(-.18*s,0,-1),s,V(1*s,-.55,.35),.12,{gp:.08})})};poseN(P,N);poseN(P,N)}});
