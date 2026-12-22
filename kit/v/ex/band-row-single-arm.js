import {start,pose,V,D,lerp,rot,link,dark,steel,chrome,box,add,out,dhandle,THREE} from './_b_pull.js';
const BM=new THREE.MeshStandardMaterial({color:'#6b675f',roughness:.85});
const X=1.9,Z=11,Y=12.6;add(box(.75,17,.75),steel,V(X,8.7,Z));add(box(5,.5,.9),steel,V(X,.26,Z));add(box(.8,.5,4.4),steel,V(X,.26,Z));add(box(.95,.6,.95),dark,V(X,Y,Z));const ring=add(new THREE.TorusGeometry(.26,.07,12,32),chrome,V(X,Y,Z-.68));ring.rotation.y=Math.PI/2;
const h=dhandle(),bnd=link(.13,BM),P=V(X,Y,Z-.85);
start({primary:'back',secondary:['biceps'],cam:[21,10,-27],cam2:[33,6,7],setup:{cam:[33,6,-6]},fault:{red:['lower_back','shoulders']},rects:[[X,Z,5,.9],[X,Z,.8,4.4]],update(r,m){const b=m.bad,q=1-m.set;
 pose({pelvis:V(.1,8.2,-.1+.5*q),yaw:28+10*b,twist:44*b,pitch:3+4*q,neck:0,head:0,clav:{L:{e:lerp(1,-3,r),p:lerp(9,-13,r)},R:{e:-2,p:0}},
  arm:(S,s)=>s>0?{G:V(lerp(2.0,2.65,r),lerp(12.6,11.1,r)-1.6*q,lerp(S.z+5.65,.35,r)-2.2*q-1.6*b),k:V(0,1,lerp(0,.12,r)),pole:V(lerp(.35,.3,r),-1,lerp(-.4,-1,r))}
   :{G:S.clone().add(V(-.75,-5.8,.75)),k:V(.35,0,1),pole:V(-.4,0,-1),curl:.5},
  leg:(H,s)=>s>0?{A:V(1.75,.71,-1.9),pole:V(.55,0,1),foot:rot(V(0,1,0),38)}:{A:V(-1.35,.71,1.75),pole:V(.12,0,1),foot:rot(V(0,1,0),8)}});
 const o=out.L;bnd.set(h.put(o.G,o.k,P.clone().sub(o.G)),P)}});
