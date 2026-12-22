import {start,pose,V,D,lerp,reach,link,dark,steel,box,add,rod,out,dhandle,bandPost,BM,DIM,rot} from './_wA.js';
import {handOnHip,tk} from './_f_glutes_core_neck.js';
// body turns about the heels like a plank; the strap keeps its length
const pt=bandPost({y:20.6,z:3.2,zp:7.4}),P=pt.P.clone().add(V(.9,0,0)),h=dhandle(),st=link(.09,BM),L=13.33;P.x=0;
const u=t=>V(0,Math.sin(t),-Math.cos(t)),n=t=>V(0,Math.cos(t),Math.sin(t)),AZ=1.2,ank=t=>{const f=(90-t/D)*.8*D;return V(0,.71*Math.cos(f)+.62*Math.sin(f)-.02,AZ)};
const t0=44*D,S0=ank(t0).addScaledVector(u(t0),L).setX(1.9),G0=S0.clone().addScaledVector(P.clone().sub(S0).normalize(),5.8),SL=G0.distanceTo(P),hand=t=>ank(t).addScaledVector(u(t),11.9).addScaledVector(n(t),1.15).setX(2.35);
let t1=t0;for(let i=0;i<3000&&hand(t1).distanceTo(P)>SL;i++)t1+=.0004;const d0=G0.clone().sub(P).normalize(),d1=hand(t1).sub(P).normalize();
start({primary:'back',secondary:['biceps'],cam:[27,6,-22],cam2:[33,5,8],setup:{cam:[34,5,2]},fault:{red:['lower_back','hips'],cam:[17,9,-29]},rects:pt.rects,update(r,m){const b=m.bad,q=1-m.set,t=lerp(t0,t1,r)+(.36*q),A=ank(t),H=A.clone().addScaledVector(u(t),7.94),p=-(90-t/D);
 let G=P.clone().addScaledVector(d0.clone().lerp(d1,r).normalize(),SL);if(q)G=H.clone().addScaledVector(u(t),3.0).addScaledVector(n(t),3.6).setX(2.0).lerp(G,1-q);
 pose({pelvis:H,pitch:p,twist:42*b,yaw:8*b,neck:7,head:3,clav:{L:{e:lerp(2,-3,r),p:lerp(9,-13,r)},R:{e:0,p:0}},
  arm:(S,s)=>s>0?{G,k:V(-.1,1,.25*r-.1),pole:V(.35,-1,lerp(-.1,-.6,r))}:handOnHip(H,s,p),
  leg:(h_,s)=>({A:V(1.0*s,A.y,A.z),pole:V(.05*s,.3,1),foot:rot(V(1,0,0),-(90-t/D)*.8)})});
 const o=out.L;st.set(h.put(o.G,o.k,P.clone().sub(o.G)),P)}});
