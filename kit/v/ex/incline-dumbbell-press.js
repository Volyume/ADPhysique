import {start,pose,V,lerp,reachY,onBench,legsBench,pairDB,bp} from './_a_press.js';
const b=onBench(32),db=pairDB();
start({primary:'chest',secondary:['triceps','front_delts'],first:'lift',cam:[22,17,24],rects:b.rects,update(q){const r=1-q;
 pose({pelvis:b.P,pitch:b.pt,neck:-19,head:7,clav:{e:-3,p:-6},arm:(S,s)=>({G:V(s*(lerp(1.75,4.3,r)+.25*Math.sin(Math.PI*r)),S.y+lerp(reachY(.42,.15),2.0,r),S.z+lerp(.15,1.2,r)),k:V(-s,0,.1),pole:V(s*1,-1,.35)}),leg:legsBench(3.3)});db()}});
