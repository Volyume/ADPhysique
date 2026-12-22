import {start,pose,V,lerp,rot,reachY,decline,barbell,box,add,rod,steel,chrome,bp,VA} from './_wB.js';
const b=decline(16),bar=barbell(),Z=-7.6,Y=7.5;
for(const s of [1,-1]){add(box(.55,Y+.5,.55),steel,V(4.6*s,Y/2+.25,Z));add(box(.7,.42,4.4),steel,V(4.6*s,.24,Z+.4));rod(V(4.6*s,Y-.1,Z+.2),V(4.6*s,Y-.1,Z+1.0),.13,chrome);rod(V(4.6*s,Y-.1,Z+1.0),V(4.6*s,Y+.5,Z+1.1),.13,chrome)}rod(V(-4.6,.9,Z-.6),V(4.6,.9,Z-.6),.2,steel);
const u=V(0,Math.cos(b.pt*Math.PI/180),Math.sin(b.pt*Math.PI/180));
start({primary:'chest',secondary:['triceps'],first:'lower',cam:[23,17,22],cam2:[-25,15,20],setup:{cam:[-25,15,20]},fault:{red:['hips','lower_back'],cam:[31,12,14]},follow:0,rects:[...b.rects,[4.6,Z+.4,.7,4.4],[-4.6,Z+.4,.7,4.4]],update(r,M){const x=M.bad,j=1-M.set;let G;
 // mistake: hips and feet go loose and the body slides down the bench towards the head
 const P=b.P.clone().addScaledVector(u,1.5*x);
 pose({pelvis:P,pitch:b.pt,neck:-19+0*x,head:7,clav:{e:-3,p:-6},arm:(S,s)=>{const c=bp(P,b.pt,0,4.0,1.42);G=VA.rackPos(j,V(0,lerp(S.y+reachY(1.33,.35),c.y,r),lerp(S.z+.35,c.z-.9*x,r)),Y+.16,-6.8);return VA.grab({G:V(3.5*s,G.y,G.z),k:V(-s,0,0),pole:V(s*1,-1,.7)},s,j,V(2.9,6.8,-2.6),V(0,-.4,-.3),VA.RK)},leg:b.leg});
 bar.position.copy(G)}});
