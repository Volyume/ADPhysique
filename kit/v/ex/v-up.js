import {start,pose,V,lerp,ss,layY,layBent,headRest2,armFK,dir,legFK,bodyShadow,win,armMix,legMix,flatHand} from './_wD2.js';
let first=1; // legs up while the kit bakes its foot shadows, so none stay on the floor when the feet lift
start({follow:0,primary:'abs',secondary:[],cam:[29,8,14],cam2:[-29,9,14],setup:{cam:[29,8,14]},fault:{red:['knees','hips']},rects:[[0,-.5,3.4,2.6]],update(r,m){const b=m.bad,q=1-m.set;
 const p=lerp(-90,-52,ss(0,1,r)*.6+r*.4),sp=lerp(0,42,r),L=layBent(p,sp,0),H=V(0,Math.max(L.y-.25*r,.8),-.2*r),N=headRest2(layBent(-90,0),-90,0),e=Math.min(1,r*1.8);
 pose({pelvis:H,pitch:p,spine:sp,neck:lerp(N.neck,6,e)+12*q,head:lerp(N.head,2,e)+10*q,thumb:{L:0,R:0},clav:{e:lerp(10,0,r),p:lerp(0,12,r)},
  arm:(S,s)=>{const a=lerp(268,96-7*b,r),T=armFK(S,s,{u:dir(s,a-3*(1-r),lerp(.02,-.03,r)),fa:dir(s,a+3,-.10),g:lerp(176,176,r),curl:.08,gp:.1});return armMix(win(q,.1,.95),flatHand(S,s,1.0,5.4),T,V(.5*s,4.6,0),0)},
  leg:(h,s)=>legMix(s>0?win(q,.0,.55):win(q,.3,.85),s,{A:V(1.1*s,.71,3.3),pole:V(.08*s,1,.2)},legFK(h,s,(first?25:0)+lerp(92.6,139,r)+16*b,4+82*b,-3,34),.35)});first=0}});
