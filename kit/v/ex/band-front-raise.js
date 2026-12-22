import {start,lerp,raiseBody,frontArm,footBand} from './_wF.js';
const band=footBand(1.3);
start({cam:[27,5,26],cam2:[-26,5,27],setup:{cam:[-26,5,27]},fault:{mode:'redo',red:['lower_back','hips'],cam:[37,4,8]},update(r,M){raiseBody(r,M,{kind:'swing',x:1.3,arm:frontArm(r,1-M.set)});band()}});
