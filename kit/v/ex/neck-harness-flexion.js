import {lerp,V,out} from './_wM.js';
import {start,poseN,seatN,lapHand,harness,hangPlate,SEAT} from './_wMneck.js';
const b0=seatN(),H=harness(),pl=hangPlate(3.3,1.0);
start({cam:[33,6,8],cam2:[-29,6,18],setup:{cam:[33,6,8]},fault:{red:['shoulders','upper_back'],cam:[31,6,14]},rects:b0.rects,update(r,m){const b=m.bad,q=1-m.set,N={nod:lerp(-26,38,r)*(1-.35*b*r)};
 const P={pelvis:SEAT.clone().add(V(0,0,.5)),pitch:-29+6*q,spine:4+8*q+30*b*r,clav:{e:-1+22*b*r,p:4+24*b*r},leg:(H,s)=>({A:V(1.7*s,.71,4.1),pole:V(.2*s,1,.7)}),arm:lapHand(1.75,.50)};poseN(P,N);const h=poseN(P,N);
 const a=h.p(0,8.6,-.45),J=V(0,a.y-1.35,Math.min(a.z-1.0,out.L.S.z-1.45));H.set(h,J,[8.62,.40]);pl.position.copy(J)}});
