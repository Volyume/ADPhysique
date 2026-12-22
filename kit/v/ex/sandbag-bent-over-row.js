import {hinge,start,pose,V,D,lerp,hold0,trunk,front,stand,out,add,rod,tube,dark,THREE,scene} from './_wA.js';
const cloth=new THREE.MeshStandardMaterial({color:'#575349',roughness:.96}),bag=new THREE.Group();scene.add(bag);
{const P=[[.0,-2.55],[.45,-2.52],[.85,-2.32],[1.12,-1.9],[1.22,-1.1],[1.2,0],[1.22,1.1],[1.12,1.9],[.85,2.32],[.45,2.52],[0,2.55]].map(p=>new THREE.Vector2(...p)),c=new THREE.SplineCurve(P).getPoints(60).map(p=>new THREE.Vector2(Math.max(0,p.x),p.y)),o=add(new THREE.LatheGeometry(c,64),cloth,null,bag);o.rotation.z=Math.PI/2;o.scale.set(.86,1,1);
 for(const x of [-1.25,0,1.25]){const t=add(new THREE.TorusGeometry(1.215,.05,8,72),dark,V(x,0,0),bag);t.rotation.y=Math.PI/2;t.scale.set(1,.87,1)}
 for(const s of [1,-1]){tube([V(2.2*s,.1,-.75),V(2.95*s,.25,-.62),V(2.95*s,.25,.62),V(2.2*s,.1,.75)],.1,dark,bag);rod(V(2.95*s,.25,-.6),V(2.95*s,.25,.6),.16,dark,bag)}}
start({primary:'back',secondary:['biceps','forearms'],cam:[27,13,-22],cam2:[-29,7,-18],setup:{cam:[33,8,-8]},fault:{red:['lower_back','upper_back'],cam:[34,6,-3],phase:hold0},update(r,m){const b=m.bad,q=1-m.set;
 const {H,p}=hinge(38,10,61,0,q),T=H.clone().addScaledVector(trunk(p),2.35).addScaledVector(front(p),2.15);let G;
 pose({pelvis:H,pitch:p-14*b,spine:50*b,neck:-10*(1-q)+4*b,head:-8*(1-q),clav:{e:lerp(0,-2,r),p:lerp(6,-13,r)+8*b},
  arm:(S,s)=>{G=V(0,S.y-5.75+.1*q,S.z+.15+1.75*q+.4*b).lerp(T,r);G.z+=.3*4*r*(1-r);return {G:V(2.95*s,G.y,G.z),k:V(0,0,1),pole:V(.45*s,lerp(.1,.6,r),-1)}},leg:stand(1.45)});
 bag.position.set(0,G.y-.25,G.z)}});
