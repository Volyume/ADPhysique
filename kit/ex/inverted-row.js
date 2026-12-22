import {start,pose,V,D,lerp,rot,box,add,rod,steel,chrome,dark} from './_b_pull.js';
const BY=8.3,L=13.33,dC=12.75,nC=1.32,AY=.74;                 // ankle to shoulder, bar contact point on the chest
rod(V(-6.6,BY,0),V(6.6,BY,0),.15,chrome);
for(const s of [1,-1]){add(box(.6,13,.6),steel,V(5.6*s,6.6,-.75));add(box(.75,.45,7),steel,V(5.6*s,.24,-.75));add(box(.7,.3,1.0),steel,V(5.6*s,BY-.3,-.05));add(box(.7,.7,.2),steel,V(5.6*s,BY-.1,.4))}
add(box(11,.5,.6),steel,V(0,12.8,-.75));add(box(11,.45,.6),steel,V(0,.24,-4));
let th1=.5;for(let i=0;i<40;i++)th1=Math.asin((BY-AY-nC*Math.cos(th1))/dC);
const AZ=dC*Math.cos(th1)-nC*Math.sin(th1),th0=Math.asin((2.85-AY)/L);
start({primary:'back',secondary:['biceps'],cam:[25,1.5,-25],rects:[[5.6,-.75,.75,7],[-5.6,-.75,.75,7],[0,-4,11,.6],[0,3,3.6,11]],update(r){
 const t=lerp(th0,th1,r),T=V(0,Math.sin(t),-Math.cos(t)),A=V(0,AY,AZ),H=A.clone().addScaledVector(T,7.94);
 pose({pelvis:H,pitch:-(90-t/D),neck:8,head:3,clav:{e:lerp(2,-2,r),p:lerp(6,-13,r)},
  arm:(S,s)=>({G:V(2.45*s,BY,0),k:V(-s,0,0),pole:V(.5*s,-1,lerp(.4,.55,r))}),
  leg:(h,s)=>({A:V(.95*s,AY,AZ),pole:V(0,1,0),foot:rot(V(1,0,0),-76)})})}});
