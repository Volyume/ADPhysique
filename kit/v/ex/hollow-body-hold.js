import {start,pose,V,D,lerp,ss,layY,layBent,headRest2,armFK,dir,legFK,bodyShadow,win,armMix,legMix,flatHand,HOLD,liveFeet} from './_wJ.js';
// flat with the arms overhead, then shoulders and legs a little off the floor with the lower back pressed down. mistake: the lower back lifts
start({follow:0,primary:'abs',secondary:[],cam:[31,6,11],cam2:[-29,9,14],setup:{cam:[31,6,11]},...HOLD,fault:{red:['lower_back'],cam:[34,3,2]},rects:bodyShadow,update(r,m){const b=m.bad,q=1-m.set;
 const p=-90+lerp(0,-4,r)+20*b,t=lerp(0,31,r)-36*b,H=layBent(p,t,0),N0=headRest2(layBent(-90,0),-90,0),e=Math.min(1,r*1.6);
 pose({pelvis:H,pitch:p,spine:t,neck:lerp(N0.neck,10,e)+10*q-8*b,head:lerp(N0.head,4,e)+8*q,thumb:{L:0,R:0},clav:{e:10},
  arm:(S,s)=>{const a=lerp(268,253,r)-4*b;return armMix(win(q,.05,.9),flatHand(S,s,1.0,5.4),armFK(S,s,{u:dir(s,a-2,-.02),fa:dir(s,a+3,-.12),g:176,curl:.08,gp:.1}),V(.5*s,4.6,0),0)},
  leg:(h,s)=>legMix(s>0?win(q,.0,.55):win(q,.3,.85),s,{A:V(1.1*s,.71,3.3),pole:V(.08*s,1,.2)},legFK(h,s,lerp(91.6,108,r)+2*b,3,-4,36),.35)});liveFeet(bodyShadow)}});
