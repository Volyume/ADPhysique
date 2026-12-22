import {start,V,lerp,pu,palm,box,add,dark,VA} from './_wH.js';
const Z=5,X=3.35,Y=1.35;
// two solid blocks; the chest sinks between them, below the level of the hands
for(const s of [1,-1])add(box(1.95,Y,3.7,.14),dark,V(X*s,Y/2,Z+.35));
start({primary:'chest',secondary:['triceps','front_delts'],first:'lower',cam:[25,6,27],cam2:[-29,8,20],setup:{cam:[-29,8,20]},fault:{red:['shoulders','elbows'],cam:[31,8,17],phase:VA.rush},follow:0,rects:[[X,Z+.35,1.95,3.7],[-X,Z+.35,1.95,3.7],[.95,-8,.9,1],[-.95,-8,.9,1],[0,-1,2.6,8]],update(r,M){const x=M.bad,j=1-M.set;
 pu({kneel:j,toe:V(0,.12,-8.35),sh:lerp(6.2,2.0,r)+.1*x*r,phi:lerp(64,81,r),clav:{e:4*x*r,p:lerp(4,-8,r)},arm:(S,s)=>({...palm(X,Z,s,2,Y),pole:V(s*(1+.3*x),.35,-.9+.5*x)})})}});
