import {start,V,lerp,bench,layBent,headRest2,fk as leg} from './_f_glutes_core_neck.js';
import {pose} from './_e_arms.js';
const Y=4.4,b=bench({y:Y,z0:1.6,z1:-8.7});
start({primary:'abs',secondary:[],cam:[28,13,16],rects:b.rects,update(r){
 const t=lerp(0,9,r),p=-90-t,H=layBent(p,t,Y),N=headRest2(H,p,t,Y);
 pose({pelvis:H,pitch:p,spine:t,...N,clav:{e:14,p:4},arm:(S,s)=>({G:V(1.17*s,Y-.42,-7.3),f:V(-.12*s,-1,-.25),k:V(0,-.2,1),pole:V(.75*s,1,-.1),curl:.7}),leg:(h,s)=>leg(h,s,lerp(96,176,r),lerp(4,7,r),-5.5,30)})}});
