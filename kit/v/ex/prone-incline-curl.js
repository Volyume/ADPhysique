import {start,V,lerp,dumbbell} from '../kit.js';
import {pose,dir,fk} from './_e_arms.js';
import {incline,toes} from './_b_pull.js';
import {dbs} from './_j_arms_core.js';
const I=incline({a:46,y:7.2,hi:4.6}),db=[dumbbell(),dumbbell()];
start({primary:'biceps',secondary:[],cam:[25,6,25],cam2:[-32,6,10],setup:{cam:[25,6,25]},fault:{mode:'redo',red:['shoulders','lower_back'],cam:[33,7,4]},rects:I.rects,update(r,m){const b=m.bad,q=1-m.set;
 pose({pelvis:I.H,pitch:I.p-12*q-10*b,spine:-14*q-32*b,neck:-10-6*q+6*b,head:-8,clav:{e:2+4*b,p:6-10*b},leg:toes(1.4,-5.0),arm:(S,s)=>fk(S,s,{u:dir(s,2+14*b,.12),fa:dir(s,lerp(10,136,r),lerp(.2,.12,r)),g:lerp(22,6,r)})});
 dbs(db)}});
