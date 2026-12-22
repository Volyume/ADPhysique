import {padPress,onBench,legsBench,pairDB,V,lerp,reachY,ss} from './_wH.js';
const b=onBench(0),db=pairDB(),one=t=>t<.05?0:t<.95?ss(.05,.95,t):t<1.1?1:1-ss(1.1,2.3,t);
// r > 0 presses the left arm, r < 0 the right; the other dumbbell waits at the chest
padPress({b,inc:0,up:42,phase:t=>t>=4.65?0:t<2.35?one(t):-one(t-2.35),samples:[0,.5,1,-.5,-1],views:[0,1,-1],leg:legsBench(),G:(S,s,q)=>{const r=1-Math.max(0,q*s);return V(s*(lerp(1.85,4.35,r)+.25*Math.sin(Math.PI*r)),lerp(S.y+reachY(.32,.2),7.75,r),lerp(-5.3,-4.35,r))},k:[-1,0,.12],pole:[1,-1,.55],
 mis:(x,r)=>({twist:-27*x*Math.sign(r||1),dG:V(0,.12*x,0)}),cam:[22,20,20],cam2:[-23,18,20],setup:{cam:[-24,17,20]},rects:b.rects,fault:{red:['abs','lower_back'],cam:[20,21,22]}},()=>db());
