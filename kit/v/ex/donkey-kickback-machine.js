import {start,pose,V,D,X,rot,lerp,box,add,rod,link,cyl,pulley,tower,steel,dark,chrome,vinyl,pad,bx,hipIK,footAlong,out,THREE,scene,win,legMix} from './_wE.js';
// kneeling donkey machine: rest knee on the bench, forearms on the front pad, working foot flat on a swinging lever plate
const H=V(0,6.95,0),P=V(2.95,7.6,-2.0),A0=V(1.5,1.6,-.4),A1=V(1.5,4.35,-6.75),KX=-1.15,ZT=9.6;
pad(2.1,.6,5.0,KX,2.75,-1.5);bx(1.2,.5,4.2,steel,KX,2.25,-1.5);for(const z of [-3.2,.2])bx(.6,2,.6,steel,KX,1.2,z);
pad(5.0,.7,2.7,0,6.75,5.1);bx(.9,6.2,.9,steel,0,3.3,5.5);bx(3.6,.4,1.6,steel,0,6.3,5.2);
for(const s of [1,-1]){rod(V(1.5*s,6.3,5.9),V(1.5*s,6.3,7.2),.14,steel);rod(V(1.5*s,6.2,7.2),V(1.5*s,8.3,7.35),.17,dark)}
bx(.8,.45,ZT+4.2,steel,KX,.24,(ZT-4.2)/2);bx(P.x-KX+.9,.45,.8,steel,(P.x+KX)/2,.24,P.z);bx(.6,P.y-.3,.7,steel,P.x+.62,(P.y+.3)/2,P.z);bx(3.4,.45,.8,steel,KX,.24,-4.2);
cyl(.62,.3,dark,V(P.x+.12,P.y,P.z));cyl(.3,1.0,chrome,V(P.x+.4,P.y,P.z));
const tw=tower({z:ZT,h:13,travel:3.4}),c1=link(.06,dark);pulley(V(P.x+.12,.95,P.z+.62));
const arm=link(.24,steel),cross=link(.18,steel),pl=new THREE.Group();scene.add(pl);add(box(1.9,.3,3.2,.12),dark,null,pl);add(box(1.5,.36,.8),steel,V(.1,-.2,0),pl);
c1.set(V(P.x+.12,P.y,P.z+.62),V(P.x+.12,.95,P.z+1.04));link(.06,dark).set(V(P.x+.12,.55,P.z+.62),V(.6,.62,ZT-1.0));pulley(V(.5,1.0,ZT-1.0));bx(.5,.4,.7,steel,.5,.7,ZT-.7);
const ang=a=>Math.atan2(a.z-P.z,P.y-a.y),R0=Math.hypot(A0.z-P.z,A0.y-P.y),R1=Math.hypot(A1.z-P.z,A1.y-P.y);
start({primary:'glutes',secondary:[],cam:[21,9,-30],cam2:[34,8,2],setup:{cam:[34,8,2]},fault:{red:['lower_back'],cam:[33,8,-9]},rects:[...tw.rects,[KX,2.6,.8,ZT+4],[1,P.z,5,.8],[KX,-4.2,3.4,.8]],update(r,m){const b=m.bad,q=1-m.set,a=lerp(ang(A0),ang(A1),r*(1+.10*b)),R=lerp(R0,R1,r),A=V(1.5,P.y-R*Math.cos(a),P.z+R*Math.sin(a));let F;
 pose({pelvis:H,pitch:62-10*q+12*b,spine:-46*b,neck:-14-4*b+10*q,head:-14-6*b+10*q,clav:{e:4},arm:(S,s)=>({G:V(1.5*s,7.75,7.3),k:V(0,1,.07),f:V(0,-.05,1),pole:V(.25*s,-1,-.3)}),
  leg:(h,s)=>{if(s<0)return {A:V(KX-.1,3.5,-4.3),pole:V(0,-1,.6),foot:rot(X,138)};
   const pole=V(.12,-.25,1),K=hipIK(h,A,pole);F=footAlong(K,A,pole,lerp(4,10,r));return legMix(win(q,.15,1),s,{A:V(1.5,.95,1.35),pole,foot:rot(X,38)},{A,pole,foot:F},.55)}});
 const c=V(0,-.87,.45).applyQuaternion(F).add(A);pl.position.copy(c);pl.quaternion.copy(F);
 const j=V(0,-.3,0).applyQuaternion(F).add(c),jq=V(P.x-.2,j.y,j.z);arm.set(V(P.x-.2,P.y,P.z),jq);cross.set(V(c.x,j.y,j.z),jq);tw.set(r)}});
