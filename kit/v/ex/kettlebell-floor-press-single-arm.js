import {redArm} from './_vf.js';redArm(1);
import {midFault,start,kbell,floorPress,floorRects} from './_l_kb.js';
const kb=[kbell()];
start({primary:'chest',secondary:['triceps','front_delts','abs'],first:'lift',cam:[26,14,13],cam2:[-25,15,9],setup:{cam:[26,14,13]},fault:{red:['abs'],cam:[-26,19,5],phase:midFault(.45)},follow:0,rects:floorRects,update(r,m){floorPress(kb,r,null,{q:1-m.set,hip:m.bad})}});
