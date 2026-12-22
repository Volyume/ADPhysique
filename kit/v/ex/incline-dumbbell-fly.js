import {start,pose,V,lerp,onBench,legsBench,pairDB,flyArm} from './_a_press.js';
import * as VA from './_va.js';
const b=onBench(32),db=pairDB();
start({primary:'chest',secondary:[],first:'lower',cam:[20,17,26],cam2:[-24,13,22],setup:{cam:[-24,13,22]},fault:{red:['elbows','biceps']},follow:0,rects:b.rects,update(r,M){const x=M.bad,j=1-M.set;
 const L=VA.lie(j,b.P,b.pt,{inc:32,up:24});pose({pelvis:L.pelvis,pitch:L.pitch,spine:L.spine,neck:-19+L.nk,head:7,clav:{e:-3,p:lerp(0,-8,r)},arm:(S,s)=>VA.up(flyArm(S,s,b.pt,lerp(3,91,r),25+70*x,.12),S,s,L.sp,j,{x:1.9,f:2.1,k:V(0,1,0)}),leg:legsBench(3.3)});db()}});
