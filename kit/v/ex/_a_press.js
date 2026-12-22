import {start,pose,V,D,lerp,rot,barbell,dumbbell,along,bench,box,add,rod,steel,chrome,dark,vinyl,plate,out,DIM,THREE,scene,link,tower,pulley,ss} from '../kit.js';
export * from '../kit.js';
export const Xa=V(1,0,0);
// point / direction in the torso frame (x, up the spine, out of the chest)
export const bd=(pt,x,u,f)=>V(x,u,f).applyQuaternion(rot(Xa,pt));
export const bp=(P,pt,x,u,f)=>bd(pt,x,u,f).add(P);
// flat or inclined bench with the figure on it: {P,pt} pelvis and pitch
export function onBench(inc=0,y=4.4){
 if(!inc){const g=bench({y,z0:1.0,z1:-9.3});return {g,P:V(0,y+1.22,0),pt:-90,rects:g.rects}}
 const zh=-.9,a=inc*D,g=bench({y,z0:1.5,back:inc,zh}),h=1.3,t=(1.3-h*Math.cos(a))/Math.sin(a);
 {const o=add(box(2.74,.57,9.1,.24),vinyl(),V(0,y-.275+4.65*Math.sin(a),zh-4.65*Math.cos(a)),g);o.rotation.x=a}
 const P=V(0,y-.275+h*Math.cos(a)+t*Math.sin(a),zh+h*Math.sin(a)-t*Math.cos(a));return {g,P,pt:inc-90,rects:g.rects}}
export const legsBench=(z=2.7,x=2.3)=>(H,s)=>({A:V(x*s,.71,z),pole:V(.35*s,1,.7)});
export const pairDB=(o)=>{const d=[dumbbell(o),dumbbell(o)];return ()=>['L','R'].forEach((k,i)=>along(d[i],out[k].G,out[k].k))};
// arm swept as a fly: th from the chest normal out to the side, b fixed elbow bend, tilt = drift towards the feet
export function flyArm(S,s,pt,th,b,tilt=.1){const dir=(a)=>bd(pt,s*Math.sin(a*D),-tilt,Math.cos(a*D)).normalize();
 const u=dir(th),f=dir(th-b),k=bd(pt,0,1,0);k.addScaledVector(f,-k.dot(f)).normalize();const pm=f.clone().cross(k).multiplyScalar(s);
 const G=S.clone().addScaledVector(u,DIM.LUP).addScaledVector(f,DIM.LF+DIM.GR).addScaledVector(pm,DIM.GP);return {G,f,k,pole:bd(pt,s*Math.cos(th*D),0,-Math.sin(th*D))}}
// foot up on the toes: toe tip T fixed, foot turned down by phi; returns ankle + foot rotation
export function toes(T,phi,s){const foot=rot(V(0,1,0),s*3).multiply(rot(Xa,phi)),v=V(0,-.6,1.55).applyQuaternion(rot(Xa,phi));return {A:T.clone().sub(v),foot}}
// straight-body plank. sh: wanted shoulder-joint height, toe: toe point. Solves the body line from ankle to shoulder
const SH=5.4;
export function plank({toe,sh,phi=74,sx=.95,neck=-14,head=-8,clav,arm,hipUp=0,sag=0,kneel=0,rleg=null}){
 const a=toes(toe,phi,1).A,L=DIM.LT+DIM.LS-.05;let b=(sh-a.y)/(L+SH),pt=0,P;
 for(let i=0;i<6;i++){const an=Math.asin(b);pt=90-an/D;P=V(0,a.y+Math.sin(an)*L,a.z+Math.cos(an)*L);
  pose({pelvis:P,pitch:pt,neck,head,clav,arm,leg:(H,s)=>{const t=toes(V(toe.x+s*sx,toe.y,toe.z),phi,s);return {A:t.A,foot:t.foot,pole:V(.05*s,-1,.0)}}});
  b+=(sh-out.L.S.y)/(L+SH)}
 if(sag>0||kneel>0||rleg){const A=toes(toe,phi,1).A,S0=out.L.S.clone(),leg=(H,s)=>{if(s<0&&rleg)return rleg(H,s);const t=toes(V(toe.x+s*sx,toe.y,toe.z),phi,s);return {A:t.A,foot:t.foot,pole:V(.05*s,-1,.0)}};let sp=0;
  if(kneel>0){P=P.clone().lerp(V(0,2.62,toe.z+7.35),kneel);pt=lerp(pt,65,kneel);neck+=14*kneel}
  if(sag>0){const a0=Math.atan2(P.y-A.y,P.z-A.z),an=Math.max(a0-19*D*sag,Math.min(a0,Math.asin((1.3-A.y)/L)));P=V(0,A.y+Math.sin(an)*L,A.z+Math.cos(an)*L);sp=-34*sag;neck-=8*sag}
  for(let i=0;i<8;i++){pose({pelvis:P,pitch:pt,spine:sp,neck,head,clav,arm,leg});if(!(sag>0))break;pt-=(S0.y-out.L.S.y)/SH/D*.9}}
 return {P,pt}}
// flat palm on a floor at height y0; turn: fingers turned in (deg)
export const palm=(x,z,s,turn=0,y0=0)=>{const a=turn*D,f=V(-s*Math.sin(a),0,Math.cos(a));return {G:V(x*s,y0-.14,z).addScaledVector(f,.0),f,k:V(-s*Math.cos(a),0,-Math.sin(a)),curl:-.17}};
export const bandMat=new THREE.MeshPhysicalMaterial({specularIntensity:.3,color:'#6b675f',roughness:.9});
// flat elastic band between moving points; w wide, t thick
export function bandLink(w=.42,t=.09){const o=add(new THREE.BoxGeometry(w,1,t),bandMat);o.set=(a,b,face=V(0,0,1))=>{const y=b.clone().sub(a),L=y.length();y.normalize();const z=face.clone().addScaledVector(y,-face.dot(y)).normalize(),x=y.clone().cross(z);o.position.copy(a).lerp(b,.5);o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));o.scale.set(1.15-.02*L,L,1)};return o}
// loop of band wrapped round a closed fist
export function bandGrip(){const g=new THREE.Group();scene.add(g);const c=add(new THREE.CylinderGeometry(.17,.17,1.15,20),bandMat,null,g);c.rotation.z=Math.PI/2;return g}
// Seated press machine. The handle swings on a rigid lever about pivot (y,z); h0/h1 = [y,z] handle at start/end (h1 re-projected on the arc).
export function pressMachine({seat=4.5,rec=6,pivot,h0,ang,hx=4.15,gx=3.2,tz=-5.2,fz=tz+1.6,travel=4,backH=7.4,seatZ=.35}){
 const rects=[],tw=tower({z:tz,h:13.5,w:3.6,travel});rects.push(...tw.rects);
 add(box(3.0,.6,3.1,.26),vinyl(),V(0,seat-.3,seatZ));
 const a=-rec*D,bk=add(box(2.9,backH,.6,.26),vinyl());bk.rotation.x=a;const u=V(0,Math.cos(a),Math.sin(a)),n=V(0,-Math.sin(a),Math.cos(a)),B0=V(0,seat+.1,-.85).addScaledVector(n,-.3);
 bk.position.copy(B0).addScaledVector(u,backH/2);
 add(box(.8,seat-.9,.8),steel,V(0,(seat-.9)/2+.3,seatZ-.1));add(box(.9,.5,Math.abs(tz)+2.2),steel,V(0,.3,(tz+2.2)/2));add(box(3.8,.5,.8),steel,V(0,.3,1.9));rects.push([0,1.9,3.8,.8],[0,(tz+2.2)/2,.9,Math.abs(tz)+2.2]);
 // back-pad post to the base
 const q=B0.clone().addScaledVector(u,backH*.62).addScaledVector(n,-.55),b=V(0,.4,q.z-.35);rod(b,q,.27,steel);
 // lever arms
 const [py,pz]=pivot,L=new THREE.Group();scene.add(L);L.position.set(0,py,pz);const r0=V(0,h0[0]-py,h0[1]-pz);
 rod(V(-hx-.3,0,0),V(hx+.3,0,0),.26,steel,L);
 for(const s of [1,-1]){const e=V(hx*s,r0.y,r0.z);rod(V(hx*s,0,0),e,.24,steel,L);add(new THREE.SphereGeometry(.25,20,14),steel,e.clone(),L);rod(e,V((gx-.75)*s,r0.y,r0.z),.13,chrome,L);rod(V((gx+.62)*s,r0.y,r0.z),V((gx-.72)*s,r0.y,r0.z),.19,dark,L);
  add(new THREE.CylinderGeometry(.5,.5,.5,32),dark,V((hx-.55)*s,0,0),L).rotation.z=Math.PI/2}
 // cam on the shaft, cable back to the stack
 const cw=add(new THREE.CylinderGeometry(.75,.75,.3,40),dark,null,L);cw.rotation.z=Math.PI/2;const tp=V(0,py+.35,tz);pulley(tp,Xa,.4);rod(V(0,py+.72,pz),V(0,py+.72,tz),.05,dark);rod(V(0,py+.35,tz-.4),V(0,13.5,tz-.4),.05,dark);add(box(.4,.4,Math.abs(fz-tz)+.6),steel,V(0,py-.15,(fz+tz)/2));
 return {rects,handle:(r,s)=>{const t=ang*r;return r0.clone().applyQuaternion(rot(Xa,t)).add(V(gx*s,py,pz))},set:r=>{L.rotation.x=ang*D*r;tw.set(r)},tw,B0,u,n}}

// grip height above the shoulder joint for a vertical forearm at the given arm extension (dx,dz: grip offset from the shoulder)
export const reachY=(dx,dz,k=.975)=>DIM.GR+Math.sqrt(((DIM.LUP+DIM.LF)*k)**2-dx*dx-(dz-DIM.GP)**2);
