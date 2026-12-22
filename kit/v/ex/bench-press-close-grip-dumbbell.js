import {start,pose,V,lerp,reachY,onBench,legsBench,pairDB} from './_g_press.js';
import * as VA from './_va.js';
const b=onBench(0),db=pairDB();
start({primary:'triceps',secondary:['chest'],first:'lower',cam:[28,13,18],cam2:[-27,15,18],setup:{cam:[-24,17,20]},fault:{red:['elbows','shoulders']},follow:0,rects:b.rects,update(r,M){const x=M.bad,j=1-M.set;
 const L=VA.lie(j,b.P,b.pt,{inc:0,up:42});pose({pelvis:L.pelvis,pitch:L.pitch,spine:L.spine,neck:-19+L.nk,head:7,clav:{e:-3,p:lerp(2,-5,r)},arm:(S,s)=>VA.up({G:V(s*(lerp(.68,2.45,r)+.35*Math.sin(Math.PI*r)+1.9*x),lerp(S.y+reachY(1.5,.35),7.65,r),lerp(-5.15,-3.75,r)),k:V(0,0,-1),pole:V(s*(.3+.8*x),-1,1-.7*x)},S,s,L.sp,j,{x:1.9,f:2.1,k:V(0,1,0)}),leg:legsBench()});db()}});
