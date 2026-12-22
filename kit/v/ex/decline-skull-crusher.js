import {start,pose,V,lerp,dir,fk,decline,barbell,holdBar} from './_g_press.js';
const b=decline(16),bar=barbell({plates:[[1.35,.36]],half:7.2,grip:4.9});
start({primary:'triceps',secondary:[],first:'lower',cam:[30,10,15],rects:b.rects,update(r){
 pose({pelvis:b.P,pitch:b.pt,neck:-19,head:7,clav:{e:-1,p:4},leg:b.leg,arm:(S,s)=>fk(S,s,{u:dir(s,161,.0),fa:dir(s,lerp(170,289,r),0),g:180,gx:2.17})});holdBar(bar)}});
