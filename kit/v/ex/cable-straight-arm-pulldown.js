import {start,pose,V,D,lerp,tower,pulley,link,box,add,rod,steel,chrome,dark,vinyl,pullbar} from './_b_pull.js';
const ZT=9.6,TOP=20,PZ=8.2,PY=19,tw=tower({z:ZT,h:TOP,travel:6.2});pulley(V(0,PY,PZ));add(box(.7,.6,2.2),steel,V(0,TOP,ZT-1.1));for(const s of [1,-1])add(box(.12,1.1,.5),steel,V(.25*s,PY+.35,PZ));add(box(4.4,.5,2.6),steel,V(0,.26,ZT-.6));
const bar=pullbar({half:3.2,bend:.5,drop:.12}),c=link(.06,dark);
start({primary:'back',secondary:[],cam:[-28,8,-21],cam2:[33,7,-10],setup:{cam:[-33,6,-6]},fault:{red:['elbows','triceps']},rects:[[0,ZT-.5,5.3,2.8]],update(r,m){const b=m.bad,q=1-m.set;
 const a=lerp(36,-84,r)*D;let G;
 pose({pelvis:V(0,8.42+.1*q,-.7+.6*q),pitch:lerp(20,14,r)-15*q,neck:-6+4*q,head:-4,clav:{e:lerp(9,-4,r),p:lerp(5,-4,r)},
  arm:(S,s)=>{const R=Math.sqrt(5.78**2-.1);G=V(2.1*s,S.y+R*Math.sin(a),S.z+R*Math.cos(a));if(G.z<1.05)G.z=1.05;if(b)G.lerp(V(1.9*s,S.y-3.0,S.z+3.3),b);return {G,k:V(-s,0,0),pole:V(.9*s,-.5*Math.cos(a),-.7+.3*Math.sin(a))}},
  leg:(H,s)=>({A:V(1.3*s,.71,0),pole:V(.12*s,0,1)})});
 bar.position.set(0,G.y,G.z);const e=V(0,G.y,G.z),P=V(0,PY-.1,PZ-.42),d=P.clone().sub(e).normalize();bar.quaternion.setFromUnitVectors(V(0,1,0),d);c.set(e.addScaledVector(d,.7),P);tw.set(r)}});
