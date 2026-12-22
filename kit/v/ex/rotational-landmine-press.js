import {landmine,start,pose,V,D,lerp,rot,ss,out} from './_wB.js';
// pivot away to the figure's left; the body turns to face it as the bar is driven out
const PV=V(11.2,.75,1.6),L=16.4,m=landmine(PV,L),Y=V(0,1,0);
// tip direction from the pivot: az = degrees the bar swings in front of the body, a = height
const dr=(a,az)=>V(-Math.cos(a*D)*Math.cos(az*D),Math.sin(a*D),Math.cos(a*D)*Math.sin(az*D));
start({primary:'chest',secondary:['abs','front_delts'],first:'lift',cam:[-9,7,37],cam2:[22,9,-24],setup:{cam:[-9,7,37]},fault:{red:['abs'],cam:[-4,12,35]},follow:0,rects:m.rects,update(r,M){const b=M.bad,j=1-M.set;
 const w=ss(0,.9,r),t=w*(1-b),yaw=lerp(4,62,t),tw=lerp(-8,26,t)+16*b*w,a=lerp(47,70.5,r)-15.5*b*r-2.4*j,az=lerp(3.5,-15,r)+23*b*r,d=dr(a,az),R=rot(Y,yaw+tw);m.aim(d);const v=(x,y,z)=>V(x,y,z).applyQuaternion(R);
 pose({pelvis:V(lerp(-.55,.75,t)-.1*b*w,8.2-.12*j,lerp(-.1,.1,t)),yaw,twist:tw,pitch:lerp(2,6,t),spine:6*j,neck:-2+4*j,clav:{e:lerp(-1,5,r),p:lerp(-2,7,r)},
  arm:(S,s)=>{const f=v(-s*lerp(.75,.35,r),.35,1);f.addScaledVector(d,-f.dot(d)).normalize();return {G:m.pt(d,L-(s>0?1.62:.62)),k:d.clone(),f,pole:v(s*lerp(.45,.6,r),-1,-.3)}},
  leg:(H,s)=>{if(s>0)return {A:V(1.75,.71,.1),pole:v(.12,0,1).lerp(V(.35,0,1),.5),foot:rot(Y,lerp(14,40,t))};
   const ph=lerp(0,46,t),yw=lerp(-4,58,t),q0=rot(Y,yw).multiply(rot(V(1,0,0),ph)),ball=V(-1.75+.0,.11,1.45);return {A:ball.clone().sub(V(0,-.6,1.45).applyQuaternion(q0)),foot:q0,pole:V(Math.sin(yw*D)+.05,-.1,Math.cos(yw*D))}}})}});
