import {landmine,start,pose,V,D,lerp,split,VA,handOnHip,redArm} from './_wH.js';
redArm(1);
// one hand round the sleeve end, bar in line with the working shoulder
const PV=V(2.0,.75,12.4),m=landmine(PV,16.4),dr=(a,x=0)=>V(x,Math.sin(a*D),-Math.cos(a*D)).normalize(),A0=47,A1=65;
start({primary:'chest',secondary:['triceps','front_delts'],first:'lift',cam:[27,6,24],cam2:[-25,9,25],setup:{cam:[27,6,24]},fault:{red:['abs','lower_back'],cam:[-15,13,31]},follow:0,rects:m.rects,update(r,M){const x=M.bad,j=1-M.set,a=lerp(A0,A1,r)+1.5*x-2.2*j,d=dr(a,lerp(.05,-.02,r)-.045*x);m.aim(d);
 const H=V(0,8.3-.12*j,.05-.35*j+.15*x),pt=4+7*r+3*x;
 pose({thumb:{R:0},pelvis:H,pitch:pt,spine:8*j,twist:-36*x,yaw:-6*x,neck:-3+6*j,clav:{L:{e:lerp(-1,5,r),p:lerp(-5,6,r)+5*x},R:{e:-1}},
  arm:(S,s)=>s>0?{G:m.pt(d,16.4-.62),k:V(-.35,.15,.0).addScaledVector(d,.9),f:(q=>q.addScaledVector(d,-q.dot(d)).normalize())(V(-lerp(.30,.12,r),.45,1)),pole:V(lerp(.55,.6,r),-1,-.35)}:{...handOnHip(H,s,pt)},leg:split(0,{up:6*x})})}});
