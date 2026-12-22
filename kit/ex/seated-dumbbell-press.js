import {start,pose,V,lerp,reachY,pairDB,uprightBench,seatLegs} from './_g_press.js';
const b=uprightBench(4.5,6),db=pairDB();
start({primary:'front_delts',secondary:['triceps','side_delts'],first:'lift',cam:[20,5,31],rects:b.rects,update(r){
 pose({pelvis:V(0,5.4,-.1),pitch:-5,neck:4,clav:{e:lerp(1,17,r)},arm:(S,s)=>({G:V(s*lerp(3.75,2.75,r),lerp(12.0,S.y+reachY(.58,-.2-S.z),r),lerp(.4,-.2,r)),k:V(-s,0,.12),pole:V(s*1,lerp(-1,-.4,r),.35)}),leg:seatLegs()});db()}});
