import {start,pose,V,D,lerp,ss,rot,box,add,rod,steel,chrome,bp,out,DIM,VA} from './_wB.js';
const Y=12.3,Z=0,X=6.2,GX=2.45,LL=DIM.LT+DIM.LS-.12;
rod(V(-X,Y,Z),V(X,Y,Z),.16,chrome);for(const s of [1,-1]){add(box(.6,Y+.5,.6),steel,V(X*s,(Y+.5)/2,Z));add(box(.8,.42,6.4),steel,V(X*s,.23,Z))}add(box(2*X,.45,.6),steel,V(0,.24,Z-2.9));
start({primary:'chest',secondary:['triceps','front_delts'],first:'lower',cam:[23,5,30],cam2:[-32,6,15],setup:{cam:[-32,6,15]},fault:{red:['triceps','shoulders'],cam:[36,5,10]},follow:0,rects:[[X,Z,.8,6.4],[-X,Z,.8,6.4],[0,Z-2.9,2*X,.6]],update(r,M){const x=M.bad,j=1-M.set;
 // u: where the bar meets the trunk above the hip; lean of the trunk. mistake: trunk stays upright, elbows do all the work
 const w=ss(0,1,j),R=lerp(r,1,w*.86),pt=lerp(lerp(19,43,R)-29*x*r,8,w),u=lerp(.05,4.0,R)-1.15*x*r-.35*w,f=lerp(1.42,1.36,R)+.05*x;
 const P=V(0,Y,Z).sub(bp(V(0,0,0),pt,0,u,f)),th=lerp(lerp(14,27,R),lerp(14,3,1),w);if(w>0)P.y=lerp(P.y,8.5,ss(.5,1,w));
 pose({pelvis:P,pitch:pt,spine:3*R,neck:lerp(-8,-18,R)+12*x*r,head:-5,clav:{e:lerp(-5,6,R),p:lerp(5,-5,R)},arm:(S,s)=>({G:V(GX*s,Y,Z),k:V(-s,0,0),pole:V(s*.55,lerp(-.1,.45,R),-1)}),
  leg:(H,s)=>{const a=th*D,air=V(.62*s,H.y-LL*Math.cos(a),H.z+LL*Math.sin(a)),fl=V(1.0*s,Math.max(.71,H.y-LL+.05),H.z+.15),q=ss(.45,1,w);const A=air.lerp(fl,q);if(A.y<.71)A.y=.71;return {A,pole:V(.05*s,.1,1),foot:rot(V(1,0,0),lerp(24-th*.4,0,q))}}})}});
