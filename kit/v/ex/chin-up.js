import {start,pullstation,pullup} from './_b_pull.js';
const rects=pullstation();
start({primary:'back',secondary:['biceps'],cam:[-21,3,-30],rects,update(r){pullup(r,{gx:2.1,under:true})}});
