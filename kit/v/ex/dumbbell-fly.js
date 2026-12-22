import {start,pose,V,lerp,onBench,legsBench,pairDB,flyArm} from './_a_press.js';
const b=onBench(0),db=pairDB();
start({primary:'chest',secondary:[],first:'lower',cam:[21,25,19],rects:b.rects,update(r){
 pose({pelvis:b.P,pitch:b.pt,neck:-19,head:7,clav:{e:-3,p:lerp(0,-8,r)},arm:(S,s)=>flyArm(S,s,b.pt,lerp(3,91,r),25,.12),leg:legsBench(2.7)});db()}});
