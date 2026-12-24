import {start,V,D,lerp,ss,barbell,pose,dir,fk,stand,holdBar,vHinge} from './_wM.js';
const bar=barbell({plates:[[1.35,.42],[1.35,.42]],half:8.9,grip:5.6}),ease=t=>{t=Math.max(0,Math.min(1,t));const a=.2;return t<a?t*t/(2*a)/(1-a):t>1-a?1-(1-t)*(1-t)/(2*a)/(1-a):(t-a/2)/(1-a)};
// value 0..1 up with a small hip drive, 1..2 slow lowering. mistake: the bar is dropped, twice, then one slow lowering
const wrong=u=>{for(const [t0,e0,e1] of [[0,.21,.25],[.25,.28,.33]]){const u1=u-t0;if(u1<e1&&u1>=0){const b=ss(.10,.135,u1);if(u1<.12)return [ss(0,.12,u1),b,1];if(u1<.14)return [1,b,1];if(u1<.185)return [1+((u1-.14)/.045)**1.7,1,1];return [2,1-ss(e0,e1,u1),1]}}
 return u<.70?[ss(.58,.70,u),0,0]:u<.72?[1,0,0]:u<.985?[1+ease((u-.72)/.265),0,0]:[0,0,0]};
start({secondary:['traps'],cam:[14,6,32],cam2:[-33,7,7],setup:{cam:[14,6,32]},fault:{red:['elbows','lower_back'],cam:[23,7,26],phase:wrong},samples:[0,.25,.5,1,1.5,2],
 reps:1.2,phase:t=>{if(t<=.1||t>=3.85)return 0;if(t<1.0)return ss(.1,1.0,t);if(t<1.25)return 1;return t<3.8?1+ease((t-1.25)/2.55):0},
 update(v,m){const b=m.bad,q=1-m.set,up=v<=1,r=up?v:2-v,w=up?Math.sin(Math.PI*ss(0,.42,r)):0,h=up?ss(.12,.45,r)*(1-ss(.55,1,r)):0;
 const P=vHinge({pelvis:V(0,8.55-.10*w-.05*b,-.85*w+.85*h-.35*b),pitch:17*w-12*h+9*b,spine:9*b,neck:-4*w+3*h,clav:{e:lerp(-2,3,r)-3*b}},q);
 pose({...P,leg:stand(1.4),arm:(S,s)=>fk(S,s,{u:dir(s,lerp(3,16,r)+6*w,.08),fa:dir(s,lerp(17,136,r)+8*w*0,.05),gx:2.5})});holdBar(bar)}});
