import {trx,arcD} from './_wN3.js';
import {V,lerp} from './_wN.js';
// wide fly with a small fixed elbow bend, a little below shoulder height, less lean. mistake: the elbows fold and row
trx({primary:'rear_delts',secondary:['back'],t0:37,zf:-3.6,cam:[20,12,-29],cam2:[-29,7,-16],setup:{cam:[31,6,9]},fault:{red:['elbows','biceps'],cam:[17,12,-31]},clav:r=>({e:lerp(1,0,r),p:lerp(9,-14,r)}),
 arms:(s,r,x)=>{const u=arcD(V(.02*s,-.06,1),V(s,-.14,-.16),r),f=arcD(V(-.2*s,.02,1),V(.95*s,-.08,.24),r);return {u:u.lerp(V(.35*s,-.75,-.6),.95*x),f:f.lerp(V(-.02*s,.15,1),.95*x),k:V(0,1,0),el:V(.4*s,-1,-.3)}}});
