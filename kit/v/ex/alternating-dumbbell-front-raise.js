import {start,V,lerp,ss,raiseBody,frontArm,pairDB} from './_wF.js';
const db=pairDB();
// value 0..1 left arm, 0..-1 right arm
const up=(t,a)=>ss(a,a+.85,t)*(1-ss(a+1.05,a+2.2,t));
start({cam:[27,5,26],cam2:[-26,5,27],setup:{cam:[-26,5,27]},samples:[0,.5,1,-.5,-1],phase:t=>t<=2.35?up(t,.1):-up(t,2.4),
 fault:{red:['lower_back','hips'],cam:[37,4,8],phase:u=>{const f=u<.22?ss(0,.22,u):u<.32?1:1-ss(.32,.5,u);if(u<.51)return [f,f>0?1:0,1];return [-(u<.72?ss(.53,.72,u):u<.77?1:1-ss(.77,.98,u)),0,0]}},
 update(r,M){const l=Math.max(0,r),q=Math.max(0,-r),n=Math.abs(r);raiseBody(n,M,{kind:'swing',e:0,arm:(S,s)=>frontArm(s>0?l:q,1-M.set)(S,s)});db()}});
