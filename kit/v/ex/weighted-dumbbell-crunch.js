import {start,pose,V,lerp,layBent,headRest2,bodyShadow,chestF,thumb,dumbbell} from './_f_glutes_core_neck.js';
const db=dumbbell({r:.66,w:.72,h:1.15});
start({primary:'abs',secondary:[],cam:[28,13,13],rects:bodyShadow,update(r){
 const sp=lerp(0,43,r),H=layBent(-90,sp,0),N0=headRest2(H,-90,0,0),neck=lerp(N0.neck,8,r),head=lerp(N0.head,4,r);H.z=0;let c;
 pose({pelvis:H,pitch:-90,spine:sp,neck,head,clav:{p:8},arm:(S,s)=>{c=chestF();const f=c.d(-s*.12,.45,.9).normalize(),pm=c.d(-s,0,-.12);pm.addScaledVector(f,-pm.dot(f)).normalize();return {G:c.p(1.18*s,5.0,2.02),f,k:thumb(f,pm,s),pole:c.d(s,-.75,.1),curl:.5}},
  leg:(h,s)=>({A:V(1.25*s,.71,3.3),pole:V(.08*s,1,.2)})});
 db.position.copy(c.p(0,5.0,2.0));db.quaternion.copy(c.R)}});
