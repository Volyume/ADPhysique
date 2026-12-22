import {start,V,lerp,pu,palm} from './_wH.js';
const X=2.75,Zf=6.35,Zb=3.75;
// left hand in front, right hand further back
start({primary:'chest',secondary:['triceps','front_delts'],first:'lower',cam:[23,13,24],cam2:[-29,11,17],setup:{cam:[-29,11,17]},fault:{red:['hips','lower_back'],cam:[31,12,-8]},follow:0,rects:[[X,Zf,1.1,2],[-X,Zb,1.1,2],[.95,-8,.9,1],[-.95,-8,.9,1],[0,0,2.6,9]],update(r,M){const x=M.bad,j=1-M.set;
 pu({sh:lerp(4.98,1.8,r)+.5*x,phi:lerp(68,82,r),kneel:j,roll:-30*x,twist:0,lift:.5*x,clav:{p:lerp(4,-6,r)},arm:(S,s)=>({...palm(X,s>0?Zf:Zb,s,4),pole:s>0?V(1,.15,-.75):V(-.8,.35,-1)})})}});
