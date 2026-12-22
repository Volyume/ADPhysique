import {start,pose,V,D,rot,Z,Y,X,lerp,headF,thumb,win,legMix,THREE,DIM,hipIK} from './_wE.js';
// on the left side: left leg straight on the floor and lifted, right foot flat in front of it
start({primary:'adductors',secondary:[],cam:[-12,10,31],cam2:[22,15,22],setup:{cam:[-12,10,31]},fault:{red:['lower_back'],cam:[-10,13,-28]},rects:[[2.4,0,7,2.6],[-3.6,.1,7,1.6]],update(r,m){const b=m.bad,q=1-m.set,H=V(0,1.95,0),tb=-34*b,E=new THREE.Euler().setFromQuaternion(rot(Z,-84).multiply(rot(Y,-tb)),'YZX');
 const u=win(q,.15,.95);
 pose({pelvis:H,yaw:E.y/D,roll:E.z/D,pitch:E.x/D,twist:tb*.75,side:7,neck:4+14*q,head:12*q,clav:{L:{e:4,p:28},R:{p:6}},
  arm:(S,s)=>{if(s<0)return {G:V(S.x-1.0,.32,2.7),f:V(.75,-.1,.6),k:V(.6,0,-.75),pole:V(-1,.6,.2),curl:.12};const h=headF(4,0),f=h.d(-.1,.9,-.35).normalize(),pm=h.d(-1,0,0);return {G:h.p(.78,8.15,.05),f,k:thumb(f,pm,s),pole:V(.8,-.55,1),curl:.25}},
  leg:(h,s)=>{if(s>0){const y=lerp(.65,2.8,r),l=7.88,z=.15+1.1*b,dy=h.y-y,th=Math.asin(Math.max(-1,Math.min(1,dy/l)));const A=V(h.x-Math.sqrt(l*l-dy*dy-z*z),y,h.z+z);return {A,pole:V(0,.05+.8*b,1),foot:rot(Z,-90+th/D*1).multiply(rot(Y,-50*b)).multiply(rot(X,6))}}
   const F={A:V(h.x-7.5,1.75,h.z+.3),pole:V(0,.15,1),foot:rot(Z,-86).multiply(rot(X,8))},T={A:V(-3.55,.71,2.55),pole:V(-.15,1,.35),foot:rot(Y,-62)};return legMix(u,s,F,T,.9)}})}});
