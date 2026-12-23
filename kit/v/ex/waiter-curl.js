import {start,V,D,lerp,ss,out,THREE,scene,add,chrome,dark,plate,rot,Z,pose,dir,fk,stand,vHinge} from './_wM.js';
// dumbbell upright, both palms flat under the top head
const g=new THREE.Group();scene.add(g);const cy=(r,h,m,y,n=48)=>add(new THREE.CylinderGeometry(r,r,h,n),m,V(0,y,0),g);cy(.17,1.9,chrome,-.95,24);for(const y of [.42,-2.3]){cy(1.28,.84,dark,y,6);cy(1.05,.88,plate,y)}
start({cam:[19,7,29],cam2:[-29,7,16],setup:{cam:[19,7,29]},fault:{red:['wrists'],cam:[5,7,34]},update(r,m){const b=m.bad,q=1-m.set,P=vHinge({pelvis:V(0,8.55,0),clav:{e:-1}},q,26),t=22*b;
 pose({...P,thumb:{L:0,R:0},leg:stand(1.35),arm:(S,s)=>{const a=lerp(34,121,r),o=fk(S,s,{u:dir(s,6+4*q,.02),fa:dir(s,a,-.44),w:lerp(50,-34,r),curl:-.08,gx:.72,gp:.12,gr:.95});o.G.y+=-s*.42*b;return o}});
 const G=out.L.G.clone().add(out.R.G).multiplyScalar(.5);g.position.copy(G).add(V(0,.16,0));g.quaternion.copy(rot(Z,-t))}});
