import {start,topHalf} from './_wM.js';
import {pullstation,pullup} from './_b_pull.js';
const rects=pullstation();
start({secondary:['back'],cam:[20,3,31],cam2:[-31,3,-14],setup:{cam:[20,3,31]},fault:{red:['elbows'],phase:topHalf,cam:[31,3,16]},rects,update(r,m){pullup(r,{gx:1.05,under:true,m,fault:'none'})}});
