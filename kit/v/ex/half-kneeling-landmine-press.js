import {landmine,start,pose,V,D,lerp,rot,toe,handOnHip,redArm,out} from './_wB.js';
redArm(1);const PV=V(2.5,.75,12.9),L=15.2,m=landmine(PV,L),dr=a=>V(0,Math.sin(a*D),-Math.cos(a*D)),q=toe(V(1.05,.71,0),1,74,2),zr=-4.3-q.A.z,P0=V(0,3.86,0);
start({primary:'chest',secondary:['front_delts','triceps'],first:'lift',cam:[-22,7,28],cam2:[27,7,22],setup:{cam:[27,7,22]},fault:{red:['abs','lower_back'],cam:[-19,13,27]},follow:0,rects:[...m.rects,[1.05,-1.6,1.1,4.4]],update(r,M){const b=M.bad,j=1-M.set,a=lerp(36,57.4,r)-3*j-2.5*b,d=dr(a);m.aim(d);const P=P0.clone().add(V(.5*b,-.02*b,.0));
 pose({pelvis:P,pitch:2,side:24*b,spine:12*j,neck:-2+6*j,thumb:{R:0},clav:{L:{e:lerp(-1,9,r),p:lerp(-4,8,r)},R:{e:-1}},
  arm:(S,s)=>s>0?{G:m.pt(d,L-.72),k:d.clone(),f:V(-.28,.62,1).addScaledVector(d,-V(-.28,.62,1).dot(d)).normalize(),pole:V(lerp(.22,.35,r),-1,-.25)}:handOnHip(P,s,2),
  leg:(H,s)=>s>0?{...toe(V(1.05,.71,zr),1,74,2),pole:V(0,-.4,1)}:{A:V(-1.2,.71,3.55),pole:V(-.08,1,.6),foot:rot(V(0,1,0),-4)}})}});
