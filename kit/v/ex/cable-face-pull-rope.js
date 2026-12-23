import {facePull} from './_wN2.js';
import {V,lerp} from './_wN.js';
// elbows high and wide, hands turned back beside the ears. mistake: the shoulders shrug up
facePull({primary:'rear_delts',secondary:['back','traps'],w:3.05,pr:[10,-14],lift:r=>.25*r,cam:[-21,14,-27],cam2:[27,9,-20],setup:{cam:[-33,6,-6]},fault:{red:['traps','neck'],cam:[-17,9,-30]},e:(r,b)=>lerp(1,-1,r)+24*b*r});
