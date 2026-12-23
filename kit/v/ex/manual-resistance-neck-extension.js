import {lerp,V} from './_wM.js';
import {swingP} from './_f_glutes_core_neck.js';
import {start,poseN,headN,flat,seatN,tall,toHead} from './_wMneck.js';
const b0=seatN();
start({secondary:['traps'],cam:[28,6,-20],cam2:[33,5,8],setup:{cam:[33,5,8]},fault:{red:['neck'],phase:swingP(3),cam:[28,7,-20]},rects:b0.rects,update(r,m){const b=m.bad,q=1-m.set,N={nod:lerp(34,-26,r)-10*b*r+12*q};
 const P={...tall(q,{pitch:3}),arm:toHead(q,(S,s)=>{const h=headN(N);return flat(h.p(.50*s,8.42,-.56),h.d(-.72*s,.62,-.1),h.d(0,-.05,1),s,V(1*s,-.12,.55),.18,{gp:.1})})};poseN(P,N);poseN(P,N)}});
