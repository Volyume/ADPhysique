import {start,pose,V,D,DIM,lerp,ss,rot,vAtStart,VA} from './_wL.js';
import {landmine} from './_wB.js';
import {strapHand} from './_wC.js';
// kneeling with the back to the pivot. The end of the bar rises on its own arc (up and slightly back), the body comes from a forward lean to upright to stay under it
const L=17.6,PV=V(0,.75,-14.6),m=landmine(PV,L+.5),KZ=-2.0;
const reach=e=>Math.sqrt(DIM.LUP**2+3.5**2-2*DIM.LUP*3.5*Math.cos(e*D));
start({primary:'triceps',secondary:[],first:'lift',follow:0,cam:[29,6,15],cam2:[-25,8,-22],setup:{cam:[29,6,15]},fault:{phase:vAtStart(.7),red:['elbows','shoulders'],cam:[9,8,33]},rects:[...m.rects,[0,KZ-2.2,3.2,4.8]],update(r,M){const x=M.bad,j=1-M.set,t=lerp(19,1,r)*D,R=reach(lerp(62,160,r))*(1-.09*x);let d;
 pose({pelvis:V(0,.62+DIM.LT*Math.cos(t),KZ+DIM.LT*Math.sin(t)),pitch:lerp(20,3,r)+4*j,spine:9*j,neck:lerp(6,3,r)+6*j,head:3,clav:{e:17,p:6},leg:(H,s)=>({A:V(1.1*s,.66,KZ-DIM.LS+.02),pole:V(0,-1,.35),foot:rot(V(1,0,0),163)}),
  arm:(S,s)=>{const g=strapHand(V(0,S.y,S.z),PV,L,R,0,true);d??=g.sub(PV).normalize();m.aim(d);const dd=s>0?.12:-.78,n=V(0,d.z,-d.y);
   return {G:m.pt(d,L+dd).add(V(.27*s,0,0)),k:d.clone(),pole:V((.12+1.5*x)*s,.55,1-.6*x),curl:.8}}})}});
