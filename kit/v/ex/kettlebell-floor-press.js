import {redArm} from './_vf.js';redArm(1);
import {midFault,start,kbell,floorPress,floorRects} from './_l_kb.js';
const kb=[kbell()];
start({primary:'chest',secondary:['triceps','front_delts'],first:'lift',cam:[24,15,17],cam2:[-20,22,16],setup:{cam:[24,15,17]},fault:{red:['shoulders'],cam:[10,26,20],phase:midFault(.28)},rects:floorRects,update(r,m){floorPress(kb,r,null,{q:1-m.set,flare:m.bad})}});
