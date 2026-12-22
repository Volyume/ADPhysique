import {thrustPose,TOP,plant,thrustArch} from './_f_glutes_core_neck.js';
import {start,pose,V,X,rot,D,box,add,rod,link,steel,dark,chrome,plate,vinyl,pad,bx,cyl,crease,lerp,THREE,scene,ss} from './_wE.js';
// back pad on a frame, two lever arms hinged behind it, plates on the ends of the levers beside the feet, padded roller over the hips
pad(4.6,.75,2.9,0,TOP-.375,-1.45);bx(3.6,.4,2.2,steel,0,TOP-.95,-1.45);
const P=V(0,3.0,-.9),W=3.0,L=5.6,PL=8.4;
for(const s of [1,-1]){bx(.6,2.9,.6,steel,1.5*s,1.7,-1.6);bx(.6,2.9,.8,steel,(W+.75)*s,1.75,P.z);bx(.6,.45,14.4,steel,(W+.75)*s,.24,3.4);cyl(.42,.9,dark,V((W+.55)*s,P.y,P.z))}
for(const z of [-3.2,10.2])bx((W+.75)*2+.6,.42,.6,steel,0,.24,z);bx(3.6,.42,.6,steel,0,.24,-1.6);
add(box(4.6,.3,3.4,.08),steel,V(0,.17,8.8));for(let i=0;i<6;i++)add(box(4.3,.04,.12,.02),dark,V(0,.32,7.4+i*.56));
const lev=new THREE.Group();scene.add(lev);lev.position.copy(P);
for(const s of [1,-1]){const x=(W+.1)*s;rod(V(x,0,0),V(x,0,PL+.4),.24,steel,lev);rod(V(x,0,0),V(x+.7*s,0,0),.22,steel,lev);rod(V(x,0,PL),V(x+1.95*s,0,PL),.2,chrome,lev);
 for(let i=0;i<2;i++){const px=x+(.65+i*.46)*s;cyl(1.55,.4,plate,V(px,0,PL),lev);cyl(1.32,.44,dark,V(px,0,PL),lev);cyl(.55,.47,plate,V(px,0,PL),lev)}cyl(.34,.2,steel,V(x+1.45*s,0,PL),lev)}
const roll=new THREE.Group();scene.add(roll);cyl(.15,W*2+.2,chrome,V(0,0,0),roll);cyl(.5,3.9,vinyl(),V(0,0,0),roll);const slot=[1,-1].map(()=>link(.2,steel));
start({primary:'glutes',secondary:['hamstrings'],cam:[29,12,16],cam2:[-28,12,17],setup:{cam:[29,12,16]},fault:{red:['quads','ankles'],cam:[33,8,9]},rects:[[W+.75,3.4,.6,14.4],[-W-.75,3.4,.6,14.4],[0,8.8,4.6,3.4]],update(r,m){const b=m.bad,q=1-m.set;
 const T=thrustPose(r,{fy:.32}),G=crease(T.H,T.p,T.A(1),T.pole(1),1.40);
 pose({pelvis:T.H,pitch:T.p+22*q,spine:14*q,neck:lerp(4,20,r)+4*q,head:lerp(2,14,r)+4*q,arm:(S,s)=>({G:V(2.3*s,G.y,G.z),k:V(-s,0,0),pole:V(s,-.1,-.2)}),leg:(H,s)=>{const o=plant(q,s,{A:T.A(s),pole:T.pole(s)},-1.5,.6);if(b>0){const R0=rot(V(0,1,0),6*s),a=30*b,Pp=o.A.clone().add(V(0,-.71,1.1).applyQuaternion(R0)),f=R0.clone().multiply(rot(X,a));return {A:Pp.add(V(0,.71,-1.1).applyQuaternion(f)),pole:o.pole,foot:f}}return o}});
 roll.position.copy(G);const d=G.clone().sub(P),a=Math.atan2(d.y,d.z)/D;lev.quaternion.copy(rot(X,-a));const l=Math.hypot(d.y,d.z);
 [1,-1].forEach((s,i)=>slot[i].set(V(W*s,0,l-.9).applyQuaternion(lev.quaternion).add(P),V(W*s,G.y,G.z)))}});
