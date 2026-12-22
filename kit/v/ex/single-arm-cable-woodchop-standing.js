import {start,pose,V,D,lerp,rot,ss,link,dark,out,LEGS} from './_wD.js';
import {handOnHip} from './_wD2.js';
import {dhandle} from './_e_arms.js';
import {sideStation} from './_j_arms_core.js';
import {tower,pulley} from '../kit.js';
import {redArm} from './_vf.js';
redArm(-1);
// right arm, station on the right; long arm all the way, hips and ribs do the turning
const st=sideStation(tower,pulley,12.6,2.4,4.2,-8.8,1.0),h=dhandle(),c=link(.06,dark),leg=LEGS.stand.legs(1.95),Y=V(0,1,0);
start({primary:'abs',secondary:[],cam:[13,6,34],cam2:[33,9,13],setup:{cam:[13,6,34]},fault:{red:['elbows','shoulders']},rects:st.rects,update(r,m){const b=m.bad,q=1-m.set;
 const yaw=lerp(-30,30,r)-26*b*r+6*q,tw=lerp(-20,24,r)-24*b*r+6*q,az=(lerp(-74,40,r)-14*b*r)*D,el=(lerp(3,-6,r)-6*q)*D,len=5.85-2.5*b*r-.9*q,d=V(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el));let G=V(-4,12,3);
 const R=rot(Y,yaw),P={pelvis:V(lerp(-.3,.3,r)-.3*b*r,8.35,0),yaw,twist:tw,pitch:3,spine:10*q,neck:-2,clav:{L:{e:-2},R:{e:-1,p:lerp(2,10,r)}},leg:(H,s)=>({A:V(1.95*s,.71,0),pole:V(.16*s+lerp(-.22,.24,r),0,1),foot:rot(Y,s*10+lerp(-9,12,r))}),
  arm:(S,s)=>{if(s>0){const a=handOnHip(V(0,0,0),1),H=P.pelvis;return {...a,G:a.G.applyQuaternion(R).add(H),f:a.f.applyQuaternion(R),k:a.k.applyQuaternion(R),pole:a.pole.applyQuaternion(R)}}
   G=S.clone().addScaledVector(d,len);return {G,k:Y.clone(),pole:V(-Math.cos(az)*(.5+.4*b),-1+.5*b,Math.sin(az)*.5)}}};
 pose(P);const e=h.set(out.R.G,out.R.k,st.P);c.set(e,st.exit(e));st.tw.set(r)}});
