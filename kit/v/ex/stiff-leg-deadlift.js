import {start,barbell,hinge} from './_c_squat_hinge.js';
const bar=barbell({plates:[[2.25,.42]],half:9.4,grip:6.3});
start({primary:'hamstrings',secondary:['back','glutes'],first:'lower',cam:[30,5,-19],cam2:[-30,5,-19],setup:{cam:[33,5,-9]},fault:{red:['lower_back','upper_back']},update(r,m){bar.position.copy(hinge(r,{th:[1,17],sh:[2,-6],pt:[0,80],m,round:50,keep:.58}))}});
