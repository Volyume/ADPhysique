import {start,V,lerp,dumbbell,along,out} from '../kit.js';
import {pose,dir,fk,stand,hang} from './_e_arms.js';
const db=dumbbell();
start({primary:'biceps',secondary:['forearms'],cam:[8,5,34],update(r){
 pose({pelvis:V(0,8.55,0),clav:{e:-1},leg:stand(1.25),thumb:{R:.4},arm:(S,s)=>s<0?hang(S,s):fk(S,s,{u:dir(s,lerp(2,8,r),.15),fa:dir(s,lerp(13,131,r),lerp(.16,-.68,r)),g:90})});
 along(db,out.L.G,out.L.k)}});
