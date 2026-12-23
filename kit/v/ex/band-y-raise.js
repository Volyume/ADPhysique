import {start,V,lerp,raiseBody,footBand,fk,dir} from './_wF.js';
const band=footBand(1.3);
start({secondary:['traps'],cam:[20,5,31],cam2:[-29,7,20],setup:{cam:[-26,5,27]},fault:{red:['lower_back'],cam:[29,7,-19]},update(r,M){const j=1-M.set;
 raiseBody(r,M,{x:1.3,e:20,p:0,arm:(S,s)=>fk(S,s,{u:dir(s,lerp(8,158,r)-8*j,lerp(.0,.42,r)+.14*j),fa:dir(s,lerp(23,166,r)-12*j,lerp(-.04,.42,r)+.12*j),g:lerp(125,90,Math.min(1,r*1.6))-30*j})});band()}});
