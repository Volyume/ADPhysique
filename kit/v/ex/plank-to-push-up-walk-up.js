import {start,V,lerp,ss,D,tipLeg,tip,palm,openHands,pose,out,line,bend} from './_wD2.js';
import {thumbFlat} from './_wD.js';
const A=tip(V(0,.12,-8.4),62,1).A,HX=2.3,EX=2.2,T=tipLeg();let sz=null;
// r: 0 forearm plank .. 1 high plank. right hand first, then the left; the way down is the same path back
const st=(s,r)=>s<0?ss(0,.26,r):ss(.34,.68,r),up=r=>lerp(3.1,4.05,ss(.22,.60,r))+1.07*ss(.60,1,r);
start({primary:'abs',secondary:['chest','triceps'],cam:[25,3,23],cam2:[-29,6,14],setup:{cam:[25,3,23]},follow:0,fault:{red:['hips','lower_back'],cam:[20,8,28],phase:u=>u<.24?[.5*ss(0,.24,u),ss(.05,.24,u),1]:u<.44?[.5,1,1]:u<.58?[.5,1-ss(.44,.58,u),1]:u<.76?[lerp(.5,1,ss(.58,.76,u)),0,0]:[1-ss(.79,.985,u),0,0]},
 samples:[0,.25,.5,.75,1],views:[0,.5,1],phase:t=>{t-=.1;return t<=0||t>=4.5?0:t<2.0?t/2.0*.85+.15*ss(0,2,t):t<2.4?1:1-(.85*(t-2.4)/2.1+.15*ss(2.4,4.5,t))},rects:[[2.2,6.2,1,3.6],[-2.2,6.2,1,3.6],[.95,-8,.9,1],[-.95,-8,.9,1],[0,0,2.6,9]],
 update(r,m){const b=m.bad,q=1-m.set;
  const mid=ss(.18,.45,r)*(1-ss(.66,.98,r)),P={neck:lerp(-10,-13,r),head:-6,clav:{p:6},...openHands,leg:T,arm:(S,s)=>{const z=sz??S.z,w=st(s,r),F={G:V((EX-.55)*s,.2,z+3.48),f:V(-.14*s,-.02,1)},Pm=palm(HX,z+.1,s,6);
    return {G:F.G.lerp(Pm.G,w).add(V(0,1.15*Math.sin(Math.PI*w),0)),f:F.f.lerp(Pm.f,w).add(V(0,-.35*Math.sin(Math.PI*w),0)).normalize(),k:V(-s,0,-.05),pole:V(s*lerp(.12,.75,w),lerp(-1,.12,ss(.3,1,w)),lerp(-.25,-1,ss(0,.7,w))),curl:lerp(.1,-.17,w)}}};
  if(sz==null)sz=line(A,3.1,P).S.z;const B=line(A,up(r),P);
  if(q)bend(B,B.P.clone().add(V(0,.3*q,-.75*q)),{...P,spine:6*q},B.S.clone().add(V(0,-.1*q,-.75*q)));
  else if(mid>0||b){const ro=-4*mid-20*b,S0=V(0,B.S.y-.15*b,B.S.z-.12*b);bend(B,B.P.clone().add(V(.25*mid+.5*b,-.7*b,0)),{...P,roll:ro,twist:ro*-.25,spine:-16*b},S0)}
  thumbFlat()}});
