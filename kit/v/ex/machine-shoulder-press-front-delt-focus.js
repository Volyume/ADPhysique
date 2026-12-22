import {start,pose,V,lerp,TS,dualPress,machineLegs,VA} from './_wF.js';
// handles start in front of the shoulders and travel up and slightly forward
const m=dualPress({piv:[16.4,-6.2],h0:[11.2,1.55],ang:-31,gx:2.8,hx:3.9,tz:-8.6});
start({secondary:TS,cam:[27,7,25],cam2:[-22,8,29],setup:{cam:[-26,8,26]},fault:{red:['shoulders'],cam:[35,7,14]},rects:m.rects,update(r,M){const x=M.bad,j=1-M.set;
 const L=VA.sit(j,V(0,5.38,.2),-6,5);pose({pelvis:L.pelvis.clone().add(V(0,0,1.0*x)),pitch:L.pitch+14*x,spine:L.spine,neck:L.neck-6*x,clav:{e:lerp(1,13,r)+4*x,p:lerp(0,7,r)*(1-x)},arm:(S,s)=>{const h=m.handle(r,s);return VA.grab({G:h.G,k:h.k,pole:V(s*lerp(.5,1.6,x),-1,lerp(.35,-.4,x))},s,j,V(1.6,6.35,2.5),V(.8,0,.4),{pole:V(.7,-1,-.5)})},leg:machineLegs});m.set(r,r)}});
