import {start,pose,V,X,rot,box,add,rod,link,pulley,tower,steel,dark,chrome,vinyl,cyl,crease,thrustPose,lerp,TOP,THREE,scene,plant,thrustArch} from './_f_glutes_core_neck.js';
// back pad on a frame, lever arms hinged beside it, weight stack behind the head
add(box(4.6,.75,2.9,.3),vinyl(),V(0,TOP-.375,-1.45));add(box(3.6,.4,2.2),steel,V(0,TOP-.95,-1.45));
const P=V(0,3.0,-.9),W=3.55;
for(const s of [1,-1]){add(box(.6,2.9,.6),steel,V(1.5*s,1.7,-1.6));add(box(.6,2.6,.8),steel,V((W+.75)*s,1.6,P.z));add(box(.6,.45,15.6),steel,V((W+.75)*s,.24,1.6));cyl(.42,.9,dark,undefined,V((W+.55)*s,P.y,P.z))}
for(const z of [-5.8,-1.6])add(box((W+.75)*2,.42,.6),steel,V(0,.24,z));
add(box((W+.75)*2,.42,.6),steel,V(0,.24,9.1));
const fy=.3,fp=add(box(5.6,.3,4.0,.08),steel,V(0,.17,8.8));for(let i=0;i<6;i++)add(box(5.2,.04,.12,.02),dark,V(0,.32,7.3+i*.6));
const tw=tower({z:-6.6,h:12.5,travel:3.1});
const lev=new THREE.Group();scene.add(lev);lev.position.copy(P);const L=5.6;          // lever: local z runs along the arm to the hip pad
for(const s of [1,-1]){rod(V(W*s,0,0),V(W*s,0,L-1.4),.24,steel,lev);rod(V(W*s,0,L-1.4),V(W*s,0,L),.24,steel,lev);rod(V(W*s,0,0),V(W*s,-1.7,0),.2,steel,lev);rod(V(W*s,0,0),V((W+.7)*s,0,0),.22,steel,lev)}
rod(V(-W,-1.7,0),V(W,-1.7,0),.18,steel,lev);
const roll=new THREE.Group();scene.add(roll);cyl(.15,W*2,chrome,roll);cyl(.48,3.9,vinyl(),roll);
const slot=[1,-1].map(()=>link(.2,steel));
const pu=[pulley(V(0,1.1,-5.6)),pulley(V(0,11.7,-6.6+.05))],c1=link(.06,dark),c2=link(.06,dark);
start({primary:'glutes',secondary:['hamstrings'],cam:[24,8,25],cam2:[-20,9,27],setup:{cam:[24,8,25]},fault:{red:['lower_back','hips'],cam:[32,7,5]},rects:[...tw.rects,[W+.75,1.6,.6,15.6],[-W-.75,1.6,.6,15.6],[0,8.8,5.6,4]],update(r,m){const b=m.bad,q=1-m.set;
 const T=thrustArch(thrustPose(r,{fy:.32}),b),G=crease(T.H,T.p,T.A(1),T.pole(1),1.38);
 pose({pelvis:T.H,pitch:T.p+22*q,spine:T.sp+14*q,neck:lerp(4,20,r)-6*b+4*q,head:lerp(2,14,r)-6*b+4*q,arm:(S,s)=>({G:V(2.72*s,G.y,G.z),k:V(-s,0,0),pole:V(s,-.1,-.2)}),leg:(H,s)=>plant(q,s,{A:T.A(s),pole:T.pole(s)},-1.4,.6)});
 roll.position.copy(G);const d=G.clone().sub(P),a=Math.atan2(d.y,d.z)*180/Math.PI;lev.quaternion.copy(rot(X,-a));
 [1,-1].forEach((s,i)=>{const e=V(W*s,0,L-1.4).applyQuaternion(lev.quaternion).add(P);slot[i].set(e,V(W*s,G.y,G.z))});
 const c=V(0,-1.7,0).applyQuaternion(lev.quaternion).add(P);c1.set(c,V(0,.7,-5.6));c2.set(V(0,1.1,-6.05),V(0,11.7,-6.2));tw.set(r)}});
