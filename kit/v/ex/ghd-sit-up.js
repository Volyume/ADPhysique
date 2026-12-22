import {start,pose,V,D,X,rot,lerp,ss,win,crossed,armMix,handsFwd,box,add,rod,steel,dark,vinyl,cyl,bx,scene} from './_wJ.js';
// glute ham bench: hips on the split pad, ankles locked between rollers, trunk free behind the pad
const HY=8.9,AZ=7.86;
for(const s of [1,-1]){const p=add(box(1.6,1.0,2.7,.42),vinyl(),V(.95*s,HY-1.5,.95));add(box(1.1,.2,2.0),steel,V(.95*s,HY-2.1,.95));add(box(.6,HY-2.6,.7),steel,V(1.5*s,(HY-2.6)/2+.1,.95));add(box(.6,.45,9.6),steel,V(1.5*s,.24,4.4));add(box(.45,HY+1.2,.6),steel,V(2.75*s,(HY+1.2)/2,7.0));add(box(1.6,.45,.7),steel,V(2.1*s,.24,7.0));add(box(.45,HY-1.0,.6),steel,V(1.5*s,(HY-1.0)/2,AZ+1.2))}
add(box(3.0,.45,.9),steel,V(0,HY-2.4,.95));add(box(3.6,.45,.7),steel,V(0,.24,-.4));add(box(3.6,.45,.7),steel,V(0,.24,9.4));add(box(3.0,.45,.6),steel,V(0,3.4,.95));
for(const [y,z] of [[HY+1.0,7.0],[HY-1.0,6.7]]){rod(V(-2.75,y,z),V(2.75,y,z),.15,steel);cyl(.44,4.2,vinyl(),scene,V(0,y,z))}
add(box(4.2,3.6,.3,.08),steel,V(0,HY+.4,AZ+.88));add(box(3.8,3.2,.06,.02),dark,V(0,HY+.4,AZ+.72));
const rects=[[1.5,4.4,.6,9.6],[-1.5,4.4,.6,9.6],[0,-.4,3.6,.7],[0,9.4,3.6,.7]];
// mistake: two reps thrown up with a stiff arched back, then one slow curl
start({primary:'abs',secondary:['hamstrings','glutes'],follow:0,cam:[-28,7,-15],cam2:[-27,8,17],setup:{cam:[-27,8,17]},rects,fault:{red:['hips','lower_back'],cam:[-34,5,2],phase:u=>{const b=ss(0,.05,u)*(1-ss(.46,.52,u));if(u<.10)return [ss(0,.10,u),b,1];if(u<.24)return [1-ss(.12,.24,u),b,1];if(u<.36)return [ss(.25,.36,u),b,1];if(u<.50)return [1-ss(.37,.50,u),b,1];if(u<.56)return [0,0,1];return u<.76?[ss(.56,.76,u),0,0]:u<.79?[1,0,0]:[1-ss(.79,.985,u),0,0]}},update(r0,m){const b=m.bad,q=1-m.set,r=q>0?.96*(1-win(q,.12,1)):r0;
 const p=lerp(-94,-13,Math.pow(r,lerp(1.5,1,b)))+0,sp=(lerp(-6,14,r)+34*Math.sin(Math.PI*r))*(1-b)+b*(-16+14*r);
 pose({pelvis:V(0,HY,0),pitch:p,spine:sp,neck:lerp(2,10,Math.min(1,r*2))-12*b*(1-r),head:2,clav:{p:10},thumb:{L:0,R:0},arm:(S,s)=>armMix(q?win(q,.05,.5):1,handsFwd(HY+.95,2.3,1.35)(S,s),crossed(S,s),V(.3*s,.5,.5),0),
  leg:(h,s)=>({A:V(1.0*s,HY,AZ),pole:V(.08*s,1,.1),foot:rot(X,-90).multiply(rot(V(0,1,0),4*s))})})}});
