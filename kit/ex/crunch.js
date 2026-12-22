import {start,pose,V,lerp,layBent,headRest2,behindHead,bodyShadow} from './_f_glutes_core_neck.js';
start({primary:'abs',secondary:[],cam:[28,13,13],rects:bodyShadow,update(r){
 const sp=lerp(0,43,r),H=layBent(-90,sp,0),N0=headRest2(H,-90,0,.22),neck=lerp(N0.neck,8,r),head=lerp(N0.head,4,r);H.z=0;
 pose({pelvis:H,pitch:-90,spine:sp,neck,head,arm:behindHead(neck,head),leg:(h,s)=>({A:V(1.25*s,.71,3.3),pole:V(.08*s,1,.2)})})}});
