import {start,pose,V,lerp,onBench,legsBench,pairDB,flyArm} from './_a_press.js';
const b=onBench(32),db=pairDB();
start({primary:'chest',secondary:[],first:'lower',cam:[20,17,26],rects:b.rects,update(r){
 pose({pelvis:b.P,pitch:b.pt,neck:-19,head:7,clav:{e:-3,p:lerp(0,-8,r)},arm:(S,s)=>flyArm(S,s,b.pt,lerp(3,91,r),25,.12),leg:legsBench(3.3)});db()}});
