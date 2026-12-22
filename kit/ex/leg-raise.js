import {start,pose,V,lerp,layBent,headRest2,flatHand,fk,bodyShadow} from './_f_glutes_core_neck.js';
start({primary:'abs',secondary:[],cam:[28,10,16],rects:bodyShadow,update(r){
 const t=lerp(0,8,r),p=-90-t,H=layBent(p,t),N=headRest2(H,p,t);
 pose({pelvis:H,pitch:p,spine:t,...N,arm:(S,s)=>flatHand(S,s,.75,5.5),leg:(h,s)=>fk(h,s,lerp(94,173,r),lerp(4,9,r),-3,32)})}});
