import {hinge,start,pose,V,D,lerp,early,trunk,front,stand,add,rod,disc,steel,chrome,dark,plate,THREE,scene} from './_wG.js';
// Swiss bar: two rails joined by upright handles, sleeves at the ends
function swissbar(R=1.75){const g=new THREE.Group();scene.add(g);for(const z of [.95,-.95])rod(V(-4.6,0,z),V(4.6,0,z),.15,steel,g);for(const s of [1,-1]){rod(V(4.6*s,0,-1.05),V(4.6*s,0,1.05),.19,steel,g);for(const x of [2.2,1.0,3.3])rod(V(x*s,0,-.95),V(x*s,0,.95),x===2.2?.17:.13,x===2.2?dark:chrome,g);
  rod(V(4.6*s,0,0),V(8.6*s,0,0),.25,chrome,g);disc(.4,.18,steel,V(4.95*s,0,0),g);for(const [r,w,x,m] of [[R,.42,5.3,plate],[R*.86,.47,5.3,dark],[R*.34,.52,5.3,plate]])disc(r,w,m,V(x*s,0,0),g);disc(.34,.3,steel,V(5.7*s,0,0),g)}return g}
const bar=swissbar(2.0);
start({primary:'back',secondary:['biceps','rear_delts'],cam:[27,14,-22],cam2:[-28,8,-20],setup:{cam:[33,8,-10]},follow:0,fault:{red:['hips','lower_back'],cam:[33,8,-9],phase:early},update(r,m){const b=m.bad,q=1-m.set;
 const {H,p}=hinge(37,9,62,b,q,{f:[17,5,34]}),T=H.clone().addScaledVector(trunk(p),2.75).addScaledVector(front(p),1.85);let G;
 pose({pelvis:H,pitch:p,neck:-10*(1-q),head:-8*(1-q),clav:{e:lerp(0,-2,r),p:lerp(6,-13,r)},
  arm:(S,s)=>{G=V(0,S.y-5.85+.1*q,S.z+.1+1.35*q).lerp(T,r);G.z+=.14*4*r*(1-r);return {G:V(2.2*s,G.y,G.z),k:V(0,0,1),pole:V(.3*s,lerp(.1,.7,r),-1)}},leg:stand(1.4)});
 bar.position.set(0,G.y,G.z)}});
