import {start,V,lerp,out,link,box,add,rod,steel,chrome,dark,tower,THREE,scene} from '../kit.js';
import {pose,dir,fk,holdBar,preacher,PRE,preLeg} from './_e_arms.js';
import * as VA from './_va.js';
// arms on the sloped pad, lever pivots in line with the elbows, stack at the figure's right
const pb=preacher({w:5.2}),X=3.35,EZ=3.3,A=52,tw=tower({x:-7.0,z:EZ,h:13,travel:3.6}),L=[1,-1].map(()=>link(.24,steel)),bar=link(.15,chrome),gr=[1,-1].map(()=>link(.19,dark)),pv=[1,-1].map(s=>{const o=add(new THREE.CylinderGeometry(.55,.55,.5,40),dark);o.rotation.z=Math.PI/2;return o}),posts=[1,-1].map(()=>link(.3,steel)),ax=link(.2,chrome),cam=add(new THREE.CylinderGeometry(1.0,1.0,.3,48),dark),cb=link(.06,dark);cam.rotation.z=Math.PI/2;
for(const s of [1,-1])add(box(.7,.45,3.4),steel,V(3.8*s,.25,4.1));add(box(8.3,.45,.7),steel,V(0,.25,5.5));add(box(.7,.45,1.4),steel,V(0,.26,5.0));add(box(3.6,.45,.8),steel,V(-5.4,.25,EZ));
start({primary:'triceps',secondary:[],cam:[31,5,-13],cam2:[-31,7,-15],setup:{cam:[31,5,-13]},fault:{red:['elbows','shoulders'],cam:[34,8,6]},follow:0,rects:[...pb.rects,[0,5.5,8.3,.7],[3.8,4.1,.7,3.4],[-3.8,4.1,.7,3.4],...tw.rects],update(r,M){const x=M.bad,j=1-M.set;
 pose({pelvis:PRE.pel,pitch:PRE.pitch,neck:4,head:4,clav:PRE.clav,leg:preLeg,arm:(S,s)=>fk(S,s,{u:dir(s,A,0),fa:dir(s,A+lerp(112,11,r),0),g:180,gx:2.1})});
 pb.fit(out.L);const E=out.L.E,G=out.L.G.clone().add(out.R.G).multiplyScalar(.5),at=(x,p)=>V(x,p.y,p.z);
 [1,-1].forEach((s,i)=>{L[i].set(at(s*X,E),at(s*X,G));pv[i].position.set(s*X,E.y,E.z);posts[i].set(V(s*(X+.45),.3,E.z),V(s*(X+.45),E.y+.3,E.z));gr[i].set(at(s*1.45,G),at(s*2.75,G))});
 bar.set(at(-X-.1,G),at(X+.1,G));ax.set(at(-X,E),at(-4.75,E));cam.position.set(-4.75,E.y,E.z);cb.set(V(-4.75,.5,E.z+1.0),V(-4.75,E.y,E.z+1.0));tw.set(r);
 if(x>0||j>0){const o={L:{...out.L},R:{...out.R}};pose({pelvis:PRE.pel.clone().add(V(0,.15*x,-.1*j)),pitch:PRE.pitch+15*x-8*j,spine:6*j,neck:4,head:4,clav:{...PRE.clav,e:PRE.clav.e+8*x},leg:preLeg,arm:(S,s)=>{const q=o[s>0?'L':'R'],e=q.E.clone().sub(q.S.clone().lerp(q.W,.5)).normalize();return {G:q.G,k:q.k,f:q.f.clone().lerp(V(-.25*s,-.75,.35),.6*x).normalize(),pole:e.multiplyScalar(1-.8*x).add(V(s*(1.5*x+.35*j),1.0*x+.8*j,-.2*x))}}})}}});
