import {start,pose,V,D,X,rot,lerp,pad,bx,rod,steel,dark,plate,chrome,fk,cyl,link,add,THREE,scene} from './_wE.js';
import {kp} from './_wA.js';
// reverse hyper machine: hips at the back edge of a high pad, a loaded pendulum swings with the legs
const TOP=8.7,Hy=TOP+1.02;
pad(2.7,.6,7.4,0,TOP-.3,3.45);bx(1.4,.45,6.6,steel,0,TOP-.8,3.6);for(const [z,w] of [[2.6,5.4],[6.6,5.4]]){for(const s of [1,-1])bx(.6,TOP-1.0,.7,steel,2.2*s,(TOP-1)/2+.2,z);bx(w,.45,.8,steel,0,.24,z);bx(5.0,.45,.6,steel,0,TOP-1.2,z)}for(const s of [1,-1]){bx(.5,.4,4.4,steel,2.2*s,2.0,4.6);bx(.5,.45,5.0,steel,2.2*s,TOP-1.2,1.2);rod(V(1.2*s,TOP-1.2,6.6),V(1.95*s,TOP-1.2,6.6),.14,steel);rod(V(1.95*s,TOP-1.25,6.6),V(1.95*s,TOP+.75,6.6),.18,dark)}
const PV=V(0,TOP-1.2,-.9),pen=new THREE.Group();pen.position.copy(PV);scene.add(pen);cyl(.17,5.4,chrome,scene,PV.clone());for(const s of [1,-1])cyl(.4,.7,dark,scene,V(2.2*s,PV.y,PV.z));
void add;
start({primary:'back',secondary:['glutes','hamstrings'],cam:[30,9,-14],cam2:[32,6,9],setup:{cam:[32,6,9]},fault:{red:['lower_back'],cam:[34,7,-2],phase:kp([[0,0,0,0],[.07,1,1,1],[.13,0,1,1],[.14,-.18,1,1],[.22,1,1,1],[.29,0,1,1],[.31,-.16,1,1],[.42,0,0,0],[.52,0,0,0],[.72,1,0,0],[.77,1,0,0],[.985,0,0,0],[1,0,0,0]])},rects:[[0,2.6,5.4,.8],[0,6.6,5.4,.8]],update(r,m){const b=m.bad,q=1-m.set,th=lerp(10,-91,r)-12*b*Math.max(0,r)+16*q,H=V(0,Hy+.1*b,0);
 pose({pelvis:H,pitch:89+5*b*Math.max(0,r),spine:-10*b*Math.max(0,r)-18*q,neck:-8+10*q,head:-10+8*q,clav:{e:5},arm:(S,s)=>({G:V(1.95*s,TOP-.05,6.6),k:V(0,1,0),f:V(0,-.05,1),pole:V(1*s,-.55,.1)}),
  leg:(h,s)=>fk(h,s,th,lerp(4,3,r)+24*q,1.5,lerp(4,30,r)-14*q)})}});
