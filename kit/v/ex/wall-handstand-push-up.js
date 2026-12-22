import {startLive} from './_wF.js';
import {inv,kickUp,wall,wallLeg,lerp,ss} from './_wF3.js';
const W=2.9,fin=wallLeg(W),gx=2.75;wall(W);
startLive({first:'lower',secondary:['triceps','chest'],cam:[27,4,-25],cam2:[-30,6,-17],setup:{cam:[30,5,-19]},rects:[[gx,1.4,1.1,2],[-gx,1.4,1.1,2],[0,W,10,.6]],fault:{red:['elbows','shoulders'],cam:[7,3,-36]},
 update(r,M){const x=M.bad,u=M.set;if(u<1)return kickUp(u,{S1:[5.24,.12],p1:185,gx,turn:6,fin});
  inv({S0:[lerp(5.24,3.55,r),lerp(.12,.95,r)],p:lerp(185,182,r),gx,neck:-4*r,head:-3*r,clav:{e:lerp(16,3,r)+5*x*r,p:2},pole:[lerp(.5,2.6,x),0,lerp(-1,.25,x)],leg:fin})}});
