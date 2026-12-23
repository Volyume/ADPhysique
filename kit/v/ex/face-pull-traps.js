import {facePull} from './_wN2.js';
import {V,lerp,ss} from './_wN.js';
// the pull is finished with a clear shrug. mistake: the shoulders stay down
facePull({primary:'traps',secondary:['rear_delts'],cam:[-24,11,-26],cam2:[25,8,-24],fault:{red:['shoulders'],cam:[-20,9,-29]},e:(r,b)=>lerp(1,22,ss(.55,1,r))-26*b*ss(.4,1,r),lift:r=>.75*ss(.55,1,r),drop:.75});
