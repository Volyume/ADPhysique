import {start,pose,V,lerp,reachY,pairDB,uprightBench,seatLegs} from './_g_press.js';
import * as VA from './_va.js';
const b=uprightBench(4.5,6),db=pairDB();
start({primary:'front_delts',secondary:['triceps','side_delts'],first:'lift',cam:[20,5,31],cam2:[-26,8,26],setup:{cam:[-26,8,26]},fault:{red:['lower_back','abs'],cam:[36,5,14]},follow:0,rects:b.rects,update(r,M){const x=M.bad,j=1-M.set;
 const L=VA.arch(VA.sit(j,V(0,5.4,-.1),-5,4),x);pose({pelvis:L.pelvis,pitch:L.pitch,spine:L.spine,neck:L.neck,clav:{e:lerp(1,17,r)},arm:(S,s)=>VA.curlUp({G:V(s*lerp(3.75,2.75,r),lerp(12.0,S.y+reachY(.58,-.2-S.z),r),lerp(.4,-.2,r)),k:V(-s,0,.12),pole:V(s*1,lerp(-1,-.4,r),.35)},s,j,V(2.0,6.85,2.7)),leg:seatLegs()});db()}});
