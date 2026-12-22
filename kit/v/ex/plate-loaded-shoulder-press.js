import {start,pose,V,lerp,TS,dualPress,machineLegs,VA} from './_wF.js';
const m=dualPress({load:true});
start({secondary:TS,cam:[21,7,31],cam2:[-27,8,25],setup:{cam:[-27,8,25]},fault:{red:['chest'],cam:[35,6,15]},rects:m.rects,update(r,M){const x=M.bad,j=1-M.set;r*=1-.22*x;
 const L=VA.sit(j,V(0,5.38,.2),-6,5);pose({pelvis:L.pelvis.clone().add(V(0,-.05*x,1.0*x)),pitch:L.pitch-10*x,spine:L.spine-6*x,neck:L.neck+12*x,clav:{e:lerp(1,17,r)-3*x,p:4*x},arm:(S,s)=>{const h=m.handle(r,s);return VA.grab({G:h.G,k:h.k,pole:V(s*1,lerp(-1,-.4,r),.4)},s,j,V(1.6,6.35,2.5),V(1.2,0,.6),{pole:V(.7,-1,-.5)})},leg:machineLegs});m.set(r,r)}});
