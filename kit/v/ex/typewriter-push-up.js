import {start,V,lerp,ss,pu,puRects,palm,seq} from './_wH.js';
const X=5.0,Z=4.7;
// 0..1 down, 1..2 over to the left hand, 2..4 across to the right hand, 4..5 back to the middle; then 1..0 up
const ph=t=>t<.05||t>4.66?0:t<.95?ss(.05,.95,t):t<1.65?1+ss(.95,1.65,t):t<1.8?2:t<3.1?2+2*ss(1.8,3.1,t):t<3.2?4:t<3.85?4+ss(3.2,3.85,t):1-ss(3.9,4.66,t);
start({primary:'chest',secondary:['triceps','front_delts'],first:'lower',phase:ph,samples:[0,.5,1,2,3,4],views:[0,2,4],cam:[8,13,34],cam2:[-24,14,24],setup:{cam:[-24,14,24]},fault:{red:['shoulders','elbows'],cam:[9,9,34],phase:seq([[0,1,1.1,0,0],[1,2,.8,0,0],[2,3,.8,0,1],[3,3,1.1,1,1],[3,3,.8,1,0],[3,4,.8,0,0],[4,5,.7,0,0],[1,0,.9,0,0]])},follow:0,rects:puRects(X,Z,1.3),update(r,M){const a=Math.min(1,r),x=M.bad,j=1-M.set,w=r<=1?0:r<=2?r-1:r<=4?3-r:r-5;
 pu({sx:1.3,sh:lerp(4.55,1.95,a)+2.1*x,phi:lerp(68,82,a)-9*x,kneel:j,sway:2.0*w,clav:{p:lerp(4,-5,a)},arm:(S,s)=>{const b=Math.max(0,-w*s);return {...palm(X,Z,s,-22),pole:V(s*lerp(.9,.1,b),.55,lerp(-.6,-1,b))}}})}});
