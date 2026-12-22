import {start,pullstation,archer,bothSides,sideFault} from './_wG.js';
import {redArm} from './_vf.js';
const rects=pullstation({x:7.2});redArm(-1);
start({primary:'back',secondary:['biceps'],cam:[-9,3,-35],cam2:[20,4,30],setup:{cam:[-32,2,12]},samples:[-1,-.5,0,.5,1],views:[0,1,-1],phase:bothSides,follow:0,fault:{red:['elbows','biceps'],cam:[-14,3,-33],phase:sideFault},rects,update(r,m){archer(Math.abs(r),r<0?-1:1,{m,b:m.bad})}});
