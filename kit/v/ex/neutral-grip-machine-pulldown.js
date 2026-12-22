import {start,pose,V,D,lerp,reach,lap,pdLeg,pdBase,box,add,rod,steel,dark,chrome,tower,early,THREE,scene,rot} from './_wA.js';
const PY=14.4,PZ=5.7,L=4.85,GX=2.35,HN=.95,X0=3.6,ZT=9.6,rects=pdBase(5.4,12.4,4),tw=tower({z:ZT,h:17,travel:4});
add(box(.9,PY+.4,.9),steel,V(0,PY/2+.2,PZ));rod(V(-4.0,PY,PZ),V(4.0,PY,PZ),.3,steel);add(box(.6,.5,ZT-PZ),steel,V(0,PY-.6,(ZT+PZ)/2));
// levers with parallel handles that swivel on a pin at the end
const lev=[1,-1].map(s=>{const g=new THREE.Group();g.position.set(0,PY,PZ);scene.add(g);rod(V((X0-.35)*s,0,0),V((X0+.35)*s,0,0),.5,dark,g);rod(V(X0*s,0,0),V(X0*s,0,-L),.21,steel,g);add(new THREE.SphereGeometry(.21,16,12),steel,V(X0*s,0,-L),g);rod(V(X0*s,0,-L),V((GX-.25)*s,0,-L),.15,chrome,g);
 const h=new THREE.Group();scene.add(h);rod(V(-.12,HN,0),V(.12,HN,0),.26,dark,h);for(const z of [-.78,.78])rod(V(0,0,z),V(0,HN,0),.1,chrome,h);rod(V(0,0,-.88),V(0,0,.88),.165,dark,h);return {g,h}});
start({primary:'back',secondary:['biceps'],cam:[-27,9,-23],cam2:[31,9,-18],setup:{cam:[-34,6,12]},fault:{red:['lower_back','hips'],phase:early},rects:[...rects,...tw.rects],update(r,m){const b=m.bad,q=1-m.set,a=lerp(34.5,-38,r)-12*b*(1-r)+6*b*r,e=(lerp(0,36,r)+lerp(18,22,r)*b)*D,n=V(0,Math.cos(e),Math.sin(e)),k=V(0,Math.sin(e),-Math.cos(e));tw.set(Math.max(0,(34.5-a)/72.5));
 const G=lev.map(({g,h},i)=>{const s=i?-1:1;g.quaternion.copy(rot(V(1,0,0),a));const p=V(GX*s,PY+L*Math.sin(a*D),PZ-L*Math.cos(a*D)).addScaledVector(n,-HN);h.position.copy(p);h.quaternion.copy(rot(V(1,0,0),e/D));return p});
 pose({pelvis:V(0,5.6,0),pitch:lerp(-3,-7,r)-31*b+4*q,neck:lerp(-6,0,r)+10*b,head:lerp(-10,0,r),clav:{e:lerp(17,-3,r)-15*Math.min(1,q*1.6),p:lerp(2,-5,r)},
  arm:(S,s)=>reach({G:G[s>0?0:1].clone(),k,pole:V(.4*s,-.85,lerp(.7,-.4,r))},q,{...lap(s,5.6,1.15),via:V(4.4*s,12.3,3.4)}),leg:pdLeg})}});
