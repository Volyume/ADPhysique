import {start,pose,V,lerp,reach,lap,link,add,rod,chrome,dark,tube,THREE,scene,station,pdLeg} from './_wA.js';
// V-shaped bar: two grips that open outwards towards the lifter, palms facing each other
const st=station(19.4),c=link(.06,dark),h=new THREE.Group();scene.add(h);const GX=.95,U=s=>V(.34*s,0,-1).normalize();
for(const s of [1,-1]){const g=V(GX*s,0,0),a=g.clone().addScaledVector(U(s),.85),b=g.clone().addScaledVector(U(s),-.85);rod(a,b,.17,dark,h);tube([a,V(.95*s,.75,-.35),V(0,1.6,0)],.1,chrome,h);tube([b,V(.6*s,.75,.35),V(0,1.6,0)],.1,chrome,h)}add(new THREE.SphereGeometry(.18,16,12),chrome,V(0,1.62,0),h);
start({primary:'back',secondary:['biceps'],cam:[-26,8,-25],cam2:[-34,6,12],setup:{cam:[-34,6,12]},fault:{red:['lower_back','hips'],cam:[-33,7,-10]},rects:st.rects,update(r,m){const b=m.bad,q=1-m.set;
 const G=V(0,lerp(17.0,10.6,r)-.7*b,lerp(1.15,1.55,r)-1.7*b);
 pose({pelvis:V(0,5.6,0),pitch:lerp(-3,-11,r)-29*b+4*q,neck:lerp(-6,2,r)+10*b,head:lerp(-10,0,r),clav:{e:lerp(17,-3,r)-15*Math.min(1,q*1.6),p:lerp(2,-6,r)},
  arm:(S,s)=>reach({G:V(GX*s,G.y,G.z),k:U(s),pole:V(.6*s,-.8,lerp(.8,-.4,r))},q,{...lap(s,5.6,1.15),via:V(4.0*s,12.3,3.4)}),leg:pdLeg});
 h.position.copy(G);c.set(V(0,G.y+1.7,G.z),st.eye);st.tw.set(r)}});
