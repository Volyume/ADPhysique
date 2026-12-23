import {start,pose,V,D,X,lerp,ss,rot,palm,thumbFlat,HOLD,openHands,liveFeet} from './_wJ.js';
// seated with the hands behind the hips, then hips pushed up into one line from heels to shoulders. mistake: hips drop
const HX=2.35,HZ=-3.85,AK=V(0,.62,8.0),L=7.9,RC=[[0,-.2,3.2,3],[HX,HZ+.1,1.1,2],[-HX,HZ+.1,1.1,2],[1,8,1.1,1.4],[-1,8,1.1,1.4]];
start({primary:'glutes',secondary:['hamstrings','abs'],follow:0,cam:[29,6,13],cam2:[-28,9,15],setup:{cam:[29,6,13]},...HOLD,fault:{red:['hips','lower_back'],cam:[34,4,3]},rects:RC,update(r,m){const b=m.bad,q=1-m.set,hy=lerp(.98,3.75,r)-1.75*b*r,dy=hy-AK.y,H=V(0,hy,AK.z-Math.sqrt(L*L-dy*dy)),sy=lerp(5.3,5.7,r)-.1*b,sp=lerp(8,0,r)+14*b;
 // trunk lean which puts the shoulders at height sy
 let p=-Math.acos(Math.min(1,Math.max(-1,(sy-hy)/5.4)))/D;p+=-.45*sp-9*q;
 pose({pelvis:H,pitch:p,spine:sp+6*q,neck:lerp(10,2,r)+6*b+8*q,head:lerp(6,0,r)+6*q,clav:{e:lerp(2,-6,r),p:lerp(-6,-14,r)},...openHands,arm:(S,s)=>({...palm(HX,HZ,s,-6),pole:V(.35*s,.1,-1)}),
  leg:(h,s)=>{const T={A:V(1.0*s,AK.y,AK.z),pole:V(.05*s,1,.25),foot:rot(X,-68)};if(!q)return T;const u=ss(s>0?0:.35,s>0?.6:.95,1-q);return {A:V(1.1*s,.71,3.6).lerp(T.A,u).add(V(0,.25*Math.sin(Math.PI*u),0)),pole:V(.08*s,1,.25),foot:rot(X,-68*u)}}});thumbFlat();liveFeet(RC.slice(0,3))}});
