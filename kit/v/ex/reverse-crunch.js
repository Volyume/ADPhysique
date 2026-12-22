import {start,pose,V,lerp,layBent,headRest2,flatHand,fk,bodyShadow,win,legMix,swingP} from './_f_glutes_core_neck.js';
start({follow:0,samples:[0,.33,.66,1,-1],primary:'abs',secondary:[],cam:[29,10,12],cam2:[-29,10,14],setup:{cam:[29,10,12]},fault:{red:['hips','quads'],phase:swingP()},rects:bodyShadow,update(r1,m){const r=Math.max(0,r1),b=r1<0?1:m.bad*(1-r)**1.2,q=1-m.set;
 const t=lerp(0,48,r),p=-90-t,H=layBent(p,t*.96),N=headRest2(H,p,t*.96);
 pose({pelvis:H,pitch:p,spine:t*.96,neck:N.neck+14*q,head:N.head+10*q,arm:(S,s)=>flatHand(S,s,.95,5.4),leg:(h,s)=>legMix(s>0?win(q,.0,.6):win(q,.35,1),s,{A:V(1.1*s,.71,3.3),pole:V(.08*s,1,.2)},fk(h,s,lerp(172,232,r)-30*b,lerp(95,112,r)-8*b,-1,25),.4)})}});
