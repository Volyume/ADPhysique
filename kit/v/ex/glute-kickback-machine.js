import {start,pose,V,rot,X,D,lerp,box,add,rod,link,cyl,pulley,tower,steel,dark,chrome,vinyl,hipIK,footAlong,out,THREE,scene,win,legMix} from './_f_glutes_core_neck.js';
const H=V(0,6.95,0),P=V(2.95,7.6,-2.0),A0=V(1.5,1.6,-.4),A1=V(1.5,3.75,-6.85),KX=-1.15,ZT=9.6;
add(box(2.1,.6,5.0,.26),vinyl(),V(KX,2.75,-1.5));add(box(1.2,.5,4.2),steel,V(KX,2.25,-1.5));for(const z of [-3.2,.2])add(box(.6,2,.6),steel,V(KX,1.2,z));
add(box(5.0,.7,2.7,.3),vinyl(),V(0,6.75,5.1));add(box(.9,6.2,.9),steel,V(0,3.3,5.5));add(box(3.6,.4,1.6),steel,V(0,6.3,5.2));   // forearm pad
for(const s of [1,-1]){rod(V(1.5*s,6.3,5.9),V(1.5*s,6.3,7.2),.14,steel);rod(V(1.5*s,6.2,7.2),V(1.5*s,8.3,7.35),.17,dark)}
add(box(.8,.45,ZT+4.2),steel,V(KX,.24,(ZT-4.2)/2));add(box(P.x-KX+.9,.45,.8),steel,V((P.x+KX)/2,.24,P.z));add(box(.6,P.y-.3,.7),steel,V(P.x+.62,(P.y+.3)/2,P.z));add(box(3.4,.45,.8),steel,V(KX,.24,-4.2));
cyl(.62,.3,dark,undefined,V(P.x+.12,P.y,P.z));cyl(.3,1.0,chrome,undefined,V(P.x+.4,P.y,P.z));
const tw=tower({z:ZT,h:13,travel:3.2}),c1=link(.06,dark);pulley(V(P.x+.12,.95,P.z+.62));
const arm=link(.24,steel),cross=link(.18,steel),pl=new THREE.Group();scene.add(pl);add(box(1.9,.3,3.2,.12),dark,null,pl);add(box(1.5,.36,.8),steel,V(.1,-.2,0),pl);
c1.set(V(P.x+.12,P.y,P.z+.62),V(P.x+.12,.95,P.z+1.04));
const ang=a=>Math.atan2(a.z-P.z,P.y-a.y),R0=Math.hypot(A0.z-P.z,A0.y-P.y),R1=Math.hypot(A1.z-P.z,A1.y-P.y);
link(.06,dark).set(V(P.x+.12,.55,P.z+.62),V(.6,.62,ZT-1.0));pulley(V(.5,1.0,ZT-1.0));add(box(.5,.4,.7),steel,V(.5,.7,ZT-.7));
start({primary:'glutes',secondary:['hamstrings'],cam:[21,9,-30],cam2:[34,8,2],setup:{cam:[34,8,2]},fault:{mode:'redo',red:['lower_back','hips']},rects:[...tw.rects,[KX,2.6,.8,ZT+4],[1,P.z,5,.8],[KX,-4.2,3.4,.8]],update(r,m){const b=m.bad,q=1-m.set,a=lerp(ang(A0),ang(A1),r*(1+.13*b)),R=lerp(R0,R1,r),A=V(1.5,P.y-R*Math.cos(a),P.z+R*Math.sin(a));let F;
 pose({pelvis:H,pitch:62-10*q+7*b,spine:-40*b,neck:-14-4*b+10*q,head:-14-6*b+10*q,clav:{e:4},arm:(S,s)=>({G:V(1.5*s,7.75,7.3),k:V(0,1,.07),f:V(0,-.05,1),pole:V(.25*s,-1,-.3)}),
  leg:(h,s)=>{if(s<0){const K=V(KX-.05,3.57,.1),A2=V(KX-.1,3.5,-4.3);return {A:A2,pole:V(0,-1,.6),foot:rot(X,90+48)}}
   const pole=V(.12,-.25,1),K=hipIK(h,A,pole);F=footAlong(K,A,pole,lerp(4,10,r));return legMix(win(q,.15,1),s,{A:V(1.5,.95,1.35),pole,foot:rot(X,38)},{A,pole,foot:F},.55)}});
 const c=V(0,-.71-.16,.45).applyQuaternion(F).add(A);pl.position.copy(c);pl.quaternion.copy(F);
 const j=V(0,-.3,0).applyQuaternion(F).add(c);const jq=V(P.x-.2,j.y,j.z);arm.set(V(P.x-.2,P.y,P.z),jq);cross.set(V(c.x,j.y,j.z),jq);tw.set(r)}});
