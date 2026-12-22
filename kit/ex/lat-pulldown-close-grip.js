import {start,pose,V,lerp,link,add,rod,steel,chrome,dark,tube,THREE,scene,station,pdLeg} from './_h_pull.js';
const st=station(19.4),c=link(.06,dark),GX=.72,h=new THREE.Group();scene.add(h);
// close neutral V handle, eye on top
for(const s of [1,-1]){rod(V(GX*s,0,-.72),V(GX*s,0,.72),.165,dark,h);for(const z of [-.72,.72])tube([V(GX*s,0,z),V(GX*s*.95,.35,z*.95),V(0,1.55,0)],.09,chrome,h)}add(new THREE.SphereGeometry(.17,16,12),chrome,V(0,1.55,0),h);
start({primary:'back',secondary:['biceps'],cam:[-27,8,-24],rects:st.rects,update(r){
 const G=V(0,lerp(17.0,10.3,r),lerp(1.15,1.35,r));
 pose({pelvis:V(0,5.6,0),pitch:lerp(-3,-13,r),neck:lerp(-6,2,r),head:lerp(-10,0,r),clav:{e:lerp(17,-3,r),p:lerp(2,-5,r)},
  arm:(S,s)=>({G:V(GX*s,G.y,G.z),k:V(0,0,-1),pole:V(.55*s,-.8,lerp(.8,-.35,r))}),leg:pdLeg});
 h.position.copy(G);c.set(V(0,G.y+1.6,G.z),st.eye);st.tw.set(r)}});
