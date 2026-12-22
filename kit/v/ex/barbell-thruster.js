import {keepAmber,start,V,lerp,ss,barbell,at,dirOf,thrusterPose,thrustPhase,thrustFault,LEN} from './_wC.js';
keepAmber({7:.4});const bar=barbell({plates:[[2.25,.42]],half:9.2,grip:6.4}),C=V(0,6.62,1.28),gx=2.75;let c0=null;
start({primary:'quads',secondary:['front_delts','glutes','triceps'],reps:2,phase:thrustPhase,samples:[-1,-.5,0,.5,1],follow:0,cam:[25,5,27],cam2:[-29,6,14],setup:{cam:[25,5,27]},fault:{red:['shoulders','front_delts'],cam:[30,5,17],phase:thrustFault},update(r,m){const q=1-m.set;let g=null;
 thrusterPose(r,m,(S,s,u,d,b)=>{const R=at(V(0,C.y-.05*q,C.z)),O=V(0,S.y+Math.sqrt((LEN*.985)**2-(gx-Math.abs(S.x))**2),S.z+.1+.9*b*u);g=V(0,lerp(R.y,O.y,u),lerp(R.z+.48*Math.sin(Math.PI*Math.min(1,u*1.5)),O.z,ss(.3,1,u)));const f=dirOf(V(-.04*s,.5,-.86)).lerp(V(0,1,-.12),ss(0,.4,u)).normalize();
  return {G:V(gx*s,g.y,g.z),k:V(-s,0,0),f,pole:dirOf(V(.28*s,-.55-.8*q,1-.6*q)).lerp(V(.9*s,-.5,.55),ss(0,.6,u))}},{dip:.4});bar.position.copy(g)}});
