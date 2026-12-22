import {start,pose,V,barbell,vinyl,cyl,crease,thrustPose,crossBench,lerp,box,add,rod,steel,chrome,dark} from './_f_glutes_core_neck.js';
const R0=crossBench(),X=5.9,TOP=19,bar=barbell({plates:[[2.0,.42]],half:9.2,grip:6.9});cyl(.36,3.8,vinyl(),bar);
const at=r=>{const T=thrustPose(r);return [T,crease(T.H,T.p,T.A(1),T.pole(1),1.27)]},BZ=at(0)[1].z;
for(const s of [1,-1]){add(box(.75,1.5,.75),dark,V(X*s,0,0),bar);rod(V(X*s,.5,BZ),V(X*s,TOP,BZ),.17,chrome);add(box(.65,TOP,.8),steel,V(X*s,TOP/2,BZ-1.7));add(box(.8,.5,7.6),steel,V(X*s,.26,BZ-.2));add(box(.65,.5,2.6),steel,V(X*s,TOP,BZ-.8));
 for(let i=0;i<8;i++)rod(V(X*s,2.6+i*1.9,BZ-1.3),V(X*s,2.6+i*1.9,BZ-.9),.1,chrome)}
add(box(2*X,.5,.6),steel,V(0,TOP,BZ-1.7));
start({primary:'glutes',secondary:['hamstrings'],cam:[18,5,31],rects:[...R0,[X,BZ-.2,.8,7.6],[-X,BZ-.2,.8,7.6]],update(r){
 const [T,G]=at(r),dz=BZ-G.z;T.H.z+=dz;G.z=BZ;
 pose({pelvis:T.H,pitch:T.p,neck:lerp(4,20,r),head:lerp(2,14,r),arm:(S,s)=>({G:V(2.75*s,G.y,G.z),k:V(-s,0,0),pole:V(s,-.1,-.2)}),leg:(H,s)=>({A:T.A(s),pole:T.pole(s)})});
 bar.position.copy(G)}});
