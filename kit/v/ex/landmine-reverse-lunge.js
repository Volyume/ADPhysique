import {redSide,start,V,lerp,ss,landmine,onArc,at,lungeW,cupArm} from './_wC.js';
const lm=landmine(20.4,20),C=V(0,5.0,2.2);
redSide(1);start({primary:'quads',secondary:['glutes'],first:'lower',cam:[29,6,12],cam2:[-20,7,24],setup:{cam:[29,6,12]},fault:{red:['knees'],cam:[-9,8,30]},rects:lm.rects,update(r,m){const b=m.bad,q=1-m.set;
 onArc(lm,C,dz=>{lm.aim(at(C));return lungeW(r,'back',{pitch:[3,9],m,flt:'cave',slo:.6,neck:lerp(0,-4,r),clav:{p:9},H1:H=>{H.z+=dz;H.y=Math.min(H.y,.71+Math.sqrt(7.84**2-(H.z-2.65)**2),1.35+.8*Math.sin(Math.PI*ss(0,.52,r))+Math.sqrt(Math.max(1,7.8**2-(H.z-lerp(2.65,-6.63,ss(0,.52,r))-.5)**2)))},arm:cupArm(lm)})})}});
