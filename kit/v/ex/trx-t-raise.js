import {trx,arcD} from './_wN3.js';
import {V,lerp} from './_wN.js';
// straight arms, thumbs up, out to a T at shoulder height. mistake: the elbows bend
trx({primary:'rear_delts',secondary:['traps'],cam:[-20,11,-29],cam2:[29,7,-17],setup:{cam:[32,6,6]},fault:{red:['elbows'],cam:[-17,12,-31]},
 arms:(s,r,x)=>{const u=arcD(V(-.16*s,0,1),V(s,.02,-.02),r);return {u:u.clone().add(V(0,-.45*x,-.1*x)),f:u.clone().add(V(-.75*s*x,.35*x,1.0*x)),k:V(0,1,0),el:V(.2*s,-1,-.3)}}});
