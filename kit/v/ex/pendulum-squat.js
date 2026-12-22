import {start,pose,V,D,lerp,rot,box,add,rod,steel,chrome,dark,plate,vinyl,THREE,scene,group,bx,cyl,X,Y,toe,stepK} from './_i_legs.js';
// the carriage hangs on a long arm that turns about a shaft low behind the machine
const FT=18,qf=rot(X,-FT),A=V(0,2.0,1.25),P=V(0,3.7,-8.9),R=8.0,A0=38.5,A1=10,L0=-33,m=V(0,Math.cos(FT*D),-Math.sin(FT*D)),t=V(0,Math.sin(FT*D),Math.cos(FT*D));
const hipAt=a=>P.clone().add(V(0,R*Math.sin(a*D),R*Math.cos(a*D)));
{const c=A.clone().addScaledVector(m,-.91).addScaledVector(t,.7),p=add(box(5.4,.4,4.6,.08),steel,c);p.quaternion.copy(qf);for(let i=0;i<7;i++){const s=add(box(4.8,.06,.16,.02),dark,A.clone().addScaledVector(m,-.715).addScaledVector(t,-1.15+i*.62));s.quaternion.copy(qf)}
 for(const s of [1,-1])for(const k of [1.9,-1.9]){const a=c.clone().addScaledVector(t,k).setX(2.2*s);rod(a,V(2.2*s,.3,a.z),.24,steel)}}
for(const s of [1,-1]){bx(.6,.5,14.6,steel,2.2*s,.26,-3.0);bx(.6,P.y+.3,.8,steel,2.2*s,(P.y+.3)/2,P.z);rod(V(2.2*s,.4,P.z+3.2),V(2.2*s,P.y-.3,P.z+.2),.24,steel);cyl(.5,.35,dark,scene,V(2.2*s-.45*s,P.y,P.z))}
bx(4.6,.5,.6,steel,0,.26,-10);bx(4.6,.5,.6,steel,0,.26,4.0);cyl(.24,5.2,chrome,scene,P);
// swinging assembly, built in the start position: local axes along the reclined back, origin at the hips
const sw=group(P),sl=group(V(0,R*Math.sin(A0*D),R*Math.cos(A0*D)),sw);sl.quaternion.copy(rot(X,L0));
const loc=v=>v.clone().sub(sl.position).applyQuaternion(rot(X,-L0));
add(box(2.9,7.0,.5,.22),vinyl(),V(0,2.75,-1.40),sl);add(box(1.7,1.5,.45,.2),vinyl(),V(0,7.35,-1.12),sl);
add(box(.7,8.0,.35),steel,V(0,3.6,-1.85),sl);for(const y of [.4,5.2])add(box(3.5,.5,.45),steel,V(0,y,-1.95),sl);
for(const s of [1,-1]){add(box(1.15,.62,2.5,.24),vinyl(),V(1.5*s,6.24,0),sl);rod(V(1.5*s,6.42,-1.9),V(1.5*s,6.42,.9),.17,steel,sl);rod(V(0,6.42,-1.9),V(2.95*s,6.42,-1.9),.19,steel,sl);rod(V(2.95*s,6.42,-1.9),V(2.95*s,5.75,-.2),.17,steel,sl);rod(V(2.95*s,5.75,-.2),V(2.95*s,5.75,.7),.17,steel,sl);rod(V(2.95*s,5.75,.6),V(2.95*s,5.75,1.9),.19,dark,sl);
 const o=loc(V(0,0,0)).setX(1.45*s);rod(o,V(1.45*s,5.2,-2.0),.26,steel,sl);rod(o,V(1.45*s,.4,-2.0),.26,steel,sl);
 const w=o.clone().lerp(V(1.45*s,.4,-2.0),.62);rod(w,w.clone().setX(4.3*s),.2,chrome,sl);for(let i=0;i<2;i++){cyl(1.7,.4,plate,sl,w.clone().setX((2.75+i*.46)*s));cyl(1.43,.44,dark,sl,w.clone().setX((2.75+i*.46)*s))}}
start({primary:'quads',secondary:['glutes'],first:'lower',cam:[27,7,19],cam2:[-27,7,19],setup:{cam:[27,7,19]},fault:{red:['ankles','knees'],cam:[33,6,9]},rects:[[2.2,-3,.6,14.6],[-2.2,-3,.6,14.6],[0,2.3,5.2,4]],update(r,M){const b=M.bad,QQ=1-M.set,q1=1-Math.min(1,M.set*2);
 const a=lerp(A0,A1,r),d=A0-a,H=hipAt(a),pt=L0+d,q=rot(X,pt);sw.rotation.x=d*D;const g=(x,y,z)=>V(x,y,z).applyQuaternion(q).add(H);
 pose({pelvis:H,pitch:pt+9*q1,spine:9*q1,neck:lerp(10,-1,r)+8*QQ,head:3+4*QQ,clav:{e:-2,p:0},arm:(S,s)=>({G:g(2.95*s,5.75,1.25),k:V(0,0,-1).applyQuaternion(q),f:V(-.15*s,1,.25).applyQuaternion(q),pole:V(.5*s,-1,-.2).applyQuaternion(q)}),
  leg:(h,s)=>{const k=stepK(M.set,s,[[.35,.65],[.65,.95]],.5),A1=A.clone().setX(s*lerp(1.05,1.75,k.k)).add(V(0,k.y,.2*k.y)),o=toe(V(0,.71,0),s,34*b,12*s);return {A:b?A1.add(o.A.add(V(0,-.71,0)).applyQuaternion(qf)):A1,pole:V(.34*s,.3,1),foot:o.foot.premultiply(qf)}}})}});
