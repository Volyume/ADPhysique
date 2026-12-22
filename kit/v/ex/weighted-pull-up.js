import {rush,start,pullstation,pullup,V,link,add,steel,dark,plate,chrome,THREE,scene,B,bi,rot,lerp,ss,box} from './_h_pull.js';
const rects=pullstation(),belt=new THREE.Group();scene.add(belt);
const t=add(new THREE.LatheGeometry([[.92,.36],[.97,.38],[1.0,.33],[1.045,-.33],[1.02,-.38],[.95,-.36],[.92,.36]].map(p=>new THREE.Vector2(...p)),72),dark,null,belt);t.scale.set(1.8,1,1.52);
const ch=[link(.07,chrome),link(.07,chrome),link(.08,chrome)],pl=new THREE.Group();scene.add(pl);
for(const [R,w,m] of [[1.45,.36,plate],[1.25,.42,dark],[.45,.46,plate],[.2,.5,chrome]]){const o=add(new THREE.CylinderGeometry(R,R,w,56),m,null,pl);o.rotation.x=Math.PI/2}
start({primary:'back',secondary:['biceps'],cam:[-19,3,-32],cam2:[31,4,-12],setup:{cam:[-34,2,8]},fault:{red:['shoulders','elbows'],phase:rush},rects,update(r,m){const b=m.bad,q=1-m.set;const P=pullup(r,{gx:3.05,m,fault:'rush'});
 const H=P.H,qt=rot(V(1,0,0),P.pt);belt.position.copy(V(0,1.05,-.05).applyQuaternion(qt).add(H));belt.quaternion.copy(qt);belt.updateMatrixWorld();
 const M=V(0,H.y-3.0+.05*b,H.z+1.35+.6*b),c=V(0,H.y-5.6+.15*b,H.z+1.35+1.2*b);ch[0].set(V(1.0,-.1,1.33).applyMatrix4(belt.matrixWorld),M);ch[1].set(V(-1.0,-.1,1.33).applyMatrix4(belt.matrixWorld),M);ch[2].set(M,c);pl.position.copy(c)}});
