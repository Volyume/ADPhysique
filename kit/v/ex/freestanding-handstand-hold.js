import {startLive} from './_wF.js';
import {inv,kickUp,freeLeg,lerp,ss} from './_wF3.js';
// small sway that the fingers correct
const sway=t=>t<=0||t>=4.7?0:Math.sin(Math.PI*t/4.7)*Math.sin(2*Math.PI*t/2.35);
startLive({secondary:['triceps','abs'],cam:[29,4,-22],cam2:[-31,6,-14],setup:{cam:[30,5,-19]},samples:[-1,0,1],rects:[[2.3,1.4,1.1,2],[-2.3,1.4,1.1,2]],phase:sway,fault:{red:['hips','lower_back'],cam:[36,3,-6],phase:u=>u<.24?[0,ss(.02,.24,u),1]:u<.5?[.6*Math.sin(Math.PI*2*(u-.24)/.26),1,1]:u<.70?[0,1-ss(.5,.70,u),1]:[.6*Math.sin(Math.PI*2*(u-.70)/.3)*Math.sin(Math.PI*(u-.70)/.3),0,0]},
 update(r,M){const x=M.bad,u=M.set,fin=freeLeg(180);if(u<1)return kickUp(u,{S1:[5.28,.0],p1:180,gx:2.3,turn:6,fin});
  inv({S0:[5.28-.12*x,.0-.05*r+.55*x],p:180+1.1*r+13*x,spine:0,gx:2.3,clav:{e:16-3*x,p:2},leg:(H,s)=>freeLeg(180+2.2*r-46*x)(H,s)})}});
