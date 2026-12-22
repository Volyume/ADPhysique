import {start,pose,V,lerp,dir,fk,onBench,legsBench,pairDB} from './_g_press.js';
const b=onBench(0),db=pairDB();
start({primary:'triceps',secondary:[],first:'lower',cam:[29,11,15],rects:b.rects,update(r){
 pose({pelvis:b.P,pitch:b.pt,neck:-19,head:7,clav:{e:-1,p:4},leg:legsBench(),arm:(S,s)=>fk(S,s,{u:dir(s,177,.02),fa:dir(s,lerp(187,297,r),.02),g:90})});db()}});
