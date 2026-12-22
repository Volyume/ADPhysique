import {start,pose,V,D,X,lerp,DIM,rot} from './_wJ.js';
import {landmine} from './_wB.js';
// tall kneeling, both hands on the sleeve end, pressed forward and slightly up
const PV=V(0,.75,12.8),L=14.6,ml=landmine(PV,L,{pd:4.2}),dr=(a,z)=>V(-Math.sin(z*D)*Math.cos(a*D),Math.sin(a*D),-Math.cos(z*D)*Math.cos(a*D));
start({primary:'abs',secondary:['front_delts'],first:'lift',cam:[-26,6,24],cam2:[29,7,12],setup:{cam:[29,7,12]},follow:0,fault:{red:['hips','lower_back'],cam:[31,10,-15]},rects:[...ml.rects,[0,-2.3,3.4,4.6]],update(r,m){const b=m.bad,q=1-m.set,a=lerp(37.5,57,r)-1.5*q,d=dr(a-3*b,-6*b);ml.aim(d);const yw=24*b,R=rot(V(0,1,0),yw);
 pose({pelvis:V(0,4.13,-.05-.2*q),yaw:yw,twist:6*b,pitch:lerp(2,5,r)+3*q,spine:2+10*q,neck:-3+7*q,clav:{e:lerp(-1,5,r),p:lerp(0,9,r)},
  arm:(S,s)=>{const f=V(-s*lerp(.75,.35,r),.35,1).applyQuaternion(R);f.addScaledVector(d,-f.dot(d)).normalize();return {G:ml.pt(d,L-(s>0?.62:1.62)),k:d.clone(),f,pole:V(s*lerp(.75,.6,r),-1,-.35).applyQuaternion(R)}},
  leg:(H,s)=>({A:V(1.15*s,.66,-DIM.LS+.03),pole:V(0,-1,.35),foot:rot(X,163)})})}});
