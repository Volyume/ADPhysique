import {start,pose,V,lerp,dir,fk,onBench,legsBench,pairDB} from './_g_press.js';
import * as VA from './_va.js';
const b=onBench(0),db=pairDB();
start({primary:'triceps',secondary:[],first:'lower',cam:[29,11,15],cam2:[-28,14,16],setup:{cam:[-25,16,19]},fault:{red:['elbows','shoulders']},follow:0,rects:b.rects,update(r,M){const x=M.bad,j=1-M.set;
 const L=VA.lie(j,b.P,b.pt,{inc:0,up:42});pose({pelvis:L.pelvis,pitch:L.pitch,spine:L.spine,neck:-19+L.nk,head:7,clav:{e:-1,p:4},leg:legsBench(),arm:(S,s)=>VA.up(fk(S,s,{u:dir(s,177+42*x,.02),fa:dir(s,lerp(187,297,r)+30*x,.02),g:90}),S,s,L.sp,j,{x:2.0,f:2.1,k:V(0,1,0)})});db()}});
