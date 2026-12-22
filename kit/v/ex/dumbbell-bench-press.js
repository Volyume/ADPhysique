import {start,pose,V,lerp,reachY,onBench,legsBench,pairDB} from './_a_press.js';
const b=onBench(0),db=pairDB();
start({primary:'chest',secondary:['triceps','front_delts'],first:'lower',cam:[21,25,19],rects:b.rects,update(r){
 pose({pelvis:b.P,pitch:b.pt,neck:-19,head:7,clav:{e:-3,p:-6},arm:(S,s)=>({G:V(s*(lerp(1.75,4.35,r)+.25*Math.sin(Math.PI*r)),lerp(S.y+reachY(.42,.2),7.75,r),lerp(-5.3,-4.35,r)),k:V(-s,0,.12),pole:V(s*1,-1,.55)}),leg:legsBench()});db()}});
