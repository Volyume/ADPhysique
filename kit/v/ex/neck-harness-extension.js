import {lerp,V,vWing} from './_wM.js';
import {start,poseN,seatN,seatLeg,lapHand,harness,hangPlate} from './_wMneck.js';
const b0=seatN(),H=harness(),pl=hangPlate(2.9);
start({secondary:['traps'],cam:[33,6,6],cam2:[27,8,-19],setup:{cam:[33,6,6]},fault:{mode:'redo',red:['lower_back','upper_back'],cam:[35,6,2]},rects:b0.rects,update(r,m){const b=m.bad,q=1-m.set,sw=m.f?b:0,N={nod:lerp(20,-52,r)*(1-.75*sw)+6*q};
 const P={pelvis:V(0,5.3,-.6),pitch:32-30*sw*r+0*q+8*(m.f&&r<.3?Math.sin(Math.PI*r/.3):0),spine:14+8*q-12*sw*r,clav:{e:-3,p:6},leg:seatLeg,arm:lapHand()};poseN(P,N);const h=poseN(P,N);
 const J=h.p(0,8.2,.57).clone();const a=h.p(0,8.45,.9);J.set(0,a.y-1.55,a.z+.95);H.set(h,J,[8.62,.75]);pl.position.copy(J)}});
