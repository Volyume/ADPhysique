import {startLive} from './_wF.js';
import {inv,kickUp,freeLeg,lerp,ss} from './_wF3.js';
const gx=2.45;
startLive({first:'lower',secondary:['triceps','chest'],cam:[29,4,-22],cam2:[-31,6,-14],setup:{cam:[30,5,-19]},rects:[[gx,1.4,1.1,2],[-gx,1.4,1.1,2]],fault:{red:['hips'],cam:[36,3,-6]},
 update(r,M){const x=M.bad,u=M.set;if(u<1)return kickUp(u,{S1:[5.26,0],p1:180,gx,turn:6,fin:freeLeg(180)});
  // the head goes ahead of the hands, the legs lean the other way so the body stays over them
  inv({S0:[lerp(5.26,3.55,r),lerp(0,1.05,r)],p:lerp(180,174,r)+11*x,gx,neck:-4*r,head:-3*r,clav:{e:lerp(16,3,r),p:2},pole:[.75,0,-1],leg:(H,s)=>freeLeg(lerp(180,175,r)-52*x)(H,s)})}});
