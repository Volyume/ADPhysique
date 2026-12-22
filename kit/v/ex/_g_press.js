// shared helpers of the g_press group
import {V,D,lerp,rot,ss,box,add,rod,steel,chrome,dark,plate,vinyl,out,DIM,THREE,scene,link,tower,pulley,dumbbell,along,start} from '../kit.js';
import {bd,flyArm,reachY,onBench,legsBench,pairDB} from './_a_press.js';
import {pose,dir,fk,stand,hang,holdBar,cbar} from './_e_arms.js';
export {pose,dir,fk,stand,hang,holdBar,cbar,bd,flyArm,reachY,onBench,legsBench,pairDB};
export * from '../kit.js';
export {pose as P1} from './_e_arms.js';
export const X1=V(1,0,0);
// decline bench with leg rollers, head low. pt = trunk pitch, P = hip, leg(H,s)
export function decline(dec=16){const O=V(0,3.1,0),q=rot(X1,-dec),w=(y,z)=>V(0,y,z).applyQuaternion(q).add(O);
 const pad=add(box(2.7,.55,10.6,.24),vinyl(),w(-.275,-3.7));pad.quaternion.copy(q);const bm=add(box(.7,.5,10.6),steel,w(-.8,-2.9));bm.quaternion.copy(q);
 const K=w(1.95,3.38),A=K.clone().add(V(0,-4.3,.75)),r1=K.clone().add(V(0,-1.0,-.28)),r2=A.clone().add(V(0,.6,.85));
 const roll=(c,l)=>{const a=add(new THREE.CylinderGeometry(.42,.42,l,40),vinyl(),c.clone()),b=add(new THREE.CylinderGeometry(.13,.13,l+.5,24),steel,c.clone());a.rotation.z=b.rotation.z=Math.PI/2};roll(r1,4.6);roll(r2,4.6);
 rod(w(-.8,2.2),V(0,r1.y-.05,r1.z),.24,steel);rod(V(0,.3,r2.z+.5),V(0,r1.y,r1.z),.28,steel);rod(V(0,r2.y,r2.z),V(0,r2.y,r2.z+.1),.2,steel);
 const fz=r2.z+.45,b=w(-.9,-6.2);add(box(4.4,.45,.8),steel,V(0,.24,fz));add(box(4.0,.45,.8),steel,V(0,.24,b.z));add(box(.6,b.y,.6),steel,V(0,b.y/2+.1,b.z));add(box(.6,.4,fz-b.z),steel,V(0,.22,(fz+b.z)/2));
 return {P:w(1.2,0),pt:-90-dec,w,leg:(H,s)=>({A:V(1.2*s,A.y,A.z),pole:V(.05*s,1,.5)}),rects:[[0,fz,4.4,.8],[0,b.z,4,.8],[0,-1,.8,9]]}}
// two cable columns facing each other, pulleys at height py. P(s) = where the cable leaves the pulley
export function columns({X=8.5,Z=-1.2,H=19,py=1.5,travel=4.2,beam=true}={}){const tw=[1,-1].map(s=>{const t=tower({x:X*s,z:Z,h:H,w:3.4,travel});t.rotation.y=Math.PI/2;pulley(V(s*(X-1.15),py,Z),V(0,0,1),.45);
   add(box(.7,.9,2.5),steel,V(s*(X-.55),py,Z));add(box(.55,.3,.16),steel,V(s*(X-.95),py,Z+.22));add(box(.55,.3,.16),steel,V(s*(X-.95),py,Z-.22));return t});
 if(beam)add(box(2*X,.5,.6),steel,V(0,H+.1,Z));return {P:s=>V(s*(X-1.45),py+.3,Z),set:r=>tw.forEach(t=>t.set(r)),rects:[[X,Z,1.2,4.8],[-X,Z,1.2,4.8]]}}
// D handle in each hand with a cable to T(s). call after pose()
export function handles(T,keys=['L','R']){const h=keys.map(()=>({g:link(.17,dark),a:link(.06,steel),b:link(.06,steel),c:link(.075,steel)}));
 return ()=>keys.forEach((n,i)=>{const s=n==='L'?1:-1,o=out[n],q=h[i],a=o.G.clone().addScaledVector(o.k,.64),b=o.G.clone().addScaledVector(o.k,-.64),pm=o.f.clone().cross(o.k).multiplyScalar(s),P=T(s),t=P.clone().sub(o.G).normalize(),R=o.G.clone().addScaledVector(t,1.3).addScaledVector(pm,-.3);
  q.g.set(a,b);q.a.set(a,R);q.b.set(b,R);q.c.set(R,P)})}
// wrist cuffs with a cable to T(s)
export function wristCuffs(T){const h=['L','R'].map(()=>{const g=new THREE.Group();scene.add(g);add(new THREE.CylinderGeometry(.40,.43,.62,40),vinyl(),null,g);const r=add(new THREE.TorusGeometry(.15,.04,12,28),chrome);return {g,r,c:link(.075,steel)}});
 return ()=>['L','R'].forEach((n,i)=>{const s=i?-1:1,o=out[n],q=h[i],u=o.W.clone().sub(o.E).normalize(),c=o.W.clone().addScaledVector(u,-.32);q.g.position.copy(c);q.g.quaternion.setFromUnitVectors(V(0,1,0),u);
  const P=T(s),d=P.clone().sub(c);d.addScaledVector(u,-d.dot(u)).normalize();const e=c.clone().addScaledVector(d,.55);q.r.position.copy(e);q.r.quaternion.setFromUnitVectors(X1,d);q.c.set(e.addScaledVector(d,.13),P)})}
// arm swept on the arc A -> B (directions for the left arm from the shoulder), palm facing the way it moves
export function sweep(A,B,L){A=A.clone().normalize();B=B.clone().normalize();const w=A.angleTo(B),dr=t=>A.clone().multiplyScalar(Math.sin((1-t)*w)/Math.sin(w)).addScaledVector(B,Math.sin(t*w)/Math.sin(w));
 return (S,s,r,drop=-.25,kL=1)=>{const d=dr(r),m=dr(r+.01).sub(dr(r-.01)).normalize();d.x*=s;m.x*=s;return {G:S.clone().addScaledVector(d,L*kL),k:m.clone().cross(d).multiplyScalar(s),pole:m.clone().negate().add(V(0,drop,0))}}}
// upright bench (nearly vertical back) for seated presses
export function uprightBench(Y=4.5,rec=6){add(box(2.8,.55,3.3,.24),vinyl(),V(0,Y-.275,.35));const a=-rec*D,u=V(0,Math.cos(a),Math.sin(a)),n=V(0,-Math.sin(a),Math.cos(a)),B0=V(0,Y+.15,-.9).addScaledVector(n,-.28),bk=add(box(2.6,6.7,.55,.24),vinyl(),B0.clone().addScaledVector(u,3.35));bk.rotation.x=a;
 add(box(.6,Y-.9,.6),steel,V(0,(Y-.9)/2+.3,1.2));add(box(.7,.5,4.6),steel,V(0,Y-.8,-.8));add(box(.6,Y-.9,.6),steel,V(0,(Y-.9)/2+.3,-2.7));rod(V(0,Y-.8,-2.8),B0.clone().addScaledVector(u,4.2).addScaledVector(n,-.35),.22,steel);
 for(const z of [1.2,-2.7])add(box(3.4,.42,.7),steel,V(0,.24,z));add(box(.5,.35,4),steel,V(0,.22,-.75));return {rects:[[0,1.2,3.4,.7],[0,-2.7,3.4,.7]]}}
export const seatLegs=(z=3.4,x=2.2)=>(H,s)=>({A:V(x*s,.71,z),pole:V(.35*s,1,.8)});
