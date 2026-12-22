import {start,pose,V,lerp,reachY,decline,pairDB} from './_g_press.js';
import * as VA from './_va.js';
const b=decline(16),db=pairDB();
start({primary:'chest',secondary:['triceps'],first:'lower',cam:[24,17,21],cam2:[-25,14,20],setup:{cam:[-25,14,20]},fault:{red:['shoulders']},follow:0,rects:b.rects,update(r,M){const x=M.bad,j=1-M.set;
 const L=VA.lie(j,b.P,b.pt,{inc:-16,up:46});pose({pelvis:L.pelvis,pitch:L.pitch,spine:L.spine,neck:-19+L.nk,head:7,clav:{e:-3,p:-6},arm:(S,s)=>VA.up({G:V(s*(lerp(1.75,4.3,r)+.25*Math.sin(Math.PI*r)+1.95*x),S.y+lerp(reachY(.42,.25),2.55,r),S.z+lerp(.25,1.6,r)),k:V(-s,0,.12),pole:V(s*1,-1+.4*x,.7)},S,s,L.sp,j,{x:2.6}),leg:b.leg});db()}});
