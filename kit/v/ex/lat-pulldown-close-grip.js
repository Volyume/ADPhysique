import {reach,lap,start,pose,V,lerp,link,add,rod,steel,chrome,dark,tube,THREE,scene,station,pdLeg} from './_h_pull.js';
const st=station(19.4),c=link(.06,dark),GX=.72,h=new THREE.Group();scene.add(h);
// close neutral V handle, eye on top
for(const s of [1,-1]){rod(V(GX*s,0,-.72),V(GX*s,0,.72),.165,dark,h);for(const z of [-.72,.72])tube([V(GX*s,0,z),V(GX*s*.95,.35,z*.95),V(0,1.55,0)],.09,chrome,h)}add(new THREE.SphereGeometry(.17,16,12),chrome,V(0,1.55,0),h);
start({primary:'back',secondary:['biceps'],cam:[-27,8,-24],cam2:[-34,6,12],setup:{cam:[-34,6,12]},fault:{red:['lower_back','hips']},rects:st.rects,update(r,m){const b=m.bad,q=1-m.set;
 const G=V(0,lerp(17.0,10.3,r)-1.0*b,lerp(1.15,1.35,r)-1.7*b);
 pose({pelvis:V(0,5.6,0),pitch:lerp(-3,-13,r)-27*b+4*q,neck:lerp(-6,2,r)+10*b,head:lerp(-10,0,r),clav:{e:lerp(17,-3,r)-15*Math.min(1,q*1.6),p:lerp(2,-5,r)},
  arm:(S,s)=>reach({G:V(GX*s,G.y,G.z),k:V(0,0,-1),pole:V(.55*s,-.8,lerp(.8,-.35,r))},q,{...lap(s,5.6,1.15),via:V(4.0*s,12.3,3.4)}),leg:pdLeg});
 h.position.copy(G);c.set(V(0,G.y+1.6,G.z),st.eye);st.tw.set(r)}});
