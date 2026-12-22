import {start,pose,V,lerp,dir,fk,stand,pairDB} from './_g_press.js';
import * as VA from './_va.js';
const db=pairDB();
start({primary:'front_delts',secondary:[],first:'lift',cam:[27,5,26],cam2:[-26,5,27],setup:{cam:[-26,5,27]},fault:{red:['lower_back'],cam:[36,5,-9]},follow:0,update(r,M){const x=M.bad,j=1-M.set;
 pose({pelvis:V(0,8.55-.12*x,1.0*x),pitch:lerp(1,-1,r)-13*x,spine:15*j-18*x,neck:9*j+10*x,clav:{e:lerp(-1,5,r),p:lerp(2,6,r)},leg:stand(1.35),
  arm:(S,s)=>fk(S,s,{u:dir(s,lerp(lerp(6,86,r),0,j),lerp(.02,.17,j)),fa:dir(s,lerp(lerp(23,95,r),10,j)+13*Math.sin(Math.PI*j),lerp(lerp(-.10,.0,r),.12,j)),g:lerp(180,92,j)})});db()}});
