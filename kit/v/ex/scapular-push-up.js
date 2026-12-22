import {start,V,lerp,plank,palm} from './_a_press.js';
const Z=5.0,X=2.35;
// arms stay locked, only the shoulder blades move
start({primary:'back',secondary:['chest'],cam:[-26,13,-15],cam2:[29,6,13],setup:{cam:[-31,6,14]},fault:{red:['elbows','triceps'],cam:[33,5,10]},follow:0,rects:[[X,Z,1.1,2],[-X,Z,1.1,2],[.95,-8,.9,1],[-.95,-8,.9,1],[0,0,2.6,9]],update(r,M){const x=M.bad,j=1-M.set;
 plank({kneel:j,toe:V(0,.12,-8.4),sh:5.42-1.75*x,phi:68,neck:-12,clav:{p:lerp(20,-20,r)*(1-.3*x),e:lerp(0,3,r)},arm:(S,s)=>({...palm(X,Z,s,4),pole:V(s*.9,.2,-1)})})}});
