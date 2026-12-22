import {start,pose,V,D,lerp,rot,tower,link,box,add,rod,steel,chrome,dark,vinyl,pulley,THREE,scene,reachY} from './_g_press.js';
import * as VA from './_va.js';
const ZT=11.4,tw=tower({z:ZT,h:14.5,travel:4.4}),PY=12.6,PZ=8.6,HX=4.15,GX=3.35;
add(box(2.9,.6,2.9,.26),vinyl(),V(0,4.1,-.1));add(box(.8,3.7,.8),steel,V(0,2.0,-.1));add(box(.9,.5,ZT+1.6),steel,V(0,.3,ZT/2-.6));add(box(3.8,.5,.8),steel,V(0,.3,-1.2));
add(box(2.0,3.9,.6,.26),vinyl(),V(0,8.7,1.76));add(box(1.1,2.6,.2),steel,V(0,8.7,2.14));add(box(.7,8.4,.7),steel,V(0,4.5,4.6));add(box(.5,.5,2.5),steel,V(0,8.45,3.35));
// frame that carries the pivot shaft
for(const s of [1,-1]){add(box(.55,PY+.6,.8),steel,V(2.7*s,(PY+.6)/2,PZ));add(box(.7,.42,3.2),steel,V(2.7*s,.24,PZ))}add(box(5.4,.5,.6),steel,V(0,.8,PZ));add(box(5.4,.45,.6),steel,V(0,9.6,PZ));
const L=new THREE.Group();L.position.set(0,PY,PZ);scene.add(L);const r0=V(0,11.35-PY,1.75-PZ);rod(V(-HX-.3,0,0),V(HX+.3,0,0),.26,steel,L);
for(const s of [1,-1]){const e=V(HX*s,r0.y,r0.z);rod(V(HX*s,0,0),e,.24,steel,L);add(new THREE.SphereGeometry(.24,20,14),steel,e.clone(),L);rod(e,V((GX-.75)*s,e.y,e.z),.12,chrome,L);rod(V((GX+.62)*s,e.y,e.z),V((GX-.72)*s,e.y,e.z),.18,dark,L);add(new THREE.CylinderGeometry(.5,.5,.5,32),dark,V((HX-.4)*s,0,0),L).rotation.z=Math.PI/2}
const cw=add(new THREE.CylinderGeometry(.75,.75,.3,40),dark,null,L);cw.rotation.z=Math.PI/2;pulley(V(0,14.9,ZT));add(box(.4,.9,.5),steel,V(0,14.5,ZT));rod(V(0,PY+.74,PZ),V(0,15.3,ZT-.1),.05,dark);
const ANG=44;
start({primary:'front_delts',secondary:[],first:'lift',cam:[31,9,-12],cam2:[-32,8,-11],setup:{cam:[31,9,-12]},fault:{red:['lower_back'],cam:[34,6,-10]},follow:0,rects:[[0,ZT,5.3,1.2],[0,-1.2,3.8,.8],[0,ZT/2-.6,.9,12],[2.7,PZ,.7,3.2],[-2.7,PZ,.7,3.2]],update(r,M){const x=M.bad,j=1-M.set;
 r*=1-.3*x;const G=r0.clone().applyQuaternion(rot(V(1,0,0),ANG*r)).add(V(0,PY,PZ));L.rotation.x=ANG*D*r;
 pose({pelvis:V(0,5.25,-.25*j-.1*x),pitch:3-9*j+9*x,spine:8*j-42*x,neck:-3+8*x,clav:{e:lerp(1,17,r),p:lerp(0,4,r)},arm:(S,s)=>VA.grab({G:V(GX*s,G.y,G.z),k:V(-s,0,0),pole:V(s*1,lerp(-1,-.45,r),lerp(.05,.3,r))},s,j,V(2.7,6.6,1.5),V(.8,0,-.3)),leg:(H,s)=>({A:V(1.75*s,.71,2.5),pole:V(.15*s,1,.9)})});tw.set(r)}});
