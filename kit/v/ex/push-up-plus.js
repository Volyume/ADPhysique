import {start,V,lerp,ss,pu,palm,seq} from './_wH.js';
const Z=5.0,X=2.45;
// r 0..1 the push-up, 0..-1 the extra push that spreads the shoulder blades at the top
start({primary:'chest',secondary:['abs'],first:'lower',cam:[27,6,22],cam2:[-28,6,18],setup:{cam:[27,6,22]},samples:[0,.5,1,-.5,-1],views:[0,1,-1],phase:t=>t<.05||t>4.6?0:t<1.4?ss(.05,1.4,t):t<1.5?1:t<2.35?1-ss(1.5,2.35,t):t<3.05?-ss(2.35,3.05,t):t<3.75?-1:-1+ss(3.75,4.6,t),
 fault:{red:['upper_back'],cam:[29,14,-9],phase:seq([[0,1,1.2,0,0],[1,0,1.0,0,.55],[0,0,.35,.55,1],[0,0,1.1,1,1],[0,-1,1.0,1,0],[-1,-1,.9,0,0],[-1,0,.8,0,0]])},follow:0,rects:[[X,Z,1.1,2],[-X,Z,1.1,2],[.95,-8,.9,1],[-.95,-8,.9,1],[0,0,2.6,9]],update(r,M){const x=M.bad,j=1-M.set,d=Math.max(0,r),p=Math.max(0,-r);
 pu({kneel:j,sh:lerp(lerp(5.05,5.62,p),1.8,d)-.22*x*(1-d),phi:lerp(68,82,d),spine:13*p-3*x,neck:-14+7*p,clav:{e:1.5*p,p:lerp(lerp(0,24,p),-7,d)-15*x*(1-d)},arm:(S,s)=>({...palm(X,Z,s,4),pole:V(s*lerp(.8,1,d),.2,-1)})})}});
