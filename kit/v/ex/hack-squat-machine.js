import {start,pose,V,D,lerp,rot,box,add,rod,steel,chrome,dark,plate,vinyl,THREE,scene,stepK,upFault} from './_c_squat_hinge.js';
const REC=38,FT=24,X=V(1,0,0),u=V(0,Math.cos(REC*D),-Math.sin(REC*D)),n=V(0,Math.sin(REC*D),Math.cos(REC*D)),qs=rot(X,-REC),qf=rot(X,-FT);
const A=V(0,2.25,3.0),m=V(0,Math.cos(FT*D),-Math.sin(FT*D)),t=V(0,Math.sin(FT*D),Math.cos(FT*D)),ZF=2.7;
const w=(x,a,b)=>A.clone().addScaledVector(n,b-ZF).addScaledVector(u,a).setX(x); // sled coordinates in world
// platform
{const c=A.clone().addScaledVector(m,-.71-.2).addScaledVector(t,.75),p=add(box(5.6,.4,4.6,.08),steel,c);p.quaternion.copy(qf);for(let i=0;i<7;i++){const s=add(box(5.0,.06,.16,.02),dark,A.clone().addScaledVector(m,-.715).addScaledVector(t,-1.1+i*.62));s.quaternion.copy(qf)}
 for(const s of [1,-1]){const a=c.clone().addScaledVector(t,1.9).setX(2.3*s);rod(a,V(2.3*s,.3,a.z),.24,steel);const b=c.clone().addScaledVector(t,-1.9).setX(2.3*s);rod(b,V(2.3*s,.3,b.z),.24,steel)}}
// rails and frame
const top=w(0,15.2,-2.5),low=w(0,1.6,-2.5);
for(const s of [1,-1]){rod(w(1.55*s,1.6,-2.5),w(1.55*s,15.2,-2.5),.2,chrome);rod(V(1.55*s,top.y,top.z),V(2.3*s,.3,top.z+.6),.27,steel);rod(V(1.55*s,low.y,low.z),V(1.9*s,.3,low.z),.25,steel);rod(V(2.3*s,.3,top.z+.4),V(2.3*s,.3,6.1),.29,steel)}
rod(V(-1.75,top.y,top.z),V(1.75,top.y,top.z),.27,steel);rod(V(-2.3,.3,top.z+.4),V(2.3,.3,top.z+.4),.29,steel);rod(V(-2.3,.3,6.1),V(2.3,.3,6.1),.29,steel);rod(V(-2.3,.3,low.z),V(2.3,.3,low.z),.25,steel);
// sled: local x, y along the back, z out of the back pad; origin at the hips
const sl=new THREE.Group();scene.add(sl);sl.quaternion.copy(qs);
add(box(2.9,7.0,.5,.22),vinyl(),V(0,2.75,-1.40),sl);add(box(1.7,1.5,.45,.2),vinyl(),V(0,7.35,-1.12),sl);
for(const y of [.2,5.2]){add(box(3.9,.55,.5),steel,V(0,y,-1.95),sl);for(const s of [1,-1])add(box(.62,1.2,.62),steel,V(1.55*s,y,-2.5),sl)}
add(box(.7,8.0,.35),steel,V(0,3.6,-1.85),sl);
for(const s of [1,-1]){add(box(1.15,.62,2.5,.24),vinyl(),V(1.5*s,6.24,.0),sl);rod(V(1.5*s,6.42,-1.9),V(1.5*s,6.42,.9),.17,steel,sl);rod(V(0,6.42,-1.9),V(2.95*s,6.42,-1.9),.19,steel,sl);rod(V(2.95*s,6.42,-1.9),V(2.95*s,5.75,-.2),.17,steel,sl);rod(V(2.95*s,5.75,-.2),V(2.95*s,5.75,.7),.17,steel,sl);rod(V(2.95*s,5.75,.6),V(2.95*s,5.75,1.9),.19,dark,sl);
 rod(V(1.6*s,1.3,-2.0),V(4.4*s,1.3,-2.0),.2,chrome,sl);rod(V(1.6*s,.2,-2.0),V(1.6*s,5.2,-2.0),.18,steel,sl);for(let i=0;i<2;i++)for(const [R,W,M] of [[1.9,.4,plate],[1.6,.44,dark]]){const o=add(new THREE.CylinderGeometry(R,R,W,56),M,V((2.9+i*.46)*s,1.3,-2.0),sl);o.rotation.z=Math.PI/2}}
start({primary:'quads',secondary:['glutes'],first:'lower',cam:[27,8,19],cam2:[-27,8,19],setup:{cam:[27,8,19]},fault:{red:['knees'],cam:[7,9,32],phase:upFault()},rects:[[2.3,-2,.6,16],[-2.3,-2,.6,16],[0,3.4,5.2,4]],update(r,m){const b=m.bad,q=1-m.set;
 const H=w(0,lerp(7.15,4.5,r),0);sl.position.copy(H);const g=(x,y,z)=>V(x,y,z).applyQuaternion(qs).add(H);
 pose({pelvis:H,pitch:-REC+9*(1-Math.min(1,m.set*2)),spine:9*(1-Math.min(1,m.set*2)),neck:10+8*q,head:4+4*q,clav:{e:-2,p:0},arm:(S,s)=>({G:g(2.95*s,5.75,1.25),k:n.clone().negate(),f:g(-.15*s,1,.25).sub(H),pole:V(.5*s,-1,-.2).applyQuaternion(qs)}),
  leg:(h,s)=>({A:(()=>{const k=stepK(m.set,s,[[.35,.65],[.65,.95]],.5);return A.clone().setX(s*lerp(1.05,1.75,k.k)).add(V(0,k.y,.2*k.y))})(),pole:V((.34-.46*b)*s,.3,1),foot:rot(V(0,1,0),12*s).premultiply(qf)})})}});
