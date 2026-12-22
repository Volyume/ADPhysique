import {start,pose,V,lerp,reachY,decline,pairDB} from './_g_press.js';
const b=decline(16),db=pairDB();
start({primary:'chest',secondary:['triceps'],first:'lower',cam:[24,17,21],rects:b.rects,update(r){
 pose({pelvis:b.P,pitch:b.pt,neck:-19,head:7,clav:{e:-3,p:-6},arm:(S,s)=>({G:V(s*(lerp(1.75,4.3,r)+.25*Math.sin(Math.PI*r)),S.y+lerp(reachY(.42,.25),2.55,r),S.z+lerp(.25,1.6,r)),k:V(-s,0,.12),pole:V(s*1,-1,.7)}),leg:b.leg});db()}});
