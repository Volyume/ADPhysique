import {trx,arcD} from './_wN3.js';
import {V,lerp} from './_wN.js';
// straight arms from in front of the chest to overhead beside the ears. mistake: the elbows bend
trx({primary:'traps',secondary:['rear_delts'],t0:40,zf:-1.2,cam:[31,6,12],cam2:[25,7,-27],setup:{cam:[32,5,8]},fault:{red:['elbows'],cam:[32,6,10]},clav:r=>({e:lerp(2,21,r),p:lerp(7,0,r)}),
 arms:(s,r,x)=>{const u=arcD(V(-.16*s,-.05,1),V(-.02*s,1,.03),r);return {u:u.clone().add(V(.35*s*x,-.35*x,.25*x)),f:u.clone().add(V(-.30*s*x,.1*x,-1.15*x)),k:V(-s,0,0),el:V(.5*s,-1,.3)}}});
