import {start,pose,V,rot,X,lerp,D,headF,thumb,hipIK,footAlong} from './_f_glutes_core_neck.js';
start({primary:'glutes',secondary:[],cam:[13,12,-28],rects:[[-2.4,0,7,2.6],[3.4,.6,5,2]],update(r){
 const H=V(0,1.95,0),n=0;
 pose({pelvis:H,roll:84,side:-7,neck:4,head:0,clav:{R:{e:4,p:28},L:{p:6}},
  arm:(S,s)=>{if(s>0)return {G:V(S.x+1.0,.08,2.7),f:V(-.75,-.1,.6),k:V(-.6,0,-.75).negate().multiplyScalar(-1),pole:V(1,.6,.2),curl:.12};
   const h=headF(4,0),f=h.d(.1,.9,-.35).normalize(),pm=h.d(1,0,0);return {G:h.p(-.78,8.15,.05),f,k:thumb(f,pm,s),pole:V(-.8,-.55,1),curl:.25}},
  leg:(h,s)=>{const a=lerp(-6,50,r)*D,A=s<0?V(5.6,.55,-.15):V(5.6,1.62,-.15),pole=s<0?V(0,-.12,1):V(0,Math.sin(a),Math.cos(a)),K=hipIK(h,A,pole);return {A,pole,foot:footAlong(K,A,pole,18)}}})}});
