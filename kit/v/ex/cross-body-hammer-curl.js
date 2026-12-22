import {start,V,lerp,dumbbell,along,out} from '../kit.js';
import {pose,dir,fk,stand,hang,vSlouch,redSide} from './_e_arms.js';
const db=dumbbell();redSide(1);
start({primary:'biceps',secondary:['forearms'],cam:[8,5,34],cam2:[33,6,10],setup:{cam:[8,5,34]},fault:{red:['shoulders','front_delts'],cam:[8,5,34]},update(r,m){const b=m.bad,q=1-m.set;
 pose({...vSlouch({pelvis:V(0,8.55,0),clav:{e:-1}},q),...(b?{clav:{L:{e:-1+10*b},R:{e:-1}}}:{}),leg:stand(1.25),thumb:{R:.4},arm:(S,s)=>s<0?hang(S,s):fk(S,s,{u:dir(s,lerp(2,8,r)+22*b,.15+.68*b),fa:dir(s,lerp(13,131,r)-12*b,lerp(.16,-.68,r)-.12*b),g:90})});
 along(db,out.L.G,out.L.k)}});
