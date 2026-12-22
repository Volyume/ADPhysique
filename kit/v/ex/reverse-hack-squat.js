import {start,pose,V,D,lerp,rot,X,Y,box,add,rod,steel,chrome,dark,plate,vinyl,cyl,group,stepK,toe} from './_wC.js';
// hack squat sled used facing the pads: chest on the pad, shoulders under the shoulder pads, hips travel back and down
const REC=28,FT=20,u=V(0,Math.cos(REC*D),Math.sin(REC*D)),n=V(0,-Math.sin(REC*D),Math.cos(REC*D)),qs=rot(X,REC),qf=rot(X,FT),A=V(0,2.5,-2.4),mm=V(0,Math.cos(FT*D),Math.sin(FT*D)),t=V(0,-Math.sin(FT*D),Math.cos(FT*D));
const S0=A.clone().addScaledVector(u,7.75+5.37),w=(x,a,b)=>S0.clone().addScaledVector(u,a).addScaledVector(n,b).setX(x);
{const c=A.clone().addScaledVector(mm,-.71-.2).addScaledVector(t,.55),p=add(box(5.6,.4,4.4,.08),steel,c);p.quaternion.copy(qf);for(let i=0;i<7;i++){const s=add(box(5.0,.06,.16,.02),dark,A.clone().addScaledVector(mm,-.715).addScaledVector(t,-1.2+i*.6));s.quaternion.copy(qf)}
 for(const s of [1,-1])for(const k of [1.8,-1.8]){const a=c.clone().addScaledVector(t,k).setX(2.3*s);rod(a,V(2.3*s,.3,a.z),.24,steel)}}
const top=w(0,2.4,2.9),low=w(0,-11.6,2.9);
for(const s of [1,-1]){rod(low.clone().setX(1.6*s),top.clone().setX(1.6*s),.2,chrome);rod(top.clone().setX(1.6*s),V(2.3*s,.3,top.z-.5),.27,steel);rod(low.clone().setX(1.6*s),V(1.9*s,.3,low.z),.25,steel);rod(V(2.3*s,.3,-5.0),V(2.3*s,.3,top.z-.3),.29,steel)}
rod(top.clone().setX(-1.8),top.clone().setX(1.8),.27,steel);for(const z of [-5.0,top.z-.3,low.z])rod(V(-2.3,.3,z),V(2.3,.3,z),.27,steel);
const sl=group();sl.quaternion.copy(qs);add(box(2.7,3.3,.5,.22),vinyl(),V(0,-1.0,1.45),sl);
for(const y of [-2.2,.3]){add(box(3.9,.5,.5),steel,V(0,y,2.15),sl);for(const s of [1,-1])add(box(.62,1.1,.62),steel,V(1.6*s,y,2.9),sl)}add(box(.7,3.4,.35),steel,V(0,-.9,1.9),sl);
for(const s of [1,-1]){add(box(1.15,.62,2.4,.24),vinyl(),V(1.5*s,.87,0),sl);rod(V(1.5*s,1.05,2.1),V(1.5*s,1.05,-.8),.17,steel,sl);rod(V(0,1.05,2.1),V(2.95*s,1.05,2.1),.19,steel,sl);rod(V(2.95*s,1.05,2.1),V(2.95*s,.35,2.1),.17,steel,sl);rod(V(2.95*s,.35,2.1),V(2.95*s,.35,.75),.19,dark,sl);rod(V(0,.3,2.1),V(0,1.05,2.1),.2,steel,sl);
 rod(V(1.6*s,-1.4,2.6),V(4.5*s,-1.4,2.6),.2,chrome,sl);for(let i=0;i<2;i++){cyl(1.8,.4,plate,sl,V((2.95+i*.46)*s,-1.4,2.6));cyl(1.52,.44,dark,sl,V((2.95+i*.46)*s,-1.4,2.6))}}
start({primary:'quads',secondary:['glutes'],first:'lower',cam:[31,8,-8],cam2:[-26,9,-22],setup:{cam:[31,8,-8]},fault:{red:['ankles','calves'],cam:[34,4,-5]},rects:[[2.3,1,.6,14],[-2.3,1,.6,14],[0,-1.8,5.2,4]],update(r,m){const b=m.bad,q=1-m.set,S1=w(0,lerp(-.12,-5.35,r)+.35*b-.35*q,0),pt=lerp(28,50,r);sl.position.copy(S1);const H=S1.clone().add(V(0,-5.37,0).applyQuaternion(rot(X,pt)));const g=(x,y,z)=>V(x,y,z).applyQuaternion(qs);
 pose({pelvis:H,pitch:pt,neck:lerp(-8,-22,r)+8*q,head:lerp(-4,-10,r)+4*q,clav:{e:-1,p:2},arm:(S,s)=>({G:g(2.95*s,.35,1.35).add(S1),k:g(0,0,-1),f:g(-.15*s,1,.1),pole:g(.6*s,-1,.1)}),
  leg:(h,s)=>{const k=stepK(m.set,s,[[.3,.6],[.62,.92]],.5),o=toe(V(0,.71,0),s,30*b,10*s);return {A:A.clone().setX(s*lerp(1.1,1.6,k.k)).add(V(0,k.y,-.2*k.y)).add(o.A.add(V(0,-.71,0)).applyQuaternion(qf)),pole:V(.28*s,.1,1),foot:o.foot.premultiply(qf)}}})}});
