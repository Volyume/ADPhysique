import {start,pose,V,lerp,dir,fk,decline,barbell,holdBar} from './_g_press.js';
import * as VA from './_va.js';
const b=decline(16),bar=barbell({plates:[[1.35,.36]],half:7.2,grip:4.9});
start({primary:'triceps',secondary:[],first:'lower',cam:[30,10,15],cam2:[-28,13,16],setup:{cam:[-26,14,20]},fault:{red:['elbows'],cam:[15,19,-24]},follow:0,rects:b.rects,update(r,M){const x=M.bad,j=1-M.set;
 const L=VA.lie(j,b.P,b.pt,{inc:-16,up:46});pose({pelvis:L.pelvis,pitch:L.pitch,spine:L.spine,neck:-19+L.nk,head:7,clav:{e:-1,p:4},leg:b.leg,arm:(S,s)=>VA.up(fk(S,s,{u:dir(s,161,.75*x),fa:dir(s,lerp(170,289,r),-.3*x),g:180,gx:2.17}),S,s,L.sp,j,{x:2.17,u:-.7,f:1.75})});holdBar(bar)}});
