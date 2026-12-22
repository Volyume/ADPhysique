import {early,start,pullstation,pullup} from './_b_pull.js';
const rects=pullstation();
start({primary:'back',secondary:['biceps'],cam:[-21,3,-30],cam2:[31,4,-12],setup:{cam:[-34,2,8]},fault:{red:['hips'],phase:early},rects,update(r,m){const b=m.bad,q=1-m.set;pullup(r,{gx:2.1,under:true,m})}});
