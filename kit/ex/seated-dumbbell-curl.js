import {start,V,lerp,ss,dumbbell,bench} from '../kit.js';
import {pose,dir,fk} from './_e_arms.js';
import {dbs} from './_j_arms_core.js';
const b=bench({y:4.47,z0:1.1,z1:-4.0,w:2.7}),db=[dumbbell(),dumbbell()];
start({primary:'biceps',secondary:[],cam:[20,7,28],rects:b.rects,update(r){
 pose({pelvis:V(0,5.32,0),pitch:1,neck:2,clav:{e:-1},leg:(H,s)=>({A:V(1.9*s,.71,3.1),pole:V(.15*s,1,.8)}),arm:(S,s)=>fk(S,s,{u:dir(s,-3,.17),fa:dir(s,lerp(6,136,r),lerp(.2,.12,r)),g:lerp(88,6,ss(.12,.55,r))})});
 dbs(db)}});
