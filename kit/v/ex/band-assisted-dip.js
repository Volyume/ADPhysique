import {dip,V,D,rot,box,add,rod,steel,chrome,dark,out,link,band,THREE} from './_wL.js';
import {hipIK} from './_f_glutes_core_neck.js';
const Y=10.4,X=2.75,ZB=-1.35,m=band();
for(const s of [1,-1]){rod(V(X*s,Y,-3.4),V(X*s,Y,3.4),.17,chrome);rod(V(X*s,Y,-.9),V(X*s,Y,1.5),.2,dark);for(const z of [-3.2,3.2])add(box(.5,Y,.5),steel,V(X*s,Y/2,z));add(box(.7,.42,8.6),steel,V(X*s,.23,0));const o=add(new THREE.TorusGeometry(.27,.12,14,30),m,V(X*s,Y,ZB))}
add(box(5.5,.45,.6),steel,V(0,.24,3.9));add(box(5.5,.45,.5),steel,V(0,1.8,3.2));
const b=[link(.13,m),link(.13,m),link(.13,m)],e=[0,1].map(()=>add(new THREE.SphereGeometry(.13,14,10),m));
// both shins kneel in the loop that hangs across from bar to bar
dip({Y,X,from:'sunk',rects:[[X,0,.7,8.6],[-X,0,.7,8.6],[0,3.9,5.5,.6]],fault:{red:['chest','shoulders'],cam:[34,6,-10]},leg:(H,s)=>({A:H.clone().add(V(-.15*s,-3.35,-4.1)),pole:V(.05*s,-1,.75),foot:rot(V(1,0,0),70)})},()=>{
 const q=['L','R'].map((k,i)=>{const s=i?-1:1,l=out['leg'+k],u=l.A.clone().sub(l.K).normalize(),n=V(0,-u.z,u.y);if(n.y>0)n.negate();return l.K.clone().addScaledVector(u,.75).addScaledVector(n,.62).add(V(.62*s,.12,0))});
 [1,-1].forEach((s,i)=>{b[i].set(V(X*s,Y-.3,ZB),q[i]);e[i].position.copy(q[i])});b[2].set(q[0],q[1])});
