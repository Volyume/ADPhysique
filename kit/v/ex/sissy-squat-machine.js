import {start,pose,V,D,lerp,ss,DIM,rot,X,Y,bx,rod,group,steel,dark,chrome,vinyl,cyl,add,THREE} from './_wC.js';
import {roller} from './_d_leg_machines.js';
// feet flat on the base, a roller over the insteps and a pad behind the calves hold the shins upright; side rails for the hands
const KY=.86+DIM.LS*.998,B0=.15;bx(4.6,.15,5.0,dark,0,.075,.4);bx(.7,.4,6.4,steel,0,.2,-3.4);bx(5.6,.4,.6,steel,0,.2,-6.3);bx(5.6,.4,.6,steel,0,.2,-1.6);
const cp=add(new THREE.CylinderGeometry(.52,.52,3.4,40),vinyl(),V(0,3.75,-1.02));cp.rotation.z=Math.PI/2;const fr=add(new THREE.CylinderGeometry(.3,.3,3.6,40),vinyl(),V(0,1.82,.72));fr.rotation.z=Math.PI/2;
for(const s of [1,-1]){bx(.35,3.9,.5,steel,2.05*s,2.05,-1.02);rod(V(1.6*s,3.75,-1.02),V(2.05*s,3.75,-1.02),.17,chrome);rod(V(1.7*s,1.82,.72),V(2.05*s,1.82,.72),.15,chrome);rod(V(2.05*s,1.82,.72),V(2.05*s,1.82,-1.02),.15,steel);
 rod(V(2.65*s,.3,-1.6),V(2.65*s,8.7,-.9),.2,steel);rod(V(2.65*s,.3,-6.3),V(2.65*s,8.7,-2.9),.2,steel);rod(V(2.65*s,8.7,-3.1),V(2.65*s,8.7,-.7),.18,dark)}
start({follow:0,primary:'quads',secondary:[],first:'lower',cam:[32,5,8],cam2:[-27,6,21],setup:{cam:[30,6,16]},fault:{red:['hips'],cam:[34,4,2]},rects:[[0,.4,4.6,5],[0,-3.4,.7,6.4],[0,-6.3,5.6,.6]],update(r,m){const b=m.bad,q=1-m.set,th=lerp(4,52,r)-8*b,K=V(0,KY,.02),H=K.clone().add(V(0,Math.cos(th*D),-Math.sin(th*D)).multiplyScalar(DIM.LT));H.y-=.0;
 pose({pelvis:H,pitch:-th+74*b+7*q,spine:12*q+8*b,neck:lerp(2,22,r)-20*b+8*q,head:lerp(0,10,r)-6*b+4*q,clav:{e:lerp(-1,3,r)},arm:(S,s)=>({G:V(2.65*s,8.7,-1.95),k:V(0,0,1),pole:V(.9*s,.1,-1)}),leg:(h,s)=>({A:V(1.0*s,.86,0),pole:V(.06*s,.35,1),foot:rot(Y,3*s)})})}});
