import {start,pose,V,D,X,lerp,ss,rot,DIM,out} from './_wJ.js';
import {station,strapHand,trxHandles} from './_wC.js';
// facing away from the anchor, body one line from knee to shoulder; the hands follow the arc of the straps
const {an,rects}=station(6.2),h=trxHandles(an),L=9.0,KZ=-2.0;
start({primary:'abs',secondary:['back'],first:'lower',cam:[27,3,19],cam2:[8,9,30],setup:{cam:[27,3,19]},follow:0,fault:{red:['lower_back','hips'],cam:[34,4,3]},rects:[...rects,[0,KZ-2.4,3.2,4.6]],update(r,m){const b=m.bad,q=1-m.set,a=lerp(9,52,r)+7*b-16*q,t=a*D;
 pose({pelvis:V(0,.62+DIM.LT*Math.cos(t),KZ+DIM.LT*Math.sin(t)),pitch:lerp(9,54,r)+13*b+2*q,spine:lerp(3,4,r)-34*b+8*q,neck:lerp(-2,-12,r)+6*q,head:-4,clav:{e:lerp(0,14,r),p:lerp(6,3,r)},
  arm:(S,s)=>({G:strapHand(S,an,L,lerp(5.75,5.92,r)-.35*q,lerp(1.5,1.35,r)*s),k:V(-s,0,0),pole:V(.6*s,lerp(-1,-.7,r),lerp(-.2,.2,r))}),
  leg:(H,s)=>({A:V(1.05*s,.66,KZ-DIM.LS+.02),pole:V(0,-1,.35),foot:rot(X,163)})});['L','R'].forEach((k,i)=>h[i].set(out[k]))}});
