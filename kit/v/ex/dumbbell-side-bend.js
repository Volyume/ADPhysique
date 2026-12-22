import {start,V,lerp,dumbbell,along,out,handOnHip} from './_f_glutes_core_neck.js';
import {pose,dir,fk,stand,vSlouch,hang,mixA} from './_e_arms.js';
const db=dumbbell({r:.72,w:.85});
start({primary:'abs',secondary:[],first:'lower',cam:[9,4,36],cam2:[24,5,-27],setup:{cam:[9,4,36]},fault:{red:['lower_back','shoulders'],cam:[24,8,26]},update(r,m){const b=m.bad,q=1-m.set;const H=V(lerp(0,-.3,r),8.5,0),Z=vSlouch({pelvis:H,clav:{e:-3}},q);
 pose({...Z,twist:-38*b,pitch:14*b,roll:lerp(0,-5,r),side:lerp(0,-34,r),thumb:{R:.4},leg:stand(1.45),arm:(S,s)=>s<0?mixA(handOnHip(H,s,14*b),hang(S,s),q):fk(S,s,{u:dir(s,-1+16*b,lerp(.2,.06,r)+.2*b),fa:dir(s,7,lerp(.12,.04,r)+.14*b),g:90})});
 along(db,out.L.G,out.L.k)}});
