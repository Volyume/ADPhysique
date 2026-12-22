import {landmine,start,pose,V,D,DIM,lerp,redArm,out,VA,reachY,midFault} from './_wB.js';
import {layY,headRest,flatHand} from './_f_glutes_core_neck.js';
redArm(1);const H=V(0,layY(-90),0),h=headRest(H,-90),EY=.52,PX=3.2,L=16,PV=V(PX,.75,11.6),m=landmine(PV,L),dr=a=>V(0,Math.sin(a*D),-Math.cos(a*D));
// start angle: elbow on the floor close to the side, forearm upright
const A0=11.3,A1=21.6;
start({primary:'chest',secondary:['triceps'],first:'lift',cam:[27,11,17],cam2:[-20,17,21],setup:{cam:[27,11,17]},fault:{red:['shoulders','elbows'],phase:midFault(.12),cam:[19,28,-6]},follow:0,rects:[...m.rects,[0,-2.6,3.4,6.2],[0,-6.7,1.5,2.2]],update(r,M){const x=M.bad,j=1-M.set,d=dr(lerp(A0,A1,r));m.aim(d);const lk=20*VA.ss(0,1,j);
 pose({pelvis:H,pitch:-90,neck:h.neck+8*j,head:h.head+8*j,thumb:{R:0},clav:{L:{e:-3,p:lerp(-5,3,r)},R:{e:-1}},arm:(S,s)=>s>0?{G:m.pt(d,L-.75),k:d.clone(),pole:V(lerp(.12,1.6,x),-.75,lerp(1.0,.25,x))}:flatHand(S,s),
  leg:(q,s)=>{const e=s<0?VA.ss(0,1,j):0;return {A:V(1.35*s,.71+.9*Math.sin(Math.PI*e),4.5+2.6*e),pole:V(.12*s,1,.4)}}})}});
