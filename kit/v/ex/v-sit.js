import {start,pose,V,D,X,lerp,ss,rot,layY,legFK,legMix,HOLD,openHands,liveFeet} from './_wJ.js';
// balanced on the sit bones, legs straight, arms reaching forward. mistake: the lower back rounds and the legs drop
const RC=[[0,-.4,3.2,2.6]];
start({primary:'abs',secondary:[],follow:0,cam:[29,6,13],cam2:[-27,8,18],setup:{cam:[29,6,13]},...HOLD,fault:{red:['lower_back'],cam:[31,6,-9]},rects:RC,update(r,m){const b=m.bad,q=1-m.set;
 const p=lerp(-14,-33,r)-20*b+10*q,sp=lerp(6,3,r)+46*b+14*q,H=V(0,lerp(.98,1.04,r)+.06*b,0);
 pose({pelvis:H,pitch:p,spine:sp,neck:lerp(2,8,r)-4*b+4*q,head:4,clav:{e:-2,p:12},...openHands,
  arm:(S,s)=>{const e=ss(.05,.8,r),a={G:V(1.65*s,3.55,3.2),f:V(-.1*s,-.62,.78)},t={G:S.clone().add(V(-.35*s,-1.1+.2*b,5.55))};const f=a.f.clone().lerp(V(-.05*s,-.10,1),e);return {G:a.G.lerp(t.G,e),f,k:V(-s*lerp(1,.35,e),lerp(.1,.9,e),0),pole:V(.7*s,-.8,-.3),curl:lerp(.2,.08,e),gp:.1}},
  leg:(h,s)=>legMix(s>0?ss(0,.8,r):ss(.1,.9,r),s,{A:V(1.05*s,.71,4.7-.6*q),pole:V(.06*s,1,.3)},legFK(h,s,133-26*b,3+10*b,-3,34),.4)});liveFeet(RC)}});
