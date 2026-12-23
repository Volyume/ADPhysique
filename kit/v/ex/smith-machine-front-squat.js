import {start,pose,V,D,lerp,ss,smith,at,toe,stepK,liveFeet,crossArm} from './_wI.js';
// bar on the front of the shoulders, arms crossed, elbows high; the rails keep the bar at z 0
const {bar,rects}=smith(0,-1,{plates:[[2.25,.42],[2.25,.42]]}),C0=V(0,6.62,1.22),AZ=-.3;
start({primary:'quads',secondary:['glutes'],first:'lower',cam:[24,6,28],cam2:[-26,6,24],setup:{cam:[24,6,28]},fault:{red:['elbows','upper_back'],cam:[22,8,28]},rects,update(r,m){const b=m.bad,u=m.set,q=1-u,e=Math.max(.95*b,.5*(1-ss(0,.4,u))),C=V(0,C0.y-.35*b,C0.z+.35*b),p=lerp(1,11,r)+13*b,hz=-(C.y-.46)*Math.sin(p*D)-(C.z-.26)*Math.cos(p*D);
 pose({pelvis:V(0,lerp(8.42,4.55,r)-.42*(1-ss(.5,1,u))+.55*b,hz+.2*b),pitch:p,spine:14*b,neck:-p*.5,head:-p*.2,clav:{e:3,p:10},arm:crossArm(C,e),leg:(h,s)=>{const f=stepK(u,s,[[.05,.28],[.28,.5]],.35);return {...toe(V(lerp(1.2,1.8,f.k)*s,.71+f.y,lerp(-1.2,AZ,f.k)),s,0,17*s),pole:V(.36*s,.1,1)}}});const c=at(C);bar.position.set(0,c.y,c.z);liveFeet(rects)}});
