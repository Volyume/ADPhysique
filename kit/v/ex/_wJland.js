// standing swing of the landmine bar from hip to hip with long arms
import {start,pose,V,D,X,Y,lerp,ss,rot,toe,liveFeet,WAVE,waveFault} from './_wJ.js';
import {landmine} from './_wB.js';
export function landSwing({g0=1,cam=[-24,6,26],cam2=[26,8,20],tw=44,yaw=20,...e}={}){const PV=V(0,.75,14.7),L=15.4,ml=landmine(PV,L),dr=(a,z)=>V(Math.sin(z*D)*Math.cos(a*D),Math.sin(a*D),-Math.cos(z*D)*Math.cos(a*D));
 start({primary:'abs',secondary:[],follow:0,...WAVE,cam,cam2,setup:{cam:cam2},...e,fault:{red:['elbows','biceps'],cam:[21,8,27],phase:waveFault,...e.fault},rects:ml.rects,update(r0,m){const r=r0*g0,b=m.bad,q=1-m.set,a=Math.abs(r),w=ss(0,1,a)*.5+a*.5;
  const el=lerp(lerp(53,33.5,w),lerp(41,38,w),b)-5*q,az=r*lerp(24,13,b),d=dr(el,az),yw=r*yaw,t=r*tw*(1-.35*b),R=rot(Y,yw+t);ml.aim(d);
  pose({pelvis:V(.55*r,8.25-.85*w*(1-.4*b)-.2*q,-.15*w+.8*b),yaw:yw,twist:t,side:-r*12*(1-.6*b),pitch:lerp(5,13,w)-3*b,spine:lerp(2,8,w)+7*q,neck:-3+5*q,clav:{e:lerp(1,-4,w),p:lerp(9,13,w)},
   arm:(S,s)=>{const f=V(-s*.42,.1,1).applyQuaternion(R);f.addScaledVector(d,-f.dot(d)).normalize();return {G:ml.pt(d,L-(s*g0>0?.62:1.62)),k:d.clone(),f,pole:V(s*lerp(.8,1.1,b),-1,-.3).applyQuaternion(R)}},
   leg:(H,s)=>{const o=Math.max(0,-r*s),y=lerp(12*s,r*46,o)+ (r*s>0?r*6:0),t_=toe(V(2.1*s,.71,0),s,34*o,y);return {...t_,pole:V(Math.sin((y+3*s)*D),.05,Math.cos(y*D))}}});liveFeet(ml.rects)}})}
