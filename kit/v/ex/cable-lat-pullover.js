import {start,pose,V,D,lerp,bench,tower,pulley,link,box,add,rod,steel,chrome,dark,pullbar} from './_b_pull.js';
const ZT=-14.6,PZ=-13.3,PY=13.6,bn=bench({y:4.4,z0:1.0,z1:-7.6,w:2.1}),tw=tower({z:ZT,h:16.5,travel:6});pulley(V(0,PY,PZ));add(box(1.2,1.2,.5),steel,V(0,PY,ZT+.65));for(const s of [1,-1])add(box(.12,.8,1.0),steel,V(.28*s,PY,PZ-.35));
const bar=pullbar({half:3.2,bend:.5,drop:.12}),c=link(.06,dark);
start({primary:'back',secondary:[],cam:[33,3,-5],cam2:[-31,9,8],setup:{cam:[33,6,6]},fault:{red:['elbows'],cam:[33,6,6]},rects:[...bn.rects,[0,ZT,5.3,1.2]],update(r,m){const b=m.bad,q=1-m.set;
 const a=(lerp(166,11,r)-62*q)*D;let G;
 pose({pelvis:V(0,5.6,0),pitch:-90,spine:16*q,neck:4+12*q,clav:{e:lerp(12,-3,r),p:lerp(0,3,r)},
  arm:(S,s)=>{const R=5.78;G=V(2.05*s,S.y+R*Math.sin(a),S.z+R*Math.cos(a));if(b)G.lerp(V(2.05*s,S.y+2.7,S.z+1.7),b);return {G,k:V(-s,0,0),pole:V(s,-.3,.25).addScaledVector(V(0,Math.cos(a),-Math.sin(a)),-.4).lerp(V(.8*s,-.5,.7),b)}},
  leg:(H,s)=>({A:V(2.2*s,.71,2.9),pole:V(.3*s,1,.7)})});
 const e=V(0,G.y,G.z),P=V(0,PY-.2,PZ+.4),d=P.clone().sub(e).normalize();bar.position.copy(e);bar.quaternion.setFromUnitVectors(V(0,1,0),d);c.set(e.clone().addScaledVector(d,.7),P);tw.set(r)}});
