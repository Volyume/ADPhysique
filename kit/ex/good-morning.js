import {start,pose,V,D,lerp,rot,barbell,rackArm,barOnBack,DIM,Y} from './_i_legs.js';
const bar=barbell({plates:[[2.0,.42]],half:9.2,grip:6.5});
start({primary:'hamstrings',secondary:['back','glutes'],first:'lower',cam:[30,6,-19],update(r){const a=lerp(4,42,r)*D,b=lerp(2,-6,r)*D,p=lerp(4,70,r),K=V(0,.71+DIM.LS*Math.cos(b),DIM.LS*Math.sin(b));
 pose({pelvis:V(0,K.y+DIM.LT*Math.cos(a)-.03,K.z-DIM.LT*Math.sin(a)),pitch:p,neck:-p*.14,head:-p*.10,clav:{e:4,p:-10},arm:(S,s)=>{const g=rackArm(3.8)(S,s),q=rot(V(1,0,0),p);return {...g,f:g.f.applyQuaternion(q),pole:g.pole.applyQuaternion(q)}},
  leg:(h,s)=>({A:V(1.45*s,.71,0),pole:V(.12*s,0,1),foot:rot(Y,8*s)})});barOnBack(bar)}});
