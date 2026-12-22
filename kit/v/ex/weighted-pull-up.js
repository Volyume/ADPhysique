import {start,pullstation,pullup,V,link,add,steel,dark,plate,chrome,THREE,scene,B,bi,rot,lerp,ss,box} from './_h_pull.js';
const rects=pullstation(),belt=new THREE.Group();scene.add(belt);
const t=add(new THREE.LatheGeometry([[.92,.36],[.97,.38],[1.0,.33],[1.045,-.33],[1.02,-.38],[.95,-.36],[.92,.36]].map(p=>new THREE.Vector2(...p)),72),dark,null,belt);t.scale.set(1.8,1,1.52);
const ch=[link(.07,chrome),link(.07,chrome),link(.08,chrome)],pl=new THREE.Group();scene.add(pl);
for(const [R,w,m] of [[1.45,.36,plate],[1.25,.42,dark],[.45,.46,plate],[.2,.5,chrome]]){const o=add(new THREE.CylinderGeometry(R,R,w,56),m,null,pl);o.rotation.x=Math.PI/2}
start({primary:'back',secondary:['biceps'],cam:[-19,3,-32],rects,update(r){pullup(r,{gx:3.05});
 const H=V(0,lerp(21.6-11.75,21.6-6.15,r),lerp(.05,-.5,ss(0,.6,r))),q=rot(V(1,0,0),lerp(-2,-13,ss(0,.6,r)));belt.position.copy(V(0,1.05,-.05).applyQuaternion(q).add(H));belt.quaternion.copy(q);belt.updateMatrixWorld();
 const M=V(0,H.y-3.0,H.z+1.35),c=V(0,H.y-5.6,H.z+1.35);ch[0].set(V(1.0,-.1,1.33).applyMatrix4(belt.matrixWorld),M);ch[1].set(V(-1.0,-.1,1.33).applyMatrix4(belt.matrixWorld),M);ch[2].set(M,c);pl.position.copy(c)}});
