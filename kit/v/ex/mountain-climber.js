import {start,V,D,X,Y,lerp,ss,rot,line,bend,tip,palm,openHands,thumbFlat,drive,wrongFirst} from './_wJ.js';
// quick running drives, one knee in while the other foot stays back on its toes. mistake: the hips ride up
const HX=2.3,TZ=-8.3,FX=.95,A=tip(V(0,.12,TZ),64,1).A;let hz=null;const f=drive(4);
start({primary:'abs',secondary:['quads','front_delts'],cam:[27,3,20],cam2:[-29,6,14],setup:{cam:[27,3,20]},follow:0,reps:2,phase:t=>t>=4.7?0:f(t),samples:[0,.5,1,-.5,-1],views:[0,1,-1],fault:{red:['hips'],cam:[34,4,4],phase:wrongFirst(drive(5))},
 rects:[[HX,5,1.1,2],[-HX,5,1.1,2],[FX,-7.9,.9,1],[-FX,-7.9,.9,1],[0,-1,2.6,8]],update(r,m){const b=m.bad,q=1-m.set,w=Math.abs(r);
 const leg=(H,s)=>{const u=Math.max(0,r*s),tz=TZ+1.4*b,T=tip(V(s*FX,.12+.0*u,tz),64+4*u,s);if(!u)return T;const e=ss(0,1,u)*.4+u*.6,A1=V(s*.9,2.15,-2.1),A=T.A.clone().lerp(A1,e);A.y+=.55*Math.sin(Math.PI*e);return {A,pole:V(.05*s,-1,lerp(0,1.25,e)),foot:T.foot.clone().slerp(rot(X,104),e)}};
 const base=z=>({neck:-13,head:-7,clav:{p:5},...openHands,leg,arm:(S,s)=>({...palm(HX,z,s,4),pole:V(s,.2,-1)})}),L0=(H,s)=>tip(V(s*FX,.12,TZ),64,s);
 if(hz==null)hz=line(A,5.12,{...base(5),leg:L0}).S.z+.12;const P=base(hz),B=line(A,5.12,{...P,leg:L0});
 bend(B,B.P.clone().add(V(0,-1.0*q+.12*w+2.6*b,-.15*q)),{...P,spine:-20*q+7*w+15*b,neck:-13+14*q+3*w},B.S.clone().add(V(0,-.5*q,-.1*q-.2*b)));thumbFlat()}});
