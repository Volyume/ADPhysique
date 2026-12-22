import {start,V,lerp,dumbbell,along,out} from '../kit.js';
import {pose,dir,fk,stand} from './_e_arms.js';
const db=[dumbbell(),dumbbell()];
start({primary:'biceps',secondary:['forearms'],cam:[20,5,30],update(r){
 pose({pelvis:V(0,8.55,0),clav:{e:-1},leg:stand(1.25),arm:(S,s)=>fk(S,s,{u:dir(s,2,.16),fa:dir(s,lerp(13,136,r),lerp(.2,.06,r)),g:90})});
 ['L','R'].forEach((k,i)=>along(db[i],out[k].G,out[k].k))}});
