import {start,pose,V,D,Y,lerp,ss,rot,link,dark,out} from './_wN.js';
import {column1,handOnHip} from './_wB.js';
import {dhandle,arc,thumbOf} from './_h_pull.js';
import {redSide} from './_c_squat_hinge.js';
// pulley at the right side, the left arm starts across the body. mistake: the trunk turns away to pull the handle along
const col=column1({X:8.7,Z:2.6,H:17,py:8.4,s:-1,travel:4.4}),h=dhandle(),c=link(.06,dark),A=V(-.72,-.38,.58).normalize(),B=V(.98,.02,-.10).normalize(),HP=(s)=>V(.99*s,8.5,0);
start({primary:'rear_delts',secondary:['back'],cam:[14,10,-34],cam2:[13,7,35],setup:{cam:[13,7,35]},fault:{red:['lower_back','hips'],cam:[12,15,-33]},rects:col.rects,update(r,m){const b=m.bad*ss(0,.5,r),q=1-m.set,yaw=16*b,tw=34*b,Rb=rot(Y,yaw+tw);
 pose({pelvis:V(.1,8.5,0),yaw,twist:tw,pitch:3-5*b,spine:12*q-4*b,neck:6*q,thumb:{R:0},clav:{L:{e:0,p:lerp(13,-14,r)},R:{e:-2,p:0}},leg:(H,s)=>({A:V(1.6*s,.71,0),pole:V(.14*s+.2*b,0,1),foot:rot(Y,7*s)}),
  arm:(S,s)=>{if(s<0)return handOnHip(V(-.99,8.5,0).applyQuaternion(rot(Y,yaw)).add(V(.1,0,0)),-1,3);const d=arc(A,B,r),n=arc(A,B,Math.min(1.01,r+.01)).sub(arc(A,B,r-.01)).normalize();const w=b*.55,dd=d.clone().applyQuaternion(rot(Y,(yaw+tw)*.8)),nn=n.clone().applyQuaternion(rot(Y,(yaw+tw)*.8));
   return {G:S.clone().addScaledVector(dd,lerp(5.35,5.85,ss(0,.7,r))-.5*q),k:thumbOf(dd,nn.clone().negate(),1),pole:nn.clone().add(V(0,-.6,0))}}});
 const o=out.L,P=col.P();c.set(h.put(o.G,o.k,P.clone().sub(o.G)),P);col.set(r)}});
