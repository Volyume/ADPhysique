import {start,pose,V,lerp,reachY,onBench,legsBench,pairDB} from './_a_press.js';
import * as VA from './_va.js';
const b=onBench(0),db=pairDB();
start({primary:'chest',secondary:['triceps','front_delts'],first:'lower',cam:[21,25,19],cam2:[-24,17,20],setup:{cam:[-24,17,20]},fault:{red:['shoulders']},follow:0,rects:b.rects,update(r,M){const x=M.bad,j=1-M.set;
 const L=VA.lie(j,b.P,b.pt,{inc:0,up:42});pose({pelvis:L.pelvis,pitch:L.pitch,spine:L.spine,neck:-19+L.nk,head:7,clav:{e:-3,p:-6},arm:(S,s)=>VA.up({G:V(s*(lerp(1.75,4.35,r)+.25*Math.sin(Math.PI*r)+.6*x),lerp(S.y+reachY(.42,.2),7.75-1.35*x,r),lerp(-5.3,-4.35,r)),k:V(-s,0,.12),pole:V(s*1,-1-.8*x,.55)},S,s,L.sp,j,{x:2.6}),leg:legsBench()});db()}});
