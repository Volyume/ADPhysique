import {start,pose,V,rot,lerp,dumbbell,along,out,box,add,steel,vinyl,arc,thumbOf,X} from './_h_pull.js';
import {headF,hipIK,footAlong} from './_f_glutes_core_neck.js';
// lying on the right side on the floor, head on the lower arm
const db=dumbbell({r:.5,w:.6}),A=V(.93,.06,.36).normalize(),B=V(.2,.97,-.08).normalize();
start({primary:'rear_delts',secondary:[],cam:[9,15,-33],cam2:[-22,14,-28],setup:{cam:[9,17,-31]},fault:{red:['chest'],cam:[8,24,24]},rects:[[-2.4,0,7,2.6],[3.4,.6,5,2]],update(r,m){const b=m.bad,q=1-m.set;
 pose({pelvis:V(0,1.95,0),roll:84,side:-7,twist:42*b+26*q,neck:4,head:0,clav:{R:{e:4,p:28},L:{e:0,p:lerp(6,-9,r)}},
  arm:(S,s)=>{if(s<0){const h=headF(4,0),f=h.d(.1,.9,-.35).normalize(),pm=h.d(1,0,0);return {G:h.p(-.78,8.15,.05),f,k:thumbOf(f,pm,s),pole:V(-.8,-.55,1),curl:.25}}
   const d=arc(A,B,r),m=arc(A,B,r+.01).sub(arc(A,B,r-.01)).normalize();return {G:S.clone().addScaledVector(d,5.75-1.9*q),k:thumbOf(d,m.clone().negate(),1),pole:m}},
  leg:(h,s)=>{const A=s<0?V(5.6,.55,-.15):V(5.6,1.62,-.15),pole=s<0?V(0,-.12,1):V(0,.06,1),K=hipIK(h,A,pole);return {A,pole,foot:footAlong(K,A,pole,18)}}});
 along(db,out.L.G,out.L.k)}});
