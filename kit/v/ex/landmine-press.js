import {landmine,start,pose,V,D,lerp,rot,split,out,VA} from './_wB.js';
// both hands on the sleeve end; the tip swings on an arc about the floor pivot
const PV=V(0,.75,12.4),m=landmine(PV,16.4),dr=a=>V(0,Math.sin(a*D),-Math.cos(a*D)),A0=48,A1=65;
start({primary:'chest',secondary:['front_delts'],first:'lift',cam:[-26,6,25],cam2:[30,8,8],setup:{cam:[30,8,8]},fault:{red:['lower_back','shoulders'],cam:[37,5,9]},follow:0,rects:m.rects,update(r,M){const x=M.bad,j=1-M.set,a=lerp(A0,A1,r)+4.5*x*r-2.2*j,d=dr(a);m.aim(d);
 pose({pelvis:V(0,8.3-.12*j-.22*x,.1-.35*j+.7*x),pitch:3+17*x,spine:8*j+4*x,neck:-3-10*x+6*j,clav:{e:lerp(-1,6,r),p:lerp(-2,8,r)+4*x},
  arm:(S,s)=>({G:m.pt(d,16.4-(s>0?.62:1.62)).add(V(.02*s,0,0)),k:d.clone(),f:V(-s*lerp(.75,.35,r),.35,1).addScaledVector(d,-(V(-s*lerp(.75,.35,r),.35,1).dot(d))).normalize(),pole:V(s*lerp(.75,.6,r),-1,-.35)}),leg:split(0,{up:14*x})})}});
