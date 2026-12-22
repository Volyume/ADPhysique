import {start,V,lerp,dumbbell,along,out} from '../kit.js';
import {pose,dir,fk,stand} from './_e_arms.js';
const db=[dumbbell(),dumbbell()];
start({primary:'biceps',secondary:[],cam:[18,5,31],update(r){
 pose({pelvis:V(0,8.55,0),clav:{e:-1},leg:stand(1.25),arm:(S,s)=>fk(S,s,{u:dir(s,1,.14),fa:dir(s,lerp(12,136,r),lerp(.27,.1,r)),g:lerp(12,4,r)})});
 ['L','R'].forEach((k,i)=>along(db[i],out[k].G,out[k].k))}});
