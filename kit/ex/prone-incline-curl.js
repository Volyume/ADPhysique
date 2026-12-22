import {start,V,lerp,dumbbell} from '../kit.js';
import {pose,dir,fk} from './_e_arms.js';
import {incline,toes} from './_b_pull.js';
import {dbs} from './_j_arms_core.js';
const I=incline({a:46,y:7.2,hi:4.6}),db=[dumbbell(),dumbbell()];
start({primary:'biceps',secondary:[],cam:[25,6,25],rects:I.rects,update(r){
 pose({pelvis:I.H,pitch:I.p,neck:-10,head:-8,clav:{e:2,p:6},leg:toes(1.4,-5.0),arm:(S,s)=>fk(S,s,{u:dir(s,2,.12),fa:dir(s,lerp(10,136,r),lerp(.2,.12,r)),g:lerp(22,6,r)})});
 dbs(db)}});
