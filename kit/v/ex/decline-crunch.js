import {start,pose,V,X,rot,tk,lerp,layBent,headRest2,behindHead,box,add,rod,cyl,steel,vinyl,scene} from './_f_glutes_core_neck.js';
const DEC=16,O=V(0,3.1,0),w=(y,z)=>tk(y,z,-DEC).add(O),q=rot(X,-DEC);
const pad=add(box(2.8,.55,10.2,.24),vinyl(),w(-.275,-3.5));pad.quaternion.copy(q);const bm=add(box(.7,.5,10.6),steel,w(-.8,-2.9));bm.quaternion.copy(q);
const K=w(1.95,3.38),A=K.clone().add(V(0,-4.3,.75)),r1=K.clone().add(V(0,-1.0,-.28)),r2=A.clone().add(V(0,.6,.85));
const roll=(c,l)=>{cyl(.42,l,vinyl(),scene,c.clone());cyl(.13,l+.5,steel,scene,c.clone())};roll(r1,4.6);roll(r2,4.6);
const pf=w(-.8,2.2);rod(pf,V(0,r1.y-.05,r1.z),.24,steel);rod(V(0,.3,r2.z+.5),V(0,r1.y,r1.z),.28,steel);rod(V(0,r2.y,r2.z),V(0,r2.y,r2.z+.1),.2,steel);
const f=V(0,.24,r2.z+.45);add(box(4.4,.45,.8),steel,f);{const b=w(-.9,-6.2);add(box(4.0,.45,.8),steel,V(0,.24,b.z));add(box(.6,b.y,.6),steel,V(0,b.y/2+.1,b.z));add(box(.6,.4,f.z-b.z),steel,V(0,.22,(f.z+b.z)/2))}
start({primary:'abs',secondary:[],cam:[29,11,13],rects:[[0,f.z,4.4,.8],[0,w(-.9,-6.2).z,4,.8],[0,-1,.8,9]],update(r){
 const sp=lerp(0,45,r),L=layBent(-90,sp,0),N0=headRest2(L,-90,0,.2),neck=lerp(N0.neck,8,r),head=lerp(N0.head,4,r);
 pose({pelvis:w(L.y,0),pitch:-90-DEC,spine:sp,neck,head,arm:behindHead(neck,head),leg:(h,s)=>({A:V(1.2*s,A.y,A.z),pole:V(.05*s,1,.5)})})}});
