import {trx,arcD} from './_wN3.js';
import {V,lerp} from './_wN.js';
// hands to the sides of the face, elbows high and wide. mistake: the elbows drop, a row
trx({primary:'rear_delts',secondary:['back'],t0:42,zf:-.6,cam:[-22,10,-27],cam2:[26,8,-23],setup:{cam:[32,6,6]},fault:{red:['elbows'],cam:[-24,9,-25]},clav:r=>({e:lerp(2,2,r),p:lerp(9,-13,r)}),
 arms:(s,r,x)=>{const u=arcD(V(-.12*s,-.03,1),V(.92*s,.04,-.22),r),f=arcD(V(-.14*s,.02,1),V(-.50*s,.68,.42),r);return {u:u.lerp(V(.22*s,-.9,-.35),.95*x),f:f.lerp(V(-.05*s,.45,.9),.95*x),k:V(-s,.05,0).lerp(V(-.35*s,.6,-.8),r),el:V(.8*s,-.6,-.2)}}});
