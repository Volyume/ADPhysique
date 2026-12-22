import {start,V,lerp,out,link,box,add,rod,steel,chrome,dark,tower,THREE} from '../kit.js';
import {pose,dir,fk,preacher,preLeg} from './_e_arms.js';
// selectorised arm curl machine: sloping pad, two lever arms on one shaft at the elbow line, separate handles, stack at the side
const A=62,pel=V(0,5.35,0),pb=preacher({w:5.2}),X=3.35,EZ=3.5,tw=tower({x:-7.0,z:EZ,h:13,travel:3.6}),L=[1,-1].map(()=>link(.24,steel)),st=[1,-1].map(()=>link(.14,chrome)),gr=[1,-1].map(()=>link(.2,dark)),kn=[1,-1].map(()=>add(new THREE.SphereGeometry(.26,20,16),steel)),pv=[1,-1].map(s=>{const o=add(new THREE.CylinderGeometry(.55,.55,.5,40),dark);o.rotation.z=Math.PI/2;return o}),posts=[1,-1].map(()=>link(.3,steel)),ax=link(.2,chrome),cam=add(new THREE.CylinderGeometry(1.0,1.0,.3,48),dark),cb=link(.06,dark);cam.rotation.z=Math.PI/2;
for(const s of [1,-1])add(box(.7,.45,3.4),steel,V(3.8*s,.25,4.1));add(box(8.3,.45,.7),steel,V(0,.25,5.5));add(box(.7,.45,1.4),steel,V(0,.26,5.0));add(box(3.6,.45,.8),steel,V(-5.4,.25,EZ));
add(box(2.7,3.6,.6,.24),vin(),V(0,6.5,-1.33)).rotation.x=-.08;add(box(.6,3.6,.5),steel,V(0,5.1,-1.8));add(box(.6,.5,1.7),steel,V(0,3.72,-1.2));
function vin(){return new THREE.MeshPhysicalMaterial({specularIntensity:.35,color:'#423f3a',roughness:.95,metalness:0,envMapIntensity:.7})}
start({primary:'biceps',secondary:[],cam:[19,12,25],rects:[...pb.rects,[0,5.5,8.3,.7],[3.8,4.1,.7,3.4],[-3.8,4.1,.7,3.4],...tw.rects],update(r){
 pose({pelvis:pel,pitch:6,neck:4,head:4,clav:{e:2,p:14},leg:preLeg,arm:(S,s)=>fk(S,s,{u:dir(s,A,0),fa:dir(s,A+lerp(12,118,r),0),gx:2.15})});
 pb.fit(out.L);const E=out.L.E,G=out.L.G.clone().add(out.R.G).multiplyScalar(.5),at=(x,p)=>V(x,p.y,p.z);
 [1,-1].forEach((s,i)=>{L[i].set(at(s*X,E),at(s*X,G));kn[i].position.copy(at(s*X,G));pv[i].position.set(s*X,E.y,E.z);posts[i].set(V(s*(X+.45),.3,E.z),V(s*(X+.45),E.y+.3,E.z));gr[i].set(at(s*1.42,G),at(s*2.85,G));st[i].set(at(s*2.8,G),at(s*X,G))});
 ax.set(at(-X,E),at(-4.75,E));cam.position.set(-4.75,E.y,E.z);cb.set(V(-4.75,.5,E.z-1.0),V(-4.75,E.y,E.z-1.0));tw.set(r)}});
