import {lerp,ss,V,kp} from './_wM.js';
import {start,poseN,headN,flat,seatN,tall,toHead,lapHand,SEAT} from './_wMneck.js';
// left hand on the side of the head above the ear, head turns to the left into the hand. mistake: jerky quick turns
const b0=seatN(),jerky=kp([[0,0,0],[.06,1,1],[.12,.25,1],[.17,1,1],[.24,.2,1],[.29,1,1],[.40,0,1],[.50,0,0],[.72,1,0],[.76,1,0],[.985,0,0],[1,0,0]]);
start({cam:[14,4,34],cam2:[-20,8,29],setup:{cam:[14,4,34]},fault:{red:['neck'],phase:jerky},rects:b0.rects,update(r,m){const b=m.bad,q=1-m.set,N={turn:lerp(0,52,r)+6*b*r,tilt:-5*b*r,nod:lerp(0,14,q)};
 const P={...tall(q),arm:(S,s)=>s<0?lapHand()(S,s):toHead(q,()=>{const h=headN(N);return flat(h.p(.86,8.72,.62),h.d(-.12,.80,-.42),h.d(-1,0,-.12),1,V(1,-.35,.35),.1,{gp:.08})})(S,s)};poseN(P,N);poseN(P,N)}});
