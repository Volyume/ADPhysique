import {start,pose,V,lerp,layBent,headRest2,flatHand,fk,bodyShadow,win,legMix,ss} from './_f_glutes_core_neck.js';
start({primary:'abs',secondary:[],cam:[28,10,16],cam2:[-30,10,12],setup:{cam:[28,10,16]},fault:{red:['lower_back'],cam:[33,6,6],phase:u=>u<.2?[ss(0,.2,u),0,1]:u<.44?[1-ss(.2,.44,u),ss(.28,.43,u),1]:u<.58?[0,1,1]:u<.72?[0,1-ss(.58,.71,u),1]:u<.86?[.75*ss(.73,.86,u),0,1]:[.75*(1-ss(.86,.985,u)),0,1]},rects:bodyShadow,update(r,m){const b=m.bad,q=1-m.set;
 const t=lerp(0,8,r)-32*b,p=-90-t*(b>0?.55:1),H=layBent(p,t),N=headRest2(H,p,t);
 pose({pelvis:H,pitch:p,spine:t,neck:N.neck+12*q,head:N.head+10*q,arm:(S,s)=>flatHand(S,s,.75,5.5),leg:(h,s)=>legMix(s>0?win(q,.0,.6):win(q,.35,1),s,{A:V(1.1*s,.71,3.3),pole:V(.08*s,1,.2)},fk(h,s,lerp(94,173,r)-4*b,lerp(4,9,r),-3,32),.35)})}});
