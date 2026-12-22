import {start,pose,V,lerp,layBent,headRest2,flatHand,fk,bodyShadow} from './_f_glutes_core_neck.js';
start({primary:'abs',secondary:[],cam:[29,10,12],rects:bodyShadow,update(r){
 const t=lerp(0,48,r),p=-90-t,H=layBent(p,t*.96),N=headRest2(H,p,t*.96);
 pose({pelvis:H,pitch:p,spine:t*.96,...N,arm:(S,s)=>flatHand(S,s,.95,5.4),leg:(h,s)=>fk(h,s,lerp(172,232,r),lerp(95,112,r),-1,25)})}});
