import {start,pose,V,lerp,dir,fk,stand,pairDB} from './_g_press.js';
const db=pairDB();
start({primary:'front_delts',secondary:[],first:'lift',cam:[27,5,26],update(r){
 pose({pelvis:V(0,8.55,0),pitch:lerp(1,-1,r),clav:{e:lerp(-1,5,r),p:lerp(2,6,r)},leg:stand(1.35),
  arm:(S,s)=>fk(S,s,{u:dir(s,lerp(6,86,r),.02),fa:dir(s,lerp(23,95,r),lerp(-.10,.0,r)),g:180})});db()}});
