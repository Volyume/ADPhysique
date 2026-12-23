import {start,V,lerp,out,link,box,add,rod,steel,chrome,dark,plate,THREE,scene,pose,dir,fk,preacher,PRE,preLeg,vOff,topHalf} from './_wM.js';
import {plates} from './_wF.js';
// preacher machine with a lever each side level with the elbows and a plate on each lever
const pb=preacher({w:5.2}),XA=3.35,EZ=3.3,L=[1,-1].map(()=>link(.24,steel)),bar=link(.15,chrome),gr=[1,-1].map(()=>link(.19,dark)),posts=[1,-1].map(()=>link(.3,steel)),pv=[1,-1].map(()=>{const o=add(new THREE.CylinderGeometry(.5,.5,.8,40),dark);o.rotation.z=Math.PI/2;return o});
const pl=[1,-1].map(s=>{const g=new THREE.Group();scene.add(g);plates(g,.28,0,0,s,[[1.3,.4]]);return g});
for(const s of [1,-1])add(box(.7,.45,4.6),steel,V(4.0*s,.25,4.1));add(box(8.7,.45,.7),steel,V(0,.25,5.9));add(box(.7,.45,1.8),steel,V(0,.26,5.0));
start({cam:[19,14,23],cam2:[-17,17,25],setup:{cam:[19,14,23]},fault:{red:['elbows'],cam:[11,15,29],phase:topHalf},rects:[...pb.rects,[0,5.9,8.7,.7],[4,4.1,.7,4.6],[-4,4.1,.7,4.6]],update(r,m){const q=1-m.set,
 go=q=>pose({pelvis:PRE.pel,pitch:PRE.pitch,neck:4,head:4,clav:PRE.clav,...vOff(q),leg:preLeg,arm:(S,s)=>fk(S,s,{u:dir(s,PRE.A+30*q,0),fa:dir(s,PRE.A+lerp(8,121,r)+42*q,0),gx:2.1,curl:1-.8*Math.min(1,3*q)})});
 go(0);pb.fit(out.L);const E=out.L.E,G=out.L.G.clone().add(out.R.G).multiplyScalar(.5),at=(x,p)=>V(x,p.y,p.z);if(q)go(q);
 [1,-1].forEach((s,i)=>{L[i].set(at(s*XA,E),at(s*XA,G));pv[i].position.set(s*(XA+.15),E.y,E.z);posts[i].set(V(s*4.0,.3,E.z),V(s*4.0,E.y+.3,E.z));gr[i].set(at(s*1.45,G),at(s*2.75,G));pl[i].position.copy(at(s*XA,E.clone().lerp(G,.72)));});
 bar.set(at(-XA-.1,G),at(XA+.1,G))}});
