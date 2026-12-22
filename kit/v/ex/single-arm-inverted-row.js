import {start,pose,V,D,lerp,rot,box,add,rod,steel,chrome,handOnHip,uT,nT,reach} from './_wG.js';
// bar at hip height; body turns about the heels, one hand in line with the shoulder
const BY=8.6,AY=.74,L=13.33,dC=12.35,nC=1.3,PX=-6.2;
rod(V(-6.6,BY,0),V(6.6,BY,0),.15,chrome);const rects=[];for(const s of [1,-1]){add(box(.6,11,.6),steel,V(5.6*s,5.6,-.75));add(box(.75,.45,7),steel,V(5.6*s,.24,-.75));add(box(.7,.3,1.0),steel,V(5.6*s,BY-.3,-.05));add(box(.7,.7,.2),steel,V(5.6*s,BY-.1,.4));rects.push([5.6*s,-.75,.75,7])}add(box(11,.45,.6),steel,V(0,.24,-4));rects.push([0,-4,11,.6]);
let th1=.5;for(let i=0;i<60;i++)th1=Math.asin((BY-AY-nC*Math.cos(th1))/dC);const AZ=dC*Math.cos(th1)-nC*Math.sin(th1);let th0=th1-.05;for(let i=0;i<4000;i++){th0-=.0005;if(Math.hypot(BY-AY-L*Math.sin(th0),AZ-L*Math.cos(th0))>5.9)break}
start({primary:'back',secondary:['biceps'],cam:[24,2,-26],cam2:[33,6,8],setup:{cam:[34,3,-8]},fault:{red:['hips','lower_back'],cam:[34,4,-10]},rects:[...rects,[0,AZ-5,3.4,10]],update(r,m){const b=m.bad,q=1-m.set,t=lerp(th0,th1,r),A=V(0,AY,AZ),tl=t-(12*b+5*q)*D,tu=t+(12*b+9*q)*D,H=A.clone().add(V(0,Math.sin(tl),-Math.cos(tl)).multiplyScalar(7.94)),p=-(90-tu/D);
 pose({pelvis:H,pitch:p,twist:4*Math.sin(Math.PI*r)*0,neck:8+8*q,head:3,clav:{L:{e:lerp(2,-3,r),p:lerp(10,-13,r)},R:{e:0,p:0}},
  arm:(S,s)=>s>0?reach({G:V(1.95,BY,0),k:V(-1,0,0),pole:V(.35,-1,lerp(.3,.45,r))},q,{G:V(2.5,BY-3.0,1.6),via:V(2.5,BY-1.2,.9),pole:V(1,-.6,.2)}):handOnHip(H,s,p),
  leg:(h,s)=>({A:V(1.25*s,AY,AZ),pole:V(0,1,0),foot:rot(V(1,0,0),-76)})})}});
