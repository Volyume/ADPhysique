import {start,pose,V,lerp,decline,pairDB,flyArm} from './_g_press.js';
import * as VA from './_va.js';
const b=decline(16),db=pairDB();
start({primary:'chest',secondary:[],first:'lower',cam:[24,17,21],cam2:[-25,14,20],setup:{cam:[-25,14,20]},fault:{red:['elbows','biceps']},follow:0,rects:b.rects,update(r,M){const x=M.bad,j=1-M.set;
 const L=VA.lie(j,b.P,b.pt,{inc:-16,up:46});pose({pelvis:L.pelvis,pitch:L.pitch,spine:L.spine,neck:-19+L.nk,head:7,clav:{e:-3,p:lerp(0,-8,r)},arm:(S,s)=>VA.up(flyArm(S,s,-92,lerp(3,90,r),25+70*x,.10),S,s,L.sp,j,{x:1.9,f:2.1,k:V(0,1,0)}),leg:b.leg});db()}});
