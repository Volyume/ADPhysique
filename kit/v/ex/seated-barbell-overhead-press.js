import {start,pose,V,lerp,TS,barbell,barPath,barArm,headBack,VA} from './_wF.js';
import {uprightBench,seatLegs} from './_g_press.js';
const b=uprightBench(4.5,4),bar=barbell({plates:[[2.25,.42]],half:9.6,grip:6.2});
start({secondary:TS,cam:[17,4,34],cam2:[-27,6,24],setup:{cam:[-26,6,26]},fault:{red:['lower_back','abs'],cam:[36,5,12]},rects:b.rects,update(r,M){const x=M.bad,j=1-M.set,h=headBack(r);
 const L=VA.arch(VA.sit(j,V(0,5.4,.05),-2,2),x);let G=null;
 pose({pelvis:L.pelvis,pitch:L.pitch-1.5*h,spine:L.spine,neck:L.neck-12*h,head:-8*h,clav:{e:lerp(0,17,r)},arm:(S,s)=>{G??=barPath(r,S.y+.25-.35*j,S.y,{z0:1.55,z1:.1}).add(V(0,0,.95*j+(S.z)*r*(1-x)+.35*x*r));return barArm(G,r,2.75,j)(S,s)},leg:seatLegs()});bar.position.copy(G)}});
