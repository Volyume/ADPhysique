import {start,V,lerp,dumbbell,along,out,handOnHip} from './_f_glutes_core_neck.js';
import {pose,dir,fk,stand} from './_e_arms.js';
const db=dumbbell({r:.72,w:.85});
start({primary:'abs',secondary:[],first:'lower',cam:[9,4,36],update(r){const H=V(lerp(0,-.3,r),8.5,0);
 pose({pelvis:H,roll:lerp(0,-5,r),side:lerp(0,-34,r),clav:{e:-3},thumb:{R:.4},leg:stand(1.45),arm:(S,s)=>s<0?handOnHip(H,s):fk(S,s,{u:dir(s,-1,lerp(.2,.06,r)),fa:dir(s,7,lerp(.12,.04,r)),g:90})});
 along(db,out.L.G,out.L.k)}});
