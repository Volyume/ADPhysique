import {start,pose,V,lerp,rot,tower,pulley,link,box,add,rod,steel,chrome,dark,THREE,scene} from './_h_pull.js';
const ZT=11.4,PY=17.3,PZ=10.2,GX=2.75,tw=tower({z:ZT,h:19.4,travel:4.4});pulley(V(0,PY,PZ));add(box(1.2,1.3,.5),steel,V(0,PY,ZT-.65));for(const s of [1,-1])add(box(.12,.8,1.2),steel,V(.28*s,PY,PZ+.3));add(box(4.4,.5,3.0),steel,V(0,.26,ZT-.6));
const bar=new THREE.Group();scene.add(bar);rod(V(-3.7,0,0),V(3.7,0,0),.15,chrome,bar);for(const s of [1,-1]){rod(V(1.95*s,0,0),V(3.6*s,0,0),.18,dark,bar);rod(V(1.5*s,0,0),V(0,0,1.1),.09,chrome,bar)}
const c=link(.06,dark),P=V(0,PY,PZ-.35);
start({primary:'back',secondary:['biceps'],cam:[-25,11,-25],cam2:[26,8,-24],setup:{cam:[-33,6,-8]},fault:{red:['traps']},rects:[[0,ZT-.6,5.3,3]],update(r,m){const b=m.bad,q=1-m.set;
 const G=V(0,lerp(15.1,13.0,r)+1.2*b-1.7*q,lerp(5.75,1.5,r)-1.9*q+.5*b);
 pose({pelvis:V(0,8.45-.05*q,.5*q),pitch:lerp(-3,-7,r)+5*q,neck:3,clav:{e:lerp(2,-3,r)+27*b,p:lerp(9,-12,r)*(1-.6*b)},
  arm:(S,s)=>({G:V(GX*s,G.y,G.z),k:V(-s,0,0),pole:V(s,lerp(-.8,-.42,r),lerp(-.1,-.6,r))}),
  leg:(H,s)=>({A:V(1.4*s,.71,s>0?1.2:-1.0),pole:V(.12*s,0,1)})});
 bar.position.copy(G);bar.lookAt(P);bar.updateMatrixWorld();c.set(V(0,0,1.1).applyMatrix4(bar.matrixWorld),P);tw.set(r)}});
