import {start,pose,V,lerp,reachY,onBench,legsBench,pairDB} from './_g_press.js';
const b=onBench(0),db=pairDB();
start({primary:'triceps',secondary:['chest'],first:'lower',cam:[28,13,18],rects:b.rects,update(r){
 pose({pelvis:b.P,pitch:b.pt,neck:-19,head:7,clav:{e:-3,p:lerp(2,-5,r)},arm:(S,s)=>({G:V(s*(lerp(.68,2.45,r)+.35*Math.sin(Math.PI*r)),lerp(S.y+reachY(1.5,.35),7.65,r),lerp(-5.15,-3.75,r)),k:V(0,0,-1),pole:V(s*.3,-1,1)}),leg:legsBench()});db()}});
