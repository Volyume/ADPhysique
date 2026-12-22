import {start,kbell,floorPress,floorRects,rep} from './_l_kb.js';
const kb=[kbell(),kbell()];
start({primary:'chest',secondary:['triceps','front_delts','abs'],cam:[22,17,17],cam2:[-22,18,17],setup:{cam:[-22,18,17]},fault:{red:['hips','lower_back'],cam:[27,13,9]},rects:floorRects,samples:[0,.5,1,-.5,-1],views:[0,1,-1],
 phase:t=>t>=4.7?0:rep(t,.1,.85,.2,1.15)-rep(t,2.35,.85,.2,1.15),update(r,m){floorPress(kb,Math.max(0,r),Math.max(0,-r),{q:1-m.set,hip:m.bad})}});
