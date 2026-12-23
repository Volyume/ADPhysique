// seated machines with a chest pad, cable rotations
import {start,pose,V,D,X,Y,lerp,ss,rot,box,add,rod,link,tower,steel,chrome,dark,plate,vinyl,THREE,scene,out,Q,DIM} from './_wN.js';
import {tube,reach,lap} from './_b_pull.js';
import {dhandle} from './_h_pull.js';
import {column1,handOnHip} from './_wB.js';
const legs=(H,s)=>({A:V(1.75*s,.71,2.3),pole:V(.15*s,1,.9)});
export function seatPad(len,back=3.8,colH=4.7){add(box(2.9,.6,2.9,.26),vinyl(),V(0,4.1,-.1));add(box(.8,3.7,.8),steel,V(0,2.0,-.1));add(box(.9,.5,len),steel,V(0,.3,len/2-1.6));add(box(back,.5,.8),steel,V(0,.3,-1.2));
 add(box(2.0,4.0,.6,.26),vinyl(),V(0,8.9,1.55));add(box(1.1,2.6,.2),steel,V(0,8.9,1.93));add(box(.5,.5,.9),steel,V(0,8.7,2.55))}
// rear delt sweep on two overhead levers. load: plates on the levers and tilted axes, else a weight stack with upright handles
export function rearSweep({load=false,a0=-6,a1=93,bad,...o}){const YL=15.9,R=5.6,HY=10.55,tilt=load?13:0,ZT=8.4,tw=load?null:tower({z:ZT,h:17.2,travel:3.6});seatPad(load?8.4:ZT+1.6);add(box(.7,load?15.6:8.8,.7),steel,V(0,load?8:4.7,3.0));
 if(load){add(box(5.4,.5,.9),steel,V(0,.3,6.2));add(box(5.6,.6,.8),steel,V(0,16.1,1.6));add(box(.7,.6,2.2),steel,V(0,16.1,2.3))}else{add(box(.7,.6,ZT+.4),steel,V(0,16.9,ZT/2-.1));add(box(5.2,.6,.8),steel,V(0,16.9,0))}
 const T=rot(X,tilt),lev=[1,-1].map(s=>{const f=new THREE.Group();f.position.set(2.1*s,HY,0);f.quaternion.copy(T);scene.add(f);const g=new THREE.Group();f.add(g);const y=YL-HY-(load?1.3:0);rod(V(0,y+(load?1.35:1.0),0),V(0,y-.25,0),.32,dark,g);tube([V(0,y,0),V(0,y,R),V(0,1.15,R)],.19,steel,g);rod(V(0,1.15,R),V(0,-.95,R),.17,dark,g);
  if(load){rod(V(0,y,R-.2),V(0,y,R+1.75),.2,chrome,g);for(let i=0;i<2;i++)for(const [r,w,m] of [[1.35,.36,plate],[1.15,.41,dark],[.45,.45,plate]]){const q=add(new THREE.CylinderGeometry(r,r,w,56),m,V(0,y,R+.45+i*.42),g);q.rotation.x=Math.PI/2}}return g});
 start({primary:'rear_delts',secondary:['back'],setup:{cam:[-34,7,4]},rects:[...(load?[[0,6.2,5.4,.9]]:[[0,ZT,5.3,1.2]]),[0,-1.2,3.8,.8],[0,3.2,.9,9]],...o,update(r,m){const b=m.bad,q=1-m.set,B_=bad(b,r),a=lerp(a0,a1,r)+(B_.a||0),ca=Math.cos(a*D),sa=Math.sin(a*D);
  pose({pelvis:V(0,5.25,B_.z||0),pitch:5-14*q+(B_.pt||0),spine:B_.sp||0,neck:-2+(B_.nk||0),clav:{e:B_.e||0,p:lerp(8,-13,r)},leg:legs,
   arm:(S,s)=>{const G=V(s*R*sa,0,R*ca).applyQuaternion(T).add(V(2.1*s,HY,0)),k=V(0,1,0).applyQuaternion(T);return reach({G,k,pole:V(s*ca,-.6,-Math.max(.2,sa)).lerp(V(.5*s,-.8,-1),B_.el||0)},q,{...lap(s,5.25,1.9),via:V(3.3*s,8,4.2)})}});
  lev.forEach((g,i)=>g.rotation.y=(i?-1:1)*a*D);if(tw)tw.set(r)}})}
// ---- cable rotation at the shoulder, left elbow at the side. s = side of the pulley, az = forearm angle [start,end], 0 forward, + out to the left
export function rotation({s,az,bad,PZ=3.4,...o}){const col=column1({X:8.9,Z:PZ,H:16,py:9.55,s,travel:3.6}),h=dhandle(),c=link(.06,dark),FL=DIM.LF+DIM.GR;let roll=null;
 // small rolled towel between elbow and ribs keeps the elbow honest
 start({primary:'rear_delts',setup:{cam:o.cam2},rects:col.rects,...o,update(r,m){const b=m.bad,q=1-m.set,B_=bad(b,r),a=(lerp(...az,r)+(B_.az||0))*D;
  pose({pelvis:V(0,8.5,0),yaw:B_.yaw||0,twist:B_.tw||0,pitch:1,spine:12*q,neck:6*q,thumb:{R:0},clav:{L:{e:(B_.e||0)-1,p:lerp(3,az[1]>az[0]?-9:7,r)},R:{e:-2,p:0}},leg:(H,k)=>({A:V(1.5*k,.71,0),pole:V(.12*k,0,1),foot:rot(Y,7*k)}),
   arm:(S,k)=>{if(k<0)return handOnHip(V(-.99,8.5,0),-1,1);const u=V(.10+(B_.ux||0),-1,.02+(B_.uz||0)).normalize(),E=S.clone().addScaledVector(u,DIM.LUP),f=V(Math.sin(a),-.02-.55*q+(B_.fy||0),Math.cos(a)).normalize(),kk=V(0,1,0).addScaledVector(f,-f.y).normalize(),pm=f.clone().cross(kk);
    return {G:E.clone().addScaledVector(f,FL).addScaledVector(pm,DIM.GP),f,k:kk,pole:u.clone().multiplyScalar(DIM.LUP).addScaledVector(f,-DIM.LF)}}});
  const o_=out.L,P=col.P();c.set(h.put(o_.G,o_.k,P.clone().sub(o_.G)),P);col.set(r)}})}
