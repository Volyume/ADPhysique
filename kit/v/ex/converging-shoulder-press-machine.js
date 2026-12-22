import {start,pose,V,lerp,TS,dualPress,machineLegs,VA} from './_wF.js';
const m=dualPress({ny:.46,ang:-45,gx:3.75,hx:4.7,h0:[11.45,.7]});
start({secondary:TS,cam:[17,8,32],cam2:[-28,9,23],setup:{cam:[-26,8,26]},fault:{red:['triceps'],cam:[9,7,36]},rects:m.rects,update(r,M){const x=M.bad,j=1-M.set;r*=1-.42*x;
 const L=VA.sit(j,V(0,5.38,.2),-6,5);pose({pelvis:L.pelvis,pitch:L.pitch,spine:L.spine,neck:L.neck,clav:{e:lerp(1,17,r)},arm:(S,s)=>{const h=m.handle(r,s);return VA.grab({G:h.G,k:h.k,pole:V(s*1,lerp(-1,-.4,r),.4)},s,j,V(1.6,6.35,2.5),V(1.2,0,.6),{pole:V(.7,-1,-.5)})},leg:machineLegs});m.set(r,r)}});
