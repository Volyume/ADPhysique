import {reach,lap,hold0,start,pose,V,lerp,rot,tower,pulley,link,box,add,rod,steel,chrome,dark,vinyl,tube,THREE,scene,out} from './_b_pull.js';
const ZT=11.6,tw=tower({z:ZT,h:14.5,travel:4.2}),PY=5.5,PZ=10.2;
add(box(2.9,.6,6.2,.26),vinyl(),V(0,3.1,-.1));add(box(.8,.5,11.6),steel,V(0,2.45,4.6));add(box(.7,2.3,.7),steel,V(0,1.3,-1.6));add(box(3.6,.45,.8),steel,V(0,.25,-1.6));add(box(.7,.45,ZT+1),steel,V(0,.25,4.9));add(box(.7,2.3,.7),steel,V(0,1.3,6.6));
const pu=pulley(V(0,PY,PZ));for(const s of [1,-1])add(box(.12,1.1,1.5),steel,V(.3*s,PY,PZ+.5));add(box(.5,PY-2,.5),steel,V(0,PY/2+1,PZ+.75));
const FD=-62,foot=rot(V(1,0,0),FD),fn=V(0,-1,0).applyQuaternion(foot),A0=s=>V(1.55*s,3.75,7.1);
for(const s of [1,-1]){const o=add(box(1.9,3.6,.25,.08),steel,A0(s).add(V(0,.75,.4)).addScaledVector(fn,.5));o.quaternion.copy(rot(V(1,0,0),FD+90));rod(V(1.55*s,3.4,7.9),V(.2*s,2.5,8.3),.2,steel)}
// close neutral V handle
const h=new THREE.Group();scene.add(h);for(const s of [1,-1]){rod(V(.62*s,-.7,0),V(.62*s,.7,0),.16,dark,h);tube([V(.62*s,-.7,0),V(.5*s,-.75,.5),V(0,0,1.5)],.09,chrome,h);tube([V(.62*s,.7,0),V(.5*s,.75,.5),V(0,0,1.5)],.09,chrome,h)}
const c=link(.06,dark);
start({primary:'back',secondary:['biceps'],cam:[-31,10,-17],cam2:[32,9,-14],setup:{cam:[-31,10,-17]},fault:{red:['lower_back','upper_back'],phase:hold0},rects:[[0,ZT,5.3,1.2],[0,-1.6,3.6,.8],[0,4.9,.7,12]],update(r,m){const b=m.bad,q=1-m.set;
 const G=V(0,lerp(7.6,7.0,r)-.35*b,lerp(5.65,1.95,r)+2.4*b);
 pose({pelvis:V(0,4.25,0),pitch:lerp(5,-4,r)+5*b,spine:36*b,neck:lerp(-3,2,r)+8*b,clav:{e:lerp(1,-3,r),p:lerp(11,-9,r)},
  arm:(S,s)=>reach({G:V(.62*s,G.y,G.z),k:V(0,1,lerp(-.1,.25,r)),pole:V(s*.35,-1,lerp(-.3,-.9,r))},q,{...lap(s,4.45,2.2),via:V(1.9*s,8.2,4.6)}),leg:(H,s)=>({A:A0(s),pole:V(.1*s,1,.2),foot})});
 h.position.copy(G);const e=V(0,G.y,G.z+1.5),P=V(0,PY+.4,PZ);h.lookAt(P);h.updateMatrixWorld();c.set(V(0,0,1.45).applyMatrix4(h.matrixWorld),P);tw.set(r)}});
