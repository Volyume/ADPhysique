import {start,V,lerp,ss,pu,puRects,palm} from './_wH.js';
const X=5.0,Z=4.7,one=t=>t<.05?0:t<1.35?ss(.05,1.35,t):t<1.55?1:1-ss(1.55,2.3,t);
// r > 0: down over the left arm, r < 0: over the right
start({primary:'chest',secondary:['triceps','front_delts'],first:'lower',phase:t=>t>=4.65?0:t<2.35?one(t):-one(t-2.35),samples:[0,.5,1,-.5,-1],views:[0,1,-1],cam:[-12,12,33],cam2:[24,13,24],setup:{cam:[24,13,24]},fault:{red:['hips'],dim:.3,cam:[25,17,-13]},follow:0,rects:puRects(X,Z,1.3),update(r,M){const a=Math.abs(r),c=Math.sign(r)||1,x=M.bad,j=1-M.set;
 pu({sx:1.3,sh:lerp(4.55,1.95,a),phi:lerp(68,82,a),kneel:j,sway:(2.0-.42*x)*r,twk:1,roll:27*x*c,lift:0,clav:{p:lerp(4,-5,a)},arm:(S,s)=>({...palm(X,Z,s,-22),pole:s===c?V(s*.9,.55,-.6):V(s*.1,.6,-1)})})}});
