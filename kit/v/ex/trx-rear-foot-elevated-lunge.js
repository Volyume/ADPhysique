import {redSide,start,pose,V,D,lerp,ss,rot,X,Y,station,link,strapM,add,box,toe,relaxed,liveFeet,slouch} from './_wC.js';
const {an,rects}=station(-6.0),L=13.2,m1=link(.08,strapM),a1=link(.06,strapM),a2=link(.06,strapM),c=add(box(1.35,.14,.8,.05),strapM);
redSide(1);start({primary:'quads',secondary:['glutes'],first:'lower',cam:[31,6,13],cam2:[-20,6,29],setup:{cam:[32,6,9]},fault:{red:['knees'],cam:[34,4,5]},rects,update(r,m){const b=m.bad,q=1-m.set,k=ss(.12,.92,m.set),sl=slouch(q*.6);
 const Az=lerp(-4.9,-6.9,r)+.5*b,Ay=an.y-Math.sqrt(L*L-(Az-an.z)**2)+.25,A1=V(-1.05,Ay,Az),ph=lerp(150,158,r),A=V(-1.05,.71,1.2).lerp(A1,k).add(V(0,.75*Math.sin(Math.PI*k),0)),ft=rot(Y,-4).slerp(rot(X,ph),ss(.05,.9,k)),H=V(.2*Math.sin(Math.PI*k),lerp(8.0,4.25,r)+.5*(1-k)+.1*b,lerp(.95,-.3,r)+.9*(1-k)+1.45*b);
 pose({pelvis:H,pitch:lerp(5,13,r)+sl.pitch+7*b,spine:sl.spine,neck:lerp(-2,-6,r)+sl.neck,head:sl.head,clav:{p:sl.p},arm:relaxed,leg:(h,s)=>s>0?{...toe(V(1.05,.71,2.2),1,16*b,4),pole:V(.08,.1,1)}:{A,pole:V(0,-.3,1).lerp(V(-.05,-1,.25),k),foot:ft}});
 // the cradle waits where the foot will be, then carries it
 const w=(x,y,z)=>V(x,y,z).applyQuaternion(rot(X,ph)).add(A1),C=w(0,.19,.62);c.position.copy(C);c.quaternion.copy(rot(X,ph));const J=C.clone().add(an.clone().sub(C).normalize().multiplyScalar(2.6));a1.set(w(.68,.19,.62),J);a2.set(w(-.68,.19,.62),J);m1.set(J,an);liveFeet(rects)}});
