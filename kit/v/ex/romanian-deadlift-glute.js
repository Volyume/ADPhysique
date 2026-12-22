import {start,barbell,lerp} from './_wE.js';
import {hinge} from './_c_squat_hinge.js';
const bar=barbell({plates:[[2.25,.42]],half:9.4,grip:6.3});
// hips travel further back than in the standard version; mistake: the knees bend and it turns into a squat
start({primary:'glutes',secondary:['hamstrings','back'],first:'lower',cam:[27,6,-23],cam2:[-31,5,-15],setup:{cam:[33,5,-7]},fault:{red:['quads','knees'],cam:[19,7,28]},update(r,m){const b=m.bad;
 bar.position.copy(hinge(r,{th:[2,lerp(41,60,b)],sh:[1,lerp(-1,25,b)],pt:[0,lerp(75,42,b)],gx:2.35,x:1.35,clear:.05,m:{set:m.set,bad:0,f:0}}))}});
