import {trx,arcD} from './_wN3.js';
import {V,lerp} from './_wN.js';
// elbows bend at shoulder height, hands rotate up: a W. mistake: the elbows sink to the ribs, shoulders creep up
trx({primary:'rear_delts',secondary:['traps'],t0:40,zf:-1.6,cam:[-19,11,-29],cam2:[28,7,-19],setup:{cam:[32,6,6]},fault:{red:['shoulders','elbows'],cam:[-16,10,-31]},clav:(r,x)=>({e:lerp(2,3,r)+14*x,p:lerp(7,-13,r)*(1-.5*x)}),
 arms:(s,r,x)=>{const u=arcD(V(-.12*s,-.03,1),V(.95*s,-.12,-.25),r),f=arcD(V(-.14*s,.02,1),V(.42*s,.9,.12),r);return {u:u.lerp(V(.36*s,-1,-.15),.95*x),f:f.lerp(V(.28*s,.85,.5),.95*x),k:V(-s,.02,0),el:V(.5*s,-1,-.2)}}});
