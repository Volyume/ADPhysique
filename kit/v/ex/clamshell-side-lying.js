import {start,pose,V,rot,X,lerp,D,headF,thumb,hipIK,footAlong,win,legMix,THREE,Q} from './_f_glutes_core_neck.js';
start({primary:'glutes',secondary:[],cam:[13,12,-28],cam2:[10,13,28],setup:{cam:[10,13,28]},fault:{red:['hips','lower_back']},rects:[[-2.4,0,7,2.6],[3.4,.6,5,2]],update(r,m){const b=m.bad,q=1-m.set,kx=1.9*(1-win(q,.1,.85));
 const H=V(0,1.95,0),n=0,tb=-34*b,E=b>0?new THREE.Euler().setFromQuaternion(rot(V(0,0,1),84).multiply(rot(V(0,1,0),tb)),'YZX'):null;
 pose({pelvis:H,...(E?{yaw:E.y/D,roll:E.z/D,pitch:E.x/D}:{roll:84}),twist:-tb*.75,side:-7,neck:4+14*q,head:12*q,clav:{R:{e:4,p:28},L:{p:6}},
  arm:(S,s)=>{if(s>0)return {G:V(S.x+1.0,.08,2.7),f:V(-.75,-.1,.6),k:V(-.6,0,-.75).negate().multiplyScalar(-1),pole:V(1,.6,.2),curl:.12};
   const h=headF(4,0),f=h.d(.1,.9,-.35).normalize(),pm=h.d(1,0,0);return {G:h.p(-.78,8.15,.05),f,k:thumb(f,pm,s),pole:V(-.8,-.55,1),curl:.25}},
  leg:(h,s)=>{const a=(lerp(-6,50,r)+26*b)*D,A=s<0?V(5.6+kx,.55,-.15-.1*kx):V(5.6+kx,1.62,-.15-.1*kx),pole=s<0?V(0,-.12,1):V(0,Math.sin(a),Math.cos(a)),K=hipIK(h,A,pole);return {A,pole,foot:footAlong(K,A,pole,18)}}})}});
