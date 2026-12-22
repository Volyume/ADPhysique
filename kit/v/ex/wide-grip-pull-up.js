import {start,pullstation,pu,topHalf,V,lerp} from './_wA.js';
const rects=pullstation({x:6.7});
start({primary:'back',secondary:['biceps'],cam:[-16,3,-33],cam2:[31,4,-14],setup:{cam:[-32,2,12]},fault:{red:['elbows','shoulders'],phase:topHalf},rects,update(r,m){
 pu(r,{gx:4.45,bot:.45,top:-.15,m,arm:(S,s)=>({pole:V(1.0*s,-.9,lerp(.25,-.2,r))})})}});
