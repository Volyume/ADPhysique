import {start,pullstation,pu,dipBelt,rush} from './_wA.js';
const rects=pullstation(),belt=dipBelt();
start({primary:'back',secondary:['biceps'],cam:[-21,3,-30],cam2:[31,4,-12],setup:{cam:[-34,2,8]},fault:{red:['shoulders','elbows'],phase:rush},rects,update(r,m){belt.set(pu(r,{gx:2.1,k:1,m,rush:1}),m.bad)}});
