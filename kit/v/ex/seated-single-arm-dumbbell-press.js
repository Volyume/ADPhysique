import {start,pose,V,lerp,TS,dbPress,dumbbell,along,VA,out,redSide} from './_wF.js';
import {bench} from '../kit.js';
import {freeThigh} from './_e_arms.js';
import {seatLegs} from './_g_press.js';
const b=bench({y:4.5,z0:1.6,z1:-5.6}),d=dumbbell();
start({secondary:TS,cam:[19,5,32],cam2:[-24,7,28],setup:{cam:[-24,7,28]},rects:b.rects,fault:{red:['abs','lower_back'],cam:[5,5,37]},update(r,M){const x=M.bad,j=1-M.set;
 const L=VA.sit(j,V(0,5.4,.1),0,0),P={pelvis:L.pelvis,pitch:L.pitch,spine:L.spine,neck:L.neck,side:27*x,thumb:{R:0},clav:{L:{e:lerp(1,17,r)},R:{e:-1}},leg:seatLegs(),arm:(S,s)=>{if(s<0)return freeThigh(S,s);const o=dbPress(r,{gx0:3.7})(S,s);o.G.x-=1.7*x*r;return VA.curlUp(o,s,j,V(2.0,6.85,2.7))}};
 if(!out.legR)pose(P);pose(P);along(d,out.L.G,out.L.k)}});
