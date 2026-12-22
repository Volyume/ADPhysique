import {thumbWrap} from './_k_ballistic.js';
import {start,V,lerp,ss,rot,sq,landmine,onArc,at,dirOf,toe} from './_wC.js';
// back to the landmine, bar end resting on top of the left shoulder, both hands hold the end in front of it, body leans back into the bar
const L=20,lm=landmine(-17.7,L,{over:1.75,pl:2,pr:1.3,back:4.9}),C=V(1.62,6.52,-.42);
start({primary:'quads',secondary:['glutes'],first:'lower',cam:[29,6,13],cam2:[-24,7,22],setup:{cam:[29,6,13]},fault:{red:['ankles','calves'],cam:[33,4,6]},rects:lm.rects,update(r,m){const b=m.bad,q=1-m.set;
 onArc(lm,C,dz=>{lm.aim(at(C));return sq(r,m,{x:1.7,x0:1.2,yaw:14,kp:.32,sh:[2,33],th:[5,95],p:[-9,9],dy:-.62*(1-r)+.25*b,dz,heel:30*b,dp:4*b,spine:8*q,neck:lerp(8,1,r)+6*q,head:2,clav:{L:{e:3,p:6},R:{e:4,p:20}},arm:(S,s)=>{const d=lm.dir();return {G:lm.at(.20*s,s>0?.05:-.05,s>0?.72:1.42),k:d,pole:dirOf(s>0?V(.95,-1.3,.35):V(.1,-.75,1.5)),curl:.85}}})});thumbWrap('L');thumbWrap('R')}});