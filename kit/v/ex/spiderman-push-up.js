import {start,V,lerp,ss,pu,puRects,puArm,tuckLeg} from './_wH.js';
const kd=s=>V(.70*s,-.04,.86),sd=s=>V(-.06*s,-.10,-1);
// r > 0: left knee, r < 0: right knee
const one=t=>t<.05?0:t<1.35?ss(.05,1.35,t):t<1.6?1:1-ss(1.6,2.3,t);
start({primary:'chest',secondary:['abs','triceps'],first:'lower',phase:t=>t>=4.65?0:t<2.35?one(t):-one(t-2.35),samples:[0,.5,1,-.5,-1],views:[0,1,-1],cam:[-26,8,24],cam2:[29,8,17],setup:{cam:[29,8,17]},fault:{red:['hips'],dim:.3,cam:[31,9,14]},follow:0,rects:puRects(),update(r,M){const a=Math.abs(r),x=M.bad,j=1-M.set,c=Math.sign(r)||1,w=ss(.12,1,a)*(1-.72*x);
 pu({sh:lerp(5.12,1.95,a),phi:lerp(68,82,a),kneel:j,clav:{p:lerp(4,-6,a)},arm:puArm(),roll:-c*3*a*0,leg:a>0?(H,s,n)=>s===c?tuckLeg(H,s,n,w,kd(s),sd(s)):n:null})}});
