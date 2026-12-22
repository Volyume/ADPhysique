import {start,pose,V,lerp,ss,layBent,headRest2,behindHead,bodyShadow,win,armMix,legMix,flatHand,legFK,D} from './_wD2.js';
// r > 0: right elbow to the left knee, right leg out
start({follow:0,primary:'abs',secondary:[],cam:[26,13,18],cam2:[-29,12,13],setup:{cam:[26,13,18]},fault:{red:['neck'],cam:[27,8,16]},rects:bodyShadow,samples:[0,.5,1,-.5,-1],views:[0,1,-1],
 phase:t=>t<=.05||t>=4.65?0:Math.sin(4*Math.PI*(t-.05)/4.6)*ss(0,.3,t)*(1-ss(4.35,4.65,t)),update(r,m){const b=m.bad,q=1-m.set,a=Math.abs(r);
 const sp=lerp(30,40,a)*(1-q)-14*b,L=layBent(-90,sp,0),N0=headRest2(L,-90,0,.22),k=1-q,nk=lerp(N0.neck,9,k)+30*b,hd=lerp(N0.head,5,k)+22*b;
 pose({pelvis:L,pitch:-90,spine:sp,twist:49*r*(1-.35*b),neck:nk,head:hd,arm:(S,s)=>{const T=behindHead(nk,hd)(S,s),fl=Math.max(b*.8,Math.max(0,-r*s)*.45);T.pole.add(V(-s*.0,.9*fl,1.0*fl));return armMix(win(q,.1,.8),flatHand(S,s,.9,5.2),T,V(1.3*s,1.8,0))},
  leg:(h,s)=>{const i=Math.max(0,r*s),o=Math.max(0,-r*s),g=legFK(h,s,188+31*i-84*o,96+18*i-90*o,1-7*i,8+22*o);return legMix(s>0?win(q,.0,.6):win(q,.35,1),s,{A:V(1.25*s,.71,3.3),pole:V(.08*s,1,.2)},g,.3)}})}});
