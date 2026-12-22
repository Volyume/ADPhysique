import {start,pose,V,D,lerp,rot,box,add,rod,steel,chrome,dark,plate,THREE,scene,out,hold0,disc} from './_wA.js';
import {redArm} from './_vf.js';
import {hipIK} from './_f_glutes_core_neck.js';
import {rest} from './_wA.js';
// the bar lies out to the working side at a right angle to the lifter; he holds the bare end of the sleeve, plates further out
const L=9.6,PV=V(12.0,.75,2.6),bar=new THREE.Group();bar.position.copy(PV);scene.add(bar);
add(box(2.2,.3,2.8),steel,V(PV.x,.15,PV.z));for(const s of [1,-1])add(box(.8,1.0,.22),steel,V(PV.x,.7,PV.z+.42*s));rod(V(PV.x,PV.y,PV.z-.55),V(PV.x,PV.y,PV.z+.55),.17,chrome);add(box(1.1,.55,.55),dark,V(-.35,0,0),bar);
rod(V(-.6,0,0),V(-L+3.2,0,0),.15,chrome,bar);rod(V(-L+3.2,0,0),V(-L+2.95,0,0),.4,steel,bar);rod(V(-L+2.95,0,0),V(-L-.62,0,0),.25,chrome,bar);for(const [R,w,m] of [[1.35,.42,plate],[1.13,.47,dark],[.45,.5,plate]])for(const q of [0,.47])disc(R,w,m,V(-L+2.6-q,0,0),bar);
start({primary:'back',secondary:['biceps','rear_delts'],cam:[-22,15,-26],cam2:[17,9,-33],setup:{cam:[14,9,32]},fault:{red:['lower_back','upper_back'],cam:[-33,8,-6],phase:hold0},rects:[[PV.x,PV.z,2.2,2.8]],update(r,m){const b=m.bad,q=1-m.set;
 const H=V(.05,7.3-1.0*q-.0*b,-1.1),p=61+13*q-14*b,hj=H.clone().add(V(-.99,0,0)),K=hipIK(hj,V(-1.4,.71,2.2),V(-.1,0,1)),th=K.clone().sub(hj).normalize(),up=V(0,th.z,-th.y).normalize(),T0=K.clone().lerp(hj,.30).addScaledVector(up,.98);let k;
 pose({pelvis:H,pitch:p,spine:50*b,twist:4*r,neck:-10+4*b,head:-7,clav:{L:{e:0,p:lerp(6,-12,r)+6*b},R:{e:2,p:3}},
  arm:(S,s)=>{if(s<0)return rest(T0,-1,V(.1,th.y,th.z).normalize(),V(-1,.15,-.5));
   const T=V(2.95,7.75,1.75),y0=S.y-5.6;let G=V(2.45,y0,S.z-.1).lerp(T,r);G.z+=.25*4*r*(1-r);const d=G.clone().sub(PV).normalize().multiplyScalar(L);G=PV.clone().add(d);bar.quaternion.setFromUnitVectors(V(-1,0,0),d.clone().normalize());k=d.clone().normalize();return {G,k,pole:V(lerp(.4,1.0,r),lerp(.2,.75,r),-.75)}},
  leg:(h,s)=>s<0?{A:V(-1.4,.71,2.2),pole:V(-.1,0,1),foot:rot(V(0,1,0),-6)}:{A:V(1.35,.71,-2.5),pole:V(.2,0,1),foot:rot(V(0,1,0),16)}})}});
