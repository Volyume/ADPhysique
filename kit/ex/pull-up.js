import {start,pullstation,pullup} from './_b_pull.js';
const rects=pullstation();
start({primary:'back',secondary:['biceps'],cam:[-19,3,-32],rects,update(r){pullup(r,{gx:3.05})}});
