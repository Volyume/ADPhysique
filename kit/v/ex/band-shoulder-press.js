import {start,V,lerp,TS,dbPress,pressBody,footBand,VA} from './_wF.js';
const band=footBand(1.9,{z:1.0,w:.36});
start({secondary:TS,cam:[17,5,33],cam2:[-27,6,24],setup:{cam:[-24,5,28]},fault:{red:['lower_back'],cam:[29,7,-19]},update(r,M){const j=1-M.set;
 pressBody(r,M,{x:1.9,arm:(S,s)=>{const o=dbPress(r,{gx0:3.75,gx1:3.2,z0:1.3,z1:.55,h0:1.0})(S,s);o.pole=V(s,lerp(-1,-.4,r),lerp(-.25,.2,r));return VA.curlUp(o,s,j,V(3.2,7.8,1.9),1.0)}});band()}});
