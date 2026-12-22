import {start,pullstation,pu,V,lerp} from './_wA.js';
const rects=pullstation();
start({primary:'back',secondary:['biceps'],cam:[-21,3,-30],cam2:[31,4,-12],setup:{cam:[-34,2,8]},fault:{red:['elbows','shoulders'],cam:[-14,3,-34]},rects,update(r,m){
 pu(r,{gx:.72,bot:.1,m,arm:(S,s,{b})=>({pole:V(lerp(.4,2.6,b)*s,lerp(-1,-.25,b),lerp(lerp(.8,.35,r),-.1,b))})})}});
