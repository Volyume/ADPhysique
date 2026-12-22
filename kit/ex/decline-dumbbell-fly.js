import {start,pose,V,lerp,decline,pairDB,flyArm} from './_g_press.js';
const b=decline(16),db=pairDB();
start({primary:'chest',secondary:[],first:'lower',cam:[24,17,21],rects:b.rects,update(r){
 pose({pelvis:b.P,pitch:b.pt,neck:-19,head:7,clav:{e:-3,p:lerp(0,-8,r)},arm:(S,s)=>flyArm(S,s,-92,lerp(3,90,r),25,.10),leg:b.leg});db()}});
