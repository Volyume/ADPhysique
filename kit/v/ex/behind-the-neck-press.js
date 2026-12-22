import {start,pose,V,lerp,ss,TS,barbell,stand,reachY} from './_wF.js';
import {at,backBar} from './_c_squat_hinge.js';
const bar=barbell({plates:[[2.25,.42]],half:9.8,grip:6.4}),gx=4.1;
// bar rests on the traps, goes straight up behind the head to over the shoulders
start({secondary:TS,cam:[-25,8,-25],cam2:[22,5,31],setup:{cam:[22,5,31]},fault:{red:['shoulders','elbows'],cam:[-32,7,-16],phase:u=>u<.17?[ss(0,.17,u),0,1]:u<.22?[1,0,1]:u<.40?[1-ss(.22,.40,u),ss(.30,.42,u),1]:u<.56?[0,1,1]:u<.70?[0,1-ss(.56,.70,u),1]:u<.83?[ss(.70,.83,u),0,0]:[1-ss(.84,.985,u),0,0]},update(r,M){const x=M.bad,j=1-M.set;let C=null;
 pose({pelvis:V(0,8.55-1.0*j-.1*x,-.2-.5*j-.35*x),pitch:lerp(3,1,r)+4*j+13*x,spine:7*x,neck:lerp(9,2,r)+7*x,head:lerp(3,0,r),clav:{e:lerp(3,17,r)-3*x,p:lerp(-9,-2,r)-3*x},leg:stand(1.45),
  arm:(S,s)=>{if(!C){const b=at(V(0,backBar.y+.18,backBar.z-.1));b.y-=1.15*x;b.z-=.45*x;const y1=S.y+reachY(gx-2.17,-.15-S.z,.972);C=V(0,lerp(b.y,y1,r),lerp(b.z-.12*Math.sin(Math.PI*Math.min(1,r*1.6))*(r<.625),-.15,ss(.45,1,r)))}
   return {G:V((gx+.0*x)*s,C.y,C.z),k:V(-s,0,0),pole:V(s*lerp(.55,1,r)*(1+.9*x),lerp(-1,-.4,r)*(1-.4*x),lerp(-.35,.1,r)-.55*x)}}});bar.position.copy(C)}});
