import {mixA} from './_e_arms.js';
import {start,pose,V,ss,barbell,vinyl,cyl,crease,thrustPose,crossBench,lerp,box,add,rod,steel,chrome,dark} from './_f_glutes_core_neck.js';
const R0=crossBench(),X=5.9,TOP=19,bar=barbell({plates:[[2.0,.42]],half:9.2,grip:6.9});cyl(.36,3.8,vinyl(),bar);
const at=r=>{const T=thrustPose(r);return [T,crease(T.H,T.p,T.A(1),T.pole(1),1.27)]},BZ=at(0)[1].z;
for(const s of [1,-1]){add(box(.75,1.5,.75),dark,V(X*s,0,0),bar);rod(V(X*s,.5,BZ),V(X*s,TOP,BZ),.17,chrome);add(box(.65,TOP,.8),steel,V(X*s,TOP/2,BZ-1.7));add(box(.8,.5,7.6),steel,V(X*s,.26,BZ-.2));add(box(.65,.5,2.6),steel,V(X*s,TOP,BZ-.8));
 for(let i=0;i<8;i++)rod(V(X*s,2.6+i*1.9,BZ-1.3),V(X*s,2.6+i*1.9,BZ-.9),.1,chrome)}
add(box(2*X,.5,.6),steel,V(0,TOP,BZ-1.7));
start({primary:'glutes',secondary:['hamstrings'],cam:[18,5,31],cam2:[-19,6,30],setup:{cam:[18,5,31]},fault:{mode:'redo',red:['hamstrings','knees'],cam:[27,5,22]},rects:[...R0,[X,BZ-.2,.8,7.6],[-X,BZ-.2,.8,7.6]],update(r,m){const b=m.bad,q=1-m.set,az=8.1+2.0*b;
 const T=thrustPose(r,{az}),G=crease(T.H,T.p,T.A(1),T.pole(1),1.27),dz=BZ-G.z;T.H.z+=dz;G.z=BZ;
 // setup: the feet step in one after the other, then the hands take the bar
 const st=s=>{const u=Math.min(1,Math.max(0,s>0?q*2-1:q*2));return V(0,.8*Math.sin(Math.PI*u),1.7*ss(0,1,u))},g=ss(0,1,Math.min(1,q*1.7));
 pose({pelvis:T.H,pitch:T.p,neck:lerp(4,20,r)-4*q,head:lerp(2,14,r),arm:(S,s)=>({...mixA({G:V(2.75*s,G.y,G.z),k:V(-s,0,0),pole:V(s,-.1,-.2)},{G:V(3.1*s,G.y+1.2,G.z-.4)},g),curl:1-.75*g}),leg:(H,s)=>({A:q?T.A(s).add(st(s)):T.A(s),pole:T.pole(s)})});
 bar.position.copy(G)}});
